'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useApp } from '@/lib/context/AppContext';
import { todayNum, getLevel } from '@/lib/utils';

interface Profile {
  id: string;
  cipher_name: string;
  username: string | null;
  fox_tag: string | null;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  agent_level: number | null;
  join_date: string | null;
  setup_complete: boolean;
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px', textAlign: 'center', flex: 1 }}>
      <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--gold)' }}>{value}</div>
      {sub && <div style={{ fontSize: '9px', color: 'var(--gold)', fontWeight: 700, letterSpacing: '1px' }}>{sub}</div>}
      <div style={{ fontSize: '10px', color: 'var(--muted)', marginTop: '3px' }}>{label}</div>
    </div>
  );
}

export default function ProfilePage() {
  const { S, setS, persistNow, currentUser } = useApp();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [foxTagError, setFoxTagError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const supabase = getSupabase();

  const level = getLevel(S.totalXP);
  const dayN = S.startDate ? todayNum(S.startDate) : 1;
  const totalDays = Object.keys(S.dailyLogs || {}).length;
  const streak = (() => {
    const logs = S.dailyLogs || {};
    let s = 0;
    const d = new Date();
    while (true) {
      const k = d.toISOString().split('T')[0];
      if (!logs[k]) break;
      s++;
      d.setDate(d.getDate() - 1);
    }
    return s;
  })();

  const load = useCallback(async () => {
    setLoading(true);
    if (!currentUser) { setLoading(false); return; }
    const { data } = await supabase
      .from('profiles')
      .select('id,cipher_name,username,fox_tag,email,avatar_url,bio,location,agent_level,join_date,setup_complete')
      .eq('id', currentUser.id)
      .single();
    if (data) setProfile(data as Profile);
    setLoading(false);
  }, [supabase, currentUser]);

  useEffect(() => { load(); }, [load]);

  async function saveField(field: string, value: string) {
    if (!currentUser || !profile) return;
    setSaving(true);
    setFoxTagError(null);

    if (field === 'fox_tag') {
      const clean = value.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
      if (!clean) { setFoxTagError('Fox_Tag required'); setSaving(false); return; }
      if (clean.length < 3) { setFoxTagError('Min 3 characters'); setSaving(false); return; }
    }

    const { error } = await supabase
      .from('profiles')
      .update({ [field]: value.trim(), updated_at: new Date().toISOString() })
      .eq('id', currentUser.id);

    if (error?.code === '23505') {
      setFoxTagError('Fox_Tag already taken. Try another.');
      setSaving(false);
      return;
    }

    setProfile(p => p ? { ...p, [field]: value.trim() } : p);

    // Mirror cipher_name into AppState
    if (field === 'cipher_name') {
      setS(prev => ({ ...prev, cipherName: value.trim() }));
      await persistNow();
    }

    setSaving(false);
    setEditing(null);
  }

  async function uploadPhoto(file: File) {
    if (!currentUser) return;
    setUploadingPhoto(true);
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${currentUser.id}/avatar_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('profile-images').upload(path, file, { upsert: true });
    if (!error) {
      const { data: { publicUrl } } = supabase.storage.from('profile-images').getPublicUrl(path);
      await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', currentUser.id);
      setProfile(p => p ? { ...p, avatar_url: publicUrl } : p);
      setS(prev => ({ ...prev, avatarUrl: publicUrl }));
      await persistNow();
    }
    setUploadingPhoto(false);
  }

  if (loading) return <div className="panel active" style={{ textAlign: 'center', padding: '60px 0', color: 'var(--muted)' }}>Loading...</div>;

  const displayName = profile?.cipher_name || profile?.username || S.cipherName || 'Agent';
  const foxTag = profile?.fox_tag ? `@${profile.fox_tag}` : 'Set your Fox_Tag →';
  const avatarUrl = profile?.avatar_url || S.avatarUrl;

  return (
    <div className="panel active" style={{ paddingBottom: '100px' }}>
      {/* ── Agent Identity Block ───────────────────────────────────────────── */}
      <div style={{ textAlign: 'center', marginBottom: '24px', paddingTop: '8px' }}>
        {/* Avatar */}
        <div
          style={{
            width: '88px', height: '88px', borderRadius: '50%', margin: '0 auto 12px',
            border: '2px solid var(--gold)', background: '#1a1a1a',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            overflow: 'hidden', cursor: 'pointer', position: 'relative',
          }}
          onClick={() => fileRef.current?.click()}
          title="Tap to change photo"
        >
          {uploadingPhoto ? (
            <div style={{ fontSize: '11px', color: 'var(--muted)' }}>...</div>
          ) : avatarUrl ? (
            <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--gold)' }}>
              {displayName[0]?.toUpperCase() || '?'}
            </span>
          )}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'rgba(0,0,0,0.6)', fontSize: '8px', fontWeight: 700,
            color: 'var(--gold)', padding: '3px', letterSpacing: '0.5px',
          }}>PHOTO</div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; if (f) uploadPhoto(f); }} />

        {/* Name */}
        {editing === 'cipher_name' ? (
          <InlineEdit
            value={editVal} onChange={setEditVal}
            onSave={() => saveField('cipher_name', editVal)}
            onCancel={() => setEditing(null)}
            saving={saving}
            placeholder="Cipher name..."
            style={{ textAlign: 'center', fontSize: '18px', fontWeight: 700, marginBottom: '4px' }}
          />
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '4px' }}
            onClick={() => { setEditing('cipher_name'); setEditVal(profile?.cipher_name || S.cipherName || ''); }}>
            <span style={{ fontSize: '20px', fontWeight: 800, cursor: 'pointer' }}>{displayName}</span>
            <span style={{ fontSize: '12px', color: 'var(--muted)', cursor: 'pointer' }}>✏</span>
          </div>
        )}

        {/* Fox_Tag */}
        {editing === 'fox_tag' ? (
          <div>
            <InlineEdit
              value={editVal} onChange={v => { setEditVal(v.toLowerCase().replace(/[^a-z0-9_]/g, '')); setFoxTagError(null); }}
              onSave={() => saveField('fox_tag', editVal)}
              onCancel={() => { setEditing(null); setFoxTagError(null); }}
              saving={saving}
              placeholder="fox_tag (letters/numbers/_)"
              style={{ textAlign: 'center', fontSize: '14px' }}
            />
            {foxTagError && <div style={{ fontSize: '11px', color: '#ff6060', marginTop: '4px' }}>{foxTagError}</div>}
          </div>
        ) : (
          <div
            style={{ fontSize: '14px', color: profile?.fox_tag ? 'var(--gold)' : 'var(--muted)', cursor: 'pointer', marginBottom: '6px' }}
            onClick={() => { setEditing('fox_tag'); setEditVal(profile?.fox_tag || ''); }}
          >
            {foxTag}
          </div>
        )}

        {/* Level badge */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(196,160,66,0.12)', border: '1px solid rgba(196,160,66,0.3)', borderRadius: '20px', padding: '4px 14px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1px' }}>{level}</span>
          <span style={{ fontSize: '9px', color: 'var(--muted)' }}>· {S.totalXP} XP</span>
        </div>
      </div>

      {/* ── Stats Row ─────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <StatCard label="M66 Day"      value={dayN}       />
        <StatCard label="Days Filed"   value={totalDays}  />
        <StatCard label="Streak"       value={streak}     sub="DAYS" />
        <StatCard label="Total XP"     value={S.totalXP}  />
      </div>

      {/* ── Profile Fields ────────────────────────────────────────────────── */}
      <div className="card" style={{ marginBottom: '16px' }}>
        <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '1.5px', marginBottom: '14px' }}>AGENT DOSSIER</div>

        <ProfileField
          label="Email"
          value={currentUser?.email || '—'}
          locked
        />
        <ProfileField
          label="Bio"
          value={profile?.bio || ''}
          placeholder="Who is Agent Foxx?"
          multiline
          onEdit={() => { setEditing('bio'); setEditVal(profile?.bio || ''); }}
          editing={editing === 'bio'}
          editVal={editVal}
          onChange={setEditVal}
          onSave={() => saveField('bio', editVal)}
          onCancel={() => setEditing(null)}
          saving={saving}
        />
        <ProfileField
          label="Location"
          value={profile?.location || ''}
          placeholder="Charlotte, NC"
          onEdit={() => { setEditing('location'); setEditVal(profile?.location || ''); }}
          editing={editing === 'location'}
          editVal={editVal}
          onChange={setEditVal}
          onSave={() => saveField('location', editVal)}
          onCancel={() => setEditing(null)}
          saving={saving}
        />
        <ProfileField
          label="Username"
          value={profile?.username || ''}
          placeholder="Set a username"
          onEdit={() => { setEditing('username'); setEditVal(profile?.username || ''); }}
          editing={editing === 'username'}
          editVal={editVal}
          onChange={setEditVal}
          onSave={() => saveField('username', editVal)}
          onCancel={() => setEditing(null)}
          saving={saving}
          last
        />
      </div>

      {/* ── Joined ─────────────────────────────────────────────────────────── */}
      {profile?.join_date && (
        <div style={{ textAlign: 'center', fontSize: '10px', color: 'var(--muted)', marginBottom: '20px' }}>
          Agent since {new Date(profile.join_date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </div>
      )}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────
function InlineEdit({ value, onChange, onSave, onCancel, saving, placeholder, style }: {
  value: string; onChange: (v: string) => void; onSave: () => void; onCancel: () => void;
  saving: boolean; placeholder: string; style?: React.CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
      <input
        autoFocus type="text" value={value} placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onCancel(); }}
        style={{ flex: 1, ...style, marginBottom: 0 }}
      />
      <button onClick={onSave} disabled={saving} style={{ fontSize: '11px', padding: '6px 10px', background: 'var(--gold)', color: '#000', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 700 }}>
        {saving ? '...' : '✓'}
      </button>
      <button onClick={onCancel} style={{ fontSize: '11px', padding: '6px 8px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--muted)', cursor: 'pointer' }}>
        ✕
      </button>
    </div>
  );
}

function ProfileField({ label, value, placeholder, locked, multiline, onEdit, editing, editVal, onChange, onSave, onCancel, saving, last }: {
  label: string; value: string; placeholder?: string; locked?: boolean; multiline?: boolean;
  onEdit?: () => void; editing?: boolean; editVal?: string; onChange?: (v: string) => void;
  onSave?: () => void; onCancel?: () => void; saving?: boolean; last?: boolean;
}) {
  return (
    <div style={{ paddingBottom: last ? 0 : '14px', marginBottom: last ? 0 : '14px', borderBottom: last ? 'none' : '1px solid var(--border)' }}>
      <div style={{ fontSize: '9px', fontWeight: 700, color: 'var(--muted)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '5px' }}>{label}</div>
      {editing ? (
        multiline ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <textarea value={editVal} onChange={e => onChange?.(e.target.value)} rows={3} style={{ resize: 'vertical', marginBottom: 0 }} autoFocus />
            <div style={{ display: 'flex', gap: '6px' }}>
              <button onClick={onSave} disabled={saving} style={{ flex: 1, fontSize: '11px', padding: '7px', background: 'var(--gold)', color: '#000', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 700 }}>
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button onClick={onCancel} style={{ flex: 1, fontSize: '11px', padding: '7px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--muted)', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <InlineEdit value={editVal || ''} onChange={v => onChange?.(v)} onSave={onSave!} onCancel={onCancel!} saving={!!saving} placeholder={placeholder || ''} />
        )
      ) : (
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ fontSize: '13px', color: value ? 'var(--text)' : 'var(--muted)', lineHeight: 1.6, flex: 1 }}>
            {value || placeholder || '—'}
          </div>
          {!locked && onEdit && (
            <button onClick={onEdit} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '12px', flexShrink: 0, padding: '2px' }}>✏</button>
          )}
        </div>
      )}
    </div>
  );
}
