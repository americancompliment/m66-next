'use client';
import { useApp } from '@/lib/context/AppContext';
import { showToast } from '@/components/Toast';
import Link from 'next/link';
import SpotifyWidget from '@/components/SpotifyWidget';

interface ProtoStep { id: string; text: string; done: boolean; }

const DEFAULT_PM: ProtoStep[] = [
  { id: 'pm1', text: 'No screens 30 minutes before sleep', done: false },
  { id: 'pm2', text: 'Review the day — what moved, what didn\'t', done: false },
  { id: 'pm3', text: 'Lay out clothes for tomorrow', done: false },
  { id: 'pm4', text: 'Journal entry or debrief', done: false },
  { id: 'pm5', text: 'Lights out by midnight', done: false },
];

export default function NightPage() {
  const { S, setS, persist } = useApp();
  const steps: ProtoStep[] = (S.pmProto as ProtoStep[] | undefined) ?? DEFAULT_PM;
  const doneCount = steps.filter(s => s.done).length;

  function toggleStep(id: string) {
    const next = steps.map(s => s.id === id ? { ...s, done: !s.done } : s);
    setS(prev => ({ ...prev, pmProto: next }));
    persist();
    if (!steps.find(s => s.id === id)?.done) showToast('Step complete');
  }

  function addStep() {
    const text = prompt('New step:');
    if (!text?.trim()) return;
    const next = [...steps, { id: `pm${Date.now()}`, text: text.trim(), done: false }];
    setS(prev => ({ ...prev, pmProto: next }));
    persist();
  }

  function resetSteps() {
    setS(prev => ({ ...prev, pmProto: DEFAULT_PM }));
    persist();
  }

  function deleteStep(id: string) {
    setS(prev => ({ ...prev, pmProto: steps.filter(s => s.id !== id) }));
    persist();
  }

  return (
    <div className="panel active">
      <div className="flex-between" style={{ marginBottom:'16px' }}>
        <div>
          <h2>Night Protocol</h2>
          <div className="text-muted" style={{ fontSize:'11px', marginTop:'3px', fontStyle:'italic' }}>&ldquo;Recover hard. Show up sharp.&rdquo;</div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:'20px', fontWeight:700, color:'var(--gold)' }}>{doneCount}/{steps.length}</div>
          <div style={{ fontSize:'8px', color:'var(--muted)', letterSpacing:'1px' }}>COMPLETE</div>
        </div>
      </div>

      <div className="card">
        <div className="flex-between" style={{ marginBottom:'14px' }}>
          <h3>🌙 RECOVER</h3>
          <div style={{ display:'flex', gap:'6px' }}>
            <button className="btn-outline" style={{ fontSize:'9px', padding:'5px 10px' }} onClick={addStep}>+ ADD</button>
            <button className="btn-outline" style={{ fontSize:'9px', padding:'5px 10px' }} onClick={resetSteps}>RESET</button>
          </div>
        </div>
        {steps.map(step => (
          <div key={step.id} className={`proto-step${step.done ? ' proto-done' : ''}`}>
            <div className={`proto-check${step.done ? ' proto-checked' : ''}`} onClick={() => toggleStep(step.id)}>
              {step.done ? '✓' : ''}
            </div>
            <div className="proto-text" onClick={() => toggleStep(step.id)}>{step.text}</div>
            <button className="proto-del" onClick={() => deleteStep(step.id)}>✕</button>
          </div>
        ))}
      </div>

      <div className="card" style={{ borderColor:'rgba(196,160,66,0.25)', background:'rgba(196,160,66,0.04)', textAlign:'center' }}>
        <div className="text-muted" style={{ fontSize:'11px', marginBottom:'12px' }}>Completing all steps earns your Field Prep + Debrief XP</div>
        <Link href="/journal" className="btn-gold" style={{ display:'block', textAlign:'center', textDecoration:'none' }}>
          LOG THE DAY → JOURNAL
        </Link>
      </div>

      {/* Night Spotify */}
      <SpotifyWidget context="night" label="Night" />
    </div>
  );
}
