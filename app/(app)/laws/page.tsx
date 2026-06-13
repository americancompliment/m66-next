'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { getSupabase } from '@/lib/supabase';
import { LAWS, PULLEN_LAWS_EXT } from '@/lib/laws';

// Build a complete 365-entry laws array
// Days 1-66: use PULLEN_LAWS_EXT + LAWS
// Days 67-365: placeholder entries with daily rotation titles
const ALL_LAWS = Array.from({ length: 365 }, (_, i) => {
  const n = i + 1;
  const ext = n <= 66 ? (PULLEN_LAWS_EXT as Record<number, { title?: string; body?: string; theLaw?: string; greeneQuote?: string; greeneSource?: string } | undefined>)[n] : undefined;
  const lawKeys = [
    "6/1","6/2","6/3","6/4","6/5","6/6","6/7","6/8","6/9","6/10",
    "6/11","6/12","6/13","6/14","6/15","6/16","6/17","6/18","6/19","6/20",
    "6/21","6/22","6/23","6/24","6/25","6/26","6/27","6/28","6/29","6/30",
    "7/1","7/2","7/3","7/4","7/5","7/6","7/7","7/8","7/9","7/10",
    "7/11","7/12","7/13","7/14","7/15","7/16","7/17","7/18","7/19","7/20",
    "7/21","7/22","7/23","7/24","7/25","7/26","7/27","7/28","7/29","7/30",
    "7/31","8/1","8/2","8/3","8/4","8/5",
  ];
  const lawData = n <= 66 ? LAWS[lawKeys[i]] : null;
  return {
    number: n,
    title: ext?.title || lawData?.title || `Pullen Law ${n}`,
    body: ext?.body || lawData?.full || lawData?.text || null,
    theLaw: ext?.theLaw || null,
    greeneQuote: ext?.greeneQuote || null,
    greeneSource: ext?.greeneSource || null,
    available: n <= 66,
  };
});

interface LawProgress {
  law_number: number;
  viewed: boolean;
  is_favorite: boolean;
}

// Get today's law number based on calendar day of year
function getDailyLawNumber() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);
  return ((dayOfYear - 1) % 365) + 1;
}

export default function LawsPage() {
  const [selected, setSelected] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'available' | 'favorites'>('all');
  const [jumpInput, setJumpInput] = useState('');
  const [progress, setProgress] = useState<Record<number, LawProgress>>({});
  const [loadingProgress, setLoadingProgress] = useState(true);
  const supabase = getSupabase();

  const dailyLawNum = getDailyLawNumber();

  const loadProgress = useCallback(async () => {
    setLoadingProgress(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoadingProgress(false); return; }
    const { data } = await supabase
      .from('pullen_laws_progress')
      .select('law_number, viewed, is_favorite')
      .eq('user_id', user.id);
    const map: Record<number, LawProgress> = {};
    (data || []).forEach((r: LawProgress) => { map[r.law_number] = r; });
    setProgress(map);
    setLoadingProgress(false);
  }, [supabase]);

  useEffect(() => {
    loadProgress();
    // Open today's law by default
    setSelected(dailyLawNum <= 66 ? dailyLawNum : 1);
  }, [loadProgress, dailyLawNum]);

  async function markViewed(lawNum: number) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('pullen_laws_progress').upsert({
      user_id: user.id,
      law_number: lawNum,
      viewed: true,
      viewed_at: new Date().toISOString(),
    }, { onConflict: 'user_id,law_number' });
    setProgress(prev => ({ ...prev, [lawNum]: { ...prev[lawNum], law_number: lawNum, viewed: true, is_favorite: prev[lawNum]?.is_favorite || false } }));
  }

  async function toggleFavorite(lawNum: number) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const current = progress[lawNum];
    const newVal = !current?.is_favorite;
    await supabase.from('pullen_laws_progress').upsert({
      user_id: user.id,
      law_number: lawNum,
      is_favorite: newVal,
      favorited_at: newVal ? new Date().toISOString() : null,
      viewed: true,
      viewed_at: current?.viewed ? undefined : new Date().toISOString(),
    }, { onConflict: 'user_id,law_number' });
    setProgress(prev => ({ ...prev, [lawNum]: { ...prev[lawNum], law_number: lawNum, is_favorite: newVal, viewed: true } }));
  }

  function jumpToLaw() {
    const n = parseInt(jumpInput);
    if (n >= 1 && n <= 365) {
      setSelected(n);
      setJumpInput('');
      // Scroll to selected in grid
      const el = document.getElementById(`law-btn-${n}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const filteredLaws = useMemo(() => {
    return ALL_LAWS.filter(law => {
      if (filter === 'available' && !law.available) return false;
      if (filter === 'favorites' && !progress[law.number]?.is_favorite) return false;
      if (search) {
        const q = search.toLowerCase();
        return law.title.toLowerCase().includes(q) ||
          (law.body || '').toLowerCase().includes(q) ||
          String(law.number).includes(q);
      }
      return true;
    });
  }, [filter, search, progress]);

  const selectedLaw = selected ? ALL_LAWS[selected - 1] : null;
  const totalViewed = Object.values(progress).filter(p => p.viewed).length;
  const totalFavorites = Object.values(progress).filter(p => p.is_favorite).length;

  // Mark as viewed when selected
  useEffect(() => {
    if (selected && !progress[selected]?.viewed) {
      markViewed(selected);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      {/* Header */}
      <div style={{ marginBottom: '16px' }}>
        <div className="law-source" style={{ marginBottom: '4px' }}>THE PULLEN LAWS</div>
        <h2 style={{ marginBottom: '4px' }}>365 Laws</h2>
        <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--muted)' }}>
          <span>📖 {totalViewed} read</span>
          <span>⭐ {totalFavorites} favorites</span>
          <span style={{ color: 'var(--gold)' }}>📅 Today: Law {dailyLawNum}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height: '3px', background: 'var(--border)', borderRadius: '2px', marginBottom: '20px', overflow: 'hidden' }}>
        <div style={{
          height: '100%', borderRadius: '2px', background: 'var(--gold)',
          width: `${(totalViewed / 365) * 100}%`, transition: 'width 0.3s',
        }} />
      </div>

      {/* Selected Law Display */}
      {selectedLaw && (
        <div className="card" style={{ marginBottom: '20px', border: '1px solid rgba(196,160,66,0.35)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div>
              <div className="law-source" style={{ marginBottom: '2px' }}>LAW {selectedLaw.number}</div>
              <div style={{ fontSize: '15px', fontWeight: 700, lineHeight: 1.3 }}>{selectedLaw.title}</div>
            </div>
            <button
              onClick={() => toggleFavorite(selectedLaw.number)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: '20px', padding: '4px', flexShrink: 0,
                opacity: progress[selectedLaw.number]?.is_favorite ? 1 : 0.35,
              }}
              title={progress[selectedLaw.number]?.is_favorite ? 'Remove favorite' : 'Add to favorites'}
            >
              ⭐
            </button>
          </div>

          {selectedLaw.available && selectedLaw.body ? (
            <div>
              {selectedLaw.greeneQuote && (
                <blockquote style={{
                  borderLeft: '2px solid var(--gold)', paddingLeft: '12px',
                  margin: '0 0 12px', fontStyle: 'italic', color: 'var(--muted)', fontSize: '12px', lineHeight: 1.6,
                }}>
                  &ldquo;{selectedLaw.greeneQuote}&rdquo;
                  {selectedLaw.greeneSource && (
                    <cite style={{ display: 'block', marginTop: '4px', fontSize: '10px', fontStyle: 'normal' }}>
                      — {selectedLaw.greeneSource}
                    </cite>
                  )}
                </blockquote>
              )}
              <p style={{ fontSize: '13px', lineHeight: 1.75, color: 'var(--text)', whiteSpace: 'pre-wrap', margin: '0 0 12px' }}>
                {selectedLaw.body}
              </p>
              {selectedLaw.theLaw && (
                <div style={{ padding: '10px 14px', background: 'rgba(196,160,66,0.1)', borderLeft: '3px solid var(--gold)', borderRadius: '0 6px 6px 0' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1px' }}>THE LAW: </span>
                  <span style={{ fontSize: '12px', color: 'var(--text)' }}>&ldquo;{selectedLaw.theLaw}&rdquo;</span>
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--muted)', fontSize: '12px' }}>
              {selectedLaw.number <= 66
                ? 'Content loading...'
                : `Law ${selectedLaw.number} unlocks on Day ${selectedLaw.number} of the program.`}
            </div>
          )}

          {/* Prev / Next inside law card */}
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
            <button
              className="btn-outline"
              style={{ flex: 1, fontSize: '11px', padding: '8px' }}
              disabled={selectedLaw.number <= 1}
              onClick={() => setSelected(s => Math.max(1, (s || 1) - 1))}
            >
              ← PREV
            </button>
            <button
              className="btn-outline"
              style={{ flex: 1, fontSize: '11px', padding: '8px' }}
              disabled={selectedLaw.number >= 365}
              onClick={() => setSelected(s => Math.min(365, (s || 1) + 1))}
            >
              NEXT →
            </button>
          </div>
        </div>
      )}

      {/* Search + Filter + Jump */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search laws..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: '140px', fontSize: '12px', padding: '8px 10px' }}
        />
        <select
          value={filter}
          onChange={e => setFilter(e.target.value as typeof filter)}
          style={{
            background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)',
            borderRadius: '6px', padding: '8px 10px', fontSize: '12px', cursor: 'pointer',
          }}
        >
          <option value="all">All 365</option>
          <option value="available">Available (1-66)</option>
          <option value="favorites">Favorites</option>
        </select>
      </div>

      {/* Jump to law */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <input
          type="number"
          placeholder="Jump to law #"
          value={jumpInput}
          onChange={e => setJumpInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && jumpToLaw()}
          min={1}
          max={365}
          style={{ flex: 1, fontSize: '12px', padding: '8px 10px' }}
        />
        <button className="btn-outline" style={{ padding: '8px 16px', fontSize: '11px' }} onClick={jumpToLaw}>
          GO
        </button>
      </div>

      {/* Law grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
        {filteredLaws.map(law => {
          const prog = progress[law.number];
          const isSelected = selected === law.number;
          const isToday = law.number === dailyLawNum;
          return (
            <button
              id={`law-btn-${law.number}`}
              key={law.number}
              onClick={() => setSelected(law.number)}
              style={{
                padding: '8px 0',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                border: isSelected
                  ? '2px solid var(--gold)'
                  : isToday
                    ? '1px solid rgba(196,160,66,0.6)'
                    : '1px solid var(--border)',
                background: isSelected
                  ? 'rgba(196,160,66,0.2)'
                  : prog?.viewed
                    ? 'rgba(196,160,66,0.06)'
                    : law.available
                      ? 'var(--card)'
                      : '#0d0d0d',
                color: isSelected
                  ? 'var(--gold)'
                  : law.available
                    ? 'var(--text)'
                    : '#333',
                position: 'relative',
              }}
            >
              {prog?.is_favorite && (
                <span style={{ position: 'absolute', top: '2px', right: '2px', fontSize: '6px' }}>⭐</span>
              )}
              {prog?.viewed && !prog.is_favorite && (
                <span style={{ position: 'absolute', top: '2px', right: '2px', fontSize: '6px', color: 'var(--gold)' }}>✓</span>
              )}
              {law.number}
            </button>
          );
        })}
      </div>

      {filteredLaws.length === 0 && (
        <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '32px 0', fontSize: '12px' }}>
          No laws match your search.
        </div>
      )}
    </div>
  );
}
