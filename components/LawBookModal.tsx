'use client';
import { useState, useEffect } from 'react';
import { LAWS, PULLEN_LAWS_EXT } from '@/lib/laws';

const LAW_KEYS = [
  "6/1","6/2","6/3","6/4","6/5","6/6","6/7","6/8","6/9","6/10",
  "6/11","6/12","6/13","6/14","6/15","6/16","6/17","6/18","6/19","6/20",
  "6/21","6/22","6/23","6/24","6/25","6/26","6/27","6/28","6/29","6/30",
  "7/1","7/2","7/3","7/4","7/5","7/6","7/7","7/8","7/9","7/10",
  "7/11","7/12","7/13","7/14","7/15","7/16","7/17","7/18","7/19","7/20",
  "7/21","7/22","7/23","7/24","7/25","7/26","7/27","7/28","7/29","7/30",
  "7/31","8/1","8/2","8/3","8/4","8/5"
];

interface Props {
  initialKey?: string;
  onClose: () => void;
}

export default function LawBookModal({ initialKey, onClose }: Props) {
  const [idx, setIdx] = useState(() => {
    if (!initialKey) return 0;
    const i = LAW_KEYS.indexOf(initialKey);
    return i >= 0 ? i : 0;
  });
  const [showIndex, setShowIndex] = useState(false);

  const lk = LAW_KEYS[idx];
  const law = LAWS[lk];
  const ext = (PULLEN_LAWS_EXT as Record<number, typeof PULLEN_LAWS_EXT[keyof typeof PULLEN_LAWS_EXT]>)[idx + 1] ?? null;
  const day = idx + 1;

  return (
    <div id="law-book-modal" className="open">
      {/* Index overlay */}
      {showIndex && (
        <div style={{ position:'absolute', inset:0, background:'#050505', zIndex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
          <div className="lbm-header">
            <span className="lbm-progress">INDEX</span>
            <button className="lbm-close" onClick={() => setShowIndex(false)}>✕</button>
          </div>
          <div className="lbm-body">
            {LAW_KEYS.map((k, i) => {
              const l = LAWS[k];
              return l ? (
                <div key={k}
                  style={{ display:'flex', alignItems:'baseline', gap:'10px', padding:'10px 4px', borderBottom:'1px solid var(--border)', cursor:'pointer' }}
                  onClick={() => { setIdx(i); setShowIndex(false); }}>
                  <span style={{ fontSize:'10px', color:'var(--muted)', fontWeight:700, width:'24px', flexShrink:0 }}>{i+1}</span>
                  <span style={{ fontSize:'13px', color:'var(--text)', lineHeight:1.4 }}>{l.title}</span>
                </div>
              ) : null;
            })}
          </div>
        </div>
      )}

      <div className="lbm-header">
        <span className="lbm-progress">LAW {day} OF 66</span>
        <button className="lbm-close" onClick={onClose}>✕</button>
      </div>

      <div className="lbm-body" style={{ overflowY: 'auto', flex: 1, paddingBottom: '16px' }}>
        {law && (
          <>
            <div className="lbm-arena">{(law.arena || 'The Becoming').toUpperCase()} · THE PULLEN LAWS</div>
            <div className="lbm-day">DAY {day}</div>
            <div className="lbm-title">{law.title}</div>
            <div className="lbm-divider" />
            {ext && (
              <>
                <p className="lbm-greene-quote">&ldquo;{ext.greeneQuote}&rdquo;</p>
                <p className="lbm-greene-source">— {ext.greeneSource}</p>
              </>
            )}
            <div className="lbm-full">{ext ? ext.body : (law.full || law.text || '')}</div>
            {ext?.theLaw && (
              <div className="lbm-the-law">THE LAW: {ext.theLaw}</div>
            )}
          </>
        )}
      </div>

      {/* Footer: safe-area padding so bottom nav never covers Prev/Next */}
      <div className="lbm-footer" style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 80px)',
      }}>
        <button className="lbm-nav-btn" disabled={idx === 0} onClick={() => setIdx(i => Math.max(0, i-1))}>← PREV</button>
        <button className="lbm-index-btn" onClick={() => setShowIndex(true)}>INDEX</button>
        <button className="lbm-nav-btn" disabled={idx === 65} onClick={() => setIdx(i => Math.min(65, i+1))}>NEXT →</button>
      </div>
    </div>
  );
}
