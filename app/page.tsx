'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/context/AppContext';

export default function RootPage() {
  const { S, currentUser, loading } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!currentUser) {
      router.replace('/auth');
    } else if (!S.setupComplete) {
      router.replace('/setup');
    } else {
      router.replace('/mission');
    }
  }, [loading, currentUser, S.setupComplete, router]);

  // Auth gate loading screen
  return (
    <div id="auth-gate">
      <div className="flag">🏁</div>
      <div className="dots">
        <span /><span /><span />
      </div>
    </div>
  );
}
