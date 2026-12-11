import { useState, useEffect, useMemo, memo } from 'react'
import { ComposableMap, Geographies, Geography, Marker } from 'react-simple-maps'
import s from './TalentBrowse.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }
const GEO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json'
const ROLES = ['Brand Ambassador', 'Promotional Model', 'Sampling / Demo Specialist', 'Event Staff', 'Street Team', 'Trade Show Rep', 'Emcee / Host', 'Bartender', 'Team Lead', 'Field Manager']
const REGION_ORDER = ['West', 'Midwest', 'South', 'Southeast', 'Northeast', 'Canada']
const COLS = 'id,first_name,last_name,location,market_id,certifications,languages,bio,tier,status,photo_url,photo_full_url,admin_only'

/* ── favorites and groups, saved in this browser per signed-in email ── */
const storeKey = (owner) => `sfs_saved_${owner || 'guest'}`
function loadSaved(owner) {
  if (typeof window === 'undefined') return { favs: [], groups: [] }
  try { return JSON.parse(localStorage.getItem(storeKey(owner))) || { favs: [], groups: [] } } catch { return { favs: [], groups: [] } }
}
function useSaved(owner) {
  const [box, setBox] = useState(() => ({ owner, data: loadSaved(owner) }))
  if (box.owner !== owner) setBox({ owner, data: loadSaved(owner) })
  const saved = box.data
  const update = (fn) => setBox((prev) => {
    const next = fn(prev.data)
    try { localStorage.setItem(storeKey(owner), JSON.stringify(next)) } catch { /* ignore */ }
    return { owner, data: next }
  })
  return {
    saved,
    isFav: (id) => saved.favs.includes(id),
    toggleFav: (id) => update((p) => ({ ...p, favs: p.favs.includes(id) ? p.favs.filter((x) => x !== id) : [...p.favs, id] })),
    addGroup: (name, ids) => update((p) => ({ ...p, groups: [...p.groups, { id: `g${Date.now()}`, name, ids: [...new Set(ids)] }] })),
    addToGroup: (gid, ids) => update((p) => ({ ...p, groups: p.groups.map((g) => g.id === gid ? { ...g, ids: [...new Set([...g.ids, ...ids])] } : g) })),
    removeFromGroup: (gid, id) => update((p) => ({ ...p, groups: p.groups.map((g) => g.id === gid ? { ...g, ids: g.ids.filter((x) => x !== id) } : g) })),
    deleteGroup: (gid) => update((p) => ({ ...p, groups: p.groups.filter((g) => g.id !== gid) })),
  }
}

const initials = (t) => `${(t.first_name || '')[0] || ''}${(t.last_name || '')[0] || ''}`.toUpperCase()
const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : '')
const shortName = (t) => `${cap((t.first_name || '').split(' ')[0])} ${t.last_name ? t.last_name[0].toUpperCase() + '.' : ''}`.trim()

function Photo({ t, className }) {
  const [bad, setBad] = useState(false)
  if (t.photo_url && !bad) return <img className={className} src={t.photo_url} alt={shortName(t)} loading="lazy" decoding="async" onError={() => setBad(true)} />
  return <div className={`${className} ${s.initials}`}>{initials(t)}</div>
}

/* ── map ── */
const CoverageMap = memo(function CoverageMap({ markets, counts, selected, onSelect, showCounts }) {
  const max = Math.max(1, ...markets.map((m) => counts[m.id] || 0))
  return (
    <ComposableMap projection="geoAlbersUsa" projectionConfig={{ scale: 1000 }} className={s.map}>
      <Geographies geography={GEO_URL}>
        {({ geographies }) => geographies.map((geo) => (
          <Geography key={geo.rsmKey} geography={geo} fill="#f4eef8" stroke="#d9c9e6" strokeWidth={0.6}
            style={{ default: { outline: 'none' }, hover: { outline: 'none', fill: '#ece2f3' }, pressed: { outline: 'none' } }} />
        ))}
      </Geographies>
      {markets.filter((m) => m.lat && m.region !== 'Canada' && m.region !== 'Europe').map((m) => {
        const n = counts[m.id] || 0
        const r = 7 + Math.sqrt(n / max) * 16
        const on = selected === m.id
        return (
          <Marker key={m.id} coordinates={[Number(m.lng), Number(m.lat)]} onClick={() => onSelect(on ? null : m.id)} style={{ default: { cursor: 'pointer' } }}>
            <circle r={r} fill={on ? 'rgba(72,2,92,.55)' : 'rgba(123,47,154,.22)'} stroke={on ? '#48025c' : '#7b2f9a'} strokeWidth={on ? 2 : 1} />
            <circle r={2.5} fill="#48025c" />
            {(m.tier === 'best' || on) && <text y={-r - 4} textAnchor="middle" className={s.mapLabel}>{m.name}{showCounts ? ` (${n})` : ''}</text>}
            <title>{`${m.name}, ${m.state}`}</title>
          </Marker>
        )
      })}
    </ComposableMap>
  )
})

/* ── branded profile ── */
function Profile({ t, market, saved, canAssign, onClose, onRequest, onAssign, onGroup }) {
  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.profile} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`${shortName(t)} profile`}>
        <div className={s.profileHead}>
          <img src="/brand/logo-full.webp" alt="Stress Free Staffing" className={s.profileLogo} />
          <div className={s.profileHeadText}>
            <span>Talent Profile</span>
            <small>stressfreestaffing.com</small>
          </div>
          <button className={s.close} onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className={s.profileBody}>
          <div className={s.profilePhotos}>
            <Photo t={t} className={s.profileMain} />
            {t.photo_full_url && <img className={s.profileFull} src={t.photo_full_url} alt="Full body" />}
          </div>
          <div className={s.profileInfo}>
            <h2>{shortName(t)}</h2>
            <p className={s.profileMarket}>{market || t.location || 'Market pending'}</p>
            {t.tier && <p className={s.profileTier}>{cap(t.tier)}</p>}
            {t.bio && <p className={s.profileBio}>{t.bio}</p>}
            {t.certifications?.length > 0 && (
              <div className={s.profileSection}><h4>Skills and certifications</h4><div className={s.chips}>{t.certifications.map((c) => <span key={c} className={s.chip}>{c}</span>)}</div></div>
            )}
            {t.languages?.length > 0 && (
              <div className={s.profileSection}><h4>Languages</h4><p>{t.languages.join(', ')}</p></div>
            )}
            <div className={s.profileActions}>
              <button className="btn btnPrimary" onClick={() => onRequest([t.id])}>Request {t.first_name?.split(' ')[0]}</button>
              {canAssign && <button className="btn btnGhost" onClick={() => onAssign([t.id])}>Assign to campaign</button>}
              <button className="btn btnGhost" onClick={() => saved.toggleFav(t.id)}>{saved.isFav(t.id) ? 'Favorited' : 'Add to favorites'}</button>
              <button className="btn btnGhost" onClick={() => onGroup([t.id])}>Save to group</button>
            </div>
          </div>
        </div>
        <div className={s.profileFoot}>Stress Free Staffing &amp; Events · A Stress Free Group company · 25+ years of event staffing nationwide</div>
      </div>
    </div>
  )
}

/* ── group picker ── */
function GroupDialog({ ids, saved, onClose }) {
  const [name, setName] = useState('')
  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.dialog} onClick={(e) => e.stopPropagation()}>
        <h3>Save {ids.length} to a group</h3>
        {saved.saved.groups.length > 0 && (
          <div className={s.groupList}>
            {saved.saved.groups.map((g) => (
              <button key={g.id} className={s.groupPick} onClick={() => { saved.addToGroup(g.id, ids); onClose() }}>
                <strong>{g.name}</strong><span>{g.ids.length} saved</span>
              </button>
            ))}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { saved.addGroup(name.trim(), ids); onClose() } }} className={s.inlineForm}>
          <input className={s.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="New group name, e.g. Coachella Team A" />
          <button className="btn btnPrimary" disabled={!name.trim()}>Create group</button>
        </form>
      </div>
    </div>
  )
}

/* ── request staff (one or many) ── */
function RequestDialog({ ids, people, session, markets, defaultMarket, onClose }) {
  const [f, setF] = useState({ market: defaultMarket || '', dates: '', role: '', details: '', name: session?.name || '', email: session?.email || '', phone: '', company: '' })
  const [state, setState] = useState('')
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const needsContact = !session || session.role === 'guest'

  async function submit(e) {
    e.preventDefault()
    setState('sending')
    const names = people.map(shortName).join(', ')
    const body = {
      client_id: session?.role === 'client' ? session.profile?.id : null,
      market: f.market || 'Not specified',
      dates: f.dates || null,
      headcount: ids.length,
      roles: f.role ? [f.role] : [],
      talent_ids: ids,
      requested_by: f.email || session?.email || null,
      details: [`Requested talent: ${names}`, f.details, needsContact ? `Contact: ${f.name} | ${f.email} | ${f.phone} | ${f.company}` : ''].filter(Boolean).join('\n'),
      status: 'new',
    }
    try {
      const r = await fetch(`${SB_URL}/staffing_requests`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(body) })
      if (!r.ok) throw new Error()
      if (needsContact) {
        fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.name, email: f.email, phone: f.phone, company: f.company, market: f.market, dates: f.dates, headcount: String(ids.length), service: 'Talent request from portal', details: body.details, page: '/portal' }) }).catch(() => {})
      }
      setState('done')
    } catch { setState('error') }
  }

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.dialog} onClick={(e) => e.stopPropagation()}>
        {state === 'done' ? (
          <div><h3>Request sent</h3><p className={s.muted}>The Stress Free Staffing team will confirm availability and rates for {ids.length === 1 ? 'this talent' : `these ${ids.length} people`}.</p><button className="btn btnPrimary" onClick={onClose}>Done</button></div>
        ) : (
          <form onSubmit={submit}>
            <h3>Request {ids.length === 1 ? shortName(people[0] || {}) : `${ids.length} staff`}</h3>
            <div className={s.pickedRow}>{people.slice(0, 12).map((t) => <Photo key={t.id} t={t} className={s.pickedThumb} />)}{people.length > 12 && <span className={s.muted}>+{people.length - 12}</span>}</div>
            {needsContact && (
              <div className={s.formGrid}>
                <label>Your name<input className={s.input} required value={f.name} onChange={set('name')} /></label>
                <label>Email<input className={s.input} required type="email" value={f.email} onChange={set('email')} /></label>
                <label>Phone<input className={s.input} value={f.phone} onChange={set('phone')} /></label>
                <label>Company<input className={s.input} value={f.company} onChange={set('company')} /></label>
              </div>
            )}
            <div className={s.formGrid}>
              <label>Market<select className={s.input} value={f.market} onChange={set('market')} required>
                <option value="">Choose a market</option>
                {markets.map((m) => <option key={m.id} value={`${m.name}${m.state ? ', ' + m.state : ''}`}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
              </select></label>
              <label>Dates<input className={s.input} value={f.dates} onChange={set('dates')} placeholder="e.g. Mar 14 to 16, 2027" /></label>
              <label>Role<select className={s.input} value={f.role} onChange={set('role')}><option value="">Any role</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
            </div>
            <label className={s.full}>Details<textarea className={s.input} rows={3} value={f.details} onChange={set('details')} placeholder="Activation, hours, attire, anything else we should know" /></label>
            {state === 'error' && <p className={s.error}>That didn't go through. Please try again or email info@stressfreegroup.com.</p>}
            <div className={s.dialogActions}><button type="button" className="btn btnGhost" onClick={onClose}>Cancel</button><button className="btn btnPrimary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending...' : 'Send request'}</button></div>
          </form>
        )}
      </div>
    </div>
  )
}

/* ── assign to a campaign and a market inside it ── */
function AssignDialog({ ids, people, session, markets, onClose }) {
  const clientId = session?.role === 'client' ? session.profile?.id : null
  const [campaigns, setCampaigns] = useState([])
  const [campId, setCampId] = useState('')
  const [marketId, setMarketId] = useState('')
  const [role, setRole] = useState('')
  const [newCamp, setNewCamp] = useState({ name: '', brand: '', start_date: '', end_date: '', markets: [] })
  const [state, setState] = useState('')

  useEffect(() => {
    const q = clientId ? `client_id=eq.${clientId}&` : ''
    fetch(`${SB_URL}/campaigns?${q}select=id,name,brand,markets,client_id,start_date,end_date,status&order=created_at.desc`, { headers: HDR })
      .then((r) => r.json()).then((d) => { if (Array.isArray(d)) setCampaigns(d) }).catch(() => {})
  }, [clientId])

  const camp = campaigns.find((c) => c.id === campId)
  const campMarkets = camp ? markets.filter((m) => (camp.markets || []).includes(String(m.id)) || (camp.markets || []).includes(m.name)) : []
  const marketChoices = campMarkets.length ? campMarkets : markets

  async function createCampaign(e) {
    e.preventDefault()
    if (!newCamp.name.trim()) return
    const body = { name: newCamp.name.trim(), brand: newCamp.brand || null, start_date: newCamp.start_date || null, end_date: newCamp.end_date || null, markets: newCamp.markets.map(String), status: 'pending', client_id: clientId }
    const r = await fetch(`${SB_URL}/campaigns`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    const d = await r.json().catch(() => null)
    if (r.ok && Array.isArray(d)) { setCampaigns((p) => [d[0], ...p]); setCampId(d[0].id); setNewCamp({ name: '', brand: '', start_date: '', end_date: '', markets: [] }) }
  }

  async function assign() {
    if (!camp || !marketId) return
    setState('sending')
    const rows = ids.map((tid) => ({ client_id: camp.client_id || clientId, campaign_id: camp.id, market_id: Number(marketId), talent_id: tid, role: role || null, status: 'assigned', notes: `Assigned by ${session?.email || 'portal'}` }))
    const r = await fetch(`${SB_URL}/shortlists`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(rows) })
    setState(r.ok ? 'done' : 'error')
  }

  const toggleMk = (id) => setNewCamp((p) => ({ ...p, markets: p.markets.includes(id) ? p.markets.filter((x) => x !== id) : [...p.markets, id] }))

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={`${s.dialog} ${s.dialogWide}`} onClick={(e) => e.stopPropagation()}>
        {state === 'done' ? (
          <div><h3>Assigned</h3><p className={s.muted}>{ids.length} {ids.length === 1 ? 'person was' : 'people were'} added to {camp?.name} in {markets.find((m) => m.id === Number(marketId))?.name}. The team will confirm each person's availability.</p><button className="btn btnPrimary" onClick={onClose}>Done</button></div>
        ) : (
          <>
            <h3>Assign {ids.length === 1 ? shortName(people[0] || {}) : `${ids.length} staff`} to a campaign</h3>
            <div className={s.pickedRow}>{people.slice(0, 12).map((t) => <Photo key={t.id} t={t} className={s.pickedThumb} />)}</div>
            <div className={s.formGrid}>
              <label>Campaign<select className={s.input} value={campId} onChange={(e) => { setCampId(e.target.value); setMarketId('') }}>
                <option value="">Choose a campaign</option>
                {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}{c.brand ? ` (${c.brand})` : ''}</option>)}
              </select></label>
              <label>Market in this campaign<select className={s.input} value={marketId} onChange={(e) => setMarketId(e.target.value)} disabled={!camp}>
                <option value="">Choose a market</option>
                {marketChoices.map((m) => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
              </select></label>
              <label>Role<select className={s.input} value={role} onChange={(e) => setRole(e.target.value)}><option value="">Any role</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
            </div>
            {state === 'error' && <p className={s.error}>That didn't save. Please try again.</p>}
            <div className={s.dialogActions}><button className="btn btnGhost" onClick={onClose}>Cancel</button><button className="btn btnPrimary" disabled={!camp || !marketId || state === 'sending'} onClick={assign}>{state === 'sending' ? 'Saving...' : 'Assign to campaign'}</button></div>

            <details className={s.newCamp} open={campaigns.length === 0}>
              <summary>Start a new campaign</summary>
              <form onSubmit={createCampaign}>
                <div className={s.formGrid}>
                  <label>Campaign name<input className={s.input} value={newCamp.name} onChange={(e) => setNewCamp((p) => ({ ...p, name: e.target.value }))} required /></label>
                  <label>Brand<input className={s.input} value={newCamp.brand} onChange={(e) => setNewCamp((p) => ({ ...p, brand: e.target.value }))} /></label>
                  <label>Start date<input type="date" className={s.input} value={newCamp.start_date} onChange={(e) => setNewCamp((p) => ({ ...p, start_date: e.target.value }))} /></label>
                  <label>End date<input type="date" className={s.input} value={newCamp.end_date} onChange={(e) => setNewCamp((p) => ({ ...p, end_date: e.target.value }))} /></label>
                </div>
                <p className={s.fieldLabel}>Markets in this campaign</p>
                <div className={s.chips}>{markets.map((m) => (
                  <button type="button" key={m.id} className={`${s.chipBtn} ${newCamp.markets.includes(m.id) ? s.chipOn : ''}`} onClick={() => toggleMk(m.id)}>{m.name}</button>
                ))}</div>
                <button className="btn btnPrimary" style={{ marginTop: '.8rem' }} disabled={!newCamp.name.trim()}>Create campaign</button>
              </form>
            </details>
          </>
        )}
      </div>
    </div>
  )
}

/* ── main browse ── */
export default function TalentBrowse({ session }) {
  const owner = session?.email || 'guest'
  const role = session?.role || 'guest'
  const isAdmin = role === 'admin'
  const canAssign = role === 'client' || isAdmin
  const saved = useSaved(owner)
  const [talent, setTalent] = useState([])
  const [markets, setMarkets] = useState([])
  const [loading, setLoading] = useState(true)
  const [market, setMarket] = useState(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('all') // all | favorites | group id
  const [photosOnly, setPhotosOnly] = useState(true)
  const [picked, setPicked] = useState([])
  const [open, setOpen] = useState(null)
  const [dialog, setDialog] = useState(null) // { type, ids }

  useEffect(() => {
    if (typeof window === 'undefined') return
    fetch(`${SB_URL}/markets?select=id,name,state,region,tier,lat,lng&order=name`, { headers: HDR }).then((r) => r.json()).then((d) => { if (Array.isArray(d)) setMarkets(d.filter((m) => m.region !== 'Europe')) }).catch(() => {})
    const base = `${SB_URL}/talent?select=${COLS}&order=photo_url.asc.nullslast,rating.desc.nullslast,created_at.desc`
    const filter = isAdmin ? '' : '&status=eq.active&admin_only=not.is.true'
    async function loadAll() {
      const out = []
      for (let off = 0; off < 10000; off += 1000) {
        const r = await fetch(`${base}${filter}&offset=${off}&limit=1000`, { headers: HDR })
        const d = await r.json().catch(() => [])
        if (!Array.isArray(d)) break
        out.push(...d)
        if (d.length < 1000) break
      }
      setTalent(out)
      setLoading(false)
    }
    loadAll().catch(() => setLoading(false))
  }, [isAdmin])

  const mkName = useMemo(() => Object.fromEntries(markets.map((m) => [m.id, `${m.name}${m.state ? ', ' + m.state : ''}`])), [markets])
  const counts = useMemo(() => { const c = {}; talent.forEach((t) => { if (t.market_id) c[t.market_id] = (c[t.market_id] || 0) + 1 }); return c }, [talent])
  const byRegion = useMemo(() => {
    const g = {}
    markets.forEach((m) => { (g[m.region || 'Other'] ||= []).push(m) })
    Object.values(g).forEach((list) => list.sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)))
    return REGION_ORDER.filter((r) => g[r]).map((r) => [r, g[r]])
  }, [markets, counts])

  const group = saved.saved.groups.find((g) => g.id === view)
  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return talent.filter((t) => {
      if (view === 'favorites' && !saved.saved.favs.includes(t.id)) return false
      if (group && !group.ids.includes(t.id)) return false
      if (market && t.market_id !== market) return false
      if (photosOnly && view === 'all' && !t.photo_url) return false
      if (q && !`${t.first_name} ${t.last_name} ${(t.certifications || []).join(' ')} ${t.tier || ''}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [talent, view, group, market, photosOnly, search, saved.saved.favs])

  const fkey = `${view}|${market}|${search}|${photosOnly}`
  const [lim, setLim] = useState({ k: fkey, n: 48 })
  const limit = lim.k === fkey ? lim.n : 48

  const byId = useMemo(() => Object.fromEntries(talent.map((t) => [t.id, t])), [talent])
  const pickedPeople = picked.map((id) => byId[id]).filter(Boolean)
  const togglePick = (id) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id])
  const openT = open && byId[open]
  const dialogPeople = dialog ? dialog.ids.map((id) => byId[id]).filter(Boolean) : []

  return (
    <div className={s.wrap}>
      <div className={s.mapPanel}>
        <div className={s.mapCol}>
          <CoverageMap markets={markets} counts={counts} selected={market} onSelect={setMarket} showCounts={isAdmin} />
          <p className={s.mapNote}>Each circle is a market with talent living within about 60 miles. Select a circle or a market to see the people there.</p>
        </div>
        <div className={s.marketCol}>
          <div className={s.marketHead}>
            <h3>Major markets</h3>
            {market && <button className={s.linkBtn} onClick={() => setMarket(null)}>Show all markets</button>}
          </div>
          {byRegion.map(([region, ms]) => (
            <div key={region} className={s.region}>
              <h4>{region}</h4>
              <div className={s.chips}>
                {ms.map((m) => (
                  <button key={m.id} className={`${s.chipBtn} ${market === m.id ? s.chipOn : ''}`} onClick={() => setMarket(market === m.id ? null : m.id)} title={`Show talent in ${m.name}`}>
                    {m.name}{isAdmin ? ` · ${counts[m.id] || 0}` : ''}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={s.toolbar}>
        <div className={s.viewTabs}>
          <button className={view === 'all' ? s.viewOn : ''} onClick={() => setView('all')}>All talent</button>
          <button className={view === 'favorites' ? s.viewOn : ''} onClick={() => setView('favorites')}>Favorites ({saved.saved.favs.length})</button>
          {saved.saved.groups.map((g) => (
            <button key={g.id} className={view === g.id ? s.viewOn : ''} onClick={() => setView(g.id)}>{g.name} ({g.ids.length})</button>
          ))}
        </div>
        <div className={s.searchRow}>
          <input className={s.input} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or skill" aria-label="Search talent" />
          {view === 'all' && <label className={s.check}><input type="checkbox" checked={photosOnly} onChange={(e) => setPhotosOnly(e.target.checked)} /> With photos</label>}
          {group && <button className={s.linkBtn} onClick={() => { saved.deleteGroup(group.id); setView('all') }}>Delete this group</button>}
        </div>
      </div>

      <p className={s.resultLine}>
        {loading ? 'Loading talent...' : `${market ? mkName[market] : view === 'favorites' ? 'Your favorites' : group ? group.name : 'All markets'}${isAdmin ? ` · ${list.length} profiles` : ''}`}
      </p>

      {!loading && list.length === 0 && (
        <p className={s.muted}>{view === 'favorites' ? 'Tap the heart on any profile to save it here.' : group ? 'Nobody in this group yet. Select profiles and choose Save to group.' : 'No profiles match. Try another market or clear the search.'}</p>
      )}

      <div className={s.grid}>
        {list.slice(0, limit).map((t) => {
          const on = picked.includes(t.id)
          return (
            <article key={t.id} className={`${s.card} ${on ? s.cardOn : ''}`}>
              <button className={s.cardPhoto} onClick={() => setOpen(t.id)} aria-label={`Open ${shortName(t)} profile`}>
                <Photo t={t} className={s.thumb} />
              </button>
              <label className={s.pick} title="Select"><input type="checkbox" checked={on} onChange={() => togglePick(t.id)} /><span>{on ? 'Selected' : 'Select'}</span></label>
              <button className={`${s.fav} ${saved.isFav(t.id) ? s.favOn : ''}`} onClick={() => saved.toggleFav(t.id)} aria-label={saved.isFav(t.id) ? 'Remove from favorites' : 'Add to favorites'}>
                <svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2 0 3.5 1.1 4.4 2.6.9-1.5 2.4-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z" /></svg>
              </button>
              <div className={s.cardBody}>
                <button className={s.cardName} onClick={() => setOpen(t.id)}>{shortName(t)}</button>
                <span className={s.cardMarket}>{mkName[t.market_id] || t.location || 'Market pending'}</span>
                {isAdmin && t.status !== 'active' && <span className={s.status}>{t.status}</span>}
                {group && <button className={s.linkBtn} onClick={() => saved.removeFromGroup(group.id, t.id)}>Remove from group</button>}
              </div>
            </article>
          )
        })}
      </div>
      {list.length > limit && <div className={s.more}><button className="btn btnGhost" onClick={() => setLim({ k: fkey, n: limit + 48 })}>Show more</button></div>}

      {picked.length > 0 && (
        <div className={s.selBar}>
          <div className={s.selPeople}>{pickedPeople.slice(0, 8).map((t) => <Photo key={t.id} t={t} className={s.selThumb} />)}<strong>{picked.length} selected</strong></div>
          <div className={s.selActions}>
            <button className="btn btnPrimary" onClick={() => setDialog({ type: 'request', ids: picked })}>{picked.length === 1 ? 'Request staff' : 'Request multiple staff'}</button>
            {canAssign && <button className="btn btnGhost" onClick={() => setDialog({ type: 'assign', ids: picked })}>Assign to campaign</button>}
            <button className="btn btnGhost" onClick={() => setDialog({ type: 'group', ids: picked })}>Save to group</button>
            <button className="btn btnGhost" onClick={() => { picked.forEach((id) => { if (!saved.isFav(id)) saved.toggleFav(id) }) }}>Favorite all</button>
            <button className={s.linkBtn} onClick={() => setPicked([])}>Clear</button>
          </div>
        </div>
      )}

      {openT && <Profile t={openT} market={mkName[openT.market_id]} saved={saved} canAssign={canAssign}
        onClose={() => setOpen(null)}
        onRequest={(ids) => { setOpen(null); setDialog({ type: 'request', ids }) }}
        onAssign={(ids) => { setOpen(null); setDialog({ type: 'assign', ids }) }}
        onGroup={(ids) => { setOpen(null); setDialog({ type: 'group', ids }) }} />}

      {dialog?.type === 'group' && <GroupDialog ids={dialog.ids} saved={saved} onClose={() => setDialog(null)} />}
      {dialog?.type === 'request' && <RequestDialog ids={dialog.ids} people={dialogPeople} session={session} markets={markets} defaultMarket={market ? mkName[market] : ''} onClose={() => { setDialog(null); setPicked([]) }} />}
      {dialog?.type === 'assign' && <AssignDialog ids={dialog.ids} people={dialogPeople} session={session} markets={markets} onClose={() => { setDialog(null); setPicked([]) }} />}
    </div>
  )
}
