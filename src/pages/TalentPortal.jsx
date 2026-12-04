import { useState, useEffect } from 'react'
import s from './TalentPortal.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }

function LoginForm({ onLogin }) {
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setErr('')
    if (!email.includes('@')) { setErr('Enter a valid email address.'); return }
    setLoading(true)
    try {
      const res = await fetch(`${SB_URL}/talent?email=eq.${encodeURIComponent(email.trim().toLowerCase())}&select=*&limit=1`, { headers: HDR })
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        onLogin(data[0])
      } else {
        setErr('No talent profile found for this email. Register at /join to get started.')
      }
    } catch { setErr('Connection error. Please try again.') }
    setLoading(false)
  }

  return (
    <form className={s.loginForm} onSubmit={handleLogin}>
      <h2>Talent Login</h2>
      <p className={s.muted}>Sign in with the email used to register your talent profile.</p>
      <div className={s.field}>
        <label>Email</label>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" className={s.input} />
      </div>
      {err && <p className={s.err}>{err}</p>}
      <button type="submit" className="btn btnPrimary" disabled={loading} style={{ width: '100%' }}>
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>
  )
}

function ProfileEditor({ talent, onSave }) {
  const [form, setForm] = useState({
    phone: talent.phone || '',
    location: talent.location || '',
    height: talent.height || '',
    weight: talent.weight || '',
    bio: talent.bio || '',
    social_instagram: talent.social_instagram || '',
    social_tiktok: talent.social_tiktok || '',
    social_linkedin: talent.social_linkedin || '',
    website: talent.website || '',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch(`${SB_URL}/talent?id=eq.${talent.id}`, {
        method: 'PATCH',
        headers: { ...HDR, Prefer: 'return=representation' },
        body: JSON.stringify({
          phone: form.phone || null,
          location: form.location || null,
          height: form.height || null,
          weight: form.weight || null,
          bio: form.bio || null,
          social_instagram: form.social_instagram || null,
          social_tiktok: form.social_tiktok || null,
          social_linkedin: form.social_linkedin || null,
          website: form.website || null,
        }),
      })
      const data = await res.json()
      if (res.ok && Array.isArray(data) && data.length > 0) {
        onSave(data[0])
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    } catch { /* ignore */ }
    setSaving(false)
  }

  return (
    <form onSubmit={handleSave} className={s.editForm}>
      <h3>Edit Profile</h3>
      {saved && <div className={s.successMsg}>Profile updated.</div>}
      <div className={s.row}>
        <div className={s.field}><label>Phone</label><input className={s.input} value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="(555) 555-5555" /></div>
        <div className={s.field}><label>City / State</label><input className={s.input} value={form.location} onChange={e => set('location', e.target.value)} placeholder="San Diego, CA" /></div>
      </div>
      <div className={s.row}>
        <div className={s.field}><label>Height</label><input className={s.input} value={form.height} onChange={e => set('height', e.target.value)} /></div>
        <div className={s.field}><label>Weight</label><input className={s.input} value={form.weight} onChange={e => set('weight', e.target.value)} /></div>
      </div>
      <div className={s.field}><label>About / Experience</label><textarea className={s.input} value={form.bio} onChange={e => set('bio', e.target.value)} rows={3} /></div>
      <div className={s.row}>
        <div className={s.field}><label>Instagram</label><input className={s.input} value={form.social_instagram} onChange={e => set('social_instagram', e.target.value)} placeholder="@handle" /></div>
        <div className={s.field}><label>TikTok</label><input className={s.input} value={form.social_tiktok} onChange={e => set('social_tiktok', e.target.value)} placeholder="@handle" /></div>
      </div>
      <div className={s.row}>
        <div className={s.field}><label>LinkedIn</label><input className={s.input} value={form.social_linkedin} onChange={e => set('social_linkedin', e.target.value)} /></div>
        <div className={s.field}><label>Website</label><input className={s.input} value={form.website} onChange={e => set('website', e.target.value)} /></div>
      </div>
      <button type="submit" className="btn btnPrimary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
    </form>
  )
}

function Dashboard({ talent, onLogout, onUpdate }) {
  const [tab, setTab] = useState('profile')
  const [market, setMarket] = useState(null)
  const [shifts, setShifts] = useState([])

  useEffect(() => {
    if (typeof window === 'undefined') return
    async function load() {
      if (talent.market_id) {
        const mktRes = await fetch(`${SB_URL}/markets?id=eq.${talent.market_id}&select=*&limit=1`, { headers: HDR })
        const mkts = await mktRes.json()
        if (Array.isArray(mkts) && mkts.length > 0) setMarket(mkts[0])
      }
      // Load shifts assigned to this talent
      const shiftRes = await fetch(`${SB_URL}/shifts?talent_id=eq.${talent.id}&select=*&order=date.desc`, { headers: HDR })
      const sh = await shiftRes.json()
      if (Array.isArray(sh)) setShifts(sh)
    }
    load()
  }, [talent.id, talent.market_id])

  const tabs = [
    ['profile', 'My Profile'],
    ['shifts', 'My Shifts'],
    ['edit', 'Edit Profile'],
  ]

  return (
    <div>
      <div className={s.dashHeader}>
        <div>
          <h2>{talent.first_name} {talent.last_name || ''}</h2>
          <p className={s.muted}>
            {talent.location || (market ? `${market.name}, ${market.state}` : '')}
            {talent.tier && ` — ${talent.tier}`}
            {talent.status && ` — ${talent.status}`}
          </p>
        </div>
        <button className="btn btnGhost" onClick={onLogout}>Sign Out</button>
      </div>

      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className={s.profileGrid}>
          <div className={s.card}>
            <div className={s.avatarBig}>{(talent.first_name?.[0] || '').toUpperCase()}{(talent.last_name?.[0] || '').toUpperCase()}</div>
            <h3>{talent.first_name} {talent.last_name || ''}</h3>
            <p className={s.muted}>{talent.email}</p>
            {talent.phone && <p className={s.muted}>{talent.phone}</p>}
          </div>

          <div className={s.card}>
            <h4>Market</h4>
            <p>{market ? `${market.name}, ${market.state}` : talent.location || 'Not assigned'}</p>
          </div>

          <div className={s.card}>
            <h4>Skills</h4>
            {talent.certifications?.length > 0 ? (
              <div className={s.skillTags}>{talent.certifications.map(c => <span key={c} className={s.skillTag}>{c}</span>)}</div>
            ) : <p className={s.muted}>No skills listed. Edit your profile to add them.</p>}
          </div>

          <div className={s.card}>
            <h4>Languages</h4>
            <p>{talent.languages?.length > 0 ? talent.languages.join(', ') : 'Not specified'}</p>
          </div>

          {talent.bio && (
            <div className={s.card + ' ' + s.wide}>
              <h4>About</h4>
              <p style={{ whiteSpace: 'pre-line' }}>{talent.bio}</p>
            </div>
          )}

          <div className={s.card}>
            <h4>Social</h4>
            <div className={s.socialList}>
              {talent.social_instagram && <span>Instagram: {talent.social_instagram}</span>}
              {talent.social_tiktok && <span>TikTok: {talent.social_tiktok}</span>}
              {talent.social_linkedin && <span>LinkedIn: {talent.social_linkedin}</span>}
              {talent.website && <span>Website: {talent.website}</span>}
              {!talent.social_instagram && !talent.social_tiktok && !talent.social_linkedin && !talent.website && <p className={s.muted}>None added</p>}
            </div>
          </div>

          <div className={s.card}>
            <h4>Account</h4>
            <dl className={s.details}>
              <dt>Status</dt><dd>{talent.status || 'new'}</dd>
              <dt>Tier</dt><dd>{talent.tier || 'unvetted'}</dd>
              <dt>Joined</dt><dd>{talent.created_at ? new Date(talent.created_at).toLocaleDateString() : '—'}</dd>
            </dl>
          </div>
        </div>
      )}

      {tab === 'shifts' && (
        <div className={s.card}>
          <h3>My Shifts</h3>
          {shifts.length === 0 ? (
            <div>
              <p className={s.muted}>No shifts assigned yet. When a campaign opens in your market, you'll see available shifts here.</p>
              <div className={s.shiftHelp}>
                <h4>How shifts work</h4>
                <ol>
                  <li>Campaigns open in your market</li>
                  <li>You get notified of available shifts matching your skills</li>
                  <li>Accept shifts from your dashboard</li>
                  <li>Check in with GPS at shift start</li>
                  <li>Submit your event recap after the shift</li>
                </ol>
              </div>
            </div>
          ) : (
            <div className={s.shiftList}>
              {shifts.map(sh => (
                <div key={sh.id} className={s.shiftRow}>
                  <div>
                    <strong>{sh.date ? new Date(sh.date).toLocaleDateString() : 'TBD'}</strong>
                    <span className={s.muted}>{sh.status}</span>
                  </div>
                  <span className={`${s.statusBadge} ${s['status_' + sh.status]}`}>{sh.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'edit' && <ProfileEditor talent={talent} onSave={onUpdate} />}
    </div>
  )
}

export default function TalentPortal() {
  const [view, setView] = useState('login')
  const [talent, setTalent] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const saved = localStorage.getItem('sfs_talent')
      if (saved) {
        const t = JSON.parse(saved)
        if (t?.id) { setTalent(t); setView('dashboard') }
      }
    } catch { /* ignore */ }
  }, [])

  function handleLogin(t) {
    setTalent(t)
    setView('dashboard')
    try { localStorage.setItem('sfs_talent', JSON.stringify(t)) } catch { /* ignore */ }
  }

  function handleUpdate(t) {
    setTalent(t)
    try { localStorage.setItem('sfs_talent', JSON.stringify(t)) } catch { /* ignore */ }
  }

  function handleLogout() {
    setTalent(null)
    setView('login')
    try { localStorage.removeItem('sfs_talent') } catch { /* ignore */ }
  }

  return (
    <section className={s.section}>
      <div className="container">
        <div className={s.header}>
          <h1>Talent Portal</h1>
          <p>Manage your profile, view shift opportunities, and track your work with Stress Free Staffing.</p>
        </div>

        {view === 'dashboard' && talent ? (
          <Dashboard talent={talent} onLogout={handleLogout} onUpdate={handleUpdate} />
        ) : (
          <div className={s.authLayout}>
            <div className={s.authMain}>
              <LoginForm onLogin={handleLogin} />
              <p className={s.switchText}>
                New to Stress Free Staffing? <a href="/join" className={s.linkBtn}>Register as talent</a>
              </p>
            </div>
            <aside className={s.authSide}>
              <h3>Your Talent Dashboard</h3>
              <ul>
                <li>View and update your talent profile</li>
                <li>See available shifts in your market</li>
                <li>Accept or request shift assignments</li>
                <li>Track your completed shifts and earnings</li>
                <li>Access brand training materials</li>
                <li>Upload certifications and documents</li>
              </ul>
              <div className={s.trustBar}>
                <strong>Nationwide network</strong>
                <span>42+ markets</span>
                <span>GPS-verified shifts</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  )
}
