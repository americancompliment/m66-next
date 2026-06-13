// ─── DATE UTILS ───────────────────────────────────────────
export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return toKey(new Date());
}

export function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dayNum(k: string, startDate: string | null): number {
  if (!startDate) return 1;
  const start = parseKey(startDate);
  const target = parseKey(k);
  return Math.floor((target.getTime() - start.getTime()) / 86400000) + 1;
}

export function todayNum(startDate: string | null): number {
  return dayNum(todayKey(), startDate);
}

export function dayToDate(n: number, startDate: string): Date {
  const start = parseKey(startDate);
  return new Date(start.getTime() + (n - 1) * 86400000);
}

export function lawKey(k: string, startDate: string | null): string {
  const dayN = Math.max(1, Math.min(66, dayNum(k, startDate)));
  const base = new Date(2000, 5, 1); // June 1 as law-index base
  const lawDate = new Date(base.getTime() + (dayN - 1) * 86400000);
  return `${lawDate.getMonth() + 1}/${lawDate.getDate()}`;
}

export function fmt(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function act(n: number): 1 | 2 | 3 {
  return n <= 22 ? 1 : n <= 44 ? 2 : 3;
}

// ─── USERNAME UTILS ───────────────────────────────────────
const _CIPHER_PREFIXES = [
  'ghost','iron','onyx','cipher','steel','cobalt','chrome',
  'shadow','sable','midnight','navy','carbon','crown','jade','noir','scarlet',
  'obsidian','slate','velvet','silent','golden','eclipse','apex','rival'
];
const _CIPHER_SUFFIXES = [
  'protocol','brief','code','foxx','operative','six','zero',
  'agent','envoy','signal','brief','move','standard','method','law','form'
];

export function generateCipherName(): string {
  const p = _CIPHER_PREFIXES[Math.floor(Math.random() * _CIPHER_PREFIXES.length)];
  const s = _CIPHER_SUFFIXES[Math.floor(Math.random() * _CIPHER_SUFFIXES.length)];
  return `${p}_${s}`;
}

export function validateUsername(val: string): string | null {
  if (!val) return 'Username is required.';
  if (val.length > 30) return 'Username must be 30 characters or less.';
  if (!/^[a-zA-Z0-9._]+$/.test(val)) return 'Only letters, numbers, underscores, and periods allowed.';
  if (/^[._]|[._]$/.test(val)) return "Username can't start or end with a period or underscore.";
  if (/[._]{2}/.test(val)) return "Username can't have two periods or underscores in a row.";
  return null;
}

// ─── XP / LEVEL ───────────────────────────────────────────
export const LEVELS = [
  { name: 'Becoming',   min: 0 },
  { name: 'Operative',  min: 1000 },
  { name: 'Field Agent',min: 3000 },
  { name: 'Specialist', min: 6000 },
  { name: 'Agent Foxx', min: 10000 },
];

export function getLevel(xp: number): string {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].min) return LEVELS[i].name;
  }
  return 'Becoming';
}
