/**
 * M66 Shared Upload Utility
 *
 * Production-ready upload flow:
 *   1. Validate file (type, size)
 *   2. Upload to Supabase Storage
 *   3. Get public URL
 *   4. Insert tracking record in media_files table
 *   5. Return { url, path, mediaFileId, error }
 *
 * All public buckets → getPublicUrl() works immediately.
 * All private buckets are no longer used for user media.
 */

import { getSupabase } from '@/lib/supabase';

// ─── Bucket config ────────────────────────────────────────────────────────────
export const BUCKETS = {
  BRIEF_AUDIO:    'brief-audio',       // now public
  BRIEF_VIDEO:    'brief-video',       // now public
  BRIEF_IMAGES:   'brief-images',      // now public
  PROGRESS:       'user-uploads',      // public, existing
  PLAYLIST:       'playlist-assets',   // public
  PROFILE:        'profile-images',    // public
  LIBRARY:        'library-covers',    // public
} as const;

export type BucketId = typeof BUCKETS[keyof typeof BUCKETS];

// ─── File type detection ──────────────────────────────────────────────────────
export function getFileType(file: File): 'image' | 'audio' | 'video' | 'document' | 'other' {
  if (file.type.startsWith('image/'))       return 'image';
  if (file.type.startsWith('audio/'))       return 'audio';
  if (file.type.startsWith('video/'))       return 'video';
  if (file.type === 'application/pdf')      return 'document';
  return 'other';
}

export function getBriefMediaBucket(file: File): BucketId {
  if (file.type.startsWith('audio/')) return BUCKETS.BRIEF_AUDIO;
  if (file.type.startsWith('video/')) return BUCKETS.BRIEF_VIDEO;
  return BUCKETS.BRIEF_IMAGES;
}

// ─── Upload result type ───────────────────────────────────────────────────────
export interface UploadResult {
  url: string | null;
  path: string | null;
  mediaFileId: string | null;
  error: string | null;
}

// ─── Main upload function ─────────────────────────────────────────────────────
export interface UploadOptions {
  file: File;
  bucket: BucketId;
  userId: string;
  /** Subfolder within user's directory, e.g. 'brief-takes', 'progress', 'playlists' */
  folder?: string;
  /** Context for media_files tracking, e.g. 'brief_take', 'progress_photo' */
  context?: string;
  /** ID of the parent record this media belongs to */
  contextId?: string;
  /** Optional progress callback (0-100) */
  onProgress?: (pct: number) => void;
}

export async function uploadFile(opts: UploadOptions): Promise<UploadResult> {
  const { file, bucket, userId, folder = 'uploads', context, contextId, onProgress } = opts;
  const supabase = getSupabase();

  // Build unique storage path: {userId}/{folder}/{timestamp}_{filename}
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const path = `${userId}/${folder}/${Date.now()}_${safeName}`;

  try {
    onProgress?.(10);

    // 1. Upload to storage
    const { error: storageErr } = await supabase.storage
      .from(bucket)
      .upload(path, file, {
        upsert: false,           // never silently overwrite
        cacheControl: '3600',
        contentType: file.type || undefined,
      });

    if (storageErr) {
      console.error(`[upload] Storage error (${bucket}/${path}):`, storageErr);
      return { url: null, path: null, mediaFileId: null, error: storageErr.message };
    }

    onProgress?.(70);

    // 2. Get public URL (works because all media buckets are now public)
    const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(path);

    if (!publicUrl) {
      console.error('[upload] getPublicUrl returned empty URL');
      return { url: null, path, mediaFileId: null, error: 'Could not generate file URL' };
    }

    onProgress?.(85);

    // 3. Insert tracking record in media_files
    const fileType = getFileType(file);
    const { data: mediaRecord, error: dbErr } = await supabase
      .from('media_files')
      .insert({
        user_id:       userId,
        bucket,
        storage_path:  path,
        file_url:      publicUrl,
        file_type:     fileType,
        mime_type:     file.type || null,
        file_size:     file.size,
        context:       context || null,
        context_id:    contextId || null,
        original_name: file.name,
      })
      .select('id')
      .single();

    if (dbErr) {
      // Non-fatal: URL is valid, just couldn't track it
      console.warn('[upload] media_files insert failed (non-fatal):', dbErr);
    }

    onProgress?.(100);

    return {
      url: publicUrl,
      path,
      mediaFileId: mediaRecord?.id || null,
      error: null,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Upload failed';
    console.error('[upload] Unexpected error:', err);
    return { url: null, path: null, mediaFileId: null, error: msg };
  }
}

// ─── Delete a file ────────────────────────────────────────────────────────────
export async function deleteFile(bucket: BucketId, path: string): Promise<boolean> {
  const supabase = getSupabase();
  try {
    const { error } = await supabase.storage.from(bucket).remove([path]);
    if (error) { console.error('[deleteFile]', error); return false; }
    // Also remove from media_files
    await supabase.from('media_files').delete().eq('storage_path', path);
    return true;
  } catch (e) {
    console.error('[deleteFile] unexpected:', e);
    return false;
  }
}

// ─── Validate file before upload ─────────────────────────────────────────────
export interface ValidationResult { valid: boolean; error?: string }

export function validateFile(file: File, options?: {
  maxMB?: number;
  allowedTypes?: string[];
}): ValidationResult {
  const { maxMB = 500, allowedTypes } = options || {};
  const maxBytes = maxMB * 1024 * 1024;

  if (file.size === 0) return { valid: false, error: 'File is empty' };
  if (file.size > maxBytes) return { valid: false, error: `File too large (max ${maxMB}MB)` };
  if (allowedTypes && allowedTypes.length > 0) {
    const ok = allowedTypes.some(t => {
      if (t.endsWith('/*')) return file.type.startsWith(t.slice(0, -1));
      return file.type === t;
    });
    if (!ok) return { valid: false, error: `File type not supported (${file.type})` };
  }
  return { valid: true };
}
