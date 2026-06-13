'use client';
import { useRouter } from 'next/navigation';

interface Props { onClose: () => void; }

const ITEMS = [
  { icon: '✦',  label: 'Briefs',       href: '/briefs'   },
  { icon: '📜', label: 'Pullen Laws',  href: '/laws'     },
  { icon: '✍',  label: 'Journal',      href: '/journal'  },
  { icon: '🎵', label: 'Sound',        href: '/sound'    },
  { icon: '⚡', label: 'Rules',        href: '/rules'    },
  { icon: '👤', label: 'Profile',      href: '/profile'  },
];

export default function MoreSheet({ onClose }: Props) {
  const router = useRouter();
  function go(href: string) { router.push(href); onClose(); }

  return (
    <div id="more-sheet" className="open" onClick={onClose}>
      <div className="more-inner" onClick={e => e.stopPropagation()}>
        <div className="more-handle" />
        {ITEMS.map(item => (
          <button key={item.href} className="more-item" onClick={() => go(item.href)}>
            <span className="more-icon">{item.icon}</span>{item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
