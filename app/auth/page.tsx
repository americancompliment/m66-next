'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase';

type View = 'signin' | 'signup' | 'forgot' | 'reset';

export default function AuthPage() {
  const [view, setView] = useState<View>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [newsletter, setNewsletter] = useState(true);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const sb = getSupabase();

  function showMsg(text: string, type: 'error' | 'success' = 'error') {
    setMsg({ text, type });
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMsg(null);
    const emailOrCipher = email.trim();
    let loginEmail = emailOrCipher;

    // Try cipher name lookup if not an email
    if (!emailOrCipher.includes('@')) {
      const { data } = await sb.from('profiles').select('id').eq('username', emailOrCipher.toLowerCase()).single();
      if (!data) { showMsg('Cipher name not found.'); setLoading(false); return; }
      // Get email from auth admin — fallback: ask user to use email directly
      showMsg('Enter your email address, not cipher name.'); setLoading(false); return;
    }

    const { error } = await sb.auth.signInWithPassword({ email: loginEmail, password });
    if (error) { showMsg(error.message); setLoading(false); return; }
    router.replace('/');
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMsg(null);
    if (password !== confirmPassword) { showMsg('Passwords do not match.'); setLoading(false); return; }
    if (password.length < 6) { showMsg('Password must be at least 6 characters.'); setLoading(false); return; }

    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) { showMsg(error.message); setLoading(false); return; }

    // Save profile
    if (data.user) {
      await sb.from('profiles').upsert({
        id: data.user.id,
        username: username.toLowerCase(),
        phone: phone || null,
        setup_complete: false,
      });
    }

    showMsg('Account created. Check your email to confirm, then sign in.', 'success');
    setLoading(false);
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMsg(null);
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?view=reset`,
    });
    if (error) { showMsg(error.message); } else { showMsg('Reset link sent. Check your email.', 'success'); }
    setLoading(false);
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMsg(null);
    if (password !== confirmPassword) { showMsg('Passwords do not match.'); setLoading(false); return; }
    const { error } = await sb.auth.updateUser({ password });
    if (error) { showMsg(error.message); } else {
      showMsg('Password updated!', 'success');
      setTimeout(() => { setView('signin'); setMsg(null); }, 1500);
    }
    setLoading(false);
  }

  return (
    <div id="auth-screen" className="active">
      <div className="auth-inner">
        {/* Emblem */}
        <div className="auth-emblem">
          <svg width="56" height="63" viewBox="0 0 64 72" xmlns="http://www.w3.org/2000/svg">
            <polygon points="32,3 61,18 61,54 32,69 3,54 3,18" fill="none" stroke="#C4A042" strokeWidth="1.8"/>
            <polygon points="32,10 54,22 54,50 32,62 10,50 10,22" fill="none" stroke="#C4A042" strokeWidth="0.7" opacity="0.35"/>
            <text x="32" y="47" fontSize="28" textAnchor="middle" fill="#C4A042" fontFamily="Georgia,serif" fontWeight="700">M</text>
          </svg>
          <div className="auth-emblem-title">American Compliment</div>
          <div className="auth-emblem-tag">M66 Field Academy</div>
        </div>

        {/* Message */}
        {msg && <div className={`auth-msg ${msg.type}`}>{msg.text}</div>}

        {/* SIGN IN */}
        {view === 'signin' && (
          <form onSubmit={handleSignIn}>
            <input className="auth-input-new" type="email" placeholder="Email Address"
              value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
            <input className="auth-input-new" type="password" placeholder="Password"
              value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
            <button className="auth-btn-new-primary" type="submit" disabled={loading}>
              {loading ? 'ENTERING...' : 'ENTER THE ACADEMY'}
            </button>
            <button type="button" className="auth-btn-new-link" onClick={() => setView('forgot')}>
              Forgot password?
            </button>
            <div className="auth-toggle-link">
              New recruit? <span onClick={() => setView('signup')}>Create your account</span>
            </div>
          </form>
        )}

        {/* SIGN UP */}
        {view === 'signup' && (
          <form onSubmit={handleSignUp}>
            <input className="auth-input-new" type="email" placeholder="Email Address"
              value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
            <input className="auth-input-new" type="password" placeholder="Password (min 6 chars)"
              value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required />
            <input className="auth-input-new" type="password" placeholder="Confirm Password"
              value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
            <input className="auth-input-new" type="text" placeholder="Cipher Name (e.g. ghost_protocol)"
              value={username} onChange={e => setUsername(e.target.value.toLowerCase())} autoComplete="username" />
            <input className="auth-input-new" type="tel" placeholder="Phone (optional)"
              value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" />
            <label className="auth-check-label">
              <input type="checkbox" checked={newsletter} onChange={e => setNewsletter(e.target.checked)} />
              Send me field dispatches and mission updates
            </label>
            <button className="auth-btn-new-primary" type="submit" disabled={loading}>
              {loading ? 'DEPLOYING...' : 'ENLIST NOW'}
            </button>
            <div className="auth-toggle-link">
              Already enlisted? <span onClick={() => setView('signin')}>Sign in</span>
            </div>
          </form>
        )}

        {/* FORGOT */}
        {view === 'forgot' && (
          <form onSubmit={handleForgot}>
            <input className="auth-input-new" type="email" placeholder="Email Address"
              value={email} onChange={e => setEmail(e.target.value)} required />
            <button className="auth-btn-new-primary" type="submit" disabled={loading}>
              {loading ? 'SENDING...' : 'SEND RESET LINK'}
            </button>
            <button type="button" className="auth-btn-new-link" onClick={() => setView('signin')}>
              Back to sign in
            </button>
          </form>
        )}

        {/* RESET */}
        {view === 'reset' && (
          <form onSubmit={handleReset}>
            <input className="auth-input-new" type="password" placeholder="New Password (min 6 chars)"
              value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required />
            <input className="auth-input-new" type="password" placeholder="Confirm New Password"
              value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
            <button className="auth-btn-new-primary" type="submit" disabled={loading}>
              {loading ? 'UPDATING...' : 'SET NEW PASSWORD'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
