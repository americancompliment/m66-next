'use client';
import { useApp } from '@/lib/context/AppContext';
import { getLevel, todayNum } from '@/lib/utils';
import { useState } from 'react';
import UserMenu from './UserMenu';

export default function Header() {
  const { S, syncStatus } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const level = getLevel(S.totalXP);
  const dayN = S.startDate ? todayNum(S.startDate) : 1;

  function getSyncClass() {
    if (syncStatus === 'syncing') return 'sync-dot syncing';
    if (syncStatus === 'synced') return 'sync-dot synced';
    if (syncStatus === 'error') return 'sync-dot error';
    return 'sync-dot';
  }

  return (
    <>
      <header>
        <div className="janice-wordmark">
          <div className="janice-wordmark-name">JANICE</div>
          <div className="janice-wordmark-sub">Intelligence OS</div>
        </div>

        <div style={{ textAlign:'right', display:'flex', flexDirection:'column', alignItems:'flex-end', gap:'4px' }}>
          <div className="level-badge" id="level-badge">{level}</div>
          <div style={{ fontSize:'10px', color:'var(--muted)' }}>Day {dayN} · {S.totalXP} XP</div>
        </div>

        <div className="header-right">
          <div
            id="header-avatar"
            className="header-avatar"
            onClick={() => setMenuOpen(true)}
            title="Account"
            style={{
              background: S.avatarUrl ? 'none' : 'var(--gold-dim)',
              color: 'var(--gold)',
              fontFamily: "'Inter',sans-serif",
              fontSize: '12px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32, height: 32, borderRadius: '50%',
              overflow: 'hidden', cursor: 'pointer',
            }}
          >
            {S.avatarUrl
              ? <img src={S.avatarUrl} alt="avatar" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
              : (S.cipherName?.[0] ?? '?').toUpperCase()
            }
          </div>
          <span id="sync-dot" className={getSyncClass()} title="Sync status" />
        </div>
      </header>

      {menuOpen && <UserMenu onClose={() => setMenuOpen(false)} />}
    </>
  );
}
