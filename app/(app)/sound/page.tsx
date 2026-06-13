'use client';
import { useApp } from '@/lib/context/AppContext';
import { showToast } from '@/components/Toast';
import { useState, useEffect, useCallback } from 'react';
import { getSupabase } from '@/lib/supabase';

const MOOD_PLAYLISTS = [
  { key: 'focus',       label: 'Focus',       icon: '🎯', description: 'Deep work. Lock in.' },
  { key: 'discipline',  label: 'Discipline',  icon: '⚡', description: 'Grind mode. No excuses.' },
  { key: 'motivation',  label: 'Motivation',  icon: '🔥', description: 'Rise. Refuse to quit.' },
  { key: 'workout',     label: 'Workout',     icon: '💪', description: 'Push your limits.' },
  { key: 'reflection',  label: 'Reflection',  icon: '🌙', description: 'Slow down. Observe.' },
  { key: 'creativity',  label: 'Creativity',  icon: '✦',  description: 'Build. Imagine. Create.' },
  { key: 'calm',        label: 'Calm',        icon: '🌊', description: 'Still water. Clear mind.' },
  { key: 'leadership',  label: 'Leadership',  icon: '👑', description: 'Command the room.' },
] as const;

type MoodKey = typeof MOOD_PLAYLISTS[number]['key'];

interface PlaylistRecord {
  id?: string;
  mood: MoodKey;
  spotify_url: string;
  spotify_id: string | null;
  name?: string;
}

function extractSpotifyId(url: string): string | null {
  const m = url.match(/spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
  return m ? m[1] : null;
}

export default function SoundPage() {
  const { S, setS, persist } = useApp();
  const [active, setActive] = useState<MoodKey>('focus');
  const [urlInput, setUrlInput] = useState('');
  const [configuring, setConfiguring] = useState(false);
  const [saved, setSaved] = useState<Record<MoodKey, PlaylistRecord | null>>({} as Record<MoodKey, PlaylistRecord | null>);
  const [loadingDb, setLoadingDb] = useState(true);

  const supabase = getSupabase();

  const loadPlaylists = useCallback(async () => {
    setLoadingDb(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoadingDb(false); return; }
    const { data } = await supabase
      .from('playlists')
      .select('id, mood, spotify_url, spotify_id, name')
      .eq('user_id', user.id)
      .eq('is_mood_playlist', true);

    const map: Record<string, PlaylistRecord | null> = {};
    MOOD_PLAYLISTS.forEach(p => { map[p.key] = null; });
    (data || []).forEach((r: PlaylistRecord) => { if (r.mood) map[r.mood] = r; });
    setSaved(map as Record<MoodKey, PlaylistRecord | null>);
    setLoadingDb(false);
  }, [supabase]);

  useEffect(() => { loadPlaylists(); }, [loadPlaylists]);

  const currentMood = MOOD_PLAYLISTS.find(p => p.key === active)!;
  const playlist = saved[active];
  const hasUrl = !!playlist?.spotify_url;
  const embedId = playlist?.spotify_id || extractSpotifyId(playlist?.spotify_url || '');

  async function savePlaylistUrl() {
    const url = urlInput.trim();
    if (!url) { showToast('Paste a Spotify link first'); return; }
    const id = extractSpotifyId(url);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const payload = {
      user_id: user.id,
      mood: active,
      spotify_url: url,
      spotify_id: id,
      is_mood_playlist: true,
      name: `${currentMood.label} Playlist`,
      playlist_type: 'spotify',
    };

    if (playlist?.id) {
      await supabase.from('playlists').update({ spotify_url: url, spotify_id: id }).eq('id', playlist.id);
    } else {
      await supabase.from('playlists').insert(payload);
    }

    // Also persist to local state for quick rendering
    setS(prev => ({
      ...prev,
      spotifyPlaylists: {
        ...prev.spotifyPlaylists,
        [active]: { url, id: id || url },
      },
    }));
    persist();
    setUrlInput('');
    setConfiguring(false);
    showToast(`${currentMood.label} playlist locked in.`);
    loadPlaylists();
  }

  function openInSpotify() {
    if (playlist?.spotify_url) window.open(playlist.spotify_url, '_blank');
  }

  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      <div className="law-source" style={{ marginBottom: '4px' }}>FIELD FREQUENCY</div>
      <h2 style={{ fontSize: '20px', marginBottom: '6px' }}>Soundtrack</h2>
      <p className="text-muted" style={{ fontSize: '11px', lineHeight: 1.7, marginBottom: '20px' }}>
        Mood-matched Spotify playlists. Set once, play forever.
      </p>

      {/* Mood grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '20px' }}>
        {MOOD_PLAYLISTS.map(p => {
          const hasSaved = !!saved[p.key]?.spotify_url;
          return (
            <button
              key={p.key}
              onClick={() => { setActive(p.key); setConfiguring(false); setUrlInput(''); }}
              style={{
                padding: '10px 6px',
                borderRadius: '10px',
                border: active === p.key ? '2px solid var(--gold)' : '1px solid var(--border)',
                background: active === p.key ? 'rgba(196,160,66,0.12)' : 'var(--card)',
                cursor: 'pointer',
                textAlign: 'center',
                position: 'relative',
              }}
            >
              <div style={{ fontSize: '18px', marginBottom: '2px' }}>{p.icon}</div>
              <div style={{ fontSize: '9px', fontWeight: 700, color: active === p.key ? 'var(--gold)' : 'var(--text)', letterSpacing: '0.3px' }}>
                {p.label.toUpperCase()}
              </div>
              {hasSaved && (
                <div style={{
                  position: 'absolute', top: '4px', right: '4px',
                  width: '6px', height: '6px', borderRadius: '50%', background: '#1DB954',
                }} />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected mood info */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <span style={{ fontSize: '20px' }}>{currentMood.icon}</span>
          <span style={{ fontSize: '14px', fontWeight: 700 }}>{currentMood.label}</span>
        </div>
        <p style={{ fontSize: '11px', color: 'var(--muted)', margin: 0 }}>{currentMood.description}</p>
      </div>

      {/* Spotify embed */}
      {hasUrl && !configuring && embedId && (
        <div style={{ borderRadius: '12px', overflow: 'hidden', marginBottom: '14px' }}>
          <iframe
            src={`https://open.spotify.com/embed/playlist/${embedId}?utm_source=generator&theme=0`}
            width="100%" height="352" frameBorder="0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            style={{ background: '#121212' }}
          />
        </div>
      )}

      {/* Configure state */}
      {(!hasUrl || configuring) && (
        <div>
          <div style={{
            background: 'var(--card)', border: '1px dashed var(--border)',
            borderRadius: '12px', padding: '24px 18px', textAlign: 'center', marginBottom: '14px',
          }}>
            <div style={{ fontSize: '26px', marginBottom: '8px' }}>🎧</div>
            <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '6px' }}>
              {currentMood.icon} {currentMood.label} Playlist
            </div>
            <p className="text-muted" style={{ fontSize: '11px', lineHeight: 1.7, marginBottom: 0 }}>
              Spotify → playlist → Share → Copy link → paste below.
            </p>
          </div>
          <label>Spotify Playlist URL</label>
          <input
            type="text"
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            placeholder={`Paste Spotify link for ${currentMood.label}...`}
            style={{ marginBottom: '12px' }}
          />
          <button className="btn-gold" style={{ width: '100%' }} onClick={savePlaylistUrl}>
            LOCK IN {currentMood.label.toUpperCase()}
          </button>
          {configuring && (
            <button className="btn-outline" style={{ width: '100%', marginTop: '8px' }} onClick={() => setConfiguring(false)}>
              CANCEL
            </button>
          )}
        </div>
      )}

      {/* Controls */}
      {hasUrl && !configuring && (
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn-outline" style={{ flex: 1, fontSize: '9px', padding: '8px' }} onClick={() => setConfiguring(true)}>
            CHANGE
          </button>
          <button
            onClick={openInSpotify}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              background: '#1DB954', color: '#000', border: 'none', borderRadius: '6px', padding: '8px',
              fontSize: '9px', fontWeight: 800, letterSpacing: '1.5px', cursor: 'pointer',
            }}
          >
            <svg viewBox="0 0 24 24" fill="#000" width="13" height="13"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
            OPEN SPOTIFY
          </button>
        </div>
      )}
    </div>
  );
}
