'use client';
import { useState, useCallback, useEffect } from 'react';
import { getSupabase } from '@/lib/supabase';

const RULES = [
  { id:'r1', num:1, name:'No Alcohol',          category:'Purity',    desc:'Zero alcohol. Not one drink. The rule is the rule. No exceptions, no negotiations, no "just this once." The streak is the standard.',            xp:200 },
  { id:'r2', num:2, name:'No Drugs / No Smoke', category:'Purity',    desc:'Clear mind. Full presence. Nothing chemical between you and your sharpest self. This includes recreational substances.',                         xp:200 },
  { id:'r3', num:3, name:'Read the Law',        category:'Mind',      desc:'Read today\'s Pullen Law. Write one journal entry interpreting what it means in your life right now. Interpretation required.',                   xp:150 },
  { id:'r4', num:4, name:'Physical Training',   category:'Body',      desc:'Move the body with intention. Minimum 20 minutes. Weights, run, martial arts, swim — something that requires actual effort.',                     xp:150 },
  { id:'r5', num:5, name:'Cold Exposure',       category:'Body',      desc:'Cold shower or cold plunge. Minimum 3 minutes. Every morning. Non-negotiable.',                                                                   xp:100 },
  { id:'r6', num:6, name:'Morning Protocol',    category:'Ritual',    desc:'Complete your full morning ritual before you open any social media or check any messages. Win the first hour.',                                   xp:100 },
  { id:'r7', num:7, name:'Read / Watch Canon',  category:'Mind',      desc:'One item from The Canon. Could be a chapter of a required book or one film from the film list. Document it in the Intelligence Log.',             xp:100 },
  { id:'r8', num:8, name:'Journal Entry',       category:'Ritual',    desc:'Write one entry. Could be a reflection, a law interpretation, a blog draft, or a vlog script. The pen is the processing tool.',                   xp:100 },
  { id:'r9', num:9, name:'Night Protocol',      category:'Ritual',    desc:'Complete your full wind-down ritual before midnight. Prep for tomorrow. Lights out on time.',                                                      xp:100 },
];

const CATEGORIES = ['All', 'Purity', 'Mind', 'Body', 'Ritual'];

const CATEGORY_COLORS: Record<string, string> = {
  Purity: '#ff6b6b',
  Mind:   '#C4A042',
  Body:   '#4ecdc4',
  Ritual: '#a78bfa',
};

export default function RulesPage() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const supabase = getSupabase();

  const loadBookmarks = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from('user_bookmarks')
      .select('resource_id')
      .eq('user_id', user.id)
      .eq('resource_type', 'rule');
    setBookmarks(new Set((data || []).map((b: { resource_id: string }) => b.resource_id)));
  }, [supabase]);

  useEffect(() => { loadBookmarks(); }, [loadBookmarks]);

  async function toggleBookmark(ruleId: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (bookmarks.has(ruleId)) {
      await supabase.from('user_bookmarks').delete()
        .eq('user_id', user.id).eq('resource_type', 'rule').eq('resource_id', ruleId);
      setBookmarks(prev => { const n = new Set(prev); n.delete(ruleId); return n; });
    } else {
      await supabase.from('user_bookmarks').insert({ user_id: user.id, resource_type: 'rule', resource_id: ruleId });
      setBookmarks(prev => new Set([...prev, ruleId]));
    }
  }

  const totalXP = RULES.reduce((sum, r) => sum + r.xp, 0);

  const filtered = RULES.filter(r => {
    const catMatch = activeCategory === 'All' || r.category === activeCategory;
    const searchMatch = !search ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.desc.toLowerCase().includes(search.toLowerCase());
    return catMatch && searchMatch;
  });

  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      {/* Header */}
      <div style={{ marginBottom: '16px' }}>
        <div className="law-source" style={{ marginBottom: '4px' }}>THE FIELD PROTOCOL</div>
        <h2 style={{ marginBottom: '4px' }}>The 9 Rules</h2>
        <p className="text-muted" style={{ fontSize: '11px', lineHeight: 1.7 }}>
          All 9. Every day. Miss one, you reset. That&apos;s the deal.
        </p>
        <div style={{ marginTop: '10px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="level-badge">{totalXP} XP MAX / DAY</div>
        </div>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search rules..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        style={{ marginBottom: '12px', fontSize: '13px', padding: '8px 12px' }}
      />

      {/* Category filter */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '20px', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`day-pill${activeCategory === cat ? ' active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Rules list */}
      {filtered.map(rule => (
        <div key={rule.id}
          style={{
            background: 'var(--card)',
            border: bookmarks.has(rule.id) ? '1px solid rgba(196,160,66,0.45)' : '1px solid var(--border)',
            borderRadius: '8px',
            marginBottom: '8px',
            cursor: 'pointer',
            overflow: 'hidden',
          }}
          onClick={() => setExpanded(expanded === rule.id ? null : rule.id)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px' }}>
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%',
              background: 'var(--gold-glow)', border: '1px solid var(--gold-dim)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '11px', fontWeight: 800, color: 'var(--gold)', flexShrink: 0,
            }}>{rule.num}</div>

            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '3px' }}>{rule.name}</div>
              <span style={{
                fontSize: '9px', padding: '1px 6px', borderRadius: '4px', fontWeight: 700,
                background: `${CATEGORY_COLORS[rule.category] || '#888'}22`,
                color: CATEGORY_COLORS[rule.category] || '#888',
                border: `1px solid ${CATEGORY_COLORS[rule.category] || '#888'}44`,
              }}>{rule.category.toUpperCase()}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)' }}>+{rule.xp}</div>
              {bookmarks.has(rule.id) && <span style={{ fontSize: '10px', color: 'var(--gold)' }}>★</span>}
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{expanded === rule.id ? '▲' : '▼'}</div>
            </div>
          </div>

          {expanded === rule.id && (
            <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
              <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.7, marginBottom: '12px' }}>
                {rule.desc}
              </p>
              <button
                style={{
                  fontSize: '10px', padding: '6px 12px', background: 'transparent',
                  border: `1px solid ${bookmarks.has(rule.id) ? 'var(--gold-dim)' : 'var(--border)'}`,
                  borderRadius: '6px', cursor: 'pointer',
                  color: bookmarks.has(rule.id) ? 'var(--gold)' : 'var(--muted)',
                }}
                onClick={e => { e.stopPropagation(); toggleBookmark(rule.id); }}
              >
                {bookmarks.has(rule.id) ? '★ Bookmarked' : '☆ Bookmark'}
              </button>
            </div>
          )}
        </div>
      ))}

      {filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '32px' }}>
          <p style={{ color: 'var(--muted)', fontSize: '12px' }}>No rules match your search.</p>
        </div>
      )}

      {/* Reset reminder */}
      <div className="card" style={{ marginTop: '12px', textAlign: 'center', borderColor: 'rgba(196,160,66,0.2)' }}>
        <div style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1.7 }}>
          Miss any rule on any day → reset to Day 1 the next morning.<br/>
          Post it publicly. No hiding it. The rule is the rule.
        </div>
      </div>

      {/* Pullen Laws link — separate system */}
      <div style={{ marginTop: '16px', padding: '16px', background: 'rgba(196,160,66,0.06)', border: '1px solid rgba(196,160,66,0.2)', borderRadius: '10px', textAlign: 'center' }}>
        <p style={{ color: 'var(--muted)', fontSize: '11px', marginBottom: '10px' }}>
          Rule 3 requires reading the Pullen Laws.<br/>The full 365 Laws are a separate system.
        </p>
        <a href="/laws" style={{
          display: 'inline-block', background: 'var(--gold)', color: '#000',
          border: 'none', borderRadius: '8px', padding: '8px 20px',
          fontWeight: 700, fontSize: '11px', textDecoration: 'none',
          letterSpacing: '1px',
        }}>
          📜 OPEN THE PULLEN LAWS
        </a>
      </div>
    </div>
  );
}
