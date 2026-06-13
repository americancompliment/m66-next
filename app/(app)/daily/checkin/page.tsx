'use client';
import { useApp } from '@/lib/context/AppContext';
import { LAWS } from '@/lib/laws';
import { lawKey, todayKey, todayNum, fmt, parseKey } from '@/lib/utils';
import { showToast } from '@/components/Toast';
import { useState } from 'react';
import LawBookModal from '@/components/LawBookModal';

const RULES = [
  { id: 'r1', name: 'No Alcohol',           desc: 'Zero alcohol. Protocol is non-negotiable.',                xp: 200 },
  { id: 'r2', name: 'No Drugs / No Smoke',  desc: 'Clear mind. Full presence. No exceptions.',               xp: 200 },
  { id: 'r3', name: 'Read the Law',         desc: 'Read and interpret today\'s Pullen Law. Journal entry required.', xp: 150 },
  { id: 'r4', name: 'Physical Training',    desc: 'Move the body. Minimum 20 minutes of intentional movement.', xp: 150 },
  { id: 'r5', name: 'Cold Exposure',        desc: 'Cold shower or plunge. 3 minutes minimum.',               xp: 100 },
  { id: 'r6', name: 'Morning Protocol',     desc: 'Complete the full morning ritual before checking phone.',   xp: 100 },
  { id: 'r7', name: 'Read / Watch Canon',   desc: 'One item from The Canon. Document it in the log.',         xp: 100 },
  { id: 'r8', name: 'Journal Entry',        desc: 'One written entry — reflection, observation, or law interpretation.', xp: 100 },
  { id: 'r9', name: 'Night Protocol',       desc: 'Complete the full wind-down ritual before midnight.',       xp: 100 },
];

export default function CheckinPage() {
  const { S, setS, persist, persistNow } = useApp();
  const [lawModal, setLawModal] = useState(false);
  const today = todayKey();
  const dayN = S.startDate ? todayNum(S.startDate) : 1;
  const lk = lawKey(today, S.startDate);
  const law = LAWS[lk];
  const log = S.dailyLogs[today] ?? { rules: {}, xp: 0, filed: false };
  const todayXP = RULES.filter(r => log.rules[r.id]).reduce((sum, r) => sum + r.xp, 0);
  const maxXP = RULES.reduce((sum, r) => sum + r.xp, 0);
  const dateStr = S.startDate ? fmt(parseKey(today)) : '—';

  function toggleRule(id: string) {
    if (log.filed) return;
    const wasChecked = !!log.rules[id];
    const newRules = { ...log.rules, [id]: !wasChecked };
    const newXP = RULES.filter(r => newRules[r.id]).reduce((sum, r) => sum + r.xp, 0);
    setS(prev => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [today]: { ...log, rules: newRules, xp: newXP } },
    }));
    persist();
    if (!wasChecked) showToast(`+${RULES.find(r => r.id === id)?.xp ?? 0} XP`);
  }

  async function fileDay() {
    if (log.filed) { showToast('Day already filed'); return; }
    const newLog = { ...log, filed: true };
    const totalXP = (S.totalXP || 0) + todayXP;
    setS(prev => ({
      ...prev,
      totalXP,
      dailyLogs: { ...prev.dailyLogs, [today]: newLog },
    }));
    await persistNow(); // bypass debounce — XP must never be lost
    showToast(`Day ${dayN} filed! +${todayXP} XP`);
  }

  return (
    <div className="panel active">
      <div className="flex-between" style={{ marginBottom:'16px' }}>
        <div>
          <h2>Day {dayN}</h2>
          <div className="text-muted">{dateStr}</div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:'22px', fontWeight:700, color:'var(--gold)' }}>{todayXP} XP</div>
          <div style={{ fontSize:'9px', color:'var(--muted)', letterSpacing:'1px', fontWeight:700 }}>TODAY</div>
        </div>
      </div>

      {/* Law card */}
      {law && (
        <div className="law-card" style={{ marginBottom:'18px' }}>
          <div className="law-source">{law.src}</div>
          <div className="law-title">{law.title}</div>
          <div className="law-text">{law.text}</div>
          <div style={{ marginTop:'14px', paddingTop:'12px', borderTop:'1px solid rgba(196,160,66,0.15)', display:'flex', justifyContent:'flex-end' }}>
            <button onClick={() => setLawModal(true)}
              style={{ background:'none', fontSize:'9.5px', fontWeight:700, letterSpacing:'1px', color:'var(--gold)', border:'1px solid var(--gold-dim)', borderRadius:'4px', padding:'4px 9px', cursor:'pointer', fontFamily:"'Inter',sans-serif" }}>
              READ THE FULL LAW →
            </button>
          </div>
        </div>
      )}

      {/* Rules */}
      <div className="card">
        <h3>Field Protocol</h3>
        <div>
          {RULES.map(rule => (
            <div key={rule.id} className="rule-item">
              <div className={`rule-check${log.rules[rule.id] ? ' checked' : ''}`}
                onClick={() => toggleRule(rule.id)} />
              <div className="rule-info">
                <div className="rule-name">{rule.name}</div>
                <div className="rule-desc">{rule.desc}</div>
              </div>
              <div className="rule-xp">+{rule.xp}</div>
            </div>
          ))}
        </div>

        <div style={{ marginTop:'18px', paddingTop:'16px', borderTop:'1px solid var(--border)' }}>
          <div className="flex-between" style={{ marginBottom:'10px' }}>
            <div style={{ flex:1, marginRight:'16px' }}>
              <div style={{ fontSize:'10px', color:'var(--muted)', marginBottom:'4px' }}>Daily XP</div>
              <div className="xp-track" style={{ margin:0 }}>
                <div className="xp-fill" style={{ width:`${(todayXP/maxXP)*100}%` }} />
              </div>
            </div>
            <button className="btn-gold" onClick={fileDay} disabled={log.filed}>
              {log.filed ? 'FILED ✓' : 'FILE DAY'}
            </button>
          </div>
        </div>
      </div>

      {/* Reset */}
      <div className="card" style={{ borderColor:'rgba(176,48,48,0.4)' }}>
        <h3 style={{ color:'#C05050' }}>Reset Protocol</h3>
        <p className="text-muted" style={{ marginBottom:'14px' }}>Miss any rule, any day → restart at Day 1 the next morning. Post it publicly. No hiding it.</p>
        <button className="btn-outline" style={{ borderColor:'#703030', color:'#C05050' }}
          onClick={() => {
            if (!confirm('Declare a reset? This sets you back to Day 1.')) return;
            setS(prev => ({ ...prev, resets: (prev.resets || 0) + 1, startDate: today, dailyLogs: {}, totalXP: 0 }));
            persist();
            showToast('Reset declared. Back to Day 1.');
          }}>
          DECLARE RESET
        </button>
      </div>

      {lawModal && <LawBookModal initialKey={lk} onClose={() => setLawModal(false)} />}
    </div>
  );
}
