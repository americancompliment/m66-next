'use client';
import { useApp } from '@/lib/context/AppContext';
import { getSupabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { getLevel } from '@/lib/utils';

export default function UserMenu({ onClose }: { onClose: () => void }) {
  const { S, currentUser } = useApp();
  const router = useRouter();
  const sb = getSupabase();
  const level = getLevel(S.totalXP);
  const avatarUrl = S.avatarUrl;
  const name = S.cipherName || currentUser?.email?.split('@')[0] || 'Agent';

  async function handleSignOut() {
    await sb.auth.signOut();
    router.push('/auth');
    onClose();
  }

  function go(path: string) { router.push(path); onClose(); }

  const ITEMS = [
    { icon: '👤', label: 'Agent Profile',   path: '/profile'   },
    { icon: '◉',  label: 'Progress',        path: '/progress'  },
    { icon: '📚', label: 'Library',          path: '/library'   },
    { icon: '⚡', label: 'Rules',            path: '/rules'     },
    { icon: '⚙',  label: 'Sound',           path: '/sound'     },
  ];

  return (
    <div id="user-menu" className="open" onClick={onClose}>
      <div className="user-menu-box" onClick={e => e.stopPropagation()}>
        {/* Identity header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 16px 14px', borderBottom: '1px solid var(--border)' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '50%',
            border: '2px solid var(--gold)', background: '#1a1a1a',
            overflow: 'hidden', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {avatarUrl
              ? <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--gold)' }}>{name[0]?.toUpperCase()}</span>}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
            <div style={{ fontSize: '11px', color: 'var(--gold)', fontWeight: 600 }}>{level} · {S.totalXP} XP</div>
            <div style={{ fontSize: '10px', color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {currentUser?.email}
            </div>
          </div>
        </div>

        {/* Nav items */}
        {ITEMS.map(item => (
          <div key={item.path} className="user-menu-item" onClick={() => go(item.path)}>
            <span>{item.icon}</span> {item.label}
          </div>
        ))}

        <div className="user-menu-item danger" onClick={handleSignOut}>
          <span>↩</span> Sign Out
        </div>
      </div>
    </div>
  );
}
