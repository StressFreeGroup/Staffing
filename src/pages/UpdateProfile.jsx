import { useEffect, useState } from 'react'
import { ROLE_FILTER } from './TalentProfile'
import s from './UpdateProfile.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const ST_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/storage/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ROLE_CHOICES = ['Brand Ambassador', 'Spokesmodel', 'Promotional Model', 'Team Lead', 'Event Manager', 'Market Manager', 'Educator', 'Conventions / Trade Show Staff', 'Bartender', 'Sampling / Demo Specialist', 'Emcee / Host', 'Driver', 'DJ', 'Tour Staff', 'Security', 'Labor']

const get = (u) => fetch(u, { headers: HDR }).then((r) => (r.ok ? r.json() : []))

export default function UpdateProfile() {
  const [state, setState] = useState('loading') // loading | invalid | form | saving | done | optout | removed
  const [t, setT] = useState(null)
  const [markets, setMarkets] = useState([])
  const [positions, setPositions] = useState([])
  const [f, setF] = useState({})
  const [roles, setRoles] = useState([])
  const [photo, setPhoto] = useState(null)
  const [err, setErr] = useState('')
  const [lookupEmail, setLookupEmail] = useState('')

  async function lookup(e) {
    e.preventDefault(); setErr('')
    const em = lookupEmail.trim().toLowerCase()
    const rows = await get(`${SB_URL}/talent?email=ilike.${encodeURIComponent(em)}&select=id&limit=1`)
    if (rows?.[0]?.id) window.location.href = `/update?t=${rows[0].id}`
    else setErr("We couldn't find that email. Try another address you may have used, or join below.")
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const id = q.get('t') || ''
    if (!UUID.test(id)) { setState('invalid'); return }
    Promise.all([
      get(`${SB_URL}/talent?id=eq.${id}&select=id,first_name,last_name,location,market_id,available_travel,bio,bio_draft,social_instagram,social_tiktok,social_linkedin,social_facebook,social_other,website,photo_url,status&limit=1`),
      get(`${SB_URL}/markets?select=id,name,state&order=name`),
      get(`${SB_URL}/positions?select=id,name&order=name&${ROLE_FILTER}`),
      get(`${SB_URL}/talent_positions?talent_id=eq.${id}&select=position_id`),
    ]).then(([rows, mk, pos, tp]) => {
      const row = rows[0]
      if (!row) { setState('invalid'); return }
      setT(row); setMarkets(mk); setPositions(pos)
      setRoles(pos.filter((p) => tp.some((x) => x.position_id === p.id)).map((p) => p.name))
      const o = row.social_other || {}
      setF({
        location: row.location || '', market_id: row.market_id || '', available_travel: !!row.available_travel,
        bio: row.bio || '', instagram: row.social_instagram || '', tiktok: row.social_tiktok || '', linkedin: row.social_linkedin || '',
        facebook: row.social_facebook || '', youtube: o.youtube || '', website: row.website || '',
      })
      setState(q.get('optout') === '1' ? 'optout' : 'form')
    }).catch(() => setState('invalid'))
  }, [])

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const toggleRole = (r) => setRoles((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]))

  async function save(e) {
    e.preventDefault()
    setErr('')
    if (!f.location.trim()) { setErr('Please enter the city you live in.'); return }
    setState('saving')
    try {
      const bioChanged = (f.bio || '') !== (t.bio || '')
      const body = {
        location: f.location.trim(), market_id: f.market_id ? Number(f.market_id) : null, available_travel: f.available_travel,
        bio: f.bio.trim() || null, ...(bioChanged ? { bio_draft: false } : {}),
        social_instagram: f.instagram.trim() || null, social_tiktok: f.tiktok.trim() || null, social_linkedin: f.linkedin.trim() || null,
        social_facebook: f.facebook.trim() || null, website: f.website.trim() || null,
        social_other: { ...(t.social_other || {}), ...(f.youtube.trim() ? { youtube: f.youtube.trim() } : {}) },
        status: ['inactive', 'declined'].includes(t.status) ? 'pending' : t.status, ...(t.status === 'declined' ? { removal_requested_at: null } : {}),
        updated_at: new Date().toISOString(),
      }
      const r = await fetch(`${SB_URL}/talent?id=eq.${t.id}`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(body) })
      if (!r.ok) throw new Error('save')

      // roles: add any newly selected (never removes what the admin team set)
      const ids = positions.filter((p) => roles.includes(p.name)).map((p) => ({ talent_id: t.id, position_id: p.id }))
      if (ids.length) await fetch(`${SB_URL}/talent_positions`, { method: 'POST', headers: { ...HDR, Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(ids) })

      if (photo) {
        const ext = (photo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
        const path = `photos/${t.id}/self-${Date.now()}.${ext}`
        const up = await fetch(`${ST_URL}/object/talent-files/${path}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': photo.type || 'image/jpeg', 'x-upsert': 'true' }, body: photo })
        if (up.ok) {
          const url = `${ST_URL}/object/public/talent-files/${path}`
          await fetch(`${SB_URL}/attachments?talent_id=eq.${t.id}&is_primary=eq.true`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ is_primary: false }) })
          await fetch(`${SB_URL}/attachments`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: t.id, kind: 'headshot', file_name: `Self-submitted headshot ${new Date().toISOString().slice(0, 10)}`, storage_path: path, url, mime_type: photo.type || null, size_bytes: photo.size, is_primary: true }) })
          await fetch(`${SB_URL}/talent?id=eq.${t.id}`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ photo_url: url }) })
        }
      }
      await fetch(`${SB_URL}/activity_log`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ action: 'talent_self_update', entity_type: 'talent', entity_id: t.id, details: { via: 'email-2027-confirm-city', photo: !!photo } }) }).catch(() => {})
      setState('done')
    } catch {
      setState('form'); setErr('Something went wrong saving. Please try again.')
    }
  }

  async function optOut() {
    setState('saving')
    const now = new Date()
    const cur = await get(`${SB_URL}/talent?id=eq.${t.id}&select=admin_notes`)
    const prev = cur?.[0]?.admin_notes
    const note = `Staff requested removal via the 2027 email link on ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. Do not contact for staffing.`
    await fetch(`${SB_URL}/talent?id=eq.${t.id}`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'declined', removal_requested_at: now.toISOString(), admin_notes: prev ? `${prev}\n${note}` : note, updated_at: now.toISOString() }) })
    await fetch(`${SB_URL}/activity_log`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ action: 'talent_opt_out', entity_type: 'talent', entity_id: t.id, details: { via: 'email-2027-confirm-city' } }) }).catch(() => {})
    setState('removed')
  }

  if (state === 'loading') return <section className={s.section}><div className={s.card}><p className={s.muted}>Loading your profile…</p></div></section>
  if (state === 'invalid') return (
    <section className={s.section}><div className={s.card}>
      <p className={s.eyebrow}>Stress Free Staffing · 2027 roster</p>
      <h1 className={s.h1}>Find your profile</h1>
      <p className={s.lede}>Enter the email address you used with us and we'll open your profile.</p>
      <form className={s.lookup} onSubmit={lookup}>
        <input className={s.input} type="email" required value={lookupEmail} onChange={(e) => setLookupEmail(e.target.value)} placeholder="you@email.com" />
        <button className={s.btn} type="submit">Find my profile</button>
      </form>
      {err && <p className={s.err}>{err}</p>}
      <p className={s.fine}>New here? <a href="/join">Join the talent network</a></p>
    </div></section>
  )
  if (state === 'removed') return (
    <section className={s.section}><div className={s.card}>
      <h1 className={s.h1}>You've been removed</h1>
      <p className={s.lede}>We won't contact you about staffing work. If you change your mind, you can always <a href="/join">join again</a>.</p>
    </div></section>
  )
  if (state === 'optout') return (
    <section className={s.section}><div className={s.card}>
      <h1 className={s.h1}>Remove me from staffing emails</h1>
      <p className={s.lede}>{t.first_name ? `${t.first_name}, c` : 'C'}onfirm below and we'll take you off the list. You can rejoin any time.</p>
      <div className={s.actions}>
        <button className={s.btn} onClick={optOut}>Yes, remove me</button>
        <button className={s.btnGhost} onClick={() => setState('form')}>Actually, update my profile</button>
      </div>
    </div></section>
  )
  if (state === 'done') return (
    <section className={s.section}><div className={s.card}>
      <h1 className={s.h1}>Thank you{t.first_name ? `, ${t.first_name}` : ''}</h1>
      <p className={s.lede}>Your profile is updated. We'll reach out when programs open in your area for 2027.</p>
      <a className={s.btnGhost} href="/">Visit stressfreestaffing.com</a>
    </div></section>
  )

  return (
    <section className={s.section}>
      <form className={s.card} onSubmit={save}>
        <p className={s.eyebrow}>Stress Free Staffing · 2027 roster</p>
        <h1 className={s.h1}>{t.first_name ? `Hi ${t.first_name}, where are you based?` : 'Where are you based?'}</h1>
        <p className={s.lede}>Confirm your city so we can book you near home. Everything else is optional, and it all helps clients choose you.</p>

        <div className={s.photoRow}>
          <div className={s.avatar}>{photo ? <img src={URL.createObjectURL(photo)} alt="" /> : t.photo_url ? <img src={t.photo_url} alt="" /> : <span>{(t.first_name || '?')[0]}</span>}</div>
          <label className={s.upload}>
            <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
            {t.photo_url ? 'Upload a newer headshot' : 'Add a headshot'}
          </label>
        </div>

        <h2 className={s.h2}>Location</h2>
        <div className={s.grid2}>
          <label className={s.field}><span>City and state <span className={s.req}>(required)</span></span>
            <input className={s.input} value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Austin, TX" />
          </label>
          <label className={s.field}>Nearest market
            <select className={s.input} value={f.market_id} onChange={(e) => set('market_id', e.target.value)}>
              <option value="">Choose the closest</option>
              {markets.map((m) => <option key={m.id} value={m.id}>{m.name}{m.state && !m.name.includes(',') ? `, ${m.state}` : ''}</option>)}
            </select>
          </label>
        </div>
        <label className={s.check}><input type="checkbox" checked={f.available_travel} onChange={(e) => set('available_travel', e.target.checked)} /> I'm available for travel and tours</label>

        <h2 className={s.h2}>Roles you'd like to work</h2>
        <div className={s.chips}>
          {ROLE_CHOICES.filter((r) => positions.some((p) => p.name === r)).map((r) => (
            <button type="button" key={r} className={roles.includes(r) ? s.chipOn : s.chip} onClick={() => toggleRole(r)}>{r}</button>
          ))}
        </div>

        <h2 className={s.h2}>Your links</h2>
        <div className={s.grid2}>
          {[['instagram', 'Instagram', 'instagram.com/yourname'], ['tiktok', 'TikTok', 'tiktok.com/@yourname'], ['linkedin', 'LinkedIn', 'linkedin.com/in/yourname'], ['facebook', 'Facebook', 'facebook.com/yourname'], ['youtube', 'YouTube', 'youtube.com/@yourname'], ['website', 'Website or portfolio', 'yourname.com']].map(([k, label, ph]) => (
            <label key={k} className={s.field}>{label}<input className={s.input} value={f[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} /></label>
          ))}
        </div>

        <h2 className={s.h2}>Bio</h2>
        {t.bio_draft && <p className={s.note}>We started this from what's on file. Put it in your own words: experience, programs you've loved, what you're great at.</p>}
        <textarea className={s.input} rows={5} value={f.bio} onChange={(e) => set('bio', e.target.value)} placeholder="A few sentences about your event and brand experience." />

        {err && <p className={s.err}>{err}</p>}
        <div className={s.actions}>
          <button className={s.btn} type="submit" disabled={state === 'saving'}>{state === 'saving' ? 'Saving…' : 'Confirm and save'}</button>
        </div>
        <p className={s.fine}>Not interested anymore? <button type="button" className={s.linkBtn} onClick={() => setState('optout')}>Remove me</button></p>
      </form>
    </section>
  )
}
