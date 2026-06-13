'use client';
import { useApp } from '@/lib/context/AppContext';
import { showToast } from '@/components/Toast';
import { useState } from 'react';
import { todayKey } from '@/lib/utils';
import SpotifyWidget from '@/components/SpotifyWidget';

const DAYS_OF_WEEK = ['MON','TUE','WED','THU','FRI','SAT','SUN'];

interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  rest: string;
  category: string;
  notes?: string;
  done?: boolean;
  weight?: string;
}

const DEFAULT_WORKOUT: Record<string, Exercise[]> = {
  mon: [
    { id:'e1', name:'Bench Press', sets:4, reps:'8-10', rest:'90s', category:'Chest', done:false, weight:'' },
    { id:'e2', name:'Incline Dumbbell Press', sets:3, reps:'10-12', rest:'60s', category:'Chest', done:false, weight:'' },
    { id:'e3', name:'Cable Fly', sets:3, reps:'12-15', rest:'60s', category:'Chest', done:false, weight:'' },
    { id:'e4', name:'Tricep Pushdown', sets:3, reps:'12-15', rest:'60s', category:'Triceps', done:false, weight:'' },
  ],
  tue: [
    { id:'e5', name:'Squat', sets:4, reps:'6-8', rest:'2m', category:'Legs', done:false, weight:'' },
    { id:'e6', name:'Romanian Deadlift', sets:3, reps:'10-12', rest:'90s', category:'Hamstrings', done:false, weight:'' },
    { id:'e7', name:'Leg Press', sets:3, reps:'12-15', rest:'90s', category:'Legs', done:false, weight:'' },
    { id:'e8', name:'Calf Raises', sets:4, reps:'15-20', rest:'60s', category:'Calves', done:false, weight:'' },
  ],
  wed: [],
  thu: [
    { id:'e9',  name:'Pull-Up / Lat Pulldown', sets:4, reps:'8-10', rest:'90s', category:'Back', done:false, weight:'' },
    { id:'e10', name:'Barbell Row', sets:3, reps:'10-12', rest:'90s', category:'Back', done:false, weight:'' },
    { id:'e11', name:'Face Pull', sets:3, reps:'15-20', rest:'60s', category:'Rear Delt', done:false, weight:'' },
    { id:'e12', name:'Barbell Curl', sets:3, reps:'10-12', rest:'60s', category:'Biceps', done:false, weight:'' },
  ],
  fri: [
    { id:'e13', name:'Overhead Press', sets:4, reps:'8-10', rest:'90s', category:'Shoulders', done:false, weight:'' },
    { id:'e14', name:'Lateral Raise', sets:3, reps:'12-15', rest:'60s', category:'Shoulders', done:false, weight:'' },
    { id:'e15', name:'Deadlift', sets:3, reps:'5-6', rest:'2m', category:'Full Body', done:false, weight:'' },
  ],
  sat: [],
  sun: [],
};

const DAY_LABELS: Record<string, string> = {
  mon:'CHEST + TRIS', tue:'LEGS', wed:'REST / CARDIO',
  thu:'BACK + BICEPS', fri:'SHOULDERS + DEADLIFT', sat:'CARDIO / ACTIVE REST', sun:'FULL REST',
};

const CAT_COLORS: Record<string, string> = {
  Chest:'#B03030', Triceps:'#C07828', Legs:'#3A72B0', Hamstrings:'#4A8A40',
  Calves:'#4A8A40', Back:'#6B4F14', 'Rear Delt':'#5A5080', Biceps:'#C07828',
  Shoulders:'var(--gold)', 'Full Body':'var(--text)',
};

type TrainView = 'day' | 'week' | 'month';

export default function TrainPage() {
  const { S, setS, persist } = useApp();
  const today = new Date().toLocaleDateString('en-US', { weekday:'short' }).toLowerCase().slice(0,3);
  const [activeDay, setActiveDay] = useState(today in DEFAULT_WORKOUT ? today : 'mon');
  const [view, setView] = useState<TrainView>('day');
  const [monthOffset, setMonthOffset] = useState(0);

  const workout: Record<string, Exercise[]> = (S.workout as Record<string, Exercise[]> | undefined) ?? DEFAULT_WORKOUT;
  const dayExercises: Exercise[] = workout[activeDay] ?? DEFAULT_WORKOUT[activeDay] ?? [];

  const done  = dayExercises.filter(e => e.done).length;
  const total = dayExercises.length;
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

  function toggleDone(id: string) {
    const next = dayExercises.map(e => e.id === id ? { ...e, done: !e.done } : e);
    setS(prev => ({ ...prev, workout: { ...workout, [activeDay]: next } }));
    persist();
    if (!dayExercises.find(e => e.id === id)?.done) showToast('Exercise complete!');
  }
  function updateWeight(id: string, val: string) {
    const next = dayExercises.map(e => e.id === id ? { ...e, weight: val } : e);
    setS(prev => ({ ...prev, workout: { ...workout, [activeDay]: next } }));
  }
  function saveWeights() { persist(); showToast('Weights saved.'); }

  // Week completion summary
  const weekStats = DAYS_OF_WEEK.map(d => {
    const dk = d.toLowerCase().slice(0,3);
    const exs = workout[dk] ?? DEFAULT_WORKOUT[dk] ?? [];
    const doneCnt = exs.filter(e => e.done).length;
    return { dk, label: d, total: exs.length, done: doneCnt, pct: exs.length > 0 ? Math.round((doneCnt/exs.length)*100) : 0 };
  });
  const weekTotal = weekStats.reduce((s,d) => s+d.total, 0);
  const weekDone  = weekStats.reduce((s,d) => s+d.done, 0);
  const weekPct   = weekTotal > 0 ? Math.round((weekDone/weekTotal)*100) : 0;

  return (
    <div className="panel active" style={{ paddingTop:0, paddingLeft:0, paddingRight:0 }}>
      <div className="train-header" style={{ padding:'22px 18px 10px' }}>
        <div className="train-title">FIELD TRAINING</div>
        <div className="train-theme">M66 ACADEMY · ACHILLES BODY PROTOCOL</div>
      </div>

      {/* View tabs — sticky so always reachable without scrolling */}
      <div style={{
        position:'sticky', top:0, zIndex:15,
        background:'var(--black)', borderBottom:'1px solid var(--border)',
        padding:'8px 14px 10px',
      }}>
        <div style={{ display:'flex', gap:'6px' }}>
          {(['day','week','month'] as TrainView[]).map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              flex:1, padding:'8px 4px', borderRadius:'8px', fontSize:'11px', fontWeight:700,
              cursor:'pointer', letterSpacing:'0.5px', textTransform:'uppercase',
              background: view===v ? 'rgba(196,160,66,0.2)' : 'var(--card)',
              border:`1px solid ${view===v ? 'var(--gold)' : 'var(--border)'}`,
              color: view===v ? 'var(--gold)' : 'var(--muted)',
            }}>{v}</button>
          ))}
        </div>
      </div>

      {/* ── DAY VIEW ── */}
      {view === 'day' && (
        <>
          <div className="train-day-strip">
            {DAYS_OF_WEEK.map(d => {
              const dk = d.toLowerCase().slice(0,3);
              const isToday = dk === today, isActive = dk === activeDay;
              const dayEx = workout[dk] ?? DEFAULT_WORKOUT[dk] ?? [];
              const dayDone = dayEx.filter(e => e.done).length === dayEx.length && dayEx.length > 0;
              return (
                <div key={d} className={`train-day-pill${isActive?' tpill-active':''}${isToday?' tpill-today':''}`}
                  onClick={() => setActiveDay(dk)}>
                  <div className="tpill-label">{d}</div>
                  <div className="tpill-sub">{DAY_LABELS[dk]?.split(' ')[0] ?? ''}</div>
                  {dayDone && <div className="tpill-done">✓</div>}
                </div>
              );
            })}
          </div>
          <div className="train-stats-bar" style={{ margin:'0 14px 16px' }}>
            <div className="train-stat"><div className="ts-val">{total}</div><div className="ts-lbl">Exercises</div></div>
            <div className="train-stat"><div className="ts-val">{done}</div><div className="ts-lbl">Done</div></div>
            <div className="train-stat train-stat-pct">
              <div className="ts-pct-bar"><div className="ts-pct-fill" style={{ width:`${pct}%` }} /></div>
              <div className="ts-lbl">{pct}%</div>
            </div>
          </div>
          <div className="train-ex-list" style={{ paddingBottom:'16px' }}>
            {dayExercises.length === 0 ? (
              <div style={{ textAlign:'center', padding:'40px 0', color:'var(--muted)', fontSize:'12px' }}>
                {DAY_LABELS[activeDay] || 'Rest day. Recover hard.'}
              </div>
            ) : (
              dayExercises.map(ex => (
                <div key={ex.id} className={`train-ex-card${ex.done?' tex-done':''}`}>
                  <div className="tex-drag-handle">⋮⋮</div>
                  <div className="tex-body">
                    <div className="tex-top-row">
                      <div className="tex-cat-dot" style={{ background: CAT_COLORS[ex.category] || 'var(--gold)' }} />
                      <div className="tex-name">{ex.name}</div>
                      <div className="tex-cat-badge" style={{ color: CAT_COLORS[ex.category] || 'var(--gold)' }}>{ex.category}</div>
                    </div>
                    <div className="tex-sets-row">
                      <span className="tex-sets-chip">{ex.sets} SETS</span>
                      <span className="tex-reps-chip">{ex.reps} REPS</span>
                      <span className="tex-rest-chip">{ex.rest} REST</span>
                    </div>
                    {ex.notes && <div className="tex-notes">{ex.notes}</div>}
                    <div className="tex-log-row">
                      <input className="tex-weight-input" placeholder="Weight / notes..."
                        value={ex.weight || ''} onChange={e => updateWeight(ex.id, e.target.value)} onBlur={saveWeights} />
                      <label className="tex-done-label">
                        <input type="checkbox" className="tex-done-check" checked={!!ex.done} onChange={() => toggleDone(ex.id)} />
                        DONE
                      </label>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* ── WEEK VIEW ── */}
      {view === 'week' && (
        <div style={{ padding:'0 14px 16px' }}>
          {/* Week summary */}
          <div style={{ background:'var(--card)', border:'1px solid rgba(196,160,66,0.25)', borderRadius:'10px', padding:'14px', marginBottom:'14px' }}>
            <div style={{ fontSize:'10px', fontWeight:700, color:'var(--gold)', letterSpacing:'1px', marginBottom:'8px' }}>WEEK SUMMARY</div>
            <div style={{ height:'6px', background:'var(--border)', borderRadius:'3px', overflow:'hidden', marginBottom:'6px' }}>
              <div style={{ height:'100%', width:`${weekPct}%`, background:weekPct===100?'#34d399':'var(--gold)', borderRadius:'3px', transition:'width 0.3s' }} />
            </div>
            <div style={{ fontSize:'11px', color:'var(--muted)' }}>{weekDone}/{weekTotal} exercises · {weekPct}% complete</div>
          </div>
          {/* Day breakdown */}
          {weekStats.map(({ dk, label, total: t, done: d, pct: p }) => {
            const dayLabel = DAY_LABELS[dk];
            const isToday = dk === today;
            return (
              <div key={dk}
                style={{ display:'flex', alignItems:'center', gap:'12px', padding:'12px 0', borderBottom:'1px solid var(--border)', cursor:'pointer' }}
                onClick={() => { setActiveDay(dk); setView('day'); }}>
                <div style={{ width:'40px' }}>
                  <div style={{ fontSize:'11px', fontWeight:700, color: isToday ? 'var(--gold)' : 'var(--text)' }}>{label}</div>
                  <div style={{ fontSize:'8px', color:'var(--muted)' }}>{isToday ? 'TODAY' : ''}</div>
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:'10px', color:'var(--muted)', marginBottom:'4px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {dayLabel || '—'}
                  </div>
                  <div style={{ height:'4px', background:'var(--border)', borderRadius:'2px', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${p}%`, background: p===100?'#34d399':'var(--gold)', borderRadius:'2px' }} />
                  </div>
                </div>
                <div style={{ width:'52px', textAlign:'right' }}>
                  {t > 0
                    ? <span style={{ fontSize:'11px', fontWeight:700, color: p===100?'#34d399':'var(--text)' }}>{d}/{t}</span>
                    : <span style={{ fontSize:'10px', color:'var(--muted)' }}>Rest</span>}
                </div>
                <div style={{ fontSize:'16px', color:'var(--muted)' }}>›</div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── MONTH VIEW ── */}
      {view === 'month' && (
        <div style={{ padding:'0 14px 16px' }}>
          {/* Month nav */}
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'14px' }}>
            <button onClick={() => setMonthOffset(o => o-1)} style={navSt}>‹</button>
            <div style={{ fontSize:'13px', fontWeight:700 }}>
              {new Date(new Date().getFullYear(), new Date().getMonth() + monthOffset).toLocaleDateString('en-US',{month:'long',year:'numeric'})}
            </div>
            <button onClick={() => setMonthOffset(o => o+1)} style={navSt}>›</button>
          </div>
          {/* Calendar — shows workout days */}
          {(() => {
            const ref = new Date();
            ref.setMonth(ref.getMonth() + monthOffset);
            ref.setDate(1);
            const year = ref.getFullYear(), month = ref.getMonth();
            const firstMon = ref.getDay() === 0 ? 6 : ref.getDay() - 1;
            const daysInMonth = new Date(year, month+1, 0).getDate();
            const cells: (number|null)[] = [...Array(firstMon).fill(null), ...Array.from({length:daysInMonth},(_,i)=>i+1)];
            while (cells.length % 7 !== 0) cells.push(null);
            const todayStr = new Date().toISOString().split('T')[0];
            return (
              <>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:'2px', marginBottom:'4px' }}>
                  {['M','T','W','T','F','S','S'].map((d,i)=>(
                    <div key={i} style={{ textAlign:'center', fontSize:'9px', color:'var(--muted)', fontWeight:700, padding:'4px 0' }}>{d}</div>
                  ))}
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:'3px' }}>
                  {cells.map((day, idx) => {
                    if (!day) return <div key={idx} />;
                    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
                    const isToday = dateStr === todayStr;
                    const wdIdx = new Date(dateStr+'T12:00:00').getDay();
                    const wdMon = wdIdx === 0 ? 6 : wdIdx - 1;
                    const dk = ['mon','tue','wed','thu','fri','sat','sun'][wdMon];
                    const exs = workout[dk] ?? DEFAULT_WORKOUT[dk] ?? [];
                    const hasTrain = exs.length > 0;
                    const allDone = hasTrain && exs.filter(e=>e.done).length === exs.length;
                    return (
                      <div key={idx} onClick={() => { setActiveDay(dk); setView('day'); }}
                        style={{
                          aspectRatio:'1', borderRadius:'6px', display:'flex', flexDirection:'column',
                          alignItems:'center', justifyContent:'center', cursor:'pointer',
                          border: isToday ? '1px solid var(--gold)' : '1px solid transparent',
                          background: allDone ? 'rgba(52,211,153,0.15)' : hasTrain ? 'rgba(196,160,66,0.06)' : 'var(--card)',
                        }}>
                        <span style={{ fontSize:'11px', fontWeight: isToday?800:500, color: isToday?'var(--gold)':'var(--text)' }}>{day}</span>
                        {hasTrain && (
                          <div style={{ width:'4px', height:'4px', borderRadius:'50%', background: allDone?'#34d399':'var(--gold)', marginTop:'2px' }} />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div style={{ display:'flex', gap:'16px', marginTop:'12px', justifyContent:'center' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'4px', fontSize:'10px', color:'var(--muted)' }}>
                    <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:'var(--gold)' }} /> Training day
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:'4px', fontSize:'10px', color:'var(--muted)' }}>
                    <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:'#34d399' }} /> All complete
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Train Spotify */}
      <div style={{ padding: '0 14px 100px' }}>
        <SpotifyWidget context="train" label="Training" />
      </div>
    </div>
  );
}
const navSt: React.CSSProperties = {
  background:'var(--card)', border:'1px solid var(--border)', borderRadius:'8px',
  color:'var(--text)', padding:'6px 14px', fontSize:'16px', cursor:'pointer',
};
