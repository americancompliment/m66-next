'use client';
import { useApp } from '@/lib/context/AppContext';
import { showToast } from '@/components/Toast';
import { useState } from 'react';
import { todayKey } from '@/lib/utils';

export default function LogPage() {
  const { S, setS, persist } = useApp();
  const [type, setType] = useState('Film / Show');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [link, setLink] = useState('');
  const [tailorNotes, setTailorNotes] = useState('');

  function logConsumed() {
    if (!title.trim()) { showToast('Add a title'); return; }
    const item = {
      id: `c${Date.now()}`,
      type, title: title.trim(), notes: notes.trim(),
      link: link.trim(), date: todayKey(),
    };
    setS(prev => ({ ...prev, consumed: [item, ...(prev.consumed || [])] }));
    persist();
    setTitle(''); setNotes(''); setLink('');
    showToast('Logged.');
  }

  function logTailor() {
    if (!tailorNotes.trim()) { showToast('Add session notes'); return; }
    const session = { id: `t${Date.now()}`, notes: tailorNotes.trim(), date: todayKey() };
    setS(prev => ({ ...prev, tailorLog: [session, ...(prev.tailorLog || [])] }));
    persist();
    setTailorNotes('');
    showToast('Session logged.');
  }

  return (
    <div className="panel active">
      <h2 style={{ marginBottom:'4px' }}>Intelligence Log</h2>
      <p className="text-muted" style={{ marginBottom:'18px' }}>If you made time for it, you owe a thought on it.</p>

      <div className="card">
        <h3>Log Consumed Media</h3>
        <label>Type</label>
        <select value={type} onChange={e => setType(e.target.value)}>
          {['Film / Show','Album / Music','Book / Article','Podcast','Other'].map(t => <option key={t}>{t}</option>)}
        </select>
        <label>Title</label>
        <input type="text" placeholder="What did you consume?" value={title} onChange={e => setTitle(e.target.value)} />
        <label>Your Take</label>
        <textarea placeholder="If you made time for it, you owe a thought on it..." value={notes} onChange={e => setNotes(e.target.value)} style={{ minHeight:'80px' }} />
        <label>Link <span style={{ fontWeight:400, letterSpacing:0, textTransform:'none' }}>(optional)</span></label>
        <input type="text" placeholder="https://..." value={link} onChange={e => setLink(e.target.value)} />
        <div style={{ marginTop:'14px' }}><button className="btn-gold" onClick={logConsumed}>LOG IT</button></div>
      </div>

      <div style={{ marginTop:'4px' }}>
        {(S.consumed || []).map(item => (
          <div key={item.id} className="consumed-item">
            <div style={{ fontSize:'9px', fontWeight:800, color:'var(--gold)', letterSpacing:'1px', marginBottom:'4px' }}>{item.type.toUpperCase()}</div>
            <div style={{ fontSize:'13px', fontWeight:600 }}>{item.title}</div>
            {item.notes && <div style={{ fontSize:'11px', color:'var(--muted)', marginTop:'4px', lineHeight:1.6 }}>{item.notes}</div>}
            <div style={{ fontSize:'9px', color:'var(--muted)', marginTop:'4px' }}>{item.date}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Field Craft Log</h3>
        <p className="text-muted" style={{ marginBottom:'12px' }}>Tailoring. Fix what exists before buying anything new.</p>
        <label>Session Notes</label>
        <textarea placeholder="What did you work on today?" value={tailorNotes} onChange={e => setTailorNotes(e.target.value)} style={{ minHeight:'80px' }} />
        <div style={{ marginTop:'12px' }}><button className="btn-gold" onClick={logTailor}>LOG SESSION</button></div>
        <div style={{ marginTop:'12px' }}>
          {(S.tailorLog || []).map(s => (
            <div key={s.id} style={{ padding:'10px 0', borderBottom:'1px solid var(--border)', fontSize:'12px', color:'var(--text)' }}>
              <div style={{ fontSize:'9px', color:'var(--muted)', marginBottom:'4px' }}>{s.date}</div>
              {s.notes}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
