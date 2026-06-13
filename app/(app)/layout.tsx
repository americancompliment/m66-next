'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/context/AppContext';
import Header from '@/components/Header';
import BottomNav from '@/components/BottomNav';
import JaniceChat from '@/components/JaniceChat';
import Toast from '@/components/Toast';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { currentUser, loading, S } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!currentUser) { router.replace('/auth'); return; }
    // Check localStorage as fallback before redirecting to setup —
    // prevents a flash-to-setup when Supabase restore is slow
    const localSetup = (() => {
      try { return JSON.parse(localStorage.getItem('m66_v3') || '{}').setupComplete; } catch { return false; }
    })();
    if (!S.setupComplete && !localSetup) { router.replace('/setup'); return; }
  }, [loading, currentUser, S.setupComplete, router]);

  if (loading) {
    return (
      <div id="auth-gate">
        <div className="flag">🏁</div>
        <div className="dots"><span /><span /><span /></div>
      </div>
    );
  }

  if (!currentUser) return null;
  const _localSetup = (() => { try { return JSON.parse(localStorage.getItem('m66_v3') || '{}').setupComplete; } catch { return false; } })();
  if (!S.setupComplete && !_localSetup) return null;

  return (
    <div id="app">
      <BottomNav />
      <div className="app-content">
        <Header />
        <main className="app-main">
          {children}
        </main>
      </div>
      <JaniceChat />
      <Toast />
    </div>
  );
}
