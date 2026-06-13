'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PILLS = [
  { label: '☀ Morning', href: '/daily/morning' },
  { label: '✓ Check In', href: '/daily/checkin' },
  { label: '📋 Agenda',  href: '/daily/agenda'  },
  { label: '📜 Laws',    href: '/daily/laws'    },
  { label: '🌙 Night',   href: '/daily/night'   },
];

export default function DailyPillsBar() {
  const pathname = usePathname();
  return (
    <div id="daily-pills-bar" className="active">
      {PILLS.map(p => (
        <Link key={p.href} href={p.href}
          className={`dpill-btn${pathname === p.href ? ' active' : ''}`}>
          {p.label}
        </Link>
      ))}
    </div>
  );
}
