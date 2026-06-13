'use client';
import { useState, useRef } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { LAWS } from '@/lib/laws';
import { lawKey, todayKey, todayNum } from '@/lib/utils';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getResponse(input: string, S: any): string {
  const q = input.toLowerCase().trim();

  if (/\b(law|pullen|today.s law)\b/.test(q)) {
    const lk = lawKey(todayKey(), S.startDate);
    const law = LAWS[lk];
    if (law) return `"${law.title}" — ${law.text}`;
    return 'No law on record. Set your start date in Profile to activate the Laws.';
  }

  if (/\b(m66|academy|grid|streak|xp|progress|days)\b/.test(q)) {
    const dayN = S.startDate ? todayNum(S.startDate) : 1;
    const filed = Object.values(S.dailyLogs || {}).filter((l: {filed?: boolean}) => l.filed).length;
    return `M66 Academy — Day ${dayN} of 66. ${filed} days filed. ${S.totalXP || 0} XP on record.`;
  }

  if (/\b(ops|operations|daily|checkin|check.in|protocol|rules)\b/.test(q)) {
    const dayN = S.startDate ? todayNum(S.startDate) : 1;
    return `Day ${dayN} operations standing. Navigate to Ops to file your rules and earn XP.`;
  }

  if (/\b(agent|council|atlas|chronos|mercury|muse|oracle|sentinel)\b/.test(q)) {
    return 'Agent Council: ATLAS (Intel) · CHRONOS (Time) · MERCURY (Comms, standby) · MUSE (Creative) · ORACLE (Finance, standby) · SENTINEL (Ops)';
  }

  if (/\b(brief|briefs|intel|intelligence|field)\b/.test(q)) {
    return 'Field Intelligence module active. Navigate to Briefs to log your takes — text, audio, or video.';
  }

  if (/\b(agenda|calendar|schedule|today|tasks)\b/.test(q)) {
    return 'Your agenda is in the Ops module. Navigate to Ops → Agenda for a full schedule view.';
  }

  if (/\b(train|workout|physical|lift|gym|exercise)\b/.test(q)) {
    return 'Physical Operations tracked in the Train module. Log sets, reps, and weights each session.';
  }

  if (/\b(library|book|film|read|watch|canon)\b/.test(q)) {
    return 'The Intelligence Library holds your canon — books, films, TV. Everything that sharpens the operator.';
  }

  if (/\b(jada|foxx|paris|family)\b/.test(q)) {
    return 'Family intelligence secured. All operations are ultimately in service of what matters.';
  }

  if (/\b(journal|log|write|entry)\b/.test(q)) {
    return 'Mission Log is active. Navigate to Briefs → Journal to record your field observations.';
  }

  if (/\b(status|systems|online|ready|hello|hi)\b/.test(q)) {
    const dayN = S.startDate ? todayNum(S.startDate) : 1;
    return `All systems nominal. Day ${dayN} protocol active. What's your directive?`;
  }

  if (/\b(help|commands|what can)\b/.test(q)) {
    return 'Directives: law · m66 · ops · agents · brief · agenda · train · library · status — or ask me anything.';
  }

  return 'Acknowledged. Directive logged. What sector needs attention?';
}

export default function JaniceChat() {
  const { S } = useApp();
  const [input, setInput] = useState('');
  const [response, setResponse] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function send() {
    const trimmed = input.trim();
    if (!trimmed) return;
    setResponse(getResponse(trimmed, S));
    setOpen(true);
    setInput('');
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter') send();
    if (e.key === 'Escape') { setOpen(false); setInput(''); }
  }

  return (
    <div className="janice-chat-bar">
      {open && response && (
        <div className="janice-response">
          <div className="janice-response-label">JANICE</div>
          <div className="janice-response-text">{response}</div>
          <button className="janice-response-close" onClick={() => setOpen(false)}>✕</button>
        </div>
      )}
      <div className="janice-input-row">
        <div className="janice-signal" />
        <input
          ref={inputRef}
          type="text"
          className="janice-input"
          placeholder="Brief JANICE..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <button className="janice-send" onClick={send} disabled={!input.trim()}>→</button>
      </div>
    </div>
  );
}
