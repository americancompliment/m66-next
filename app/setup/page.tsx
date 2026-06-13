'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/context/AppContext';
import { getSupabase } from '@/lib/supabase';
import { todayKey, validateUsername, generateCipherName } from '@/lib/utils';

const US_STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'];

const FOCUS_PILLS = ['Sales Excellence','Leadership','Mindset & Discipline','Entrepreneurship','Content Creation','Wealth Building','Community & Networking'];

export default function SetupPage() {
  const { setS, S, currentUser } = useApp();
  const router = useRouter();
  const sb = getSupabase();
  const [step, setStep] = useState(1);

  // Step 1
  const [cipherName, setCipherName] = useState(S.cipherName || '');
  const [fullName, setFullName] = useState(S.fullName || '');
  const [nameError, setNameError] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState(S.avatarUrl || '');

  // Step 2
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [currentFocus, setCurrentFocus] = useState('');
  const [bio, setBio] = useState('');
  const [focusPills, setFocusPills] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);

  function togglePill(val: string) {
    setFocusPills(p => p.includes(val) ? p.filter(x => x !== val) : [...p, val]);
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = ev => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  function validateStep1(): boolean {
    const err = validateUsername(cipherName);
    if (err) { setNameError(err); return false; }
    setNameError('');
    return true;
  }

  async function handleFinish() {
    setSaving(true);
    const today = todayKey();
    let avatarUrl = S.avatarUrl || '';

    // Upload avatar if selected
    if (avatarFile && currentUser) {
      const ext = avatarFile.name.split('.').pop();
      const path = `avatars/${currentUser.id}.${ext}`;
      const { data } = await sb.storage.from('avatars').upload(path, avatarFile, { upsert: true });
      if (data) {
        const { data: { publicUrl } } = sb.storage.from('avatars').getPublicUrl(path);
        avatarUrl = publicUrl;
      }
    }

    const location = [city, state, country].filter(Boolean).join(', ');
    const focusArea = focusPills.join(', ');

    // Update Supabase profile
    if (currentUser) {
      await sb.from('profiles').upsert({
        id: currentUser.id,
        username: cipherName.toLowerCase(),
        full_name: fullName,
        avatar_url: avatarUrl,
        location,
        current_focus: currentFocus,
        focus_area: focusArea,
        bio,
        start_date: today,
        setup_complete: true,
      });
    }

    setS(prev => ({
      ...prev,
      cipherName: cipherName.toLowerCase(),
      fullName,
      avatarUrl,
      location,
      currentFocus,
      focusArea,
      bio,
      startDate: today,
      setupComplete: true,
    }));

    setSaving(false);
    router.replace('/mission');
  }

  return (
    <div id="setup-screen" style={{ display:'flex' }}>
      <div style={{ width:'100%', maxWidth:'380px' }}>

        {/* Step 1 */}
        {step === 1 && (
          <>
            <div className="setup-step-label">STEP 1 OF 3 · IDENTITY</div>
            <div className="setup-avatar-wrap">
              <div className="setup-avatar-ring" onClick={() => document.getElementById('setup-avatar-input')?.click()}>
                {avatarPreview
                  ? <img src={avatarPreview} alt="avatar" />
                  : <span className="avatar-placeholder">📷</span>
                }
              </div>
              <div className="setup-avatar-label">TAP TO ADD PHOTO</div>
            </div>
            <input type="file" id="setup-avatar-input" accept="image/*" style={{ display:'none' }} onChange={handleAvatarChange} />
            <input className="setup-input-new" type="text" placeholder="Cipher Name (e.g. ghost_protocol)"
              value={cipherName}
              onChange={e => { setCipherName(e.target.value.toLowerCase()); setNameError(''); }}
            />
            {nameError && <div style={{ fontSize:'11px', color:'#FF6B6B', marginTop:'-14px', marginBottom:'10px' }}>{nameError}</div>}
            <button type="button"
              style={{ background:'none', border:'none', color:'var(--muted)', fontSize:'10px', cursor:'pointer', marginBottom:'12px', padding:0 }}
              onClick={() => setCipherName(generateCipherName())}>
              ↻ Generate name
            </button>
            <input className="setup-input-new" type="text" placeholder="Full Name (optional)"
              value={fullName} onChange={e => setFullName(e.target.value)} />
            <div className="setup-step-nav">
              <button className="setup-btn-next" style={{ flex:1 }} onClick={() => { if (validateStep1()) setStep(2); }}>NEXT →</button>
            </div>
          </>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <>
            <div className="setup-step-label">STEP 2 OF 3 · LOCATION & FOCUS</div>
            <select className="setup-input-new" value={country} onChange={e => { setCountry(e.target.value); setState(''); }}>
              <option value="">— COUNTRY —</option>
              {['United States','Canada','United Kingdom','Australia','Nigeria','Ghana','South Africa','Jamaica','Trinidad and Tobago','Brazil','Mexico','India','France','Germany','Japan','Other'].map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {country === 'United States' && (
              <select className="setup-input-new" value={state} onChange={e => setState(e.target.value)}>
                <option value="">— STATE —</option>
                {US_STATES.map(s => <option key={s}>{s}</option>)}
              </select>
            )}
            <input className="setup-input-new" type="text" placeholder="CITY" value={city} onChange={e => setCity(e.target.value)} />
            <select className="setup-input-new" value={currentFocus} onChange={e => setCurrentFocus(e.target.value)}>
              <option value="" disabled>— CURRENTLY FOCUSED ON —</option>
              {['Building My Sales Career','Growing My Business','Developing Leadership Skills','Building a High-Performance Team','Creating Content & Personal Brand','Mastering Mindset & Discipline','Building Generational Wealth','Launching a Product or Service','Networking & Relationship Capital','Transitioning Into Entrepreneurship','All of the Above'].map(f => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <textarea className="setup-textarea-new" placeholder="What are you working on?"
              value={bio} onChange={e => setBio(e.target.value)} />
            <div style={{ display:'flex', flexWrap:'wrap', gap:'8px', marginBottom:'18px' }}>
              {FOCUS_PILLS.map(p => (
                <div key={p}
                  onClick={() => togglePill(p)}
                  className="fpill"
                  style={{
                    border: `1px solid ${focusPills.includes(p) ? '#C4A042' : '#252530'}`,
                    background: focusPills.includes(p) ? 'rgba(196,160,66,0.12)' : 'none',
                    padding:'6px 14px', cursor:'pointer', fontSize:'11px',
                    letterSpacing:'1px', color:'#C4A042',
                  }}>
                  {p.toUpperCase()}
                </div>
              ))}
            </div>
            <div className="setup-step-nav">
              <button className="setup-btn-back" onClick={() => setStep(1)}>← BACK</button>
              <button className="setup-btn-next" onClick={() => setStep(3)}>NEXT →</button>
            </div>
          </>
        )}

        {/* Step 3 — Summary */}
        {step === 3 && (
          <>
            <div className="setup-step-label">STEP 3 OF 3 · CONFIRM</div>
            <div className="setup-summary-card">
              <div className="setup-summary-avatar">
                {avatarPreview ? <img src={avatarPreview} alt="avatar" /> : <span>🎖</span>}
              </div>
              <div className="setup-summary-cipher">{cipherName || '—'}</div>
              <div className="setup-summary-full">{fullName}</div>
              <div className="setup-summary-loc">{[city, state, country].filter(Boolean).join(', ')}</div>
            </div>
            <div className="setup-step-nav">
              <button className="setup-btn-back" onClick={() => setStep(2)}>← BACK</button>
              <button className="setup-btn-next" disabled={saving} onClick={handleFinish}>
                {saving ? 'DEPLOYING...' : 'ENTER THE FIELD →'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
