'use client';
import { useApp } from '@/lib/context/AppContext';
import { todayKey } from '@/lib/utils';
import { showToast } from '@/components/Toast';
import Link from 'next/link';
import SpotifyWidget from '@/components/SpotifyWidget';

interface ProtoStep { id: string; text: string; done: boolean; }

const DEFAULT_AM: ProtoStep[] = [
  { id: 'am1', text: 'No phone for the first 30 minutes', done: false },
  { id: 'am2', text: 'Hydrate — 16oz water immediately', done: false },
  { id: 'am3', text: 'Read today\'s Pullen Law', done: false },
  { id: 'am4', text: 'Set the 3 non-negotiables for the day', done: false },
  { id: 'am5', text: 'Dress the part — presentation is protocol', done: false },
];

export default function MorningPage() {
  const { S, setS, persist } = useApp();
  const today = todayKey();
  const steps: ProtoStep[] = (S.amProto as ProtoStep[] | undefined) ?? DEFAULT_AM;
  const doneCount = steps.filter(s => s.done).length;

  function toggleStep(id: string) {
    const next = steps.map(s => s.id === id ? { ...s, done: !s.done } : s);
    setS(prev => ({ ...prev, amProto: next }));
    persist();
    if (!steps.find(s => s.id === id)?.done) showToast('Step complete +XP');
  }

  function addStep() {
    const text = prompt('New step:');
    if (!text?.trim()) return;
    const next = [...steps, { id: `am${Date.now()}`, text: text.trim(), done: false }];
    setS(prev => ({ ...prev, amProto: next }));
    persist();
  }

  function resetSteps() {
    setS(prev => ({ ...prev, amProto: DEFAULT_AM }));
    persist();
  }

  function deleteStep(id: string) {
    setS(prev => ({ ...prev, amProto: steps.filter(s => s.id !== id) }));
    persist();
  }

  return (
    <div className="panel active">
      <div className="flex-between" style={{ marginBottom:'16px' }}>
        <div>
          <h2>Morning Protocol</h2>
          <div className="text-muted" style={{ fontSize:'11px', marginTop:'3px', fontStyle:'italic' }}>&ldquo;Win the first hour. Own the day.&rdquo;</div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:'20px', fontWeight:700, color:'var(--gold)' }}>{doneCount}/{steps.length}</div>
          <div style={{ fontSize:'8px', color:'var(--muted)', letterSpacing:'1px' }}>COMPLETE</div>
        </div>
      </div>

      <div className="card">
        <div className="flex-between" style={{ marginBottom:'14px' }}>
          <h3>☀ ACTIVATE</h3>
          <div style={{ display:'flex', gap:'6px' }}>
            <button className="btn-outline" style={{ fontSize:'9px', padding:'5px 10px' }} onClick={addStep}>+ ADD</button>
            <button className="btn-outline" style={{ fontSize:'9px', padding:'5px 10px' }} onClick={resetSteps}>RESET</button>
          </div>
        </div>
        <div>
          {steps.map(step => (
            <div key={step.id} className={`proto-step${step.done ? ' proto-done' : ''}`}>
              <div
                className={`proto-check${step.done ? ' proto-checked' : ''}`}
                onClick={() => toggleStep(step.id)}
              >
                {step.done ? '✓' : ''}
              </div>
              <div className="proto-text" onClick={() => toggleStep(step.id)}>{step.text}</div>
              <button className="proto-del" onClick={() => deleteStep(step.id)}>✕</button>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ borderColor:'rgba(196,160,66,0.25)', background:'rgba(196,160,66,0.04)', textAlign:'center' }}>
        <div className="text-muted" style={{ fontSize:'11px', marginBottom:'12px' }}>Completing all steps earns your Wake XP in Check In</div>
        <Link href="/daily/checkin" className="btn-gold" style={{ display:'block', width:'100%', textAlign:'center', textDecoration:'none' }}>
          CONTINUE → CHECK IN
        </Link>
      </div>

      {/* Morning Spotify */}
      <SpotifyWidget context="morning" label="Morning" />
    </div>
  );
}
