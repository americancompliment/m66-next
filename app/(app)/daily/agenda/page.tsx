'use client';
import { useState, useEffect, useCallback } from 'react';
import { getSupabase } from '@/lib/supabase';
import { showToast } from '@/components/Toast';

// ─── Types ────────────────────────────────────────────────────────────────────
type Priority = 1 | 2 | 3;
type Status   = 'pending' | 'in_progress' | 'completed';
type ViewMode = 'day' | 'week' | 'month';

interface AgendaItem {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: Priority;
  status: Status;
  due_time: string | null;
  end_time: string | null;
  date: string;
}

// ─── Paris Pullen M66 Daily Template (from Field Manual) ──────────────────────
const M66_TEMPLATE: Omit<AgendaItem, 'id' | 'date'>[] = [
  { title: 'Morning Protocol — No phone first 30 min',  description: 'Win the first hour. Own the day.',                category: 'protocol', priority: 1, status: 'pending', due_time: '06:00' },
  { title: 'Hydrate + Cold Exposure (3 min minimum)',    description: 'Cold shower or plunge. Non-negotiable.',          category: 'protocol', priority: 1, status: 'pending', due_time: '06:15' },
  { title: 'Achilles Body Training',                     description: 'Minimum 1 hour. Achilles Body protocol.',         category: 'training', priority: 1, status: 'pending', due_time: '07:00' },
  { title: 'Read the Daily Law + Journal Interpretation',description: 'Read today\'s Pullen Law. Write interpretation.', category: 'protocol', priority: 1, status: 'pending', due_time: '09:30' },
  { title: 'Address the World — Dress the Part',         description: 'Get dressed at the HANDSOME standard.',          category: 'protocol', priority: 2, status: 'pending', due_time: '10:30' },
  { title: 'Work Block — Primary Focus',                 description: 'Deep work. Lock in. No noise.',                   category: 'work',     priority: 1, status: 'pending', due_time: '11:00' },
  { title: 'Feed the Body',                              description: 'Eat every day. Don\'t run empty.',                category: 'meal',     priority: 2, status: 'pending', due_time: '13:00' },
  { title: 'Build the Skill (1 hour minimum)',           description: 'Tailoring, content, or primary craft. No switching.', category: 'work', priority: 2, status: 'pending', due_time: '14:00' },
  { title: 'Content Creation / Documentation',           description: 'Film, journal, vlog, or blog — document what you consumed.', category: 'work', priority: 2, status: 'pending', due_time: '19:00' },
  { title: 'Review the Day + Mark The Day',              description: 'Wins, failures, what was learned. Close with Filed Day.', category: 'personal', priority: 2, status: 'pending', due_time: '21:00' },
  { title: 'Night Protocol — Prep Tomorrow',             description: 'Lay out clothes. Grooming. Prep the morning.',   category: 'protocol', priority: 1, status: 'pending', due_time: '22:00' },
  { title: 'The Quiet Block (30 min silence)',           description: 'No phone. No input. Last thing before sleep.',   category: 'protocol', priority: 2, status: 'pending', due_time: '22:30' },
];

// ─── Constants ────────────────────────────────────────────────────────────────
const DAYS     = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
const DAY_KEYS = ['mon','tue','wed','thu','fri','sat','sun'];

const CATEGORIES = ['protocol','work','meeting','goal','meal','personal','training'];
const CAT_COLORS: Record<string, string> = {
  protocol:'var(--gold)', work:'#3A72B0', meeting:'#9F7AEA',
  goal:'#34d399', meal:'#4A8A40', personal:'#6b7280', training:'#f87171',
};
const PRIORITY_META: Record<number, { label: string; color: string }> = {
  1: { label: 'HIGH', color: '#f87171' },
  2: { label: 'MED',  color: '#f59e0b' },
  3: { label: 'LOW',  color: '#6b7280' },
};

function todayDayKey() {
  return new Date().toLocaleDateString('en-US',{weekday:'short'}).toLowerCase().slice(0,3);
}
function getISODate(dayKey: string): string {
  const today = new Date();
  const todayIdx = today.getDay() === 0 ? 6 : today.getDay() - 1;
  const targetIdx = DAY_KEYS.indexOf(dayKey);
  const d = new Date(today);
  d.setDate(d.getDate() + (targetIdx - todayIdx));
  return d.toISOString().split('T')[0];
}
function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}
function formatDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
}

const BLANK = { title:'', description:'', category:'work', priority: 2 as Priority, due_time:'', end_time:'', status:'pending' as Status };

function calcDuration(start: string, end: string): string {
  if (!start || !end) return '';
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins <= 0) return '';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function sortByTime(arr: AgendaItem[]): AgendaItem[] {
  return [...arr].sort((a, b) => {
    if (!a.due_time && !b.due_time) return 0;
    if (!a.due_time) return 1;
    if (!b.due_time) return -1;
    return a.due_time.localeCompare(b.due_time);
  });
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function AgendaPage() {
  const [view, setView]           = useState<ViewMode>('day');
  const [activeDay, setActiveDay] = useState(todayDayKey);
  const [items, setItems]         = useState<Record<string, AgendaItem[]>>({});
  const [monthItems, setMonthItems] = useState<Record<string, AgendaItem[]>>({});
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem]   = useState<AgendaItem | null>(null);
  const [form, setForm]           = useState(BLANK);
  const [saving, setSaving]       = useState(false);
  const [autoFilling, setAutoFilling] = useState(false);
  const supabase = getSupabase();

  const now = new Date();
  const [monthYear, setMonthYear] = useState({ year: now.getFullYear(), month: now.getMonth() });

  // ── Load this week ────────────────────────────────────────────────────────
  const loadWeek = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const dates = DAY_KEYS.map(dk => getISODate(dk));
    const { data } = await supabase
      .from('agenda_items')
      .select('id,title,description,category,priority,status,due_time,end_time,date')
      .eq('user_id', user.id)
      .gte('date', dates[0]).lte('date', dates[6])
      .order('due_time', { ascending: true, nullsFirst: false })
      .order('priority');
    const bucketed: Record<string, AgendaItem[]> = {};
    DAY_KEYS.forEach(dk => { bucketed[dk] = []; });
    (data || []).forEach((item: AgendaItem) => {
      const dk = DAY_KEYS[dates.indexOf(item.date)];
      if (dk) bucketed[dk].push(item);
    });
    setItems(bucketed);
    setLoading(false);
  }, [supabase]);

  // ── Load a month ──────────────────────────────────────────────────────────
  const loadMonth = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { year, month } = monthYear;
    const first = `${year}-${String(month+1).padStart(2,'0')}-01`;
    const last  = `${year}-${String(month+1).padStart(2,'0')}-${String(getDaysInMonth(year,month)).padStart(2,'0')}`;
    const { data } = await supabase
      .from('agenda_items')
      .select('id,title,description,category,priority,status,due_time,end_time,date')
      .eq('user_id', user.id)
      .gte('date', first).lte('date', last);
    const bucketed: Record<string, AgendaItem[]> = {};
    (data || []).forEach((item: AgendaItem) => {
      if (!bucketed[item.date]) bucketed[item.date] = [];
      bucketed[item.date].push(item);
    });
    setMonthItems(bucketed);
  }, [supabase, monthYear]);

  useEffect(() => { loadWeek(); }, [loadWeek]);
  useEffect(() => { if (view === 'month') loadMonth(); }, [view, loadMonth]);

  // ── Auto-fill today from M66 template ────────────────────────────────────
  async function autoFill() {
    const dayItems = items[activeDay] || [];
    if (dayItems.length > 0) {
      showToast('Day already has blocks — only filling empty slots');
    }
    setAutoFilling(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setAutoFilling(false); return; }
    const date = getISODate(activeDay);
    const existingTimes = new Set(dayItems.map(i => i.due_time));
    const toInsert = M66_TEMPLATE
      .filter(t => !existingTimes.has(t.due_time))
      .map(t => ({ ...t, user_id: user.id, date }));
    if (toInsert.length === 0) { showToast('All slots already filled'); setAutoFilling(false); return; }
    await supabase.from('agenda_items').insert(toInsert);
    showToast(`✓ ${toInsert.length} blocks added from M66 template`);
    loadWeek();
    setAutoFilling(false);
  }

  // ── Save item ──────────────────────────────────────────────────────────────
  async function saveItem() {
    if (!form.title.trim()) { showToast('Add a title'); return; }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const payload = {
      user_id: user.id,
      title: form.title.trim(),
      description: form.description?.trim() || null,
      category: form.category,
      priority: form.priority,
      status: form.status,
      due_time: form.due_time || null,
      end_time: form.end_time || null,
      date: getISODate(activeDay),
      updated_at: new Date().toISOString(),
    };
    if (editItem) {
      await supabase.from('agenda_items').update(payload).eq('id', editItem.id);
      showToast('Block updated');
    } else {
      await supabase.from('agenda_items').insert(payload);
      showToast('Block added');
    }
    setShowModal(false); setEditItem(null); setForm(BLANK); setSaving(false);
    loadWeek();
  }

  async function deleteItem(id: string) {
    await supabase.from('agenda_items').delete().eq('id', id);
    setShowModal(false); setEditItem(null);
    showToast('Removed');
    loadWeek();
  }

  async function toggleComplete(item: AgendaItem) {
    const done = item.status === 'completed';
    await supabase.from('agenda_items').update({
      status: done ? 'pending' : 'completed',
      completed_at: done ? null : new Date().toISOString(),
    }).eq('id', item.id);
    if (!done) showToast('✓ Complete');
    loadWeek();
  }

  function openAdd()  { setEditItem(null); setForm(BLANK); setShowModal(true); }
  function openEdit(item: AgendaItem) {
    setEditItem(item);
    setForm({ title: item.title, description: item.description || '', category: item.category || 'work', priority: item.priority, due_time: item.due_time || '', end_time: item.end_time || '', status: item.status });
    setShowModal(true);
  }

  const dayItems  = sortByTime(items[activeDay] || []);
  const pending   = dayItems.filter(i => i.status !== 'completed');
  const completed = dayItems.filter(i => i.status === 'completed');

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'14px', flexWrap:'wrap', gap:'8px' }}>
        <div>
          <h2 style={{ margin:0 }}>Agenda</h2>
          <div style={{ fontSize:'11px', color:'var(--muted)', marginTop:'3px' }}>
            {view === 'day' && (dayItems.length > 0 ? `${completed.length}/${dayItems.length} complete` : 'No blocks today')}
            {view === 'week' && 'This week'}
            {view === 'month' && `${new Date(monthYear.year, monthYear.month).toLocaleDateString('en-US',{month:'long',year:'numeric'})}`}
          </div>
        </div>
        <div style={{ display:'flex', gap:'6px' }}>
          {view === 'day' && (
            <>
              <button
                onClick={autoFill}
                disabled={autoFilling}
                style={{ fontSize:'9px', padding:'6px 10px', background:'rgba(196,160,66,0.1)', border:'1px solid rgba(196,160,66,0.3)', borderRadius:'6px', color:'var(--gold)', cursor:'pointer', fontWeight:700 }}
              >
                {autoFilling ? '...' : '⚡ M66'}
              </button>
              <button className="btn-gold" onClick={openAdd} style={{ fontSize:'11px', padding:'6px 12px' }}>+ BLOCK</button>
            </>
          )}
        </div>
      </div>

      {/* View tabs — sticky so always accessible when content is long */}
      <div style={{
        position:'sticky', top:0, zIndex:15,
        background:'var(--black)', borderBottom:'1px solid var(--border)',
        padding:'0 0 10px', marginBottom:'14px',
      }}>
        <div style={{ display:'flex', gap:'6px' }}>
          {(['day','week','month'] as ViewMode[]).map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              flex:1, padding:'8px 4px', borderRadius:'8px', fontSize:'11px', fontWeight:700,
              cursor:'pointer', letterSpacing:'0.5px', textTransform:'uppercase',
              background: view === v ? 'rgba(196,160,66,0.2)' : 'var(--card)',
              border: `1px solid ${view === v ? 'var(--gold)' : 'var(--border)'}`,
              color: view === v ? 'var(--gold)' : 'var(--muted)',
            }}>{v}</button>
          ))}
        </div>
      </div>

      {/* ── DAY VIEW ─────────────────────────────────────────────────────── */}
      {view === 'day' && (
        <>
          {/* Day pills */}
          <div style={{ display:'flex', gap:'6px', overflowX:'auto', scrollbarWidth:'none', paddingBottom:'4px', marginBottom:'12px' }}>
            {DAYS.map((d, i) => {
              const dk = DAY_KEYS[i];
              const count = (items[dk]||[]).length;
              const allDone = count > 0 && (items[dk]||[]).every(it => it.status === 'completed');
              const isToday = dk === todayDayKey();
              return (
                <button key={d} onClick={() => setActiveDay(dk)}
                  className={`day-pill${activeDay===dk?' active':''}`}
                  style={{ flexShrink:0, minWidth:'50px', position:'relative' }}>
                  {d}
                  {isToday && <span style={{ position:'absolute', top:'-3px', right:'-3px', width:'6px', height:'6px', borderRadius:'50%', background:'var(--gold)' }} />}
                  {count > 0 && (
                    <span style={{ position:'absolute', bottom:'-3px', left:'50%', transform:'translateX(-50%)', fontSize:'7px', color: allDone ? '#34d399' : 'var(--muted)' }}>
                      {allDone ? '✓' : count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Date label */}
          <div className="law-source" style={{ marginBottom:'10px' }}>
            {DAYS[DAY_KEYS.indexOf(activeDay)]} · {formatDate(getISODate(activeDay))}
          </div>

          {loading ? (
            <div style={{ textAlign:'center', color:'var(--muted)', padding:'40px 0' }}>Loading...</div>
          ) : dayItems.length === 0 ? (
            <div className="card" style={{ textAlign:'center', padding:'28px' }}>
              <p style={{ color:'var(--muted)', fontSize:'12px', marginBottom:'12px' }}>No blocks scheduled.</p>
              <div style={{ display:'flex', gap:'8px', justifyContent:'center' }}>
                <button className="btn-outline" style={{ fontSize:'10px' }} onClick={autoFill} disabled={autoFilling}>
                  {autoFilling ? '...' : '⚡ Auto-fill M66 Template'}
                </button>
                <button className="btn-gold" style={{ fontSize:'10px' }} onClick={openAdd}>+ Add Block</button>
              </div>
            </div>
          ) : (
            <>
              {pending.map(item => <AgendaBlock key={item.id} item={item} onToggle={() => toggleComplete(item)} onEdit={() => openEdit(item)} />)}
              {completed.length > 0 && (
                <div style={{ marginTop:'16px' }}>
                  <div style={{ fontSize:'10px', color:'#34d399', fontWeight:700, letterSpacing:'1px', marginBottom:'8px' }}>COMPLETED — {completed.length}</div>
                  {completed.map(item => <AgendaBlock key={item.id} item={item} onToggle={() => toggleComplete(item)} onEdit={() => openEdit(item)} dim />)}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* ── WEEK VIEW ────────────────────────────────────────────────────── */}
      {view === 'week' && (
        <div>
          {DAYS.map((d, i) => {
            const dk = DAY_KEYS[i];
            const dayArr = items[dk] || [];
            const done = dayArr.filter(it => it.status === 'completed').length;
            const total = dayArr.length;
            const pct = total > 0 ? Math.round((done/total)*100) : 0;
            const isToday = dk === todayDayKey();
            return (
              <div key={dk} style={{ marginBottom:'10px', background:'var(--card)', border:`1px solid ${isToday ? 'rgba(196,160,66,0.4)' : 'var(--border)'}`, borderRadius:'10px', overflow:'hidden' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'10px', padding:'12px 14px', cursor:'pointer' }}
                  onClick={() => { setView('day'); setActiveDay(dk); }}>
                  <div style={{ minWidth:'60px' }}>
                    <div style={{ fontSize:'12px', fontWeight:700, color: isToday ? 'var(--gold)' : 'var(--text)' }}>{d}</div>
                    <div style={{ fontSize:'9px', color:'var(--muted)' }}>{formatDate(getISODate(dk))}</div>
                  </div>
                  <div style={{ flex:1 }}>
                    {total > 0 ? (
                      <>
                        <div style={{ height:'4px', background:'var(--border)', borderRadius:'2px', marginBottom:'4px', overflow:'hidden' }}>
                          <div style={{ height:'100%', width:`${pct}%`, background: pct===100 ? '#34d399' : 'var(--gold)', borderRadius:'2px', transition:'width 0.3s' }} />
                        </div>
                        <div style={{ fontSize:'10px', color:'var(--muted)' }}>{done}/{total} complete · {pct}%</div>
                      </>
                    ) : (
                      <div style={{ fontSize:'10px', color:'var(--muted)' }}>No blocks</div>
                    )}
                  </div>
                  <div style={{ fontSize:'18px', color:'var(--muted)' }}>›</div>
                </div>
                {/* Top 3 blocks preview */}
                {dayArr.slice(0,3).map(item => (
                  <div key={item.id} style={{ display:'flex', alignItems:'center', gap:'8px', padding:'6px 14px 6px 24px', borderTop:'1px solid var(--border)', opacity: item.status==='completed' ? 0.5 : 1 }}>
                    <div style={{ width:'3px', height:'14px', borderRadius:'2px', background: CAT_COLORS[item.category||'work'] || 'var(--gold)', flexShrink:0 }} />
                    {item.due_time && <span style={{ fontSize:'9px', color:'var(--muted)', width:'36px', flexShrink:0 }}>{item.due_time.slice(0,5)}</span>}
                    <span style={{ fontSize:'11px', flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', textDecoration: item.status==='completed' ? 'line-through' : 'none' }}>{item.title}</span>
                    {item.status==='completed' && <span style={{ fontSize:'10px', color:'#34d399' }}>✓</span>}
                  </div>
                ))}
                {dayArr.length > 3 && <div style={{ fontSize:'10px', color:'var(--muted)', padding:'4px 14px 8px 24px' }}>+{dayArr.length-3} more</div>}
              </div>
            );
          })}
        </div>
      )}

      {/* ── MONTH VIEW ───────────────────────────────────────────────────── */}
      {view === 'month' && (
        <div>
          {/* Month nav */}
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'14px' }}>
            <button onClick={() => setMonthYear(mv => { const d = new Date(mv.year, mv.month-1); return { year: d.getFullYear(), month: d.getMonth() }; })}
              style={navBtn}>‹</button>
            <div style={{ fontSize:'13px', fontWeight:700 }}>
              {new Date(monthYear.year, monthYear.month).toLocaleDateString('en-US',{month:'long',year:'numeric'})}
            </div>
            <button onClick={() => setMonthYear(mv => { const d = new Date(mv.year, mv.month+1); return { year: d.getFullYear(), month: d.getMonth() }; })}
              style={navBtn}>›</button>
          </div>
          {/* Day-of-week headers */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:'2px', marginBottom:'4px' }}>
            {['M','T','W','T','F','S','S'].map((d,i) => (
              <div key={i} style={{ textAlign:'center', fontSize:'9px', color:'var(--muted)', fontWeight:700, padding:'4px 0' }}>{d}</div>
            ))}
          </div>
          {/* Calendar grid */}
          {(() => {
            const { year, month } = monthYear;
            const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
            const firstMon = firstDay === 0 ? 6 : firstDay - 1; // 0=Mon
            const daysInMonth = getDaysInMonth(year, month);
            const cells: (number|null)[] = [...Array(firstMon).fill(null), ...Array.from({length:daysInMonth},(_,i)=>i+1)];
            while (cells.length % 7 !== 0) cells.push(null);
            const todayStr = new Date().toISOString().split('T')[0];
            return (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:'3px' }}>
                {cells.map((day, idx) => {
                  if (!day) return <div key={idx} />;
                  const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
                  const dayArr  = monthItems[dateStr] || [];
                  const allDone = dayArr.length > 0 && dayArr.every(i => i.status === 'completed');
                  const hasPending = dayArr.some(i => i.status !== 'completed');
                  const isToday = dateStr === todayStr;
                  return (
                    <div key={idx}
                      style={{
                        aspectRatio:'1', borderRadius:'8px', display:'flex', flexDirection:'column',
                        alignItems:'center', justifyContent:'center', cursor:'pointer', position:'relative',
                        border: isToday ? '1px solid var(--gold)' : '1px solid transparent',
                        background: allDone ? 'rgba(52,211,153,0.12)' : hasPending ? 'rgba(196,160,66,0.08)' : 'var(--card)',
                      }}
                      onClick={() => {
                        // Jump to nearest weekday in week view
                        const d = new Date(dateStr + 'T12:00:00');
                        const wdIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;
                        setActiveDay(DAY_KEYS[wdIdx]);
                        setView('day');
                      }}
                    >
                      <span style={{ fontSize:'11px', fontWeight: isToday ? 800 : 500, color: isToday ? 'var(--gold)' : 'var(--text)' }}>{day}</span>
                      {dayArr.length > 0 && (
                        <div style={{ position:'absolute', bottom:'3px', display:'flex', gap:'2px' }}>
                          {dayArr.slice(0,3).map((_, di) => (
                            <div key={di} style={{ width:'4px', height:'4px', borderRadius:'50%', background: allDone ? '#34d399' : 'var(--gold)' }} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
          {/* Legend */}
          <div style={{ display:'flex', gap:'16px', marginTop:'12px', justifyContent:'center' }}>
            <div style={{ display:'flex', alignItems:'center', gap:'4px', fontSize:'10px', color:'var(--muted)' }}>
              <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:'var(--gold)' }} /> Has blocks
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:'4px', fontSize:'10px', color:'var(--muted)' }}>
              <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:'#34d399' }} /> All complete
            </div>
          </div>
        </div>
      )}

      {/* ── Modal ── */}
      {showModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', zIndex:1000, display:'flex', alignItems:'flex-end' }}
          onClick={() => setShowModal(false)}>
          <div style={{ width:'100%', background:'#111', borderRadius:'16px 16px 0 0', padding:'24px 20px', paddingBottom:'calc(env(safe-area-inset-bottom,0px) + 24px)', maxHeight:'85vh', overflowY:'auto' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom:'16px', color:'var(--gold)' }}>{editItem ? 'Edit Block' : 'Add Block'}</h3>
            <label>Title *</label>
            <input type="text" value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))} placeholder="Block name..." />
            <label>Category</label>
            <select value={form.category} onChange={e => setForm(f=>({...f,category:e.target.value}))} style={selSt}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
            </select>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px' }}>
              <div><label>Priority</label>
                <select value={form.priority} onChange={e=>setForm(f=>({...f,priority:Number(e.target.value) as Priority}))} style={selSt}>
                  <option value={1}>🔴 High</option><option value={2}>🟡 Medium</option><option value={3}>⚪ Low</option>
                </select></div>
              <div>
                <label>Start Time</label>
                <input type="time" value={form.due_time||''} onChange={e=>setForm(f=>({...f,due_time:e.target.value}))} />
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px' }}>
              <div>
                <label>End Time</label>
                <input type="time" value={form.end_time||''} onChange={e=>setForm(f=>({...f,end_time:e.target.value}))} />
              </div>
              <div style={{ display:'flex', flexDirection:'column', justifyContent:'flex-end', paddingBottom:'2px' }}>
                {form.due_time && form.end_time && calcDuration(form.due_time, form.end_time) && (
                  <div style={{ fontSize:'11px', color:'var(--gold)', fontWeight:700, padding:'10px 0 2px' }}>
                    ⏱ {calcDuration(form.due_time, form.end_time)}
                  </div>
                )}
              </div>
            </div>
            <label>Notes</label>
            <input type="text" value={form.description||''} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="Optional..." />
            <div style={{ display:'flex', gap:'8px', marginTop:'16px' }}>
              {editItem && <button className="btn-outline" style={{ borderColor:'#703030',color:'#C05050',fontSize:'11px' }} onClick={()=>deleteItem(editItem.id)}>DELETE</button>}
              <button className="btn-outline" style={{ flex:1 }} onClick={()=>setShowModal(false)}>CANCEL</button>
              <button className="btn-gold" style={{ flex:2, opacity:saving?0.6:1 }} onClick={saveItem} disabled={saving}>
                {saving?'SAVING...':'SAVE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── AgendaBlock ──────────────────────────────────────────────────────────────
function AgendaBlock({ item, onToggle, onEdit, dim }: {
  item: AgendaItem; onToggle:()=>void; onEdit:()=>void; dim?: boolean;
}) {
  const catColor = CAT_COLORS[item.category||'work'] || 'var(--gold)';
  const pri = PRIORITY_META[item.priority];
  const dur = item.due_time && item.end_time ? calcDuration(item.due_time, item.end_time) : '';
  return (
    <div style={{ display:'flex', gap:'10px', padding:'12px 0', borderBottom:'1px solid var(--border)', opacity:dim?0.5:1 }}>
      <div style={{ width:'46px', flexShrink:0, textAlign:'right' }}>
        {item.due_time ? (
          <>
            <div style={{ fontSize:'11px', fontWeight:700 }}>{item.due_time.slice(0,5)}</div>
            {item.end_time && <div style={{ fontSize:'9px', color:'var(--muted)' }}>{item.end_time.slice(0,5)}</div>}
            {dur && <div style={{ fontSize:'8px', color:'var(--gold)', fontWeight:700, marginTop:'1px' }}>{dur}</div>}
          </>
        ) : (
          <div style={{ fontSize:'9px', color:'var(--muted)' }}>—</div>
        )}
      </div>
      <div style={{ width:'3px', borderRadius:'2px', background:catColor, flexShrink:0, alignSelf:'stretch' }} />
      <div style={{ flex:1, minWidth:0 }} onClick={onEdit}>
        <div style={{ display:'flex', alignItems:'center', gap:'6px', marginBottom:'2px' }}>
          <div style={{ fontSize:'13px', fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.title}</div>
          <span style={{ fontSize:'8px', padding:'1px 5px', borderRadius:'3px', fontWeight:700, flexShrink:0,
            background:`${pri.color}22`, color:pri.color, border:`1px solid ${pri.color}44` }}>{pri.label}</span>
        </div>
        {item.description && <div style={{ fontSize:'11px', color:'var(--muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.description}</div>}
      </div>
      <button onClick={onToggle} style={{
        width:'28px', height:'28px', borderRadius:'50%', flexShrink:0, cursor:'pointer',
        border:`2px solid ${item.status==='completed'?'#34d399':'var(--border)'}`,
        background:item.status==='completed'?'#34d39922':'transparent',
        color:'#34d399', fontSize:'12px', fontWeight:700,
        display:'flex', alignItems:'center', justifyContent:'center',
      }}>{item.status==='completed'?'✓':''}</button>
    </div>
  );
}

// ─── Style helpers ────────────────────────────────────────────────────────────
const selSt: React.CSSProperties = {
  width:'100%', background:'var(--card)', border:'1px solid var(--border)',
  color:'var(--text)', borderRadius:'6px', padding:'10px 12px', fontSize:'13px', cursor:'pointer',
};
const navBtn: React.CSSProperties = {
  background:'var(--card)', border:'1px solid var(--border)', borderRadius:'8px',
  color:'var(--text)', padding:'6px 14px', fontSize:'16px', cursor:'pointer',
};
