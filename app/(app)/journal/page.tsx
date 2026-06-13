'use client';
import { useApp } from '@/lib/context/AppContext';
import { showToast } from '@/components/Toast';
import { useState, useEffect, useRef } from 'react';
import { todayKey, todayNum } from '@/lib/utils';
import { getSupabase } from '@/lib/supabase';

const CATS = ['All', 'Mission Log', 'Intelligence', 'Blog Post', 'Vlog'];
const CAT_COLOR: Record<string, string> = {
  'Mission Log':  '#C4A042',
  'Intelligence': '#5A9ADA',
  'Blog Post':    '#7DC77D',
  'Vlog':         '#C07828',
};

type MediaType = 'image' | 'video' | 'audio';
interface Entry {
  id: string;
  title: string | null;
  body: string;
  category: string;
  date: string;
  day_number?: number | null;
  media_url?: string | null;
  media_type?: MediaType | null;
  created_at?: string;
}

function MediaEl({ url, type, compact }: { url: string; type?: string | null; compact?: boolean }) {
  const maxH = compact ? '90px' : '220px';
  if (type === 'video') return (
    <video src={url} controls={!compact} playsInline
      style={{ width:'100%', maxHeight:maxH, objectFit:'cover', borderRadius:'6px', display:'block', background:'#000' }} />
  );
  if (type === 'audio') return (
    <audio src={url} controls style={{ width:'100%', marginTop: compact ? '4px' : '10px' }} />
  );
  return <img src={url} alt="" style={{ width:'100%', maxHeight:maxH, objectFit:'cover', borderRadius:'6px', display:'block' }} />;
}

export default function JournalPage() {
  const { S, currentUser } = useApp();
  const sb = getSupabase();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [fetching, setFetching] = useState(true);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [viewing, setViewing] = useState<Entry | null>(null);
  const [form, setForm] = useState({ title: '', body: '', category: 'Mission Log' });
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [removeMedia, setRemoveMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const mediaRef = useRef<HTMLInputElement>(null);
  const dayN = S.startDate ? todayNum(S.startDate) : 1;

  async function load() {
    setFetching(true);
    if (!currentUser) {
      setEntries((S.entries || []).map(e => ({
        id: e.id, title: e.title || null, body: e.body || '',
        category: (e as any).category || 'Mission Log',
        date: e.date || todayKey(), day_number: e.dayNum ?? null,
      })));
      setFetching(false);
      return;
    }
    try {
      const { data, error } = await sb
        .from('journal_entries')
        .select('id,title,body,category,date,day_number,media_url,media_type,created_at')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setEntries((data as Entry[]) || []);
    } catch (err) {
      console.warn('load entries failed:', err);
      setEntries([]);
    }
    setFetching(false);
  }

  useEffect(() => { load(); }, [currentUser]); // eslint-disable-line

  function openNew() {
    setEditing(null);
    setForm({ title: '', body: '', category: 'Mission Log' });
    setMediaFile(null); setMediaPreview(''); setRemoveMedia(false);
    setShowModal(true);
  }

  function openEdit(e: Entry) {
    setViewing(null); setEditing(e);
    setForm({ title: e.title || '', body: e.body, category: e.category });
    setMediaFile(null); setMediaPreview(e.media_url || ''); setRemoveMedia(false);
    setShowModal(true);
  }

  function onMediaPick(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) { showToast('File too large (max 100 MB)'); return; }
    setMediaFile(file); setRemoveMedia(false);
    const reader = new FileReader();
    reader.onload = r => setMediaPreview(r.target?.result as string);
    reader.readAsDataURL(file);
  }

  async function save() {
    if (!form.body.trim() && !mediaFile) { showToast('Write something or attach a file'); return; }
    if (!currentUser) { showToast('Sign in to save entries'); return; }
    setSaving(true);
    try {
      let mediaUrl: string | null = removeMedia ? null : (editing?.media_url ?? null);
      let mediaType: string | null = removeMedia ? null : (editing?.media_type ?? null);

      if (mediaFile) {
        const mType: MediaType = mediaFile.type.startsWith('video') ? 'video'
          : mediaFile.type.startsWith('audio') ? 'audio' : 'image';
        const ext = mediaFile.name.split('.').pop() || 'bin';
        const path = `${currentUser.id}/journal/${Date.now()}.${ext}`;
        const { error: upErr } = await sb.storage.from('user-uploads').upload(path, mediaFile, { upsert: true });
        if (upErr) throw new Error('Media upload failed: ' + upErr.message);
        const { data: { publicUrl } } = sb.storage.from('user-uploads').getPublicUrl(path);
        mediaUrl = publicUrl; mediaType = mType;
      }

      const now = new Date().toISOString();
      const defaultTitle = `Day ${dayN} · ${new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}`;
      const payload = {
        user_id: currentUser.id,
        title: form.title.trim() || defaultTitle,
        body: form.body.trim(),
        category: form.category,
        date: todayKey(),
        day_number: dayN,
        media_url: mediaUrl,
        media_type: mediaType,
        updated_at: now,
      };

      if (editing) {
        const { error } = await sb.from('journal_entries').update(payload).eq('id', editing.id).eq('user_id', currentUser.id);
        if (error) throw error;
        showToast('Entry updated.');
      } else {
        const { error } = await sb.from('journal_entries').insert({ ...payload, created_at: now });
        if (error) throw error;
        showToast('Entry saved.');
      }

      setShowModal(false); setEditing(null);
      await load();
    } catch (err: any) {
      console.error(err);
      showToast('Save failed — ' + (err?.message || 'check connection'));
    }
    setSaving(false);
  }

  async function del(id: string) {
    if (!confirm('Delete this entry?')) return;
    try {
      if (currentUser) await sb.from('journal_entries').delete().eq('id', id).eq('user_id', currentUser.id);
      setEntries(prev => prev.filter(e => e.id !== id));
      setViewing(null); showToast('Deleted.');
    } catch { showToast('Delete failed.'); }
  }

  const filtered = entries.filter(e => {
    if (filter !== 'All' && e.category !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!(e.title?.toLowerCase().includes(q) || e.body.toLowerCase().includes(q))) return false;
    }
    return true;
  });

  const previewType: MediaType | undefined = mediaFile
    ? (mediaFile.type.startsWith('video') ? 'video' : mediaFile.type.startsWith('audio') ? 'audio' : 'image')
    : editing?.media_type ?? undefined;

  return (
    <div className="panel active">
      <div className="flex-between" style={{ marginBottom:'16px' }}>
        <div>
          <div style={{ fontSize:'9px', fontWeight:900, letterSpacing:'2.5px', color:'var(--gold)', marginBottom:'2px' }}>FIELD ACADEMY</div>
          <h2 style={{ margin:0 }}>Field Log</h2>
        </div>
        <button className="btn-gold" style={{ fontSize:'10px', padding:'8px 14px' }} onClick={openNew}>+ ENTRY</button>
      </div>

      <div style={{ display:'flex', gap:'6px', flexWrap:'wrap', marginBottom:'10px' }}>
        {CATS.map(c => (
          <button key={c} className={`cat-tab${filter === c ? ' active' : ''}`} onClick={() => setFilter(c)}>{c}</button>
        ))}
      </div>

      <input type="text" placeholder="Search entries..." value={search}
        onChange={e => setSearch(e.target.value)} style={{ marginBottom:'14px' }} />

      {fetching
        ? <p className="text-muted" style={{ textAlign:'center', padding:'32px 0' }}>Loading…</p>
        : filtered.length === 0
          ? <div style={{ textAlign:'center', padding:'40px 0' }}>
              <div style={{ fontSize:'28px', marginBottom:'10px' }}>📋</div>
              <p className="text-muted">No entries yet. File your first log.</p>
            </div>
          : filtered.map(entry => (
            <div key={entry.id} className="entry-card" style={{ cursor:'pointer' }} onClick={() => setViewing(entry)}>
              <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'6px' }}>
                <span style={{
                  fontSize:'8px', fontWeight:900, letterSpacing:'1.5px',
                  color: CAT_COLOR[entry.category] || 'var(--gold)',
                  background: `${CAT_COLOR[entry.category] || 'var(--gold)'}18`,
                  padding:'2px 8px', borderRadius:'10px',
                }}>
                  {entry.category.toUpperCase()}
                </span>
                <span style={{ fontSize:'10px', color:'var(--muted)', marginLeft:'auto' }}>{entry.date}</span>
              </div>
              {entry.title && <div style={{ fontSize:'14px', fontWeight:700, marginBottom:'4px' }}>{entry.title}</div>}
              {entry.body && <div style={{ fontSize:'12px', color:'var(--muted)', lineHeight:1.6 }}>{entry.body.slice(0,110)}{entry.body.length > 110 ? '…' : ''}</div>}
              {entry.media_url && (
                <div style={{ marginTop:'8px', borderRadius:'6px', overflow:'hidden' }}>
                  <MediaEl url={entry.media_url} type={entry.media_type} compact />
                </div>
              )}
            </div>
          ))
      }

      {/* ── New / Edit Modal ── */}
      {showModal && (
        <div className="modal-overlay open" onClick={() => !saving && setShowModal(false)}>
          <div className="modal" style={{ maxHeight:'92vh', overflowY:'auto' }} onClick={e => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom:'16px' }}>
              <h3 style={{ margin:0 }}>{editing ? 'Edit Entry' : 'New Entry'}</h3>
              <button onClick={() => setShowModal(false)} style={{ background:'none', border:'none', color:'var(--muted)', fontSize:'20px', cursor:'pointer', lineHeight:1 }}>×</button>
            </div>

            <label>Category</label>
            <select value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
              {['Mission Log','Intelligence','Blog Post','Vlog'].map(c => <option key={c}>{c}</option>)}
            </select>

            <label>Title <span style={{ fontWeight:400, textTransform:'none', letterSpacing:0 }}>(optional)</span></label>
            <input type="text"
              placeholder={`Day ${dayN} · ${new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}`}
              value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} />

            <label>Entry</label>
            <textarea style={{ minHeight:'160px' }}
              placeholder="What happened? What did you learn? What did you observe?"
              value={form.body} onChange={e => setForm(f => ({...f, body: e.target.value}))} />

            <label>
              Media
              <span style={{ fontWeight:400, textTransform:'none', letterSpacing:0 }}> — photo, video, or audio (optional)</span>
            </label>
            {(mediaPreview && !removeMedia) ? (
              <div style={{ marginBottom:'10px' }}>
                <MediaEl url={mediaPreview} type={previewType} />
                <button onClick={() => { setMediaFile(null); setMediaPreview(''); setRemoveMedia(!!editing?.media_url); if (mediaRef.current) mediaRef.current.value = ''; }}
                  style={{ background:'none', border:'none', color:'var(--muted)', fontSize:'10px', cursor:'pointer', marginTop:'6px', padding:0 }}>
                  ✕ Remove
                </button>
              </div>
            ) : (
              <div className="upload-zone" style={{ cursor:'pointer' }} onClick={() => mediaRef.current?.click()}>
                <div style={{ fontSize:'26px', marginBottom:'4px' }}>📎</div>
                <div style={{ fontSize:'11px', color:'var(--muted)' }}>Tap to attach photo, video, or audio</div>
              </div>
            )}
            <input ref={mediaRef} type="file" accept="image/*,video/*,audio/*" style={{ display:'none' }} onChange={onMediaPick} />

            <div style={{ display:'flex', gap:'8px', marginTop:'18px' }}>
              <button className="btn-outline" style={{ flex:1 }} onClick={() => setShowModal(false)} disabled={saving}>CANCEL</button>
              <button className="btn-gold" style={{ flex:2 }} onClick={save} disabled={saving}>
                {saving ? 'SAVING…' : editing ? 'UPDATE' : 'SAVE ENTRY'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── View Modal ── */}
      {viewing && (
        <div className="modal-overlay open" onClick={() => setViewing(null)}>
          <div className="modal" style={{ maxHeight:'92vh', overflowY:'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'10px' }}>
              <span style={{
                fontSize:'9px', fontWeight:900, letterSpacing:'2px',
                color: CAT_COLOR[viewing.category] || 'var(--gold)',
                background: `${CAT_COLOR[viewing.category] || 'var(--gold)'}18`,
                padding:'3px 10px', borderRadius:'10px',
              }}>
                {viewing.category.toUpperCase()}
              </span>
              <button onClick={() => setViewing(null)} style={{ background:'none', border:'none', color:'var(--muted)', fontSize:'22px', cursor:'pointer', lineHeight:1 }}>×</button>
            </div>

            {viewing.title && <div className="viewer-title">{viewing.title}</div>}
            <div className="viewer-meta">{viewing.date}{viewing.day_number ? ` · Day ${viewing.day_number}` : ''}</div>

            {viewing.media_url && (
              <div style={{ marginBottom:'16px', borderRadius:'8px', overflow:'hidden' }}>
                <MediaEl url={viewing.media_url} type={viewing.media_type} />
              </div>
            )}
            {viewing.body && <div className="viewer-body">{viewing.body}</div>}

            <div style={{ display:'flex', gap:'8px', marginTop:'22px' }}>
              <button className="btn-outline" style={{ borderColor:'#703030', color:'#C05050' }} onClick={() => del(viewing.id)}>DELETE</button>
              <button className="btn-outline" style={{ flex:1 }} onClick={() => openEdit(viewing)}>EDIT</button>
              <button className="btn-gold" style={{ flex:1 }} onClick={() => setViewing(null)}>CLOSE</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
