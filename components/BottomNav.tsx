'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { id: 'mission',  label: 'Intel',    icon: '◈',  href: '/mission'  },
  { id: 'daily',    label: 'Ops',      icon: '☀',  href: '/daily'    },
  { id: 'train',    label: 'Physical', icon: '△',  href: '/train'    },
  { id: 'library',  label: 'Library',  icon: '◻',  href: '/library'  },
  { id: 'progress', label: 'Progress', icon: '◉',  href: '/progress' },
  { id: 'briefs',   label: 'Briefs',   icon: '✦',  href: '/briefs'   },
];

const BRIEFS_PATHS  = ['/briefs', '/journal', '/sound', '/rules', '/laws'];
const LIBRARY_PATHS = ['/library'];

export default function BottomNav() {
  const pathname = usePathname();

  function isActive(tab: typeof TABS[0]) {
    if (tab.id === 'daily')   return pathname.startsWith('/daily');
    if (tab.id === 'briefs')  return BRIEFS_PATHS.some(p => pathname.startsWith(p));
    if (tab.id === 'library') return LIBRARY_PATHS.some(p => pathname.startsWith(p));
    return pathname.startsWith(tab.href);
  }

  return (
    <nav className="bottom-nav">
      {TABS.map(tab => (
        <Link key={tab.id} href={tab.href} className={`bnav-btn${isActive(tab) ? ' active' : ''}`}>
          <div className="bnav-bar" />
          <div className="bnav-icon">{tab.icon}</div>
          <div>{tab.label}</div>
        </Link>
      ))}
    </nav>
  );
}
