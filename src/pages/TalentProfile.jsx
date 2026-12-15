import { useState, useEffect, useMemo, useCallback } from 'react'
import s from './TalentProfile.module.css'

const BASE = 'https://jutedzwwfzqksapreqfb.supabase.co'
const SB_URL = `${BASE}/rest/v1`
const ST_URL = `${BASE}/storage/v1`
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }
const BUCKET = 'talent-files'

/* Roles Mike staffs most, shown first. Everything else in the positions table follows. */
export const CORE_ROLES = ['Brand Ambassador', 'Trade Show Staff', 'Promotional Model', 'Educator / Product Specialist', 'Street Team', 'Tour Staff', 'Bartender', 'Server', 'Account Manager', 'Market Manager', 'Event Manager', 'Team Lead', 'Driver', 'Labor', 'Security', 'DJ', 'Emcee / Host', 'Photographer', 'Videographer', 'Actor']
/* PostgREST filter so every role picker only offers the roles Stress Free Staffing books. */
export const ROLE_FILTER = 'name=in.(' + CORE_ROLES.map((n) => encodeURIComponent(`"${n}"`)).join(',') + ')'

/* Photo categories in display order. Each kind maps to one gallery group. */
const PHOTO_GROUPS = [
  { key: 'headshot', label: 'Headshot', kinds: ['headshot'] },
  { key: 'full_body', label: 'Full body', kinds: ['full_body'] },
  { key: 'modeling', label: 'Professional modeling', kinds: ['modeling', 'comp_card', 'portfolio'] },
  { key: 'branded', label: 'Branded', kinds: ['branded'] },
  { key: 'photo', label: 'Additional', kinds: ['photo', 'other'] },
]
const PHOTO_KINDS = PHOTO_GROUPS.flatMap((g) => g.kinds)
const UPLOAD_KINDS = [['headshot', 'Headshot'], ['full_body', 'Full body'], ['modeling', 'Professional modeling'], ['branded', 'Branded'], ['photo', 'Additional']]
const groupOf = (kind) => PHOTO_GROUPS.find((g) => g.kinds.includes(kind))?.key || 'photo'

const HAIR = ['Black', 'Dark brown', 'Brown', 'Light brown', 'Auburn', 'Red', 'Strawberry blonde', 'Blonde', 'Platinum', 'Gray or silver', 'Shaved', 'Other']
const EYES = ['Brown', 'Hazel', 'Green', 'Blue', 'Gray', 'Amber', 'Other']
const SHIRT = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL']
const LEVELS = ['Fluent', 'Intermediate', 'Casual']
const LANGS = ['English', 'Spanish', 'French', 'Portuguese', 'Italian', 'German', 'Russian', 'Mandarin', 'Cantonese', 'Korean', 'Japanese', 'Vietnamese', 'Tagalog', 'Hindi', 'Arabic', 'Hebrew', 'Polish', 'Haitian Creole', 'American Sign Language']

const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : '')
const yesNo = (v) => (v === true ? 'Yes' : v === false ? 'No' : '')
const mkLabel = (m) => (m ? `${m.name}${m.state ? ', ' + m.state : ''}` : '')

async function getJson(url) {
  const r = await fetch(url, { headers: HDR })
  const d = await r.json().catch(() => null)
  return Array.isArray(d) ? d : []
}

function Stars({ value, onChange }) {
  const v = Number(value) || 0
  return (
    <span className={s.stars} aria-label={`Rating ${v} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        onChange
          ? <button key={n} type="button" className={n <= v ? s.starOn : s.star} onClick={() => onChange(n === v ? 0 : n)} aria-label={`Set rating ${n}`}>&#9733;</button>
          : <span key={n} className={n <= v ? s.starOn : s.star}>&#9733;</span>
      ))}
    </span>
  )
}

function Heart({ on }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" className={on ? s.heartOn : s.heart}><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2 0 3.5 1.1 4.4 2.6.9-1.5 2.4-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z" /></svg>
}

function Row({ label, children }) {
  if (children === '' || children == null || children === false) return null
  return <div className={s.row}><dt>{label}</dt><dd>{children}</dd></div>
}

/**
 * Full talent profile page.
 * mode: 'public' (guest or client), 'admin', or 'self' (the talent editing their own profile)
 */
export default function TalentProfile({
  talentId, mode = 'public', markets: marketsProp, onClose,
  isFav, onToggleFav, onRequest, onAssign, onGroup, canAssign, onOpenAdminTools,
}) {
  const isAdmin = mode === 'admin'
  const canEdit = mode === 'admin' || mode === 'self'
  const [t, setT] = useState(null)
  const [missing, setMissing] = useState(false)
  const [photos, setPhotos] = useState([])
  const [markets, setMarkets] = useState(marketsProp || [])
  const [positions, setPositions] = useState([])
  const [posIds, setPosIds] = useState([])
  const [extraMarkets, setExtraMarkets] = useState([])
  const [programs, setPrograms] = useState([])
  const [allPrograms, setAllPrograms] = useState([])
  const [current, setCurrent] = useState(0)
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState('')
  const [uploadKind, setUploadKind] = useState('headshot')
  const [uploading, setUploading] = useState('')
  const [newProg, setNewProg] = useState({ name: '', year: '', role: '' })
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    const [rows, att, tp, tm, prog, pos, progAll] = await Promise.all([
      getJson(`${SB_URL}/talent?id=eq.${talentId}&select=*&limit=1`),
      getJson(`${SB_URL}/attachments?talent_id=eq.${talentId}&kind=in.(${PHOTO_KINDS.join(',')})&select=id,kind,url,storage_path,is_primary,created_at&order=is_primary.desc,created_at.asc`),
      getJson(`${SB_URL}/talent_positions?talent_id=eq.${talentId}&select=position_id`),
      getJson(`${SB_URL}/talent_markets?talent_id=eq.${talentId}&select=market_id`),
      getJson(`${SB_URL}/talent_programs?talent_id=eq.${talentId}&select=program_id,role,year,notes,program:program_id(id,name,client,year)`),
      getJson(`${SB_URL}/positions?select=id,name,category&order=name&${ROLE_FILTER}`),
      canEdit ? getJson(`${SB_URL}/programs?select=id,name,client,year&order=name`) : Promise.resolve([]),
    ])
    const row = rows[0]
    if (!row || (mode === 'public' && (row.admin_only || row.status === 'do_not_hire'))) { setMissing(true); return }
    setT(row)
    setPhotos(att)
    setPosIds(tp.map((x) => x.position_id))
    setExtraMarkets(tm.map((x) => x.market_id))
    setPrograms(prog)
    setPositions(pos)
    setAllPrograms(progAll)
  }, [talentId, mode, canEdit])

  useEffect(() => { if (typeof window !== 'undefined') load() }, [load])
  useEffect(() => {
    if (marketsProp?.length || typeof window === 'undefined') return
    getJson(`${SB_URL}/markets?select=id,name,state,region&order=name`).then(setMarkets)
  }, [marketsProp])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const mkById = useMemo(() => Object.fromEntries(markets.map((m) => [m.id, m])), [markets])
  const posById = useMemo(() => Object.fromEntries(positions.map((p) => [p.id, p])), [positions])
  const coreRoleIds = useMemo(() => CORE_ROLES.map((n) => positions.find((p) => p.name === n)).filter(Boolean), [positions])
  const otherRoles = useMemo(() => positions.filter((p) => !CORE_ROLES.includes(p.name)), [positions])

  // Gallery: primary first, then by category order
  const gallery = useMemo(() => {
    const order = Object.fromEntries(PHOTO_GROUPS.map((g, i) => [g.key, i]))
    const list = [...photos].sort((a, b) => (b.is_primary - a.is_primary) || (order[groupOf(a.kind)] - order[groupOf(b.kind)]))
    if (!list.length && t?.photo_url) list.push({ id: 'legacy', kind: 'headshot', url: t.photo_url, is_primary: true })
    return list
  }, [photos, t])
  const counts = useMemo(() => { const c = {}; gallery.forEach((p) => { const g = groupOf(p.kind); c[g] = (c[g] || 0) + 1 }); return c }, [gallery])
  const shown = filter === 'all' ? gallery : gallery.filter((p) => groupOf(p.kind) === filter)
  const main = shown[Math.min(current, shown.length - 1)] || null

  if (missing) {
    return (
      <div className={s.page} role="dialog" aria-label="Talent profile">
        <Header onClose={onClose} />
        <div className={s.empty}><h2>This profile isn't available</h2><p>It may be private or no longer active.</p><button className="btn btnPrimary" onClick={onClose}>Back to talent</button></div>
      </div>
    )
  }
  if (!t) {
    return <div className={s.page} role="dialog" aria-label="Talent profile"><Header onClose={onClose} /><p className={s.loading}>Loading profile...</p></div>
  }

  const first = cap((t.first_name || '').split(' ')[0])
  const displayName = canEdit ? `${t.first_name || ''} ${t.last_name || ''}`.trim() : `${first} ${t.last_name ? t.last_name[0].toUpperCase() + '.' : ''}`.trim()
  const homeMarket = mkById[t.market_id]
  const roles = posIds.map((id) => posById[id]).filter(Boolean).sort((a, b) => {
    const ia = CORE_ROLES.indexOf(a.name), ib = CORE_ROLES.indexOf(b.name)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  const langs = Array.isArray(t.language_skills) && t.language_skills.length
    ? t.language_skills
    : (t.languages || []).map((l) => ({ language: l, level: '' }))
  const favOn = isAdmin ? !!t.is_favorite : !!isFav
  const hasStats = !!(t.height || t.weight || t.hair_color || t.eye_color || t.visible_tattoos != null || t.visible_piercings != null)
  const hasSizes = !!(t.shirt_size || t.pant_size || t.shoe_size)
  const showStats = canEdit || hasStats
  const showSizes = canEdit || hasSizes
  const link = (v, base) => (!v ? null : /^https?:/i.test(v) ? v : base + v.replace(/^@/, ''))
  const socials = [
    ['Instagram', link(t.social_instagram, 'https://instagram.com/')],
    ['TikTok', link(t.social_tiktok, 'https://tiktok.com/@')],
    ['Facebook', link(t.social_facebook, 'https://facebook.com/')],
    ['LinkedIn', link(t.social_linkedin, 'https://linkedin.com/in/')],
    ['X / Twitter', link(t.social_other?.twitter, 'https://x.com/')],
    ['YouTube', link(t.social_other?.youtube, 'https://youtube.com/')],
    ['Website', link(t.website, 'https://')],
  ].filter(([, h]) => h)

  /* ── editing ── */
  function startEdit() {
    setForm({
      first_name: t.first_name || '', last_name: t.last_name || '', email: t.email || '', phone: t.phone || '',
      location: t.location || '', market_id: t.market_id || '', available_travel: t.available_travel,
      height: t.height || '', weight: t.weight || '', hair_color: t.hair_color || '', eye_color: t.eye_color || '',
      visible_tattoos: t.visible_tattoos, visible_piercings: t.visible_piercings, tier: t.tier || '', has_vehicle: t.has_vehicle, vehicle_type: t.vehicle_type || '', vehicle_insured: t.vehicle_insured, social_facebook: t.social_facebook || '', social_linkedin: t.social_linkedin || '', shirt_size: t.shirt_size || '', pant_size: t.pant_size || '', shoe_size: t.shoe_size || '',
      bio: t.bio || '', social_instagram: t.social_instagram || '', social_tiktok: t.social_tiktok || '',
      status: t.status || 'pending', admin_notes: t.admin_notes || '',
      langs: langs.length ? langs.map((l) => ({ ...l })) : [{ language: 'English', level: 'Fluent' }],
      posIds: [...posIds], extraMarkets: [...extraMarkets],
    })
    setEditing(true)
  }
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const toggleIn = (k, id) => setForm((f) => ({ ...f, [k]: f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id] }))

  async function save() {
    setSaving('saving')
    const langClean = form.langs.filter((l) => l.language.trim()).map((l) => ({ language: l.language.trim(), level: l.level || 'Casual' }))
    const body = {
      location: form.location || null, market_id: form.market_id ? Number(form.market_id) : null,
      available_travel: form.available_travel ?? null,
      height: form.height || null, weight: form.weight || null, hair_color: form.hair_color || null, eye_color: form.eye_color || null,
      visible_tattoos: form.visible_tattoos ?? null, visible_piercings: form.visible_piercings ?? null, has_vehicle: form.has_vehicle ?? null, vehicle_type: form.has_vehicle ? (form.vehicle_type || null) : null, vehicle_insured: form.has_vehicle ? (form.vehicle_insured ?? null) : null, social_facebook: form.social_facebook || null, social_linkedin: form.social_linkedin || null, shirt_size: form.shirt_size || null, pant_size: form.pant_size || null, shoe_size: form.shoe_size || null,
      bio: form.bio || null, ...((form.bio || '') !== (t.bio || '') ? { bio_draft: false } : {}), social_instagram: form.social_instagram || null, social_tiktok: form.social_tiktok || null,
      phone: form.phone || null, language_skills: langClean, languages: langClean.map((l) => l.language),
      updated_at: new Date().toISOString(),
    }
    if (isAdmin) Object.assign(body, { first_name: form.first_name.trim() || t.first_name, last_name: form.last_name || null, email: form.email || null, status: form.status, tier: form.tier || null, admin_notes: form.admin_notes || null })
    const r = await fetch(`${SB_URL}/talent?id=eq.${t.id}`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    if (!r.ok) { setSaving('error'); return }

    // roles
    await fetch(`${SB_URL}/talent_positions?talent_id=eq.${t.id}`, { method: 'DELETE', headers: HDR })
    if (form.posIds.length) await fetch(`${SB_URL}/talent_positions`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(form.posIds.map((position_id) => ({ talent_id: t.id, position_id }))) })
    // additional markets (never duplicate the home market)
    const extra = form.extraMarkets.filter((id) => id !== Number(form.market_id))
    await fetch(`${SB_URL}/talent_markets?talent_id=eq.${t.id}`, { method: 'DELETE', headers: HDR })
    if (extra.length) await fetch(`${SB_URL}/talent_markets`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(extra.map((market_id) => ({ talent_id: t.id, market_id }))) })

    setSaving('')
    setEditing(false)
    load()
  }

  async function patchTalent(fields) {
    setT((p) => ({ ...p, ...fields }))
    await fetch(`${SB_URL}/talent?id=eq.${t.id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify(fields) })
  }

  /* ── photos ── */
  async function upload(files) {
    if (!files?.length) return
    let hasPrimary = photos.some((p) => p.is_primary)
    for (const [i, file] of [...files].entries()) {
      setUploading(`Uploading ${i + 1} of ${files.length}...`)
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
      const path = `photos/${t.id}/${Date.now()}-${i}.${ext}`
      const up = await fetch(`${ST_URL}/object/${BUCKET}/${path}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true' }, body: file })
      if (!up.ok) continue
      const url = `${ST_URL}/object/public/${BUCKET}/${path}`
      const makePrimary = !hasPrimary
      await fetch(`${SB_URL}/attachments`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: t.id, kind: uploadKind, file_name: file.name, storage_path: path, url, mime_type: file.type || 'image/jpeg', size_bytes: file.size, is_primary: makePrimary }) })
      if (makePrimary) { hasPrimary = true; await patchTalent({ photo_url: url }) }
    }
    setUploading('')
    load()
  }

  async function setPrimary(p) {
    await fetch(`${SB_URL}/attachments?talent_id=eq.${t.id}&is_primary=eq.true`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ is_primary: false }) })
    await fetch(`${SB_URL}/attachments?id=eq.${p.id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ is_primary: true }) })
    await patchTalent({ photo_url: p.url })
    setCurrent(0); setFilter('all')
    load()
  }
  async function recategorize(p, kind) {
    setPhotos((list) => list.map((x) => (x.id === p.id ? { ...x, kind } : x)))
    await fetch(`${SB_URL}/attachments?id=eq.${p.id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ kind }) })
  }
  async function removePhoto(p) {
    if (p.storage_path) await fetch(`${ST_URL}/object/${BUCKET}/${p.storage_path}`, { method: 'DELETE', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } })
    await fetch(`${SB_URL}/attachments?id=eq.${p.id}`, { method: 'DELETE', headers: HDR })
    if (p.is_primary) {
      const next = gallery.find((x) => x.id !== p.id)
      if (next && next.id !== 'legacy') await setPrimary(next)
      else await patchTalent({ photo_url: null })
    }
    setCurrent(0)
    load()
  }

  /* ── programs ── */
  async function addProgram(e) {
    e.preventDefault()
    const name = newProg.name.trim()
    if (!name) return
    let prog = allPrograms.find((p) => p.name.toLowerCase() === name.toLowerCase())
    if (!prog) {
      const r = await fetch(`${SB_URL}/programs`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify({ name, year: newProg.year ? Number(newProg.year) : null }) })
      const d = await r.json().catch(() => [])
      prog = Array.isArray(d) ? d[0] : null
    }
    if (!prog) return
    await fetch(`${SB_URL}/talent_programs`, { method: 'POST', headers: { ...HDR, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ talent_id: t.id, program_id: prog.id, role: newProg.role || null, year: newProg.year ? Number(newProg.year) : null }) })
    setNewProg({ name: '', year: '', role: '' })
    load()
  }
  async function removeProgram(pid) {
    await fetch(`${SB_URL}/talent_programs?talent_id=eq.${t.id}&program_id=eq.${pid}`, { method: 'DELETE', headers: HDR })
    load()
  }

  function copyLink() {
    const url = `${window.location.origin}/portal?talent=${t.id}`
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => {})
  }

  const step = (d) => setCurrent((c) => (shown.length ? (c + d + shown.length) % shown.length : 0))

  return (
    <div className={s.page} role="dialog" aria-label={`${displayName} profile`}>
      <Header onClose={onClose} />

      <div className={s.layout}>
        {/* ── gallery ── */}
        <section className={s.galleryCol}>
          <div className={s.viewer}>
            {main ? <img src={main.url} alt={`${displayName}, ${PHOTO_GROUPS.find((g) => g.key === groupOf(main.kind))?.label || 'photo'}`} /> : <div className={s.noPhoto}>{(t.first_name || '?')[0]}{(t.last_name || '')[0] || ''}</div>}
            {main?.is_primary && <span className={s.viewerTag}>Primary photo</span>}
            {main && !main.is_primary && <span className={s.viewerTag}>{PHOTO_GROUPS.find((g) => g.key === groupOf(main.kind))?.label}</span>}
            {shown.length > 1 && <>
              <button className={`${s.nav} ${s.navPrev}`} onClick={() => step(-1)} aria-label="Previous photo">&#8249;</button>
              <button className={`${s.nav} ${s.navNext}`} onClick={() => step(1)} aria-label="Next photo">&#8250;</button>
            </>}
          </div>

          {gallery.length > 0 && (
            <div className={s.filters} role="tablist" aria-label="Photo categories">
              <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? s.filterOn : ''} onClick={() => { setFilter('all'); setCurrent(0) }}>All photos <span>{gallery.length}</span></button>
              {PHOTO_GROUPS.filter((g) => counts[g.key]).map((g) => (
                <button key={g.key} role="tab" aria-selected={filter === g.key} className={filter === g.key ? s.filterOn : ''} onClick={() => { setFilter(g.key); setCurrent(0) }}>{g.label} <span>{counts[g.key]}</span></button>
              ))}
            </div>
          )}

          {shown.length > 1 && (
            <div className={s.thumbs}>
              {shown.map((p, i) => (
                <button key={p.id} className={`${s.thumb} ${main?.id === p.id ? s.thumbOn : ''}`} onClick={() => setCurrent(i)} aria-label={`Show photo ${i + 1}`}>
                  <img src={p.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {canEdit && (
            <div className={s.photoTools}>
              {main && main.id !== 'legacy' && (
                <div className={s.photoToolRow}>
                  {!main.is_primary && <button className={s.toolBtn} onClick={() => setPrimary(main)}>Make primary</button>}
                  <label className={s.inlineLabel}>Category
                    <select className={s.selectSm} value={main.kind} onChange={(e) => recategorize(main, e.target.value)}>
                      {UPLOAD_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      {!UPLOAD_KINDS.some(([k]) => k === main.kind) && <option value={main.kind}>{cap(main.kind.replace('_', ' '))}</option>}
                    </select>
                  </label>
                  <button className={s.toolBtnDanger} onClick={() => removePhoto(main)}>Remove photo</button>
                </div>
              )}
              <div className={s.photoToolRow}>
                <label className={s.inlineLabel}>Add photos as
                  <select className={s.selectSm} value={uploadKind} onChange={(e) => setUploadKind(e.target.value)}>
                    {UPLOAD_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </label>
                <label className={s.uploadBtn}>
                  {uploading || 'Upload photos'}
                  <input type="file" accept="image/*" multiple hidden disabled={!!uploading} onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
                </label>
              </div>
            </div>
          )}
        </section>

        {/* ── details ── */}
        <section className={s.infoCol}>
          <div className={s.nameRow}>
            <h1>{displayName}</h1>
            {t.is_all_star && <span className={s.allStar}>&#9733; All Star</span>}
          </div>
          <p className={s.where}>
            {mkLabel(homeMarket) || t.location || 'Market pending'}
            {t.available_travel === true && <span className={s.travel}>Available for travel</span>}
          </p>

          <div className={s.metaRow}>
            {(isAdmin || Number(t.rating) > 0) && (
              <span className={s.rating}>
                <Stars value={t.rating} onChange={isAdmin ? (n) => patchTalent({ rating: n || null }) : undefined} />
                {isAdmin && <small>{Number(t.rating) > 0 ? `${t.rating} of 5` : 'Not rated'}</small>}
              </span>
            )}
            {isAdmin && (
              <label className={s.toggle}><input type="checkbox" checked={!!t.is_all_star} onChange={(e) => patchTalent({ is_all_star: e.target.checked })} /> All Star</label>
            )}
            {isAdmin && t.status && <span className={`${s.statusPill} ${t.status === 'do_not_hire' ? s.statusDnh : ''}`}>{t.status === 'do_not_hire' ? 'DNH' : cap(t.status)}</span>}
          </div>

          {mode !== 'self' && (
            <div className={s.actions}>
              {onRequest && <button className="btn btnPrimary" onClick={() => onRequest([t.id])}>Request {first}</button>}
              {canAssign && onAssign && <button className="btn btnGhost" onClick={() => onAssign([t.id])}>Assign to campaign</button>}
              <button className={`btn btnGhost ${s.favBtn}`} onClick={() => (isAdmin ? patchTalent({ is_favorite: !t.is_favorite }) : onToggleFav?.(t.id))}>
                <Heart on={favOn} /> {favOn ? 'Favorited' : 'Favorite'}
              </button>
              {onGroup && <button className="btn btnGhost" onClick={() => onGroup([t.id])}>Save to group</button>}
            </div>
          )}
          <div className={s.utilRow}>
            {canEdit && !editing && <button className={s.linkBtn} onClick={startEdit}>Edit profile</button>}
            <button className={s.linkBtn} onClick={copyLink}>{copied ? 'Link copied' : 'Copy profile link'}</button>
            <button className={s.linkBtn} onClick={() => window.print()}>Print profile</button>
            {isAdmin && onOpenAdminTools && <button className={s.linkBtn} onClick={() => onOpenAdminTools(t)}>Documents and admin tools</button>}
          </div>

          {editing ? (
            <EditForm {...{ form, setF, toggleIn, isAdmin, markets, coreRoleIds, otherRoles, saving }} onSave={save} onCancel={() => setEditing(false)} />
          ) : (
            <>
              {t.bio && <p className={s.bio}>{t.bio}</p>}
              {t.bio && t.bio_draft && canEdit && (
                <p className={s.draftNote}>
                  {mode === 'self'
                    ? 'This is a starter bio we wrote from your profile details. Edit it to put it in your own words.'
                    : 'Starter bio drafted from profile data. It updates to the talent’s own words when they edit it.'}
                </p>
              )}

              {(canEdit || roles.length > 0) && <div className={s.panel}>
                <h3>Roles</h3>
                {roles.length ? <div className={s.chips}>{roles.map((r) => <span key={r.id} className={CORE_ROLES.includes(r.name) ? s.chipStrong : s.chip}>{r.name}</span>)}</div> : <p className={s.none}>No roles listed yet</p>}
              </div>}

              <div className={s.panel}>
                <h3>Location and coverage</h3>
                <dl className={s.list}>
                  <Row label="Home market">{mkLabel(homeMarket)}</Row>
                  <Row label="City, state">{t.location}</Row>
                  <Row label="Available for travel">{yesNo(t.available_travel) || 'Not specified'}</Row>
                  <Row label="Vehicle">{t.has_vehicle === true ? ['Yes', t.vehicle_type, t.vehicle_insured ? 'insured' : null].filter(Boolean).join(', ') : t.has_vehicle === false ? 'No' : (canEdit ? 'Not specified' : '')}</Row>
                </dl>
                {extraMarkets.length > 0 && (
                  <>
                    <h4>Also covers</h4>
                    <div className={s.chips}>{extraMarkets.map((id) => mkById[id] && <span key={id} className={s.chip}>{mkLabel(mkById[id])}</span>)}</div>
                  </>
                )}
              </div>

              {(showStats || showSizes) && <div className={showStats && showSizes ? s.twoCol : ''}>
                {showStats && <div className={s.panel}>
                  <h3>Stats</h3>
                  <dl className={s.list}>
                    <Row label="Height">{t.height}</Row>
                    <Row label="Weight">{t.weight}</Row>
                    <Row label="Hair color">{t.hair_color}</Row>
                    <Row label="Eye color">{t.eye_color}</Row>
                    <Row label="Visible tattoos">{yesNo(t.visible_tattoos)}</Row>
                    <Row label="Visible piercings">{yesNo(t.visible_piercings)}</Row>
                  </dl>
                  {!hasStats && <p className={s.none}>Not added yet</p>}
                </div>}
                {showSizes && <div className={s.panel}>
                  <h3>Uniform sizing</h3>
                  <dl className={s.list}>
                    <Row label="Shirt">{t.shirt_size}</Row>
                    <Row label="Pants">{t.pant_size}</Row>
                    <Row label="Shoes">{t.shoe_size}</Row>
                  </dl>
                  {!hasSizes && <p className={s.none}>Not added yet</p>}
                </div>}
              </div>}

              {(canEdit || langs.length > 0) && <div className={s.panel}>
                <h3>Languages</h3>
                {langs.length ? (
                  <div className={s.chips}>{langs.map((l) => <span key={l.language} className={s.chip}>{l.language}{l.level ? <em>{l.level}</em> : null}</span>)}</div>
                ) : <p className={s.none}>Not added yet</p>}
              </div>}

              {(canEdit || programs.length > 0) && <div className={s.panel}>
                <h3>Past programs</h3>
                {programs.length ? (
                  <ul className={s.programs}>
                    {programs.sort((a, b) => (b.year || b.program?.year || 0) - (a.year || a.program?.year || 0)).map((p) => (
                      <li key={p.program_id}>
                        <strong>{p.program?.name}</strong>
                        <span>{[p.program?.client, p.role, p.year || p.program?.year].filter(Boolean).join(' · ')}</span>
                        {isAdmin && <button className={s.linkBtn} onClick={() => removeProgram(p.program_id)}>Remove</button>}
                      </li>
                    ))}
                  </ul>
                ) : <p className={s.none}>No programs recorded yet</p>}
                {isAdmin && (
                  <form className={s.progForm} onSubmit={addProgram}>
                    <input className={s.input} list="sfs-programs" placeholder="Program or brand" value={newProg.name} onChange={(e) => setNewProg((p) => ({ ...p, name: e.target.value }))} />
                    <datalist id="sfs-programs">{allPrograms.map((p) => <option key={p.id} value={p.name} />)}</datalist>
                    <input className={s.input} placeholder="Year" inputMode="numeric" value={newProg.year} onChange={(e) => setNewProg((p) => ({ ...p, year: e.target.value.replace(/\D/g, '').slice(0, 4) }))} />
                    <input className={s.input} placeholder="Role on program" value={newProg.role} onChange={(e) => setNewProg((p) => ({ ...p, role: e.target.value }))} />
                    <button className="btn btnPrimary" disabled={!newProg.name.trim()}>Add</button>
                  </form>
                )}
              </div>}

              {socials.length > 0 && (
                <div className={s.panel}>
                  <h3>Social</h3>
                  <div className={s.chips}>
                    {socials.map(([label, href]) => <a key={label} className={s.chipLink} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}
                  </div>
                </div>
              )}

              {isAdmin && (
                <div className={s.panel}>
                  <h3>Documents · admin only</h3>
                  <p className={s.none} style={{ marginBottom: '.75rem' }}>Status only. Never type ID or tax numbers here.</p>
                  <div className={s.docGrid}>
                    <div className={s.field}><span>W-9 on file</span><YesNo value={!!t.w9_on_file} onChange={(v) => patchTalent({ w9_on_file: v, w9_received: v ? (t.w9_received || new Date().toISOString().slice(0, 10)) : null })} /></div>
                    <label className={s.fieldLabel}>W-9 received<input type="date" className={s.input} value={t.w9_received || ''} disabled={!t.w9_on_file} onChange={(e) => patchTalent({ w9_received: e.target.value || null })} /></label>
                    <div className={s.field}><span>Driver's license on file</span><YesNo value={!!t.dl_on_file} onChange={(v) => patchTalent({ dl_on_file: v })} /></div>
                    <label className={s.fieldLabel}>License state<input className={s.input} maxLength={2} placeholder="CA" value={t.dl_state || ''} disabled={!t.dl_on_file} onChange={(e) => setT((p) => ({ ...p, dl_state: e.target.value.toUpperCase() }))} onBlur={(e) => patchTalent({ dl_state: e.target.value.toUpperCase() || null })} /></label>
                    <label className={s.fieldLabel}>License expires<input type="date" className={s.input} value={t.dl_expires || ''} disabled={!t.dl_on_file} onChange={(e) => patchTalent({ dl_expires: e.target.value || null })} /></label>
                    <div className={s.field}><span>Age 21+ verified</span><YesNo value={!!t.age_21_verified} onChange={(v) => patchTalent({ age_21_verified: v })} /></div>
                  </div>
                  {t.dl_on_file && t.dl_expires && t.dl_expires < new Date().toISOString().slice(0, 10) && <p className={s.error} style={{ marginTop: '.6rem' }}>License expired {t.dl_expires}. Ask for a current one before driving or age-restricted shifts.</p>}
                  <label className={s.fieldLabel} style={{ marginTop: '.75rem' }}>Document notes<textarea className={s.input} rows={2} value={t.docs_notes || ''} onChange={(e) => setT((p) => ({ ...p, docs_notes: e.target.value }))} onBlur={(e) => patchTalent({ docs_notes: e.target.value || null })} /></label>
                </div>
              )}

              {isAdmin && (
                <div className={s.panel}>
                  <h3>Admin only</h3>
                  <dl className={s.list}>
                    <Row label="Email">{t.email && <a href={`mailto:${t.email}`}>{t.email}</a>}</Row>
                    <Row label="Phone">{t.phone && <a href={`tel:${t.phone}`}>{t.phone}</a>}</Row>
                    <Row label="Source">{(t.source || []).join(', ')}</Row>
                    <Row label="Notes">{t.admin_notes}</Row>
                  </dl>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <footer className={s.foot}>Stress Free Staffing &amp; Events · A Stress Free Group company · 25+ years of event staffing nationwide · stressfreestaffing.com</footer>
    </div>
  )
}

function Header({ onClose }) {
  return (
    <header className={s.head}>
      <img src="/brand/logo-full.webp" alt="Stress Free Staffing" className={s.logo} />
      <div className={s.headText}><span>Talent Profile</span><small>stressfreestaffing.com</small></div>
      <button className={s.close} onClick={onClose}>Back<span className={s.hideSm}> to talent</span></button>
    </header>
  )
}

function YesNo({ value, onChange }) {
  return (
    <div className={s.seg}>
      <button type="button" className={value === true ? s.segOn : ''} onClick={() => onChange(true)}>Yes</button>
      <button type="button" className={value === false ? s.segOn : ''} onClick={() => onChange(false)}>No</button>
    </div>
  )
}

function EditForm({ form, setF, toggleIn, isAdmin, markets, coreRoleIds, otherRoles, saving, onSave, onCancel }) {
  const setLang = (i, k, v) => setF('langs', form.langs.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  return (
    <form className={s.edit} onSubmit={(e) => { e.preventDefault(); onSave() }}>
      {isAdmin && (
        <fieldset>
          <legend>Name and contact</legend>
          <div className={s.grid}>
            <label>First name<input className={s.input} value={form.first_name} onChange={(e) => setF('first_name', e.target.value)} /></label>
            <label>Last name<input className={s.input} value={form.last_name} onChange={(e) => setF('last_name', e.target.value)} /></label>
            <label>Email<input className={s.input} type="email" value={form.email} onChange={(e) => setF('email', e.target.value)} /></label>
            <label>Phone<input className={s.input} value={form.phone} onChange={(e) => setF('phone', e.target.value)} /></label>
            <label>Status<select className={s.input} value={form.status} onChange={(e) => setF('status', e.target.value)}>
              {['active', 'pending', 'inactive', 'do_not_hire'].map((v) => <option key={v} value={v}>{v === 'do_not_hire' ? 'DNH' : cap(v)}</option>)}
            </select></label>
            <label>Tier<select className={s.input} value={form.tier} onChange={(e) => setF('tier', e.target.value)}>
              <option value="">None</option>
              {['ambassador', 'lead', 'manager', 'specialist'].map((v) => <option key={v} value={v}>{cap(v)}</option>)}
            </select></label>
          </div>
        </fieldset>
      )}
      {!isAdmin && (
        <fieldset><legend>Contact</legend><div className={s.grid}><label>Phone<input className={s.input} value={form.phone} onChange={(e) => setF('phone', e.target.value)} /></label></div></fieldset>
      )}

      <fieldset>
        <legend>Location and travel</legend>
        <div className={s.grid}>
          <label>City, state<input className={s.input} value={form.location} onChange={(e) => setF('location', e.target.value)} placeholder="e.g. Columbus, OH" /></label>
          <label>Home market<select className={s.input} value={form.market_id} onChange={(e) => setF('market_id', e.target.value)}>
            <option value="">Choose a market</option>
            {markets.map((m) => <option key={m.id} value={m.id}>{mkLabel(m)}</option>)}
          </select></label>
          <div className={s.field}><span>Available for travel</span><YesNo value={form.available_travel} onChange={(v) => setF('available_travel', v)} /></div>
          <label>Additional markets covered
            <select className={s.input} value="" onChange={(e) => { const id = Number(e.target.value); if (id && !form.extraMarkets.includes(id)) setF('extraMarkets', [...form.extraMarkets, id]) }}>
              <option value="">Add a market</option>
              {markets.filter((m) => !form.extraMarkets.includes(m.id) && m.id !== Number(form.market_id)).map((m) => <option key={m.id} value={m.id}>{mkLabel(m)}</option>)}
            </select>
          </label>
        </div>
        {form.extraMarkets.length > 0 && (
          <div className={s.chips} style={{ marginTop: '.6rem' }}>
            {form.extraMarkets.map((id) => { const m = markets.find((x) => x.id === id); return m && <button type="button" key={id} className={s.chipRemove} onClick={() => toggleIn('extraMarkets', id)} aria-label={`Remove ${m.name}`}>{mkLabel(m)} <span>&times;</span></button> })}
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend>Vehicle</legend>
        <div className={s.grid3}>
          <div className={s.field}><span>Has a vehicle</span><YesNo value={form.has_vehicle} onChange={(v) => setF('has_vehicle', v)} /></div>
          <label>Vehicle type<select className={s.input} value={form.vehicle_type} disabled={form.has_vehicle !== true} onChange={(e) => setF('vehicle_type', e.target.value)}>
            <option value="">Choose</option>{['Car', 'SUV', 'Pickup truck', 'Van', 'Minivan', 'Box truck', 'Motorcycle'].map((v) => <option key={v}>{v}</option>)}
          </select></label>
          <div className={s.field}><span>Insured</span><YesNo value={form.vehicle_insured} onChange={(v) => setF('vehicle_insured', v)} /></div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Roles</legend>
        <p className={s.fieldNote}>Select every role this person can work</p>
        <div className={s.chips}>
          {coreRoleIds.map((p) => <button type="button" key={p.id} className={form.posIds.includes(p.id) ? s.chipBtnOn : s.chipBtn} onClick={() => toggleIn('posIds', p.id)}>{p.name}</button>)}
        </div>
        <p className={s.fieldNote}>Other roles</p>
        <div className={s.chips}>
          {otherRoles.map((p) => <button type="button" key={p.id} className={form.posIds.includes(p.id) ? s.chipBtnOn : s.chipBtn} onClick={() => toggleIn('posIds', p.id)}>{p.name}</button>)}
        </div>
      </fieldset>

      <fieldset>
        <legend>Stats</legend>
        <div className={s.grid}>
          <label>Height<input className={s.input} value={form.height} onChange={(e) => setF('height', e.target.value)} placeholder={'e.g. 5\'7"'} /></label>
          <label>Weight<input className={s.input} value={form.weight} onChange={(e) => setF('weight', e.target.value)} placeholder="e.g. 140 lbs" /></label>
          <label>Hair color<select className={s.input} value={form.hair_color} onChange={(e) => setF('hair_color', e.target.value)}><option value="">Choose</option>{HAIR.map((h) => <option key={h}>{h}</option>)}</select></label>
          <label>Eye color<select className={s.input} value={form.eye_color} onChange={(e) => setF('eye_color', e.target.value)}><option value="">Choose</option>{EYES.map((h) => <option key={h}>{h}</option>)}</select></label>
          <div className={s.field}><span>Visible tattoos</span><YesNo value={form.visible_tattoos} onChange={(v) => setF('visible_tattoos', v)} /></div>
          <div className={s.field}><span>Visible piercings</span><YesNo value={form.visible_piercings} onChange={(v) => setF('visible_piercings', v)} /></div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Languages</legend>
        {form.langs.map((l, i) => (
          <div key={i} className={s.langRow}>
            <input className={s.input} list="sfs-langs" value={l.language} onChange={(e) => setLang(i, 'language', e.target.value)} placeholder="Language" />
            <div className={s.seg}>{LEVELS.map((lv) => <button type="button" key={lv} className={l.level === lv ? s.segOn : ''} onClick={() => setLang(i, 'level', lv)}>{lv}</button>)}</div>
            <button type="button" className={s.linkBtn} onClick={() => setF('langs', form.langs.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <datalist id="sfs-langs">{LANGS.map((x) => <option key={x} value={x} />)}</datalist>
        <button type="button" className={s.toolBtn} onClick={() => setF('langs', [...form.langs, { language: '', level: 'Fluent' }])}>Add a language</button>
      </fieldset>

      <fieldset>
        <legend>Uniform sizing</legend>
        <div className={s.grid3}>
          <label>Shirt size<select className={s.input} value={form.shirt_size} onChange={(e) => setF('shirt_size', e.target.value)}><option value="">Choose</option>{SHIRT.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Pant size<input className={s.input} value={form.pant_size} onChange={(e) => setF('pant_size', e.target.value)} placeholder="e.g. 32x30 or 6" /></label>
          <label>Shoe size<input className={s.input} value={form.shoe_size} onChange={(e) => setF('shoe_size', e.target.value)} placeholder="e.g. 9 women's" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>About</legend>
        <label className={s.full}>Bio<textarea className={s.input} rows={4} value={form.bio} onChange={(e) => setF('bio', e.target.value)} /></label>
        <div className={s.grid}>
          <label>Instagram<input className={s.input} value={form.social_instagram} onChange={(e) => setF('social_instagram', e.target.value)} placeholder="@handle" /></label>
          <label>TikTok<input className={s.input} value={form.social_tiktok} onChange={(e) => setF('social_tiktok', e.target.value)} placeholder="@handle" /></label>
          <label>Facebook<input className={s.input} value={form.social_facebook} onChange={(e) => setF('social_facebook', e.target.value)} placeholder="Profile link" /></label>
          <label>LinkedIn<input className={s.input} value={form.social_linkedin} onChange={(e) => setF('social_linkedin', e.target.value)} placeholder="Profile link" /></label>
        </div>
        {isAdmin && <label className={s.full}>Admin notes<textarea className={s.input} rows={3} value={form.admin_notes} onChange={(e) => setF('admin_notes', e.target.value)} /></label>}
      </fieldset>

      {saving === 'error' && <p className={s.error}>That didn't save. Please try again.</p>}
      <div className={s.editActions}>
        <button type="button" className="btn btnGhost" onClick={onCancel}>Cancel</button>
        <button className="btn btnPrimary" disabled={saving === 'saving'}>{saving === 'saving' ? 'Saving...' : 'Save profile'}</button>
      </div>
    </form>
  )
}
