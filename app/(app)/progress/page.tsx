'use client';
import { useApp } from '@/lib/context/AppContext';
import { showToast } from '@/components/Toast';
import { useState, useEffect, useRef } from 'react';
import { todayKey, todayNum } from '@/lib/utils';
import { getSupabase } from '@/lib/supabase';

interface ProgressUpload {
  id: string;
  date: string;
  day_number?: number | null;
  public_url: string;
  storage_path: string | null;
  caption?: string | null;
  week_key?: string | null;
  media_type?: string | null;
}

function weekKey(): string {
  const d = new Date();
  const day = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - day);
  const yr = new Date(d.getFullYear(), 0, 1);
  const wk = Math.ceil(((d.getTime() - yr.getTime()) / 86400000 + 1) / 7);
  return `${d.getFullYear()}-W${String(wk).padStart(2, '0')}`;
}

export default function ProgressPage() {
  const { S, currentUser } = useApp();
  const sb = getSupabase();
  const [uploads, setUploads] = useState<ProgressUpload[]>([]);
  const [fetching, setFetching] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  // Edit state
  const [editItem, setEditItem] = useState<ProgressUpload | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  // Delete state
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<ProgressUpload | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const thisWeek = weekKey();
  const dayN = S.startDate ? todayNum(S.startDate) : 1;

  async function load() {
    setFetching(true);
    if (!currentUser) {
      setUploads((S.progressUploads || []).map((u: {date:string;url:string;caption:string;weekKey:string;type:string}, i: number) => ({
        id: `local_${i}`, date: u.date, public_url: u.url, storage_path: null,
        caption: u.caption, week_key: u.weekKey, media_type: u.type,
      })));
      setFetching(false);
      return;
    }
    try {
      const { data, error } = await sb
        .from('progress_photos')
        .select('id,date,day_number,public_url,storage_path,caption,week_key,media_type')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setUploads((data as ProgressUpload[]) || []);
    } catch (err) {
      console.warn('load progress failed:', err);
      setUploads([]);
    }
    setFetching(false);
  }

  useEffect(() => { load(); }, [currentUser]); // eslint-disable-line

  function onFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) { showToast('File too large (max 200 MB)'); return; }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = ev => setPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  async function submitUpload() {
    if (!selectedFile) return;
    if (!currentUser) { showToast('Sign in to upload'); return; }
    setUploading(true);
    const timer = setTimeout(() => {
      setUploading(false);
      showToast('Upload timed out. Check your connection.');
    }, 60000);
    try {
      const isVideo = selectedFile.type.startsWith('video');
      const ext = selectedFile.name.split('.').pop() || 'jpg';
      const path = `${currentUser.id}/progress/${thisWeek}_${Date.now()}.${ext}`;
      const { error: uploadErr } = await sb.storage
        .from('user-uploads')
        .upload(path, selectedFile, { upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: { publicUrl } } = sb.storage.from('user-uploads').getPublicUrl(path);
      const { error: dbErr } = await sb.from('progress_photos').insert({
        user_id: currentUser.id,
        date: todayKey(),
        day_number: dayN,
        storage_path: path,
        public_url: publicUrl,
        caption: caption.trim() || null,
        week_key: thisWeek,
        media_type: isVideo ? 'video' : 'image',
        metadata: { week_key: thisWeek, bucket: 'user-uploads' },
      });
      if (dbErr) throw dbErr;
      clearTimeout(timer);
      setSelectedFile(null); setPreview(''); setCaption('');
      if (fileRef.current) fileRef.current.value = '';
      showToast('Check-in uploaded.');
      await load();
    } catch (e: unknown) {
      clearTimeout(timer);
      const msg = e instanceof Error ? e.message : 'check connection';
      showToast('Upload failed: ' + msg);
    } finally {
      setUploading(false);
    }
  }

  async function saveEditCaption() {
    if (!editItem || !currentUser) return;
    setEditSaving(true);
    try {
      const { error } = await sb
        .from('progress_photos')
        .update({ caption: editCaption.trim() || null })
        .eq('id', editItem.id)
        .eq('user_id', currentUser.id);
      if (error) throw error;
      setUploads(prev => prev.map(u => u.id === editItem.id ? { ...u, caption: editCaption.trim() || null } : u));
      setEditItem(null);
      showToast('Caption updated.');
    } catch (e) {
      console.error('edit caption failed:', e);
      showToast('Save failed — try again');
    }
    setEditSaving(false);
  }

  async function confirmDelete() {
    if (!confirmDeleteItem || !currentUser) return;
    setDeleting(true);
    try {
      // 1. Delete DB record
      const { error: dbErr } = await sb
        .from('progress_photos')
        .delete()
        .eq('id', confirmDeleteItem.id)
        .eq('user_id', currentUser.id);
      if (dbErr) throw dbErr;

      // 2. Delete storage object (best effort — don't block on failure)
      if (confirmDeleteItem.storage_path) {
        const buckets = ['user-uploads', 'progress-log-media', 'm66-progress'];
        for (const bucket of buckets) {
          const { error: stErr } = await sb.storage
            .from(bucket)
            .remove([confirmDeleteItem.storage_path]);
          if (!stErr) break; // success on first matching bucket
        }
      }

      // 3. Remove from UI
      setUploads(prev => prev.filter(u => u.id !== confirmDeleteItem.id));
      setConfirmDeleteItem(null);
      showToast('Deleted.');
    } catch (e) {
      console.error('delete failed:', e);
      showToast('Delete failed — try again');
    }
    setDeleting(false);
  }

  function cancel() {
    setSelectedFile(null); setPreview(''); setCaption('');
    if (fileRef.current) fileRef.current.value = '';
  }

  const alreadyUploaded = uploads.some(u => u.week_key === thisWeek);

  return (
    <div className="panel active" style={{ padding: 0 }}>
      <div style={{ padding: '20px 16px 0' }}>
        <div style={{ fontSize: '10px', fontWeight: 900, letterSpacing: '3px', color: 'var(--gold)', marginBottom: '4px' }}>FIELD ACADEMY</div>
        <h2 style={{ fontSize: '20px', marginBottom: '4px' }}>Progress Log</h2>
        <p className="text-muted" style={{ fontSize: '11px', lineHeight: 1.6, marginBottom: '20px' }}>
          One upload per week. Track the transformation.
        </p>

        {!selectedFile && (
          <div className="progress-upload-zone"
            onClick={() => !alreadyUploaded && fileRef.current?.click()}
            style={{ cursor: alreadyUploaded ? 'default' : 'pointer' }}>
            <div className="upload-icon">{alreadyUploaded ? '✅' : '📸'}</div>
            <div className="upload-title">
              {alreadyUploaded ? 'CHECK-IN SUBMITTED' : "ADD THIS WEEK'S CHECK-IN"}
            </div>
            <div className="upload-sub">
              {alreadyUploaded ? 'Next upload unlocks next week' : 'Photo or video · tap to upload'}
            </div>
            {alreadyUploaded && <span className="progress-locked-badge">🔒 UPLOAD UNLOCKS NEXT WEEK</span>}
          </div>
        )}

        <input ref={fileRef} type="file" accept="image/*,video/*" style={{ display: 'none' }} onChange={onFileSelect} />

        {selectedFile && (
          <div style={{ marginTop: '12px' }}>
            {preview && (
              selectedFile.type.startsWith('video')
                ? <video src={preview} controls playsInline style={{ width: '100%', borderRadius: '8px', marginBottom: '10px', maxHeight: '240px', objectFit: 'contain', background: 'var(--dark)' }} />
                : <img src={preview} alt="" style={{ width: '100%', borderRadius: '8px', marginBottom: '10px', maxHeight: '240px', objectFit: 'contain', background: 'var(--dark)' }} />
            )}
            <textarea value={caption} onChange={e => setCaption(e.target.value)}
              placeholder="Add a note — weight, feeling, milestone..." rows={2}
              style={{ width: '100%', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)', fontFamily: "'Inter',sans-serif", fontSize: '14px', padding: '10px 12px', resize: 'none' }} />
            <button className="btn-gold" style={{ width: '100%', marginTop: '8px', fontSize: '11px', padding: '12px' }}
              onClick={submitUpload} disabled={uploading}>
              {uploading ? 'UPLOADING…' : 'UPLOAD CHECK-IN'}
            </button>
            {!uploading && (
              <button onClick={cancel} style={{ width: '100%', marginTop: '6px', background: 'none', border: 'none', color: 'var(--muted)', fontSize: '10px', cursor: 'pointer', padding: '6px' }}>
                Cancel
              </button>
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '24px 0 12px' }}>
          <div style={{ fontSize: '10px', fontWeight: 900, letterSpacing: '2px', color: 'var(--muted)' }}>HISTORY</div>
          <div style={{ fontSize: '9px', color: 'var(--muted)' }}>{uploads.length} upload{uploads.length !== 1 ? 's' : ''}</div>
        </div>
      </div>

      <div style={{ padding: '0 16px 100px' }}>
        {fetching
          ? <p className="text-muted" style={{ textAlign: 'center', padding: '20px 0' }}>Loading…</p>
          : uploads.length === 0
            ? <div className="progress-empty">
                <div className="progress-empty-icon">📷</div>
                <div className="progress-empty-text">No uploads yet.<br />Start your visual log this week.</div>
              </div>
            : <div className="progress-gallery">
                {uploads.map(u => (
                  <div key={u.id} className="progress-card" style={{ position: 'relative' }}>
                    {/* Media */}
                    {u.media_type === 'video'
                      ? <video src={u.public_url} className="progress-card-video" playsInline />
                      : <img src={u.public_url} alt="" className="progress-card-media" />
                    }

                    {/* Action buttons — top-right corner */}
                    <div style={{ position: 'absolute', top: '6px', right: '6px', display: 'flex', gap: '4px' }}>
                      <button
                        onClick={() => { setEditItem(u); setEditCaption(u.caption || ''); }}
                        title="Edit caption"
                        style={{
                          width: '28px', height: '28px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                          background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: '13px',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>✏</button>
                      <button
                        onClick={() => setConfirmDeleteItem(u)}
                        title="Delete"
                        style={{
                          width: '28px', height: '28px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                          background: 'rgba(0,0,0,0.65)', color: '#ff6060', fontSize: '14px',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>✕</button>
                    </div>

                    {/* Open in new tab */}
                    <a
                      href={u.public_url} target="_blank" rel="noopener noreferrer"
                      title="View full size"
                      style={{
                        position: 'absolute', bottom: '44px', right: '6px',
                        width: '28px', height: '28px', borderRadius: '6px',
                        background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: '12px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        textDecoration: 'none',
                      }}>↗</a>

                    <div className="progress-card-body">
                      {u.week_key && <div className="progress-card-week">{u.week_key}</div>}
                      <div className="progress-card-date">{u.date}{u.day_number ? ` · Day ${u.day_number}` : ''}</div>
                      {u.caption && <div className="progress-card-caption">{u.caption}</div>}
                    </div>
                  </div>
                ))}
              </div>
        }
      </div>

      {/* ── Edit Caption Modal ── */}
      {editItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'flex-end' }}
          onClick={() => setEditItem(null)}>
          <div style={{ width: '100%', background: '#111', borderRadius: '16px 16px 0 0', padding: '24px 20px', paddingBottom: 'calc(env(safe-area-inset-bottom,0px) + 24px)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: '14px', color: 'var(--gold)' }}>Edit Caption</h3>
            <textarea
              value={editCaption}
              onChange={e => setEditCaption(e.target.value)}
              placeholder="Add a note — weight, feeling, milestone..."
              rows={3}
              style={{ width: '100%', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)', fontFamily: "'Inter',sans-serif", fontSize: '14px', padding: '10px 12px', resize: 'none' }}
            />
            <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => setEditItem(null)}>CANCEL</button>
              <button className="btn-gold" style={{ flex: 2, opacity: editSaving ? 0.6 : 1 }}
                onClick={saveEditCaption} disabled={editSaving}>
                {editSaving ? 'SAVING…' : 'SAVE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {confirmDeleteItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
          onClick={() => !deleting && setConfirmDeleteItem(null)}>
          <div style={{ background: '#111', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px 20px', width: '100%', maxWidth: '320px' }}
            onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: '22px', textAlign: 'center', marginBottom: '10px' }}>🗑</div>
            <h3 style={{ textAlign: 'center', marginBottom: '8px' }}>Delete Upload?</h3>
            <p style={{ fontSize: '12px', color: 'var(--muted)', textAlign: 'center', lineHeight: 1.6, marginBottom: '20px' }}>
              This removes the photo from your progress log and deletes the file permanently.
              {confirmDeleteItem.week_key && <><br /><strong style={{ color: 'var(--text)' }}>{confirmDeleteItem.week_key}</strong></>}
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => setConfirmDeleteItem(null)} disabled={deleting}>
                CANCEL
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                style={{ flex: 1, padding: '10px', borderRadius: '8px', border: 'none', background: '#7f1d1d', color: '#fca5a5', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: deleting ? 0.6 : 1 }}>
                {deleting ? 'DELETING…' : 'DELETE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
