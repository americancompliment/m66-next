'use client';
import { useState, useEffect, useCallback } from 'react';
import { LAWS, PULLEN_LAWS_EXT } from '@/lib/laws';
import { getSupabase } from '@/lib/supabase';
import Link from 'next/link';

const LAW_KEYS = [
  "6/1","6/2","6/3","6/4","6/5","6/6","6/7","6/8","6/9","6/10",
  "6/11","6/12","6/13","6/14","6/15","6/16","6/17","6/18","6/19","6/20",
  "6/21","6/22","6/23","6/24","6/25","6/26","6/27","6/28","6/29","6/30",
  "7/1","7/2","7/3","7/4","7/5","7/6","7/7","7/8","7/9","7/10",
  "7/11","7/12","7/13","7/14","7/15","7/16","7/17","7/18","7/19","7/20",
  "7/21","7/22","7/23","7/24","7/25","7/26","7/27","7/28","7/29","7/30",
  "7/31","8/1","8/2","8/3","8/4","8/5",
];

function getDailyLawIndex() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return (dayOfYear - 1) % 66; // 0-65
}

export default function DailyLawsPage() {
  const [idx, setIdx] = useState(getDailyLawIndex);
  const [viewed, setViewed] = useState<Set<number>>(new Set());
  const [isFav, setIsFav] = useState(false);
  const supabase = getSupabase();

  const lk = LAW_KEYS[idx];
  const law = LAWS[lk];
  const ext = (PULLEN_LAWS_EXT as Record<number, {
    title?: string; body?: string; theLaw?: string;
    greeneQuote?: string; greeneSource?: string;
  } | undefined>)[idx + 1];
  const dayNum = idx + 1;

  // Track viewed + favorites
  const syncProgress = useCallback(async (lawNumber: number, favorite?: boolean) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('pullen_laws_progress').upsert({
      user_id: user.id,
      law_number: lawNumber,
      viewed: true,
      viewed_at: new Date().toISOString(),
      ...(favorite !== undefined ? { is_favorite: favorite, favorited_at: favorite ? new Date().toISOString() : null } : {}),
    }, { onConflict: 'user_id,law_number' });
  }, [supabase]);

  const loadFav = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from('pullen_laws_progress')
      .select('is_favorite')
      .eq('user_id', user.id)
      .eq('law_number', dayNum)
      .single();
    setIsFav(data?.is_favorite || false);
  }, [supabase, dayNum]);

  useEffect(() => {
    syncProgress(dayNum);
    loadFav();
    setViewed(prev => new Set([...prev, dayNum]));
  }, [dayNum, syncProgress, loadFav]);

  async function toggleFav() {
    const next = !isFav;
    setIsFav(next);
    syncProgress(dayNum, next);
  }

  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      {/* Header */}
      <div className="flex-between" style={{ marginBottom: '16px' }}>
        <div>
          <div className="law-source" style={{ marginBottom: '3px' }}>THE PULLEN LAWS</div>
          <h2 style={{ margin: 0 }}>Daily Law</h2>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--gold)' }}>{dayNum}</div>
          <div style={{ fontSize: '8px', color: 'var(--muted)', letterSpacing: '1px' }}>OF 66</div>
        </div>
      </div>

      {/* Law card */}
      {law ? (
        <div className="card" style={{ border: '1px solid rgba(196,160,66,0.35)', marginBottom: '16px' }}>
          {/* Arena + title */}
          <div style={{ marginBottom: '14px' }}>
            <div style={{ fontSize: '9px', color: 'var(--muted)', letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: '4px' }}>
              {(law.arena || 'The Becoming').toUpperCase()} · LAW {dayNum}
            </div>
            <div style={{ fontSize: '17px', fontWeight: 700, lineHeight: 1.3, color: 'var(--text)' }}>
              {law.title}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--gold)', fontStyle: 'italic', marginTop: '6px', lineHeight: 1.5 }}>
              &ldquo;{law.text}&rdquo;
            </div>
          </div>

          {/* Greene quote */}
          {ext?.greeneQuote && (
            <blockquote style={{
              borderLeft: '2px solid var(--gold)', paddingLeft: '12px',
              margin: '0 0 14px', fontStyle: 'italic', color: 'var(--muted)',
              fontSize: '12px', lineHeight: 1.6,
            }}>
              &ldquo;{ext.greeneQuote}&rdquo;
              <cite style={{ display: 'block', marginTop: '4px', fontStyle: 'normal', fontSize: '10px' }}>
                — {ext.greeneSource}
              </cite>
            </blockquote>
          )}

          {/* Full body */}
          <div style={{ fontSize: '13px', lineHeight: 1.8, color: 'var(--text)', marginBottom: '14px' }}>
            {ext?.body || law.full || law.text}
          </div>

          {/* The Law */}
          {ext?.theLaw && (
            <div style={{ padding: '10px 14px', background: 'rgba(196,160,66,0.1)', borderLeft: '3px solid var(--gold)', borderRadius: '0 6px 6px 0', marginBottom: '14px' }}>
              <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1px' }}>THE LAW: </span>
              <span style={{ fontSize: '12px', color: 'var(--text)' }}>&ldquo;{ext.theLaw}&rdquo;</span>
            </div>
          )}

          {/* Favorite */}
          <button
            onClick={toggleFav}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', padding: '0',
              color: isFav ? 'var(--gold)' : 'var(--muted)',
            }}
          >
            {isFav ? '⭐ Favorited' : '☆ Add to favorites'}
          </button>
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '32px' }}>
          <p style={{ color: 'var(--muted)', fontSize: '12px' }}>Law {dayNum} not found.</p>
        </div>
      )}

      {/* Prev / Next */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
        <button
          className="btn-outline"
          style={{ flex: 1, fontSize: '12px' }}
          disabled={idx === 0}
          onClick={() => setIdx(i => Math.max(0, i - 1))}
        >
          ← PREV LAW
        </button>
        <button
          className="btn-outline"
          style={{ flex: 1, fontSize: '12px' }}
          disabled={idx === 65}
          onClick={() => setIdx(i => Math.min(65, i + 1))}
        >
          NEXT LAW →
        </button>
      </div>

      {/* Today's law callout */}
      {idx !== getDailyLawIndex() && (
        <button
          className="btn-outline"
          style={{ width: '100%', marginBottom: '12px', fontSize: '11px', color: 'var(--gold)', borderColor: 'var(--gold-dim)' }}
          onClick={() => setIdx(getDailyLawIndex())}
        >
          ← BACK TO TODAY&apos;S LAW (#{getDailyLawIndex() + 1})
        </button>
      )}

      {/* View All */}
      <Link href="/laws" style={{
        display: 'block', textAlign: 'center', padding: '12px',
        background: 'rgba(196,160,66,0.08)', border: '1px solid rgba(196,160,66,0.25)',
        borderRadius: '8px', color: 'var(--gold)', textDecoration: 'none',
        fontSize: '12px', fontWeight: 700, letterSpacing: '0.5px',
      }}>
        📜 VIEW ALL 365 PULLEN LAWS →
      </Link>
    </div>
  );
}
