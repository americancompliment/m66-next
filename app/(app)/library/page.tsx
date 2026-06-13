'use client';
import { useState, useEffect, useCallback } from 'react';
import { getSupabase } from '@/lib/supabase';
import { showToast } from '@/components/Toast';

// ─── Types ────────────────────────────────────────────────────────────────────
type ItemCategory = 'film' | 'tv' | 'music' | 'book' | 'podcast' | 'other';
type ItemStatus   = 'want' | 'in_progress' | 'completed' | 'archived';

interface UserItem {
  id: string;
  title: string;
  creator: string | null;
  description: string | null;
  category: ItemCategory;
  cover_url: string | null;
  external_url: string | null;
  status: ItemStatus;
  rating: number | null;
  notes: string | null;
  is_favorite: boolean;
  is_canon: boolean;
  created_at: string;
  updated_at: string;
}

interface CanonItem {
  id: string;
  title: string;
  author: string | null;
  category: string;
  resource_type: string;
  is_featured: boolean;
  sort_order: number;
  metadata: Record<string, string>;
}

// ─── Constants ───────────────────────────────────────────────────────────────
const CATEGORIES: { key: ItemCategory | 'all' | 'canon'; label: string; icon: string }[] = [
  { key: 'all',     label: 'All',      icon: '◈'  },
  { key: 'canon',   label: 'Canon',    icon: '📜' },
  { key: 'book',    label: 'Books',    icon: '📚' },
  { key: 'film',    label: 'Films',    icon: '🎬' },
  { key: 'tv',      label: 'TV',       icon: '📺' },
  { key: 'music',   label: 'Music',    icon: '🎵' },
  { key: 'podcast', label: 'Podcasts', icon: '🎙' },
  { key: 'other',   label: 'Other',    icon: '🔗' },
];

const STATUS_META: Record<ItemStatus, { label: string; color: string }> = {
  want:        { label: 'Want',        color: '#818cf8' },
  in_progress: { label: 'In Progress', color: '#f59e0b' },
  completed:   { label: 'Completed',   color: '#34d399' },
  archived:    { label: 'Archived',    color: '#6b7280' },
};

const CAT_ICONS: Record<string, string> = {
  film: '🎬', tv: '📺', music: '🎵', book: '📚', podcast: '🎙', other: '🔗',
  book_resource: '📚', film_resource: '🎬',
};

const CAT_COLORS: Record<string, string> = {
  film: '#1a1a2e', tv: '#16213e', music: '#0f3460', book: '#533483',
  podcast: '#2d6a4f', other: '#1b2838',
};

const BLANK: Omit<UserItem, 'id' | 'created_at' | 'updated_at' | 'is_canon'> = {
  title: '', creator: '', description: '', category: 'film', cover_url: '',
  external_url: '', status: 'want', rating: null, notes: '', is_favorite: false,
};

// ─── Cover art ────────────────────────────────────────────────────────────────
function CoverArt({ url, title, category, size = 80 }: {
  url: string | null; title: string; category: string; size?: number;
}) {
  const [err, setErr] = useState(false);
  if (url && !err) {
    return <img src={url} alt={title} onError={() => setErr(true)}
      style={{ width: size, height: size * 1.4, objectFit: 'cover', borderRadius: '6px', flexShrink: 0 }} />;
  }
  return (
    <div style={{
      width: size, height: size * 1.4,
      background: `linear-gradient(135deg, ${CAT_COLORS[category] || CAT_COLORS.film} 0%, #0a0a0a 100%)`,
      borderRadius: '6px', flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      border: '1px solid rgba(255,255,255,0.08)', fontSize: size * 0.35,
    }}>
      {CAT_ICONS[category] || '🎬'}
    </div>
  );
}

// ─── Star rating ─────────────────────────────────────────────────────────────
function StarRating({ value, onChange, size = 18 }: { value: number | null; onChange?: (n: number | null) => void; size?: number }) {
  return (
    <div style={{ display: 'flex', gap: '3px' }}>
      {[1, 2, 3, 4, 5].map(n => (
        <span key={n}
          onClick={onChange ? (e => { e.stopPropagation(); onChange(value === n ? null : n); }) : undefined}
          style={{ fontSize: size, color: (value || 0) >= n ? '#C4A042' : '#333', cursor: onChange ? 'pointer' : 'default', lineHeight: 1 }}>
          {(value || 0) >= n ? '★' : '☆'}
        </span>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function LibraryPage() {
  const [activeTab, setActiveTab]     = useState<'all' | 'canon' | ItemCategory>('all');
  const [statusFilter, setStatusFilter] = useState<ItemStatus | 'all'>('all');
  const [search, setSearch]           = useState('');
  const [userItems, setUserItems]     = useState<UserItem[]>([]);
  const [canonItems, setCanonItems]   = useState<CanonItem[]>([]);
  const [loading, setLoading]         = useState(true);
  const [showForm, setShowForm]       = useState(false);
  const [editItem, setEditItem]       = useState<UserItem | null>(null);
  const [form, setForm]               = useState(BLANK);
  const [saving, setSaving]           = useState(false);
  const [detailItem, setDetailItem]   = useState<UserItem | null>(null);
  const supabase = getSupabase();

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: { user } }, canonRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('library_resources').select('*').order('sort_order'),
      ]);
      setCanonItems((canonRes.data || []) as CanonItem[]);
      if (user) {
        const { data: items } = await supabase
          .from('user_library_items')
          .select('*')
          .eq('user_id', user.id)
          .order('is_favorite', { ascending: false })
          .order('updated_at', { ascending: false });
        setUserItems((items || []) as UserItem[]);
      }
    } catch (e) { console.warn('Library load failed:', e); }
    setLoading(false);
  }, [supabase]);

  useEffect(() => { loadAll(); }, [loadAll]);

  async function saveItem() {
    if (!form.title.trim()) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const payload = {
      user_id: user.id,
      title: form.title.trim(),
      creator: form.creator?.trim() || null,
      description: form.description?.trim() || null,
      category: form.category,
      cover_url: form.cover_url?.trim() || null,
      external_url: form.external_url?.trim() || null,
      status: form.status,
      rating: form.rating,
      notes: form.notes?.trim() || null,
      is_favorite: form.is_favorite,
      updated_at: new Date().toISOString(),
    };
    if (editItem) {
      await supabase.from('user_library_items').update(payload).eq('id', editItem.id);
    } else {
      await supabase.from('user_library_items').insert(payload);
    }
    setForm(BLANK); setEditItem(null); setShowForm(false); setSaving(false);
    loadAll();
  }

  async function deleteItem(id: string) {
    if (!confirm('Remove from library?')) return;
    await supabase.from('user_library_items').delete().eq('id', id);
    setDetailItem(null);
    loadAll();
  }

  async function toggleFav(item: UserItem) {
    await supabase.from('user_library_items')
      .update({ is_favorite: !item.is_favorite, updated_at: new Date().toISOString() })
      .eq('id', item.id);
    setUserItems(prev => prev.map(i => i.id === item.id ? { ...i, is_favorite: !i.is_favorite } : i));
    setDetailItem(prev => prev?.id === item.id ? { ...prev, is_favorite: !prev.is_favorite } : prev);
  }

  async function updateStatus(item: UserItem, status: ItemStatus) {
    const updates: Partial<UserItem> & { completed_at?: string | null } = {
      status, updated_at: new Date().toISOString(),
      completed_at: status === 'completed' ? new Date().toISOString() : null,
    };
    await supabase.from('user_library_items').update(updates).eq('id', item.id);
    setUserItems(prev => prev.map(i => i.id === item.id ? { ...i, status } : i));
    setDetailItem(prev => prev?.id === item.id ? { ...prev, status } : prev);
  }

  async function saveReview(item: UserItem, notes: string, rating: number | null) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('user_library_items')
      .update({ notes: notes.trim() || null, rating, updated_at: new Date().toISOString() })
      .eq('id', item.id)
      .eq('user_id', user.id);
    if (error) { showToast('Save failed'); return; }
    const updated = { ...item, notes: notes.trim() || null, rating };
    setUserItems(prev => prev.map(i => i.id === item.id ? updated : i));
    setDetailItem(updated);
    showToast('Review saved.');
  }

  function openEdit(item: UserItem) {
    setForm({
      title: item.title, creator: item.creator || '', description: item.description || '',
      category: item.category, cover_url: item.cover_url || '', external_url: item.external_url || '',
      status: item.status, rating: item.rating, notes: item.notes || '', is_favorite: item.is_favorite,
    });
    setEditItem(item);
    setShowForm(true);
  }

  // ── Filter ─────────────────────────────────────────────────────────────────
  const filteredUser = userItems.filter(item => {
    if (activeTab === 'canon') return false;
    if (activeTab !== 'all' && item.category !== activeTab) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return item.title.toLowerCase().includes(q) ||
        (item.creator || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q);
    }
    return true;
  });

  const filteredCanon = canonItems.filter(item => {
    if (activeTab !== 'all' && activeTab !== 'canon') return false;
    if (search) {
      const q = search.toLowerCase();
      return item.title.toLowerCase().includes(q) || (item.author || '').toLowerCase().includes(q);
    }
    return true;
  });

  const showCanon = activeTab === 'all' || activeTab === 'canon';
  const hasItems  = filteredUser.length > 0 || (showCanon && filteredCanon.length > 0);

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="panel active" style={{ paddingTop: 0 }}>

      {/* ── Sticky filter bar ─────────────────────────────────────────────── */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 15,
        background: 'var(--black)', borderBottom: '1px solid var(--border)',
        padding: '12px 0 10px',
      }}>
        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', padding: '0 18px' }}>
          <div>
            <div className="law-source" style={{ marginBottom: '2px' }}>THE CANON & YOUR COLLECTION</div>
            <h2 style={{ margin: 0, fontSize: '18px' }}>Library</h2>
          </div>
          <button className="btn-gold" style={{ fontSize: '11px', padding: '7px 14px' }}
            onClick={() => { setForm(BLANK); setEditItem(null); setShowForm(true); }}>
            + ADD
          </button>
        </div>

        {/* Search */}
        <div style={{ padding: '0 18px', marginBottom: '8px' }}>
          <input
            type="text" placeholder="Search titles, authors, artists..."
            value={search} onChange={e => setSearch(e.target.value)}
            style={{ fontSize: '13px', padding: '8px 12px', margin: 0 }}
          />
        </div>

        {/* Category pills */}
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', scrollbarWidth: 'none', padding: '0 18px 2px' }}>
          {CATEGORIES.map(c => (
            <button key={c.key} onClick={() => setActiveTab(c.key as typeof activeTab)}
              className={`day-pill${activeTab === c.key ? ' active' : ''}`}
              style={{ whiteSpace: 'nowrap', flexShrink: 0, fontSize: '11px' }}>
              {c.icon} {c.label}
            </button>
          ))}
        </div>

        {/* Status filter — hidden for canon */}
        {activeTab !== 'canon' && (
          <div style={{ display: 'flex', gap: '6px', padding: '8px 18px 0', flexWrap: 'wrap' }}>
            {(['all', 'want', 'in_progress', 'completed'] as const).map(s => (
              <button key={s} onClick={() => setStatusFilter(s)} style={{
                fontSize: '9px', fontWeight: 700, padding: '4px 10px', borderRadius: '20px', cursor: 'pointer',
                background: statusFilter === s
                  ? (s === 'all' ? 'rgba(196,160,66,0.2)' : `${STATUS_META[s]?.color}22`)
                  : 'transparent',
                border: `1px solid ${statusFilter === s
                  ? (s === 'all' ? 'var(--gold)' : STATUS_META[s]?.color)
                  : 'var(--border)'}`,
                color: statusFilter === s
                  ? (s === 'all' ? 'var(--gold)' : STATUS_META[s]?.color)
                  : 'var(--muted)',
              }}>
                {s === 'all' ? 'ALL STATUS' : STATUS_META[s].label.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Content ────────────────────────────────────────────────────────── */}
      <div style={{ padding: '16px 18px 100px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '40px 0' }}>Loading...</div>
        ) : !hasItems ? (
          <div className="card" style={{ textAlign: 'center', padding: '32px' }}>
            <div style={{ fontSize: '32px', marginBottom: '8px' }}>📚</div>
            <p style={{ color: 'var(--muted)', fontSize: '12px', lineHeight: 1.7 }}>
              {search ? 'No results.' : 'Your library is empty. Tap + ADD to start building it.'}
            </p>
          </div>
        ) : (
          <>
            {/* User items */}
            {filteredUser.length > 0 && (
              <div style={{ marginBottom: '24px' }}>
                {activeTab === 'all' && <SectionLabel>MY COLLECTION</SectionLabel>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '12px' }}>
                  {filteredUser.map(item => (
                    <LibraryCard key={item.id} item={item}
                      onClick={() => setDetailItem(item)}
                      onFav={() => toggleFav(item)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Canon */}
            {showCanon && filteredCanon.length > 0 && (
              <div>
                <SectionLabel>THE CANON</SectionLabel>
                {filteredCanon.filter(c => c.resource_type === 'book').length > 0 && (
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ fontSize: '10px', color: 'var(--gold)', fontWeight: 700, letterSpacing: '1px', marginBottom: '10px' }}>
                      BOOKS — 9 REQUIRED
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '10px' }}>
                      {filteredCanon.filter(c => c.resource_type === 'book').map(item => (
                        <CanonCard key={item.id} item={item} />
                      ))}
                    </div>
                  </div>
                )}
                {filteredCanon.filter(c => c.resource_type === 'film').length > 0 && (
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--gold)', fontWeight: 700, letterSpacing: '1px', marginBottom: '10px' }}>
                      FILM CANON
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '10px' }}>
                      {filteredCanon.filter(c => c.resource_type === 'film').map(item => (
                        <CanonCard key={item.id} item={item} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Item Detail / Review Sheet ─────────────────────────────────────── */}
      {detailItem && (
        <ItemDetail
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onEdit={() => { openEdit(detailItem); setDetailItem(null); }}
          onDelete={() => deleteItem(detailItem.id)}
          onFav={() => toggleFav(detailItem)}
          onStatus={(s) => updateStatus(detailItem, s)}
          onSaveReview={(notes, rating) => saveReview(detailItem, notes, rating)}
        />
      )}

      {/* ── Add / Edit Form ────────────────────────────────────────────────── */}
      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'flex-end' }}
          onClick={() => setShowForm(false)}>
          <div style={{ width: '100%', maxHeight: '90vh', overflowY: 'auto', background: '#111', borderRadius: '16px 16px 0 0', padding: '24px 20px', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: '18px', color: 'var(--gold)' }}>
              {editItem ? 'Edit Item' : 'Add to Library'}
            </h3>

            <FormRow label="Title *">
              <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Title..." style={{ marginBottom: 0 }} />
            </FormRow>
            <FormRow label="Category">
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as ItemCategory }))} style={selStyle}>
                <option value="film">🎬 Film</option>
                <option value="tv">📺 TV Show</option>
                <option value="music">🎵 Music</option>
                <option value="book">📚 Book</option>
                <option value="podcast">🎙 Podcast</option>
                <option value="other">🔗 Other</option>
              </select>
            </FormRow>
            <FormRow label="Creator / Author / Artist">
              <input type="text" value={form.creator || ''} onChange={e => setForm(f => ({ ...f, creator: e.target.value }))}
                placeholder="Director, author, artist..." style={{ marginBottom: 0 }} />
            </FormRow>
            <FormRow label="Status">
              <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as ItemStatus }))} style={selStyle}>
                <option value="want">Want to watch/read</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="archived">Archive</option>
              </select>
            </FormRow>
            <FormRow label="Cover Art URL (optional)">
              <input type="url" value={form.cover_url || ''} onChange={e => setForm(f => ({ ...f, cover_url: e.target.value }))}
                placeholder="https://..." style={{ marginBottom: 0 }} />
            </FormRow>
            <FormRow label="Link (optional)">
              <input type="url" value={form.external_url || ''} onChange={e => setForm(f => ({ ...f, external_url: e.target.value }))}
                placeholder="Netflix, Spotify, Amazon..." style={{ marginBottom: 0 }} />
            </FormRow>
            <FormRow label="Rating">
              <StarRating value={form.rating} onChange={n => setForm(f => ({ ...f, rating: n }))} size={24} />
            </FormRow>
            <FormRow label="My Take">
              <textarea value={form.notes || ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Your thoughts, lessons, reflections..." rows={3}
                style={{ marginBottom: 0, resize: 'vertical' }} />
            </FormRow>

            <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => { setShowForm(false); setEditItem(null); }}>CANCEL</button>
              <button className="btn-gold" style={{ flex: 1, opacity: saving ? 0.6 : 1 }}
                onClick={saveItem} disabled={saving || !form.title.trim()}>
                {saving ? 'SAVING...' : editItem ? 'UPDATE' : 'ADD TO LIBRARY'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Library Card (grid tile) ─────────────────────────────────────────────────
function LibraryCard({ item, onClick, onFav }: {
  item: UserItem; onClick: () => void; onFav: () => void;
}) {
  const st = STATUS_META[item.status];
  return (
    <div style={{ cursor: 'pointer' }} onClick={onClick}>
      <div style={{ position: 'relative', marginBottom: '6px' }}>
        <CoverArt url={item.cover_url} title={item.title} category={item.category} size={110} />
        <div style={{
          position: 'absolute', bottom: '4px', left: '4px',
          fontSize: '8px', fontWeight: 700, padding: '2px 6px', borderRadius: '4px',
          background: `${st.color}dd`, color: '#000', letterSpacing: '0.3px',
        }}>{st.label.toUpperCase()}</div>
        {item.is_favorite && (
          <div style={{ position: 'absolute', top: '4px', right: '4px', fontSize: '12px' }}>⭐</div>
        )}
      </div>
      <div style={{ fontSize: '11px', fontWeight: 700, lineHeight: 1.3, marginBottom: '2px',
        overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {item.title}
      </div>
      {item.creator && (
        <div style={{ fontSize: '10px', color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.creator}
        </div>
      )}
      {item.rating && <StarRating value={item.rating} size={10} />}
    </div>
  );
}

// ─── Item Detail Sheet ────────────────────────────────────────────────────────
function ItemDetail({ item, onClose, onEdit, onDelete, onFav, onStatus, onSaveReview }: {
  item: UserItem;
  onClose: () => void; onEdit: () => void; onDelete: () => void;
  onFav: () => void; onStatus: (s: ItemStatus) => void;
  onSaveReview: (notes: string, rating: number | null) => void;
}) {
  const [notes, setNotes]     = useState(item.notes || '');
  const [rating, setRating]   = useState<number | null>(item.rating);
  const [saving, setSaving]   = useState(false);
  const st = STATUS_META[item.status];

  // Sync when item changes (e.g. fav/status updates)
  useEffect(() => { setNotes(item.notes || ''); setRating(item.rating); }, [item.id]); // eslint-disable-line

  async function handleSave() {
    setSaving(true);
    await onSaveReview(notes, rating);
    setSaving(false);
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)', zIndex: 500, display: 'flex', alignItems: 'flex-end' }}
      onClick={onClose}>
      <div style={{ width: '100%', maxHeight: '92vh', overflowY: 'auto', background: '#111', borderRadius: '16px 16px 0 0', padding: '20px', paddingBottom: 'calc(env(safe-area-inset-bottom,0px) + 20px)' }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: 'flex', gap: '14px', marginBottom: '16px' }}>
          <CoverArt url={item.cover_url} title={item.title} category={item.category} size={70} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '3px', lineHeight: 1.3 }}>{item.title}</div>
            {item.creator && <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '4px' }}>{item.creator}</div>}
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '9px', fontWeight: 700, padding: '2px 7px', borderRadius: '4px',
                background: `${st.color}33`, color: st.color, border: `1px solid ${st.color}44` }}>
                {st.label.toUpperCase()}
              </span>
              <button onClick={onFav} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', padding: 0 }}>
                {item.is_favorite ? '⭐' : '☆'}
              </button>
              {item.external_url && (
                <a href={item.external_url} target="_blank" rel="noopener noreferrer"
                  style={{ fontSize: '10px', color: 'var(--gold)', textDecoration: 'none' }}
                  onClick={e => e.stopPropagation()}>Open ↗</a>
              )}
            </div>
          </div>
        </div>

        {/* Status quick-change */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
          {(['want', 'in_progress', 'completed'] as ItemStatus[]).map(s => (
            <button key={s} onClick={() => onStatus(s)} style={{
              fontSize: '9px', fontWeight: 700, padding: '5px 10px', borderRadius: '6px', cursor: 'pointer',
              background: item.status === s ? `${STATUS_META[s].color}33` : 'transparent',
              border: `1px solid ${item.status === s ? STATUS_META[s].color : 'var(--border)'}`,
              color: item.status === s ? STATUS_META[s].color : 'var(--muted)',
            }}>{STATUS_META[s].label}</button>
          ))}
        </div>

        {/* My Take — inline review */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px', marginBottom: '14px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1px', marginBottom: '10px' }}>
            MY TAKE
          </div>

          {/* Rating */}
          <div style={{ marginBottom: '10px' }}>
            <div style={{ fontSize: '10px', color: 'var(--muted)', marginBottom: '5px' }}>Rating</div>
            <StarRating value={rating} onChange={setRating} size={22} />
          </div>

          {/* Notes textarea */}
          <div style={{ marginBottom: '10px' }}>
            <div style={{ fontSize: '10px', color: 'var(--muted)', marginBottom: '5px' }}>Notes / Review</div>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Your thoughts, lessons, reflections, review..."
              rows={4}
              style={{
                width: '100%', background: 'var(--card2)', border: '1px solid var(--border)',
                borderRadius: '8px', color: 'var(--text)', fontFamily: "'Inter',sans-serif",
                fontSize: '13px', padding: '10px 12px', resize: 'vertical',
              }}
            />
          </div>

          <button
            className="btn-gold"
            style={{ width: '100%', padding: '10px', opacity: saving ? 0.6 : 1 }}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'SAVING…' : 'SAVE MY TAKE'}
          </button>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={onEdit} style={actBtn('var(--muted)')}>Edit</button>
          <button onClick={onDelete} style={actBtn('#ff6060')}>Remove</button>
          <button onClick={onClose} style={{ ...actBtn('var(--muted)'), flex: 1 }}>Close</button>
        </div>
      </div>
    </div>
  );
}

// ─── Canon Card ───────────────────────────────────────────────────────────────
function CanonCard({ item }: { item: CanonItem }) {
  const category = item.resource_type === 'book' ? 'book' : 'film';
  return (
    <div>
      <div style={{
        width: '100%', aspectRatio: '2/3',
        background: `linear-gradient(135deg, ${CAT_COLORS[category]} 0%, #0a0a0a 100%)`,
        borderRadius: '6px', border: '1px solid rgba(196,160,66,0.2)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        padding: '8px', marginBottom: '5px', position: 'relative',
      }}>
        <div style={{ fontSize: '18px', marginBottom: '5px' }}>
          {item.resource_type === 'book' ? '📚' : '🎬'}
        </div>
        <div style={{ fontSize: '9px', fontWeight: 700, color: 'var(--gold)', textAlign: 'center', lineHeight: 1.3,
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
          {item.title}
        </div>
        {item.metadata?.act && (
          <div style={{ position: 'absolute', top: '4px', right: '4px', fontSize: '7px', fontWeight: 700,
            padding: '2px 4px', borderRadius: '3px', background: 'rgba(196,160,66,0.25)', color: 'var(--gold)' }}>
            {item.metadata.act}
          </div>
        )}
      </div>
      {item.author && (
        <div style={{ fontSize: '9px', color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.author}
        </div>
      )}
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1.5px', marginBottom: '12px' }}>
      {children}
    </div>
  );
}
function FormRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '12px' }}>
      <div style={{ fontSize: '10px', color: 'var(--muted)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '5px' }}>
        {label}
      </div>
      {children}
    </div>
  );
}
function actBtn(color: string): React.CSSProperties {
  return { fontSize: '10px', padding: '8px 12px', background: 'transparent', border: `1px solid ${color}44`, borderRadius: '6px', color, cursor: 'pointer' };
}
const selStyle: React.CSSProperties = {
  width: '100%', background: 'var(--card)', border: '1px solid var(--border)',
  color: 'var(--text)', borderRadius: '6px', padding: '10px 12px', fontSize: '13px', cursor: 'pointer',
};
