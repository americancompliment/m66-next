'use client';
import { useState, useEffect, useCallback } from 'react';
import { getSupabase } from '@/lib/supabase';

interface Props {
  context: 'morning' | 'night' | 'train' | 'focus' | 'workout';
  label: string;
}

type EmbedType = 'playlist' | 'album' | 'track' | 'show' | 'episode';

function extractSpotifyInfo(url: string): { id: string; type: EmbedType } | null {
  const patterns: Array<[RegExp, EmbedType]> = [
    [/spotify\.com\/playlist\/([a-zA-Z0-9]+)/, 'playlist'],
    [/spotify\.com\/album\/([a-zA-Z0-9]+)/,    'album'],
    [/spotify\.com\/track\/([a-zA-Z0-9]+)/,    'track'],
    [/spotify\.com\/show\/([a-zA-Z0-9]+)/,     'show'],
    [/spotify\.com\/episode\/([a-zA-Z0-9]+)/,  'episode'],
    [/spotify:playlist:([a-zA-Z0-9]+)/,        'playlist'],
    [/spotify:album:([a-zA-Z0-9]+)/,           'album'],
    [/spotify:track:([a-zA-Z0-9]+)/,           'track'],
  ];
  for (const [re, type] of patterns) {
    const m = url.match(re);
    if (m) return { id: m[1], type };
  }
  return null;
}

const CONTEXT_META: Record<string, { icon: string; tagline: string }> = {
  morning: { icon: '☀',  tagline: 'Rise playlist. Set the frequency.' },
  night:   { icon: '🌙', tagline: 'Wind down. Recover. Sleep sharp.' },
  train:   { icon: '💪', tagline: 'Field training soundtrack.' },
  focus:   { icon: '🎯', tagline: 'Deep work mode.' },
  workout: { icon: '⚡', tagline: 'Max effort. No excuses.' },
};

export default function SpotifyWidget({ context, label }: Props) {
  const [urlInput, setUrlInput]   = useState('');
  const [savedUrl, setSavedUrl]   = useState<string | null>(null);
  const [savedId, setSavedId]     = useState<string | null>(null);
  const [embedType, setEmbedType] = useState<EmbedType>('playlist');
  const [configuring, setConfiguring] = useState(false);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const supabase = getSupabase();
  const meta = CONTEXT_META[context] ?? CONTEXT_META.morning;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const { data, error: dbErr } = await supabase
        .from('daily_playlists')
        .select('spotify_url, spotify_id, metadata')
        .eq('user_id', user.id)
        .eq('context', context)
        .maybeSingle();
      if (dbErr) console.warn('SpotifyWidget load error:', dbErr);
      if (data?.spotify_url) {
        setSavedUrl(data.spotify_url);
        // Prefer stored type from metadata, fall back to URL extraction
        const storedType = (data.metadata as Record<string, string> | null)?.spotify_type as EmbedType | undefined;
        const info = extractSpotifyInfo(data.spotify_url);
        const resolvedType = storedType ?? info?.type ?? 'playlist';
        const resolvedId   = data.spotify_id ?? info?.id ?? null;
        setSavedId(resolvedId);
        setEmbedType(resolvedType);
      }
    } catch (e) {
      console.warn('SpotifyWidget load failed:', e);
    }
    setLoading(false);
  }, [supabase, context]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    const trimmed = urlInput.trim();
    if (!trimmed) { setError('Paste a Spotify link first'); return; }
    if (!trimmed.includes('spotify')) { setError('Must be a Spotify URL'); return; }
    const info = extractSpotifyInfo(trimmed);
    if (!info) { setError('Could not extract ID — tap Share → Copy Link in Spotify'); return; }

    setSaving(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setError('Not signed in'); setSaving(false); return; }

      const { error: upsertErr } = await supabase.from('daily_playlists').upsert({
        user_id:     user.id,
        context,
        spotify_url: trimmed,
        spotify_id:  info.id,
        name:        `${label} Playlist`,
        is_active:   true,
        updated_at:  new Date().toISOString(),
        metadata:    { spotify_type: info.type },
      }, { onConflict: 'user_id,context' });

      if (upsertErr) {
        console.error('SpotifyWidget save error:', upsertErr);
        setError(`Save failed: ${upsertErr.message}`);
        setSaving(false);
        return;
      }

      setSavedUrl(trimmed);
      setSavedId(info.id);
      setEmbedType(info.type);
      setUrlInput('');
      setConfiguring(false);
    } catch (e: unknown) {
      setError(`Error: ${e instanceof Error ? e.message : 'Unknown error'}`);
    }
    setSaving(false);
  }

  async function recordPlay() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from('daily_playlists')
        .update({ last_played_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .eq('context', context);
    } catch {}
  }

  if (loading) return null;

  const embedSrc = savedId
    ? `https://open.spotify.com/embed/${embedType}/${savedId}?utm_source=generator&theme=0`
    : null;

  return (
    <div style={{ marginTop: '20px', paddingBottom: '4px' }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '16px' }}>{meta.icon}</span>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px' }}>
              {label.toUpperCase()} PLAYLIST
            </div>
            <div style={{ fontSize: '10px', color: 'var(--muted)' }}>{meta.tagline}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {savedUrl && !configuring && (
            <>
              <button
                onClick={() => window.open(savedUrl, '_blank')}
                style={{
                  display: 'flex', alignItems: 'center', gap: '4px',
                  background: '#1DB954', color: '#000', border: 'none',
                  borderRadius: '6px', padding: '4px 8px',
                  fontSize: '9px', fontWeight: 800, letterSpacing: '0.5px', cursor: 'pointer',
                }}
              >
                <svg viewBox="0 0 24 24" fill="#000" width="10" height="10">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                </svg>
                SPOTIFY
              </button>
              <button
                onClick={() => { setUrlInput(savedUrl); setConfiguring(true); setError(null); }}
                style={{ fontSize: '9px', padding: '4px 10px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--muted)', cursor: 'pointer' }}
              >
                CHANGE
              </button>
            </>
          )}
        </div>
      </div>

      {/* Full embed player — 352px shows complete tracklist */}
      {savedUrl && embedSrc && !configuring && (
        <div style={{ borderRadius: '10px', overflow: 'hidden' }} onClick={recordPlay}>
          <iframe
            src={embedSrc}
            width="100%"
            height="352"
            frameBorder="0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            style={{ background: '#121212', display: 'block' }}
            title={`${label} Playlist`}
          />
        </div>
      )}

      {/* Configure / empty state */}
      {(!savedUrl || configuring) && (
        <div style={{ background: 'var(--card)', border: '1px dashed var(--border)', borderRadius: '10px', padding: '16px' }}>
          <div style={{ textAlign: 'center', marginBottom: '12px' }}>
            <div style={{ fontSize: '22px', marginBottom: '4px' }}>🎧</div>
            <div style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1.5 }}>
              Spotify → playlist → ⋯ → Share → Copy link
            </div>
          </div>
          <input
            type="text"
            value={urlInput}
            onChange={e => { setUrlInput(e.target.value); setError(null); }}
            onKeyDown={e => e.key === 'Enter' && save()}
            placeholder={`Paste ${label} Spotify link...`}
            style={{ marginBottom: error ? '6px' : '10px', fontSize: '12px' }}
          />
          {error && (
            <div style={{ fontSize: '11px', color: '#ff6060', marginBottom: '10px', padding: '6px 10px', background: 'rgba(255,60,60,0.08)', borderRadius: '6px' }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', gap: '8px' }}>
            {configuring && (
              <button
                className="btn-outline"
                style={{ flex: 1, fontSize: '10px', padding: '8px' }}
                onClick={() => { setConfiguring(false); setError(null); }}
              >
                CANCEL
              </button>
            )}
            <button
              className="btn-gold"
              style={{ flex: 1, fontSize: '10px', padding: '8px', opacity: saving ? 0.6 : 1 }}
              onClick={save}
              disabled={saving}
            >
              {saving ? 'SAVING...' : 'LOCK IN'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
