'use client';
import { useState } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { LAWS } from '@/lib/laws';
import { lawKey, todayKey, todayNum, act, fmt, parseKey } from '@/lib/utils';
import LawBookModal from '@/components/LawBookModal';
import Link from 'next/link';

const AGENTS = [
  { id: 'atlas',    name: 'ATLAS',    role: 'Intel & Research',    active: true  },
  { id: 'chronos',  name: 'CHRONOS',  role: 'Time & Calendar',     active: true  },
  { id: 'mercury',  name: 'MERCURY',  role: 'Communications',      active: false },
  { id: 'muse',     name: 'MUSE',     role: 'Creative & Content',  active: true  },
  { id: 'oracle',   name: 'ORACLE',   role: 'Finance & Strategy',  active: false },
  { id: 'sentinel', name: 'SENTINEL', role: 'Ops & Health',        active: true  },
];

const ACT_DESCS: Record<number, string> = {
  1: 'Days 1–22 · The Becoming. Identity, discipline, and foundation.',
  2: 'Days 23–44 · The Building. Execute, build, create.',
  3: 'Days 45–66 · The New Standard. Mastery and legacy.',
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 5)  return 'Working late, Agent Foxx.';
  if (h < 12) return 'Good morning, Agent Foxx.';
  if (h < 17) return 'Good afternoon, Agent Foxx.';
  if (h < 21) return 'Good evening, Agent Foxx.';
  return 'Night operations active, Agent Foxx.';
}

export default function IntelligenceDashboard() {
  const { S, setS, persist } = useApp();
  const [lawModalKey, setLawModalKey] = useState<string | null>(null);

  const today = todayKey();
  const dayN = S.startDate ? todayNum(S.startDate) : 1;
  const lk = lawKey(today, S.startDate);
  const law = LAWS[lk];
  const actNum = act(dayN);
  const totalXP = S.totalXP || 0;
  const maxXP = 13200;
  const pct = Math.min(100, Math.round((totalXP / maxXP) * 100));
  const filedCount = Object.values(S.dailyLogs).filter(l => l.filed).length;
  const dateStr = S.startDate ? fmt(parseKey(today)) : new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  const cells = Array.from({ length: 66 }, (_, i) => {
    const n = i + 1;
    const k = S.startDate
      ? (() => {
          const d = new Date(parseKey(S.startDate).getTime() + i * 86400000);
          return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        })()
      : null;
    const log = k ? S.dailyLogs[k] : null;
    const filed = log?.filed;
    const partial = log && !filed && Object.values(log.rules || {}).some(Boolean);
    const isToday = k === today;
    const actC = n <= 22 ? 'act1' : n <= 44 ? 'act2' : 'act3';
    let cls = `day-cell ${actC}`;
    if (filed) cls += ' complete';
    else if (partial) cls += ' partial';
    if (isToday) cls += ' today';
    return <div key={i} className={cls} title={`Day ${n}`}>{n}</div>;
  });

  async function exportData() {
    const json = JSON.stringify({ ...S, exportDate: new Date().toISOString() }, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `M66_Export_${today}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  async function importData(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const data = JSON.parse(text);
      setS(() => ({ ...S, ...data }));
      await persist();
      alert('Data restored.');
    } catch { alert('Invalid file.'); }
  }

  return (
    <div className="panel active" style={{ padding:'16px 18px 100px' }}>

      {/* Intelligence Briefing */}
      <div className="intel-brief-card">
        <div className="intel-brief-sector">Intelligence Briefing · {dateStr}</div>
        <div className="intel-brief-greeting">{getGreeting()}</div>
        <div className="intel-brief-meta">
          <span className="hi">Day {dayN}</span>
          <span className="sep">·</span>
          <span>Act {actNum}</span>
          <span className="sep">·</span>
          <span>{filedCount} Filed</span>
          <span className="sep">·</span>
          <span className="hi">{totalXP} XP</span>
        </div>
        <div>
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'5px' }}>
            <span style={{ fontSize:'8px', color:'var(--muted)', fontWeight:700, letterSpacing:'1.5px' }}>ACADEMY PROGRESS</span>
            <span style={{ fontSize:'10px', color:'var(--gold)' }}>{pct}%</span>
          </div>
          <div className="xp-track"><div className="xp-fill" style={{ width:`${pct}%` }} /></div>
        </div>
        <div style={{ display:'flex', gap:'8px', marginTop:'14px' }}>
          <Link href="/daily/checkin"
            style={{ flex:1, textAlign:'center', padding:'8px', background:'rgba(196,160,66,0.1)', border:'1px solid var(--gold-dim)', borderRadius:'6px', fontSize:'9px', fontWeight:700, letterSpacing:'1.5px', color:'var(--gold)', textDecoration:'none' }}>
            DAILY OPS →
          </Link>
          <Link href="/daily/agenda"
            style={{ flex:1, textAlign:'center', padding:'8px', background:'transparent', border:'1px solid var(--border)', borderRadius:'6px', fontSize:'9px', fontWeight:700, letterSpacing:'1.5px', color:'var(--muted)', textDecoration:'none' }}>
            AGENDA
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="stat-row">
        <div className="stat-box"><div className="stat-num">{dayN}</div><div className="stat-label">Day</div></div>
        <div className="stat-box"><div className="stat-num">{filedCount}</div><div className="stat-label">Filed</div></div>
        <div className="stat-box"><div className="stat-num">{totalXP}</div><div className="stat-label">XP</div></div>
        <div className="stat-box"><div className="stat-num">{S.resets || 0}</div><div className="stat-label">Resets</div></div>
      </div>

      {/* Today's Law */}
      {law && (
        <div className="law-card" style={{ cursor:'default' }}>
          <div className="law-source">{law.src}</div>
          <div className="law-title">{law.title}</div>
          <div className="law-text" style={{ marginTop:'10px', lineHeight:1.8 }}>{law.text}</div>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginTop:'14px', paddingTop:'12px', borderTop:'1px solid rgba(196,160,66,0.15)' }}>
            <Link href="/daily/checkin" style={{ background:'none', border:'none', fontSize:'11px', color:'var(--gold)', cursor:'pointer', padding:0, fontFamily:"'Inter',sans-serif", fontWeight:600, letterSpacing:'0.5px', textDecoration:'none' }}>CHECK IN →</Link>
            <button onClick={() => setLawModalKey(lk)}
              style={{ background:'none', border:'1px solid var(--gold-dim)', color:'var(--gold)', fontSize:'9.5px', fontWeight:700, letterSpacing:'1px', padding:'5px 10px', borderRadius:'4px', cursor:'pointer', fontFamily:"'Inter',sans-serif" }}>
              READ THE LAW ↓
            </button>
          </div>
        </div>
      )}

      {/* Current Act */}
      <div className="card">
        <div className="law-source">ACT {actNum}</div>
        <p className="text-muted" style={{ marginTop:'4px' }}>{ACT_DESCS[actNum]}</p>
      </div>

      {/* M66 Academy Grid */}
      <div className="card">
        <div className="flex-between" style={{ marginBottom:'10px' }}>
          <h3 style={{ margin:0 }}>M66 Academy</h3>
          <span style={{ fontSize:'10px', color:'var(--muted)' }}>{filedCount} / 66</span>
        </div>
        <div style={{ display:'flex', gap:'10px', marginBottom:'8px', fontSize:'9px', fontWeight:700, letterSpacing:'0.5px' }}>
          <span style={{ color:'#3A72B0' }}>● ACT I</span>
          <span style={{ color:'#C07828' }}>● ACT II</span>
          <span style={{ color:'var(--gold)' }}>● ACT III</span>
        </div>
        <div className="day-grid">{cells}</div>
      </div>

      {/* Agent Council */}
      <div className="card">
        <div className="flex-between" style={{ marginBottom:'12px' }}>
          <h3 style={{ margin:0 }}>Agent Council</h3>
          <span style={{ fontSize:'9px', color:'var(--muted)', letterSpacing:'1px', fontWeight:700 }}>
            {AGENTS.filter(a => a.active).length}/6 ACTIVE
          </span>
        </div>
        <div className="agent-council-grid">
          {AGENTS.map(a => (
            <div key={a.id} className={`agent-cell ${a.active ? 'active' : 'standby'}`}>
              <div className="agent-name">
                <span className="agent-status-pip" />
                {a.name}
              </div>
              <div className="agent-role">{a.role}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Data Export */}
      <div className="card" style={{ borderColor:'rgba(196,160,66,0.3)' }}>
        <h3 style={{ marginBottom:'4px' }}>Data Export</h3>
        <p className="text-muted" style={{ marginBottom:'14px', fontSize:'11px' }}>Download your full log as JSON. Upload to Claude for analysis, coaching, and progress tracking.</p>
        <button className="btn-gold" style={{ width:'100%', marginBottom:'10px' }} onClick={exportData}>↑ EXPORT LOG</button>
        <label style={{ display:'block', width:'100%' }}>
          <div className="btn-outline" style={{ textAlign:'center', cursor:'pointer', padding:'10px', fontSize:'10px', letterSpacing:'1.5px' }}>↓ IMPORT / RESTORE DATA</div>
          <input type="file" accept=".json" style={{ display:'none' }} onChange={importData} />
        </label>
      </div>

      {lawModalKey && <LawBookModal initialKey={lawModalKey} onClose={() => setLawModalKey(null)} />}
    </div>
  );
}
