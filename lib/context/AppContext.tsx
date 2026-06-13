'use client';
import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { User } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import { AppState, DEFAULT_STATE } from '@/lib/state';

interface AppContextValue {
  S: AppState;
  setS: (updater: (prev: AppState) => AppState) => void;
  persist: () => Promise<void>;
  persistNow: () => Promise<void>;
  currentUser: User | null;
  loading: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
}

const AppContext = createContext<AppContextValue | null>(null);

// Write state to localStorage immediately (synchronous)
function localSave(state: AppState) {
  try {
    const payload = { ...state, _savedAt: Date.now() };
    localStorage.setItem('m66_v3', JSON.stringify(payload));
  } catch {}
}

// Read state from localStorage
function localLoad(): (AppState & { _savedAt?: number }) | null {
  try {
    const raw = localStorage.getItem('m66_v3');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [S, _setS] = useState<AppState>(DEFAULT_STATE);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  // Keep a ref to current state for use in event listeners & flush
  const stateRef = useRef<AppState>(DEFAULT_STATE);
  const userRef = useRef<User | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sb = getSupabase();

  // ── Supabase write (immediate, no debounce) ─────────────────────────────────
  async function supabaseSave(state: AppState, user: User) {
    setSyncStatus('syncing');
    const { error } = await sb.from('user_data').upsert(
      { user_id: user.id, state, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
    setSyncStatus(error ? 'error' : 'synced');
    if (!error) setTimeout(() => setSyncStatus('idle'), 2000);
  }

  // ── Restore from Supabase or localStorage ────────────────────────────────────
  async function restore(user: User | null) {
    const local = localLoad();
    const localTs = local?._savedAt ?? 0;

    if (user) {
      try {
        const { data } = await sb.from('user_data')
          .select('state, updated_at')
          .eq('user_id', user.id)
          .single();

        const remoteTs = data?.updated_at ? new Date(data.updated_at).getTime() : 0;

        // Prefer whichever is NEWER. If local is newer, keep local and re-sync to remote.
        if (data?.state && remoteTs > localTs) {
          const merged = Object.assign({}, DEFAULT_STATE, data.state as Partial<AppState>);
          _setS(merged);
          stateRef.current = merged;
          localSave(merged);
          return;
        }

        // Local is newer (or equal): restore local, but still sync to remote
        if (local) {
          const merged = Object.assign({}, DEFAULT_STATE, local);
          _setS(merged);
          stateRef.current = merged;
          // Push local to Supabase so they're in sync
          supabaseSave(merged, user).catch(() => {});
          return;
        }

        // Fallback: use remote if local is empty
        if (data?.state) {
          const merged = Object.assign({}, DEFAULT_STATE, data.state as Partial<AppState>);
          _setS(merged);
          stateRef.current = merged;
          localSave(merged);
        }
      } catch (e) {
        console.warn('restore from Supabase failed', e);
        // Fall through to localStorage
        if (local) {
          const merged = Object.assign({}, DEFAULT_STATE, local);
          _setS(merged);
          stateRef.current = merged;
        }
      }
    } else if (local) {
      const merged = Object.assign({}, DEFAULT_STATE, local);
      _setS(merged);
      stateRef.current = merged;
    }
  }

  // ── setS — always write to localStorage immediately ──────────────────────────
  const setS = useCallback((updater: (prev: AppState) => AppState) => {
    _setS(prev => {
      const next = updater(prev);
      stateRef.current = next;
      localSave(next);
      return next;
    });
  }, []);

  // ── persist — localStorage is already written by setS; debounce Supabase ───
  const persist = useCallback(async () => {
    const state = stateRef.current;
    const user = userRef.current;
    localSave(state);
    if (!user) return;
    // Debounce Supabase writes: collapse rapid calls into one write per 800ms
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      supabaseSave(state, user).catch(() => {});
    }, 800);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── persistNow — bypass debounce for critical saves (file day, XP, etc.) ──
  const persistNow = useCallback(async () => {
    const state = stateRef.current;
    const user = userRef.current;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    localSave(state);
    if (!user) return;
    await supabaseSave(state, user);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Flush on tab close / visibility change ───────────────────────────────────
  useEffect(() => {
    function flushOnHide() {
      const state = stateRef.current;
      const user = userRef.current;
      localSave(state); // synchronous, always works
      if (user && debounceTimer.current) {
        // Best-effort async flush — may not complete if tab closes immediately
        supabaseSave(state, user).catch(() => {});
      }
    }
    window.addEventListener('beforeunload', flushOnHide);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushOnHide();
    });
    return () => {
      window.removeEventListener('beforeunload', flushOnHide);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auth + initial restore ───────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    // Fallback: show app after 6s even if Supabase is slow
    const timeout = setTimeout(() => {
      if (!mounted) return;
      const local = localLoad();
      if (local) {
        const merged = Object.assign({}, DEFAULT_STATE, local);
        _setS(merged);
        stateRef.current = merged;
      }
      setLoading(false);
    }, 6000);

    sb.auth.getUser().then(async ({ data }) => {
      clearTimeout(timeout);
      if (!mounted) return;
      const user = data.user ?? null;
      userRef.current = user;
      setCurrentUser(user);
      await restore(user);
      setLoading(false);
    }).catch(() => {
      clearTimeout(timeout);
      if (mounted) setLoading(false);
    });

    const { data: { subscription } } = sb.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      const user = session?.user ?? null;
      userRef.current = user;
      setCurrentUser(user);
      if (event === 'SIGNED_IN') {
        await restore(user);
      } else if (event === 'SIGNED_OUT') {
        _setS(DEFAULT_STATE);
        stateRef.current = DEFAULT_STATE;
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AppContext.Provider value={{ S, setS, persist, persistNow, currentUser, loading, syncStatus }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
