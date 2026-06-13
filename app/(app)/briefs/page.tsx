'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { getSupabase } from '@/lib/supabase';
import { uploadFile, getBriefMediaBucket, validateFile, BUCKETS } from '@/lib/upload';

// ─── Constants ────────────────────────────────────────────────────────────────
const TOPICS = [
  'Journal','Hot Topic','Music','TV','Movies','Eats','Drinks',
  'Events','Quotes','Sports','Politics','Business','Books','Relationships','Etc.',
];

const CATEGORIES = [
  'YouTube','Instagram','TikTok','Book','Life','LinkedIn','TV',
  'Film','Radio','Audible','Pinterest','Etsy','Google','Spotify','Apple Music',
];

// ─── Types ────────────────────────────────────────────────────────────────────
interface Take {
  id?: string;
  take_type: 'text' | 'audio' | 'video';
  content?: string;
  file_url?: string;
  is_primary?: boolean;
}

interface Brief {
  id: string;
  title: string;
  content: string | null;
  topic: string;
  category: string | null;
  youtube_url: string | null;
  youtube_embed_url: string | null;
  youtube_thumbnail: string | null;
  youtube_video_id: string | null;
  take_text: string | null;
  take_type: string;
  is_pinned: boolean;
  created_at: string;
  brief_takes?: Take[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) { const m = url.match(p); if (m) return m[1]; }
  return null;
}
function buildEmbed(id: string) { return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1`; }
function buildThumb(id: string) { return `https://img.youtube.com/vi/${id}/hqdefault.jpg`; }

function extractSpotifyId(url: string) {
  const m = url.match(/spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
  return m ? m[1] : null;
}

// ─── Spotify mini-embed ───────────────────────────────────────────────────────
function SpotifyMini({ url }: { url: string }) {
  const id = extractSpotifyId(url);
  if (!id) return null;
  return (
    <div style={{ borderRadius: '10px', overflow: 'hidden', marginTop: '8px' }}>
      <iframe
        src={`https://open.spotify.com/embed/playlist/${id}?utm_source=generator&theme=0`}
        width="100%" height="152" frameBorder="0"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy" style={{ background: '#121212' }}
      />
    </div>
  );
}

// ─── Audio Recorder ───────────────────────────────────────────────────────────
function AudioRecorder({ onFile }: { onFile: (f: File) => void }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function startRec() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    chunksRef.current = [];
    mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      onFile(new File([blob], `take_${Date.now()}.webm`, { type: 'audio/webm' }));
      stream.getTracks().forEach(t => t.stop());
    };
    mr.start();
    mediaRef.current = mr;
    setRecording(true);
    setSeconds(0);
    timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
  }

  function stopRec() {
    mediaRef.current?.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    setRecording(false);
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      {!recording ? (
        <button onClick={startRec} style={recBtn('#C4A042')}>🎙 Record</button>
      ) : (
        <button onClick={stopRec} style={recBtn('#ff4444')}>⏹ Stop {fmt(seconds)}</button>
      )}
    </div>
  );
}
function recBtn(color: string) {
  return { padding: '8px 16px', borderRadius: '8px', background: `${color}22`, border: `1px solid ${color}`, color, cursor: 'pointer', fontSize: '12px', fontWeight: 700 } as React.CSSProperties;
}

// ─── Video Recorder ───────────────────────────────────────────────────────────
function VideoRecorder({ onFile }: { onFile: (f: File) => void }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [secs, setSecs] = useState(0);

  async function startRec() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play(); }
    const mr = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9,opus' });
    chunksRef.current = [];
    mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      setPreview(url);
      onFile(new File([blob], `take_${Date.now()}.webm`, { type: 'video/webm' }));
      stream.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
    mr.start();
    mediaRef.current = mr;
    setRecording(true);
    setSecs(0);
    timerRef.current = setInterval(() => setSecs(s => s + 1), 1000);
  }

  function stopRec() {
    mediaRef.current?.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    setRecording(false);
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div>
      {(recording || preview) && (
        <div style={{ borderRadius: '8px', overflow: 'hidden', marginBottom: '8px', background: '#000', aspectRatio: '16/9' }}>
          {recording && <video ref={videoRef} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          {!recording && preview && <video src={preview} controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </div>
      )}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        {!recording ? (
          <button onClick={startRec} style={recBtn('#C4A042')}>📹 Record Video</button>
        ) : (
          <button onClick={stopRec} style={recBtn('#ff4444')}>⏹ Stop {fmt(secs)}</button>
        )}
        {preview && !recording && <span style={{ fontSize: '10px', color: 'var(--gold)' }}>✓ Recorded</span>}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function BriefsPage() {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Filter state
  const [filterTopic, setFilterTopic] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterTakeType, setFilterTakeType] = useState<'All'|'text'|'audio'|'video'>('All');
  const [filterDate, setFilterDate] = useState<'all'|'today'|'week'|'month'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [takeMode, setTakeMode] = useState<'text' | 'audio' | 'video'>('text');
  const [saving, setSaving] = useState(false);
  const [uploadingTake, setUploadingTake] = useState(false);
  const [form, setForm] = useState({
    title: '', content: '', topic: 'Journal', category: 'YouTube',
    youtube_url: '', take_text: '',
  });
  const [ytPreview, setYtPreview] = useState<string | null>(null);
  const [pendingTakeFile, setPendingTakeFile] = useState<File | null>(null);
  const [pendingTakeUrl, setPendingTakeUrl] = useState<string | null>(null);

  const supabase = getSupabase();

  // ─ Load briefs with Supabase-side filters ────────────────────────────────────
  const loadBriefs = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    let query = supabase
      .from('briefs')
      .select('*, brief_takes(*)')
      .eq('user_id', user.id);

    // Topic filter
    if (filterTopic !== 'All') query = query.eq('topic', filterTopic);
    // Category filter
    if (filterCategory !== 'All') query = query.eq('category', filterCategory);
    // Take type filter
    if (filterTakeType !== 'All') query = query.eq('take_type', filterTakeType);
    // Date range filter
    if (filterDate !== 'all') {
      const now = new Date();
      let since: string;
      if (filterDate === 'today') {
        since = now.toISOString().split('T')[0] + 'T00:00:00Z';
      } else if (filterDate === 'week') {
        const d = new Date(now); d.setDate(d.getDate() - 7);
        since = d.toISOString();
      } else {
        const d = new Date(now); d.setMonth(d.getMonth() - 1);
        since = d.toISOString();
      }
      query = query.gte('created_at', since);
    }

    query = query
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    const { data } = await query;
    setBriefs(data || []);
    setLoading(false);
  }, [supabase, filterTopic, filterCategory, filterTakeType, filterDate]);

  useEffect(() => { loadBriefs(); }, [loadBriefs]);

  // ─ YouTube preview ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!form.youtube_url.trim()) { setYtPreview(null); return; }
    const id = extractYouTubeId(form.youtube_url);
    setYtPreview(id ? buildThumb(id) : null);
  }, [form.youtube_url]);

  // ─ Upload take file (via shared utility — public buckets, media_files tracking) ─
  async function uploadTakeFile(file: File, briefId: string, userId: string): Promise<string | null> {
    const validation = validateFile(file, { maxMB: 500, allowedTypes: ['audio/*', 'video/*'] });
    if (!validation.valid) { console.error('[uploadTakeFile]', validation.error); return null; }
    const bucket = getBriefMediaBucket(file);
    const result = await uploadFile({
      file,
      bucket,
      userId,
      folder: `brief-takes/${briefId}`,
      context: 'brief_take',
      contextId: briefId,
      onProgress: pct => console.log(`[uploadTakeFile] ${pct}%`),
    });
    if (result.error) {
      console.error('[uploadTakeFile] failed:', result.error);
      return null;
    }
    return result.url;
  }

  // ─ Save brief ────────────────────────────────────────────────────────────────
  async function saveBrief() {
    if (!form.title.trim()) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }

    const ytId = form.youtube_url ? extractYouTubeId(form.youtube_url) : null;
    const hasTake = form.take_text.trim() || pendingTakeFile;
    const takeType = pendingTakeFile
      ? (pendingTakeFile.type.startsWith('audio') ? 'audio' : 'video')
      : form.take_text.trim() ? 'text' : 'none';

    const { data: briefData, error: briefErr } = await supabase.from('briefs').insert({
      user_id: user.id,
      title: form.title.trim(),
      content: form.content.trim() || null,
      topic: form.topic,
      category: form.category,
      youtube_url: form.youtube_url.trim() || null,
      youtube_video_id: ytId,
      youtube_embed_url: ytId ? buildEmbed(ytId) : null,
      youtube_thumbnail: ytId ? buildThumb(ytId) : null,
      take_text: form.take_text.trim() || null,
      take_type: takeType,
    }).select().single();

    if (briefErr || !briefData) { setSaving(false); return; }

    if (hasTake) {
      setUploadingTake(true);
      let fileUrl: string | null = null;
      if (pendingTakeFile) fileUrl = await uploadTakeFile(pendingTakeFile, briefData.id, user.id);
      await supabase.from('brief_takes').insert({
        brief_id: briefData.id,
        user_id: user.id,
        take_type: takeType === 'none' ? 'text' : takeType,
        content: form.take_text.trim() || null,
        file_url: fileUrl,
        mime_type: pendingTakeFile?.type || null,
        is_primary: true,
      });
      setUploadingTake(false);
    }

    setForm({ title: '', content: '', topic: 'Journal', category: 'YouTube', youtube_url: '', take_text: '' });
    setPendingTakeFile(null);
    setPendingTakeUrl(null);
    setCreating(false);
    loadBriefs();
    setSaving(false);
  }

  async function togglePin(brief: Brief) {
    await supabase.from('briefs').update({ is_pinned: !brief.is_pinned }).eq('id', brief.id);
    loadBriefs();
  }

  async function deleteBrief(id: string) {
    if (!confirm('Delete this brief?')) return;
    await supabase.from('briefs').delete().eq('id', id);
    loadBriefs();
  }

  // Client-side search (fast, on already-fetched results)
  const filtered = searchQuery
    ? briefs.filter(b => {
        const q = searchQuery.toLowerCase();
        return b.title.toLowerCase().includes(q) || (b.content || '').toLowerCase().includes(q);
      })
    : briefs;

  const activeFilterCount = [
    filterTopic !== 'All', filterCategory !== 'All',
    filterTakeType !== 'All', filterDate !== 'all',
  ].filter(Boolean).length;

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      {/* Header */}
      <div style={{ marginBottom: '14px' }}>
        <div className="law-source" style={{ marginBottom: '4px' }}>FIELD INTELLIGENCE</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Briefs</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setShowFilters(f => !f)}
              style={{
                fontSize: '11px', padding: '6px 12px', borderRadius: '20px', cursor: 'pointer',
                background: showFilters || activeFilterCount > 0 ? 'rgba(196,160,66,0.2)' : 'transparent',
                border: `1px solid ${showFilters || activeFilterCount > 0 ? 'var(--gold)' : 'var(--border)'}`,
                color: showFilters || activeFilterCount > 0 ? 'var(--gold)' : 'var(--muted)',
              }}
            >
              ⚡ Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      {/* Search */}
      <input
        type="text" placeholder="Search briefs..."
        value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
        style={{ marginBottom: '10px', fontSize: '13px', padding: '8px 12px' }}
      />

      {/* ── Expanded filter panel ── */}
      {showFilters && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px', marginBottom: '14px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1px', marginBottom: '10px' }}>FILTER BRIEFS</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
            {/* Topic */}
            <div>
              <div style={labelSt}>Topic</div>
              <select value={filterTopic} onChange={e => setFilterTopic(e.target.value)} style={selSt}>
                <option value="All">All Topics</option>
                {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            {/* Source/Category */}
            <div>
              <div style={labelSt}>Source</div>
              <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={selSt}>
                <option value="All">All Sources</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {/* Take type */}
            <div>
              <div style={labelSt}>Take Type</div>
              <select value={filterTakeType} onChange={e => setFilterTakeType(e.target.value as typeof filterTakeType)} style={selSt}>
                <option value="All">All Takes</option>
                <option value="text">✏ Text</option>
                <option value="audio">🎙 Audio</option>
                <option value="video">📹 Video</option>
              </select>
            </div>
            {/* Date */}
            <div>
              <div style={labelSt}>Date</div>
              <select value={filterDate} onChange={e => setFilterDate(e.target.value as typeof filterDate)} style={selSt}>
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
              </select>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <button
              onClick={() => { setFilterTopic('All'); setFilterCategory('All'); setFilterTakeType('All'); setFilterDate('all'); }}
              style={{ marginTop: '10px', fontSize: '10px', color: '#ff6060', background: 'transparent', border: '1px solid rgba(255,60,60,0.3)', borderRadius: '6px', padding: '5px 12px', cursor: 'pointer' }}
            >
              Clear All Filters
            </button>
          )}
        </div>
      )}

      {/* Create button */}
      {!creating && (
        <button className="btn-gold" style={{ width: '100%', marginBottom: '20px' }} onClick={() => setCreating(true)}>
          + NEW BRIEF
        </button>
      )}

      {/* ─── CREATE FORM ────────────────────────────────────────────── */}
      {creating && (
        <div className="card" style={{ marginBottom: '20px', border: '1px solid rgba(196,160,66,0.4)' }}>
          <h3 style={{ marginBottom: '16px', color: 'var(--gold)' }}>New Brief</h3>

          <FormLabel>Title *</FormLabel>
          <input type="text" placeholder="Brief title..." value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))} style={{ marginBottom: '12px' }} />

          <FormLabel>Topic *</FormLabel>
          <select value={form.topic} onChange={e => setForm(f => ({ ...f, topic: e.target.value }))}
            style={{ ...selSt, width: '100%', marginBottom: '12px', padding: '10px 12px' }}>
            {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <FormLabel>Source / Category *</FormLabel>
          <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            style={{ ...selSt, width: '100%', marginBottom: '12px', padding: '10px 12px' }}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <FormLabel>Notes</FormLabel>
          <textarea placeholder="Write your brief..." value={form.content}
            onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
            rows={3} style={{ marginBottom: '12px', resize: 'vertical' }} />

          <FormLabel>YouTube Link (optional)</FormLabel>
          <input type="url" placeholder="https://youtube.com/watch?v=..." value={form.youtube_url}
            onChange={e => setForm(f => ({ ...f, youtube_url: e.target.value }))}
            style={{ marginBottom: ytPreview ? '8px' : '14px' }} />

          {ytPreview && (
            <div style={{ marginBottom: '14px', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
              <img src={ytPreview} alt="preview" style={{ width: '100%', display: 'block', opacity: 0.85 }} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)' }}>
                <div style={{ width: '44px', height: '44px', background: 'rgba(255,0,0,0.9)', borderRadius: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ color: '#fff', fontSize: '18px', marginLeft: '3px' }}>▶</span>
                </div>
              </div>
            </div>
          )}

          {/* MY TAKE */}
          <div style={{ marginTop: '4px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--gold)' }}>MY TAKE</div>
                <div style={{ fontSize: '10px', color: 'var(--muted)' }}>Text, voice, or video</div>
              </div>
              <div style={{ display: 'flex', gap: '4px' }}>
                {(['text','audio','video'] as const).map(m => (
                  <button key={m} onClick={() => setTakeMode(m)} style={{
                    padding: '4px 10px', borderRadius: '6px', fontSize: '10px', fontWeight: 700, cursor: 'pointer',
                    background: takeMode === m ? 'rgba(196,160,66,0.2)' : 'transparent',
                    border: `1px solid ${takeMode === m ? 'var(--gold)' : 'var(--border)'}`,
                    color: takeMode === m ? 'var(--gold)' : 'var(--muted)',
                  }}>
                    {m === 'text' ? '✏' : m === 'audio' ? '🎙' : '📹'} {m[0].toUpperCase()+m.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {takeMode === 'text' && (
              <textarea placeholder="What's your take? Be direct." value={form.take_text}
                onChange={e => setForm(f => ({ ...f, take_text: e.target.value }))}
                rows={4} style={{ resize: 'vertical' }} />
            )}
            {takeMode === 'audio' && (
              <div>
                <AudioRecorder onFile={f => { setPendingTakeFile(f); setPendingTakeUrl(URL.createObjectURL(f)); }} />
                {pendingTakeUrl && pendingTakeFile?.type.startsWith('audio') && (
                  <audio src={pendingTakeUrl} controls style={{ width: '100%', marginTop: '8px', borderRadius: '8px' }} />
                )}
                <div style={{ marginTop: '8px' }}>
                  <div style={{ fontSize: '10px', color: 'var(--muted)', marginBottom: '4px' }}>Or upload audio</div>
                  <input type="file" accept="audio/*" onChange={e => { const f = e.target.files?.[0]; if (f) { setPendingTakeFile(f); setPendingTakeUrl(URL.createObjectURL(f)); }}} />
                </div>
              </div>
            )}
            {takeMode === 'video' && (
              <div>
                <VideoRecorder onFile={f => { setPendingTakeFile(f); setPendingTakeUrl(URL.createObjectURL(f)); }} />
                <div style={{ marginTop: '8px' }}>
                  <div style={{ fontSize: '10px', color: 'var(--muted)', marginBottom: '4px' }}>Or upload video</div>
                  <input type="file" accept="video/*" onChange={e => { const f = e.target.files?.[0]; if (f) { setPendingTakeFile(f); setPendingTakeUrl(URL.createObjectURL(f)); }}} />
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
            <button className="btn-outline" style={{ flex: 1 }} onClick={() => { setCreating(false); setForm({ title:'',content:'',topic:'Journal',category:'YouTube',youtube_url:'',take_text:'' }); setPendingTakeFile(null); setPendingTakeUrl(null); }}>
              CANCEL
            </button>
            <button className="btn-gold" style={{ flex: 1 }} onClick={saveBrief} disabled={saving || !form.title.trim()}>
              {saving ? (uploadingTake ? 'UPLOADING...' : 'SAVING...') : 'SAVE BRIEF'}
            </button>
          </div>
        </div>
      )}

      {/* Results count */}
      {!loading && (
        <div style={{ fontSize: '10px', color: 'var(--muted)', marginBottom: '10px' }}>
          {filtered.length} brief{filtered.length !== 1 ? 's' : ''}{activeFilterCount > 0 ? ' (filtered)' : ''}
        </div>
      )}

      {/* ─── BRIEFS LIST ── */}
      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '40px 0', fontSize: '13px' }}>Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
          <div style={{ fontSize: '28px', marginBottom: '8px' }}>✦</div>
          <p style={{ color: 'var(--muted)', fontSize: '12px', lineHeight: 1.7 }}>
            {briefs.length === 0 ? 'No briefs yet. Drop your first one above.' : 'No results for these filters.'}
          </p>
        </div>
      ) : (
        filtered.map(brief => (
          <BriefCard
// ─── BriefCard ────────────────────────────────────────────────────────────────
function BriefCard({ brief, expanded, onToggle, onPin, onDelete }: {
  brief: Brief; expanded: boolean;
  onToggle: () => void; onPin: () => void; onDelete: () => void;
}) {
  const primaryTake = brief.brief_takes?.find(t => t.is_primary) || brief.brief_takes?.[0];

  return (
    <div className="card" style={{ marginBottom: '10px', border: brief.is_pinned ? '1px solid rgba(196,160,66,0.5)' : '1px solid var(--border)' }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }} onClick={onToggle}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '5px', flexWrap: 'wrap' }}>
            {brief.is_pinned && <span style={{ fontSize: '10px', color: 'var(--gold)' }}>📌</span>}
            <div style={{ fontSize: '13px', fontWeight: 700 }}>{brief.title}</div>
          </div>
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' }}>
            <TopicBadge label={brief.topic} />
            {brief.category && <CatBadge label={brief.category} />}
            {brief.youtube_video_id && <span style={{ fontSize: '9px', color: 'var(--muted)' }}>▶ Video</span>}
            {brief.take_type !== 'none' && (
              <span style={{ fontSize: '9px', color: 'var(--gold)', opacity: 0.8 }}>
                {brief.take_type === 'text' ? '✏ Take' : brief.take_type === 'audio' ? '🎙 Audio Take' : '📹 Video Take'}
              </span>
            )}
          </div>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--muted)', flexShrink: 0 }}>{expanded ? '▲' : '▼'}</span>
      </div>

      {/* Expanded */}
      {expanded && (
        <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
          {brief.content && (
            <p style={{ fontSize: '13px', lineHeight: 1.7, color: 'var(--text)', marginBottom: '12px', whiteSpace: 'pre-wrap' }}>
              {brief.content}
            </p>
          )}

          {/* YouTube embed */}
          {brief.youtube_embed_url && (
            <div style={{ borderRadius: '10px', overflow: 'hidden', marginBottom: '12px', position: 'relative', paddingTop: '56.25%' }}>
              <iframe src={brief.youtube_embed_url} title={brief.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }} />
            </div>
          )}

          {/* My Take */}
          {(brief.take_text || primaryTake) && (
            <div style={{ background: 'rgba(196,160,66,0.06)', border: '1px solid rgba(196,160,66,0.2)', borderRadius: '8px', padding: '12px', marginBottom: '12px' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1px', marginBottom: '8px' }}>MY TAKE</div>
              {brief.take_text && (
                <p style={{ fontSize: '12px', lineHeight: 1.7, color: 'var(--text)', margin: 0 }}>{brief.take_text}</p>
              )}
              {primaryTake?.file_url && primaryTake.take_type === 'audio' && (
                <audio src={primaryTake.file_url} controls style={{ width: '100%', marginTop: '8px', borderRadius: '6px' }} />
              )}
              {primaryTake?.file_url && primaryTake.take_type === 'video' && (
                <video src={primaryTake.file_url} controls style={{ width: '100%', marginTop: '8px', borderRadius: '6px' }} />
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button style={actionBtn()} onClick={onPin}>{brief.is_pinned ? '📌 Unpin' : '📌 Pin'}</button>
            <button style={actionBtn('#ff6060', 'rgba(255,60,60,0.4)')} onClick={onDelete}>Delete</button>
            <span style={{ marginLeft: 'auto', fontSize: '10px', color: 'var(--muted)', alignSelf: 'center' }}>
              {new Date(brief.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Small helpers ────────────────────────────────────────────────────────────
function FormLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: '10px', letterSpacing: '1px', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: '5px' }}>{children}</div>;
}
function TopicBadge({ label }: { label: string }) {
  return <span style={{ fontSize: '9px', padding: '2px 7px', borderRadius: '20px', background: 'rgba(196,160,66,0.15)', color: 'var(--gold)', border: '1px solid rgba(196,160,66,0.3)', fontWeight: 700, letterSpacing: '0.5px' }}>{label.toUpperCase()}</span>;
}
function CatBadge({ label }: { label: string }) {
  return <span style={{ fontSize: '9px', padding: '2px 7px', borderRadius: '20px', background: 'rgba(255,255,255,0.07)', color: 'var(--muted)', border: '1px solid var(--border)', fontWeight: 600 }}>{label}</span>;
}
function actionBtn(color = 'var(--muted)', borderColor = 'var(--border)'): React.CSSProperties {
  return { fontSize: '10px', padding: '6px 12px', background: 'transparent', border: `1px solid ${borderColor}`, borderRadius: '6px', color, cursor: 'pointer' };
}
const selectStyle: React.CSSProperties = {
  background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)',
  borderRadius: '6px', padding: '8px 10px', fontSize: '12px', cursor: 'pointer',
};
const selSt: React.CSSProperties = {
  background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)',
  borderRadius: '6px', padding: '8px 10px', fontSize: '12px', cursor: 'pointer', width: '100%',
};
const labelSt: React.CSSProperties = {
  fontSize: '9px', fontWeight: 700, color: 'var(--muted)', letterSpacing: '1px',
  textTransform: 'uppercase', marginBottom: '5px',
};
