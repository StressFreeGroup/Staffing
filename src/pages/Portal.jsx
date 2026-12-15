import { useState, useEffect } from 'react'
import s from './Portal.module.css'
import TalentBrowse from './TalentBrowse'
import TalentProfile, { ROLE_FILTER } from './TalentProfile'
import EventReportForm, { EventReportView } from './EventReport'
import ClientDashboard from './ClientDashboard'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }
const ADMIN_EMAILS = ['mike@stressfreegroup.com', 'understandinc@gmail.com']
const MANAGER_EMAILS = [...ADMIN_EMAILS] // expandable later

const STORAGE_KEY = 'sfs_portal'

/* ─────────────────── Helpers ─────────────────── */
async function sbCount(table, filter = '') {
  const res = await fetch(`${SB_URL}/${table}?select=id&limit=0${filter}`, { headers: { ...HDR, Prefer: 'count=exact' } })
  return parseInt(res.headers.get('content-range')?.split('/')[1] || '0', 10)
}

const STATUS_LABEL = { do_not_hire: 'DNH', all_star: 'All Star', declined: 'Removal requested' }
function statusLabel(v) { return STATUS_LABEL[v] || v }
function Badge({ status }) {
  return <span className={`${s.badge} ${s['b_' + (status || 'new')]}`}>{statusLabel(status || 'new')}</span>
}

/* ─────────────────── Unified Login ─────────────────── */
function PortalLogin({ onLogin }) {
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setErr('')
    const em = email.trim().toLowerCase()
    if (!em.includes('@')) { setErr('Enter a valid email address.'); return }
    setLoading(true)
    try {
      // Check admin first
      if (ADMIN_EMAILS.includes(em)) {
        onLogin({ role: 'admin', email: em, name: 'Admin' })
        return
      }
      // Check talent
      const tRes = await fetch(`${SB_URL}/talent?email=eq.${encodeURIComponent(em)}&select=*&limit=1`, { headers: HDR })
      const tData = await tRes.json()
      if (Array.isArray(tData) && tData.length > 0) {
        onLogin({ role: 'talent', email: em, profile: tData[0], name: `${tData[0].first_name} ${tData[0].last_name || ''}`.trim() })
        return
      }
      // Check client
      const cRes = await fetch(`${SB_URL}/clients?or=(email.eq.${encodeURIComponent(em)},contact_email.eq.${encodeURIComponent(em)})&select=*&limit=1`, { headers: HDR })
      const cData = await cRes.json()
      if (Array.isArray(cData) && cData.length > 0) {
        onLogin({ role: 'client', email: em, profile: cData[0], name: cData[0].contact_name || cData[0].company_name || cData[0].company })
        return
      }
      setErr('No account found for this email. Register as talent or contact us for client access.')
    } catch { setErr('Connection error. Please try again.') }
    finally { setLoading(false) }
  }

  return (
    <div className={s.loginLayout}>
      <div className={s.loginMain}>
        <form className={s.loginForm} onSubmit={handleSubmit}>
          <h2>Portal Login</h2>
          <p className={s.muted}>Sign in with your email to access your dashboard — talent, client, or admin.</p>
          <div className={s.field}>
            <label>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" className={s.input} autoFocus />
          </div>
          {err && <p className={s.err}>{err}</p>}
          <button type="submit" className="btn btnPrimary" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <p className={s.switchText}>
          New to Stress Free Staffing? <a href="/join" className={s.link}>Register as talent</a>
        </p>
        <p className={s.switchText}>
          Need client access? <a href="#contact" className={s.link}>Request a proposal</a>
        </p>
      </div>
      <aside className={s.loginSide}>
        <h3>One Portal, Every Role</h3>
        <div className={s.roleCards}>
          <div className={s.roleCard}>
            <strong>Talent</strong>
            <p>Your profile, shifts, availability, and earnings in one place.</p>
          </div>
          <div className={s.roleCard}>
            <strong>Clients</strong>
            <p>Campaign dashboards, talent search, staffing requests, and reporting.</p>
          </div>
          <div className={s.roleCard}>
            <strong>Managers</strong>
            <p>Campaign ops, shift scheduling, talent assignment, and field reporting.</p>
          </div>
        </div>
        <div className={s.guestNote}>
          <p>Or <a href="/portal" className={s.link}>browse talent</a> without logging in.</p>
        </div>
      </aside>
    </div>
  )
}

/* ─────────────────── ADMIN DASHBOARD ─────────────────── */
/* Tabs are kept in the URL (?tab=) and pushed to browser history, so the
   portal Back button and the browser's back button both return to the
   previous view. */
function readTab(allowed, def) {
  if (typeof window === 'undefined') return def
  const t = new URLSearchParams(window.location.search).get('tab')
  return allowed.includes(t) ? t : def
}
function useTabHistory(allowed, def) {
  const [tab, setRaw] = useState(() => readTab(allowed, def))
  useEffect(() => {
    const on = () => setRaw(readTab(allowed, def))
    window.addEventListener('popstate', on)
    return () => window.removeEventListener('popstate', on)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const setTab = (t) => {
    if (typeof window === 'undefined' || t === readTab(allowed, def)) { setRaw(t); return }
    const u = new URL(window.location.href)
    u.searchParams.set('tab', t)
    u.searchParams.delete('talent')
    window.history.pushState({ sfsPortal: true }, '', u.pathname + u.search + u.hash)
    setRaw(t)
  }
  return [tab, setTab]
}

function goBack() {
  if (typeof window === 'undefined') return
  const sameSite = document.referrer && document.referrer.startsWith(window.location.origin)
  if (window.history.state?.sfsPortal || sameSite) window.history.back()
  else window.location.href = '/'
}

function AdminView({ session }) {
  const tabs = [
    ['overview', 'Overview'],
    ['browse', 'Talent Map'],
    ['talent', 'Talent'],
    ['clients', 'Clients'],
    ['requests', 'Requests'],
    ['campaigns', 'Campaigns'],
    ['shifts', 'Shifts'],
    ['reports', 'Reports'],
  ]
  const [tab, setTab] = useTabHistory(tabs.map(t => t[0]), typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('talent') ? 'browse' : 'overview')

  return (
    <div>
      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <AdminOverview />}
      {tab === 'browse' && <TalentBrowse session={session} />}
      {tab === 'talent' && <AdminTalent />}
      {tab === 'clients' && <AdminClients />}
      {tab === 'requests' && <AdminRequests />}
      {tab === 'campaigns' && <AdminCampaigns />}
      {tab === 'shifts' && <AdminShifts />}
      {tab === 'reports' && <AdminReports />}
    </div>
  )
}

function AdminOverview() {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    if (typeof window === 'undefined') return
    Promise.all([
      sbCount('talent', '&admin_only=not.eq.true'),
      sbCount('talent', '&status=eq.pending'),
      sbCount('clients'),
      sbCount('campaigns'),
      sbCount('staffing_requests', '&status=eq.new'),
      sbCount('shifts'),
      sbCount('reports'),
      sbCount('markets'),
    ]).then(([talent, pending, clients, campaigns, reqNew, shifts, reports, markets]) => {
      setStats({ talent, pending, clients, campaigns, reqNew, shifts, reports, markets })
    })
  }, [])

  if (!stats) return <p className={s.muted}>Loading...</p>

  return (
    <div>
      <div className={s.statGrid4}>
        <div className={s.stat}><strong>{stats.talent.toLocaleString()}</strong><span>Active Talent</span></div>
        <div className={`${s.stat} ${stats.pending > 0 ? s.statAlert : ''}`}><strong>{stats.pending}</strong><span>Pending Review</span></div>
        <div className={s.stat}><strong>{stats.shifts}</strong><span>Shifts</span></div>
        <div className={s.stat}><strong>{stats.markets}</strong><span>Markets</span></div>
      </div>
      <div className={s.statGrid4}>
        <div className={s.stat}><strong>{stats.clients}</strong><span>Clients</span></div>
        <div className={s.stat}><strong>{stats.campaigns}</strong><span>Campaigns</span></div>
        <div className={`${s.stat} ${stats.reqNew > 0 ? s.statAlert : ''}`}><strong>{stats.reqNew}</strong><span>New Requests</span></div>
        <div className={s.stat}><strong>{stats.reports}</strong><span>Reports</span></div>
      </div>
    </div>
  )
}

const LIVE = 'status=not.in.(inactive,declined)'
const ATTENTION = [
  { key: 'no_last', label: 'Missing last name', hint: 'Hard to verify or match', q: `last_name=is.null&${LIVE}` },
  { key: 'no_email', label: 'Missing email', hint: 'Cannot be emailed or invited', q: `email=is.null&${LIVE}` },
  { key: 'no_market', label: 'No city or market', hint: 'Not on the coverage map', q: `market_id=is.null&${LIVE}` },
  { key: 'no_photo', label: 'No photo', hint: 'Cannot be shown to clients', q: `photo_url=is.null&${LIVE}` },
  { key: 'removal', label: 'Removal requested', hint: 'Asked to be taken off the list', q: 'status=eq.declined' },
]

function AdminTalent() {
  const [talent, setTalent] = useState([])
  const [markets, setMarkets] = useState({})
  const [marketList, setMarketList] = useState([])
  const [filters, setFilters] = useState({ search: '', market_id: '', status: '', source: '', showHidden: false })
  const [attention, setAttention] = useState('')
  const [attnCounts, setAttnCounts] = useState({})
  const [colFilters, setColFilters] = useState({ name: '', email: '', phone: '', tier: '' })
  const [sort, setSort] = useState({ col: 'created_at', dir: 'desc' })
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editRow, setEditRow] = useState({})
  const [photos, setPhotos] = useState({}) // talent_id → url
  const [talentPositions, setTalentPositions] = useState({}) // talent_id → [position names]
  const [allPositions, setAllPositions] = useState([]) // {id, name, category}
  const PAGE = 25

  const SORT_MAP = { name: 'first_name', email: 'email', phone: 'phone', market: 'market_id', status: 'status', tier: 'tier', source: 'source', created: 'created_at' }

  useEffect(() => {
    fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR })
      .then(r => r.json()).then(d => {
        const m = {}; if (Array.isArray(d)) { d.forEach(x => { m[x.id] = `${x.name}${x.state ? ', ' + x.state : ''}` }); setMarketList(d) }
        setMarkets(m)
      }).catch(() => {})
    fetch(`${SB_URL}/positions?select=id,name,category&order=category,name&${ROLE_FILTER}`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setAllPositions(d) }).catch(() => {})
  }, [])

  function toggleSort(col) {
    const dbCol = SORT_MAP[col] || col
    setSort(prev => prev.col === dbCol ? { col: dbCol, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { col: dbCol, dir: 'asc' })
  }
  useEffect(() => { search(0) }, [sort, attention])
  async function loadAttnCounts() {
    const out = {}
    await Promise.all(ATTENTION.map(async a => {
      const r = await fetch(`${SB_URL}/talent?select=id&admin_only=not.eq.true&${a.q}`, { headers: { ...HDR, Prefer: 'count=exact', Range: '0-0' } })
      out[a.key] = parseInt(r.headers.get('content-range')?.split('/')[1] || '0', 10)
    }))
    setAttnCounts(out)
  }
  useEffect(() => { loadAttnCounts() }, [])

  async function search(pg = 0) {
    let url = `${SB_URL}/talent?select=*&order=${sort.col}.${sort.dir}`
    if (!filters.showHidden) url += '&admin_only=not.eq.true'
    if (filters.search) url += `&or=(first_name.ilike.*${encodeURIComponent(filters.search)}*,last_name.ilike.*${encodeURIComponent(filters.search)}*,email.ilike.*${encodeURIComponent(filters.search)}*)`
    if (filters.market_id) url += `&market_id=eq.${filters.market_id}`
    if (filters.status) url += `&status=eq.${filters.status}`
    const att = ATTENTION.find(a => a.key === attention)
    if (att) url += `&${att.q}`
    if (filters.source) url += `&source=cs.{${encodeURIComponent(filters.source)}}`
    if (colFilters.name) url += `&or=(first_name.ilike.*${encodeURIComponent(colFilters.name)}*,last_name.ilike.*${encodeURIComponent(colFilters.name)}*)`
    if (colFilters.email) url += `&email=ilike.*${encodeURIComponent(colFilters.email)}*`
    if (colFilters.phone) url += `&phone=ilike.*${encodeURIComponent(colFilters.phone)}*`
    if (colFilters.tier === 'all_star') url += '&is_all_star=is.true'
    else if (colFilters.tier) url += `&tier=eq.${colFilters.tier}`
    url += `&offset=${pg * PAGE}&limit=${PAGE}`
    const res = await fetch(url, { headers: { ...HDR, Prefer: 'count=exact' } })
    const data = await res.json()
    const tot = parseInt(res.headers.get('content-range')?.split('/')[1] || '0', 10)
    if (Array.isArray(data)) {
      setTalent(data); setTotal(tot); setPage(pg)
      // Load primary photos and positions
      const ids = data.map(t => t.id)
      if (ids.length > 0) {
        fetch(`${SB_URL}/attachments?talent_id=in.(${ids.join(',')})&kind=in.(headshot,photo,full_body)&is_primary=eq.true&select=talent_id,url`, { headers: HDR })
          .then(r => r.json()).then(pd => { if (Array.isArray(pd)) { const pm = {}; pd.forEach(p => { pm[p.talent_id] = p.url }); setPhotos(pm) } }).catch(() => {})
        fetch(`${SB_URL}/talent_positions?talent_id=in.(${ids.join(',')})&select=talent_id,position:position_id(name)`, { headers: HDR })
          .then(r => r.json()).then(pd => { if (Array.isArray(pd)) { const pm = {}; pd.forEach(p => { if (!pm[p.talent_id]) pm[p.talent_id] = []; pm[p.talent_id].push(p.position?.name) }); setTalentPositions(pm) } }).catch(() => {})
      }
    }
  }

  const [saveMsg, setSaveMsg] = useState(null)
  function startEdit(t) {
    setSaveMsg(null)
    setEditingId(t.id)
    setEditRow({ first_name: t.first_name || '', last_name: t.last_name || '', email: t.email || '', phone: t.phone || '', status: t.status || 'pending', tier: t.tier || '', market_id: t.market_id || '', is_all_star: !!t.is_all_star, editPosIds: [] })
    // Load this talent's position IDs for inline editing
    fetch(`${SB_URL}/talent_positions?talent_id=eq.${t.id}&select=position_id`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setEditRow(r => ({ ...r, editPosIds: d.map(p => p.position_id) })) }).catch(() => {})
  }
  function toggleEditPos(posId) {
    setEditRow(r => ({ ...r, editPosIds: r.editPosIds.includes(posId) ? r.editPosIds.filter(x => x !== posId) : [...r.editPosIds, posId] }))
  }
  async function quickToggleActive(t) {
    const prev = t.status
    const next = prev === 'active' ? 'pending' : 'active'
    setTalent(list => list.map(x => (x.id === t.id ? { ...x, status: next } : x)))
    const res = await fetch(`${SB_URL}/talent?id=eq.${t.id}`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify({ status: next, updated_at: new Date().toISOString() }) })
    const saved = res.ok ? await res.json().catch(() => []) : []
    const name = `${t.first_name || ''} ${t.last_name || ''}`.trim()
    if (!res.ok || !saved.length) {
      setTalent(list => list.map(x => (x.id === t.id ? { ...x, status: prev } : x)))
      setSaveMsg({ id: t.id, ok: false, text: `Couldn't change ${name}'s status.` })
      return
    }
    setSaveMsg({ id: t.id, ok: true, text: next === 'active' ? `${name} is now active` : `${name} set back to pending` })
    setTimeout(() => setSaveMsg(m => (m && m.id === t.id ? null : m)), 3000)
  }
  async function saveEdit(e) {
    if (e) e.stopPropagation()
    const clean = v => (v || '').trim() || null
    const patch = {
      first_name: clean(editRow.first_name),
      last_name: clean(editRow.last_name),
      email: clean(editRow.email)?.toLowerCase() || null,
      phone: clean(editRow.phone),
      status: editRow.status || 'pending',
      tier: editRow.tier && editRow.tier !== 'all_star' ? editRow.tier : null,
      is_all_star: !!editRow.is_all_star,
      market_id: editRow.market_id ? parseInt(editRow.market_id) : null,
    }
    patch.updated_at = new Date().toISOString()
    const res = await fetch(`${SB_URL}/talent?id=eq.${editingId}`, { method: 'PATCH', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(patch) })
    const saved = res.ok ? await res.json().catch(() => []) : []
    if (!res.ok || !saved.length) {
      const msg = res.ok ? 'No record was updated.' : (await res.text().catch(() => '')).slice(0, 160)
      setSaveMsg({ id: editingId, ok: false, text: `Didn't save. ${msg}` })
      return
    }
    setTalent(list => list.map(x => (x.id === editingId ? { ...x, ...saved[0] } : x)))
    setSaveMsg({ id: editingId, ok: true, text: `Saved ${saved[0].first_name || ''} ${saved[0].last_name || ''}`.trim() })
    setTimeout(() => setSaveMsg(m => (m && m.id === saved[0].id ? null : m)), 4000)
    // Sync positions junction table
    await fetch(`${SB_URL}/talent_positions?talent_id=eq.${editingId}`, { method: 'DELETE', headers: HDR })
    if (editRow.editPosIds.length > 0) {
      await fetch(`${SB_URL}/talent_positions`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(editRow.editPosIds.map(pid => ({ talent_id: editingId, position_id: pid }))) })
    }
    setEditingId(null)
    search(page)
  }
  function cancelEdit(e) { if (e) e.stopPropagation(); setEditingId(null) }

  useEffect(() => { search(0) }, [])

  async function updateTalent(id, patch) {
    await fetch(`${SB_URL}/talent?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify(patch) })
    search(page)
    setSelected(null)
  }

  async function deleteTalent(id) {
    // Delete junction table records first, then the talent record
    await Promise.all([
      fetch(`${SB_URL}/talent_positions?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
      fetch(`${SB_URL}/talent_industries?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
      fetch(`${SB_URL}/talent_programs?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
      fetch(`${SB_URL}/talent_tags?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
      fetch(`${SB_URL}/attachments?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
      fetch(`${SB_URL}/shortlists?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
      fetch(`${SB_URL}/bookings?talent_id=eq.${id}`, { method: 'DELETE', headers: HDR }),
    ])
    // Clear shift assignments (don't delete shifts, just unassign)
    await fetch(`${SB_URL}/shifts?talent_id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ talent_id: null }) })
    // Delete the talent record
    await fetch(`${SB_URL}/talent?id=eq.${id}`, { method: 'DELETE', headers: HDR })
    setSelected(null)
    search(page)
  }

  const [profileId, setProfileId] = useState(null)
  async function openDetail(t) {
    const res = await fetch(`${SB_URL}/talent?id=eq.${t.id}&select=*`, { headers: HDR })
    const data = await res.json()
    if (Array.isArray(data) && data.length > 0) setSelected(data[0])
  }

  return (
    <div>
      {profileId && <TalentProfile talentId={profileId} mode="admin" markets={marketList} onClose={() => { setProfileId(null); search(page) }} onOpenAdminTools={(tt) => { setProfileId(null); openDetail(tt) }} />}
      {selected && <TalentDetailPanel talent={selected} markets={markets} marketList={marketList} onSave={updateTalent} onDelete={deleteTalent} onClose={() => setSelected(null)} />}

      {saveMsg && <div className={saveMsg.ok ? s.saveOk : s.saveErr} role="status">{saveMsg.text}</div>}
      <div className={s.attnWrap}>
        <div className={s.attnHead}>
          <h3>Requires attention</h3>
          {attention && <button className={s.miniBtnGhost} onClick={() => setAttention('')}>Show all talent</button>}
        </div>
        <div className={s.attnGrid}>
          {ATTENTION.map(a => (
            <button key={a.key} type="button" className={`${s.attnCard} ${attention === a.key ? s.attnOn : ''}`} onClick={() => setAttention(attention === a.key ? '' : a.key)}>
              <strong>{attnCounts[a.key] ?? '…'}</strong>
              <span className={s.attnLabel}>{a.label}</span>
              <span className={s.attnHint}>{a.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={e => { e.preventDefault(); search(0) }} className={s.filterBar}>
        <input className={s.input} value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} placeholder="Search name or email" />
        <select className={s.input} value={filters.market_id} onChange={e => setFilters(f => ({ ...f, market_id: e.target.value }))}>
          <option value="">All Markets</option>
          {marketList.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
        </select>
        <select className={s.input} value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Status</option>
          {['pending', 'active', 'inactive', 'declined', 'do_not_hire'].map(st => <option key={st} value={st}>{statusLabel(st)}</option>)}
        </select>
        <select className={s.input} value={filters.source} onChange={e => setFilters(f => ({ ...f, source: e.target.value }))}>
          <option value="">All Sources</option>
          {['Alternative Brand Marketing', 'Look Media | The Sampling Agency', 'Stress Free Group'].map(src => <option key={src}>{src}</option>)}
        </select>
        <label className={s.checkLabel}>
          <input type="checkbox" checked={filters.showHidden} onChange={e => setFilters(f => ({ ...f, showHidden: e.target.checked }))} /> Hidden
        </label>
        <button type="submit" className="btn btnPrimary">Search</button>
      </form>

      <p className={s.resultCount}>{total.toLocaleString()} talent found{filters.showHidden ? ' (including hidden)' : ''}</p>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              {[['name','Name'],['email','Email'],['phone','Phone'],['market','Market'],['status','Status'],['tier','Tier'],['positions','Positions']].map(([key,label]) => {
                const dbCol = SORT_MAP[key] || key
                const active = sort.col === dbCol
                return <th key={key} className={s.sortTh} onClick={() => toggleSort(key)}>{label} <span className={s.sortArrow}>{active ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}</span></th>
              })}
              <th>Actions</th>
            </tr>
            <tr className={s.filterRow}>
              <td><input className={s.colFilter} placeholder="Filter name" value={colFilters.name} onChange={e => setColFilters(f => ({ ...f, name: e.target.value }))} onKeyDown={e => e.key === 'Enter' && search(0)} /></td>
              <td><input className={s.colFilter} placeholder="Filter email" value={colFilters.email} onChange={e => setColFilters(f => ({ ...f, email: e.target.value }))} onKeyDown={e => e.key === 'Enter' && search(0)} /></td>
              <td><input className={s.colFilter} placeholder="Filter phone" value={colFilters.phone} onChange={e => setColFilters(f => ({ ...f, phone: e.target.value }))} onKeyDown={e => e.key === 'Enter' && search(0)} /></td>
              <td></td>
              <td></td>
              <td><select className={s.colFilter} value={colFilters.tier} onChange={e => { setColFilters(f => ({ ...f, tier: e.target.value })); setTimeout(() => search(0), 0) }}>
                <option value="">All</option>
                {['all_star','ambassador','lead','manager','specialist'].map(ti => <option key={ti} value={ti}>{ti === 'all_star' ? 'All Star' : ti}</option>)}
              </select></td>
              <td></td>
              <td><button className={s.miniBtnGhost} onClick={() => { setColFilters({ name: '', email: '', phone: '', tier: '' }); setTimeout(() => search(0), 0) }} style={{ fontSize: '.65rem' }}>Clear</button></td>
            </tr>
          </thead>
          <tbody>
            {talent.map(t => editingId === t.id ? (
              <tr key={t.id} className={s.editingRow}>
                <td><input className={s.inlineInput} value={editRow.first_name} onChange={e => setEditRow(r => ({ ...r, first_name: e.target.value }))} placeholder="First" style={{ width: '45%' }} onKeyDown={e => e.key === 'Enter' && saveEdit()} /> <input className={s.inlineInput} value={editRow.last_name} onChange={e => setEditRow(r => ({ ...r, last_name: e.target.value }))} placeholder="Last" style={{ width: '45%' }} onKeyDown={e => e.key === 'Enter' && saveEdit()} /></td>
                <td><input className={s.inlineInput} value={editRow.email} onChange={e => setEditRow(r => ({ ...r, email: e.target.value }))} onKeyDown={e => e.key === 'Enter' && saveEdit()} /></td>
                <td><input className={s.inlineInput} value={editRow.phone} onChange={e => setEditRow(r => ({ ...r, phone: e.target.value }))} onKeyDown={e => e.key === 'Enter' && saveEdit()} /></td>
                <td><select className={s.inlineInput} value={editRow.market_id} onChange={e => setEditRow(r => ({ ...r, market_id: e.target.value }))}>
                  <option value="">—</option>
                  {marketList.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
                </select></td>
                <td><select className={s.inlineInput} value={editRow.status} onChange={e => setEditRow(r => ({ ...r, status: e.target.value }))}>
                  {['pending','active','inactive','published','declined','do_not_hire'].map(st => <option key={st} value={st}>{statusLabel(st)}</option>)}
                </select></td>
                <td>
                  <select className={s.inlineInput} value={editRow.tier === 'all_star' ? '' : editRow.tier} onChange={e => setEditRow(r => ({ ...r, tier: e.target.value }))} style={{ marginBottom: '.25rem' }}>
                    <option value="">—</option>
                    {['ambassador','lead','manager','specialist'].map(ti => <option key={ti} value={ti}>{ti}</option>)}
                  </select>
                  <label className={s.allStarToggle} onClick={e => e.stopPropagation()}>
                    <input type="checkbox" checked={editRow.is_all_star} onChange={e => setEditRow(r => ({ ...r, is_all_star: e.target.checked }))} />
                    <span>All Star</span>
                  </label>
                </td>
                <td className={s.posCell}>
                  <div className={s.inlinePosSelect}>
                    {allPositions.map(p => (
                      <label key={p.id} className={`${s.inlinePosChip} ${editRow.editPosIds?.includes(p.id) ? s.inlinePosActive : ''}`}>
                        <input type="checkbox" checked={editRow.editPosIds?.includes(p.id) || false} onChange={() => toggleEditPos(p.id)} hidden />
                        {p.name}
                      </label>
                    ))}
                  </div>
                </td>
                <td>
                  <div className={s.actionBtns}>
                    <button className={s.miniBtn} onClick={saveEdit}>Save</button>
                    <button className={s.miniBtnGhost} onClick={cancelEdit}>Esc</button>
                    {t.status !== 'active' && <button className={s.miniBtn} onClick={e => { e.stopPropagation(); updateTalent(t.id, { status: 'active' }); setEditingId(null) }}>Activate</button>}
                    {t.status !== 'inactive' && <button className={s.miniBtnGhost} onClick={e => { e.stopPropagation(); updateTalent(t.id, { status: 'inactive' }); setEditingId(null) }}>Archive</button>}
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={t.id} className={`${t.admin_only ? s.rowDim : ''} ${t.status === 'do_not_hire' ? s.rowDnh : ''}`} onClick={() => startEdit(t)} onDoubleClick={() => openDetail(t)} style={{ cursor: 'cell' }}>
                <td><div className={s.nameCell}>{photos[t.id] ? <img src={photos[t.id]} className={s.miniPhoto} alt="" /> : <span className={s.miniPhotoEmpty}>{(t.first_name?.[0] || '').toUpperCase()}</span>}<strong>{t.first_name} {t.last_name || ''}</strong>{t.is_all_star && <span className={s.allStarBadge} title="All Star">&#9733; All Star</span>}</div></td>
                <td className={s.emailCell}>{t.email ? <>{t.email.split('@')[0]}<wbr />@{t.email.split('@').slice(1).join('@')}</> : '—'}</td>
                <td>{t.phone || '—'}</td>
                <td>{t.market_id ? (markets[t.market_id] || t.market_id) : (t.location || '—')}</td>
                <td>
                  <div className={s.statusToggleCell}>
                    <Badge status={t.status} />
                    {t.status !== 'do_not_hire' && t.status !== 'declined' && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={t.status === 'active'}
                        title={t.status === 'active' ? 'Set back to pending' : 'Activate'}
                        className={`${s.switch} ${t.status === 'active' ? s.switchOn : ''}`}
                        onClick={e => { e.stopPropagation(); quickToggleActive(t) }}
                        onDoubleClick={e => e.stopPropagation()}
                      ><span className={s.switchKnob} /></button>
                    )}
                  </div>
                </td>
                <td>{t.tier ? statusLabel(t.tier) : '—'}</td>
                <td className={s.posCell}>{talentPositions[t.id]?.length > 0 ? talentPositions[t.id].join(', ') : '—'}</td>
                <td>
                  <div className={s.actionBtns}>
                    <button className={s.miniBtn} onClick={e => { e.stopPropagation(); setProfileId(t.id) }} title="Open full profile">Open</button>
                    {t.status !== 'inactive' && <button className={s.miniBtnGhost} onClick={e => { e.stopPropagation(); updateTalent(t.id, { status: 'inactive' }) }}>Archive</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={s.pagination}>
        <button className={s.miniBtnGhost} disabled={page === 0} onClick={() => search(page - 1)}>Previous</button>
        <span className={s.muted}>Page {page + 1} of {Math.max(1, Math.ceil(total / PAGE))}</span>
        <button className={s.miniBtnGhost} disabled={(page + 1) * PAGE >= total} onClick={() => search(page + 1)}>Next</button>
      </div>
    </div>
  )
}

/* ── Talent Detail Panel (admin editable) ── */
function TalentDetailPanel({ talent: t, markets, marketList, onSave, onDelete, onClose }) {
  const [form, setForm] = useState({
    first_name: t.first_name || '', last_name: t.last_name || '',
    email: t.email || '', phone: t.phone || '', phone2: t.phone2 || '',
    location: t.location || '', market_id: t.market_id || '',
    status: t.status || 'pending', tier: t.tier || '',
    bio: t.bio || '', height: t.height || '', weight: t.weight || '',
    day_rate: t.day_rate || '', hourly_rate: t.hourly_rate || '', rating: t.rating || '',
    social_instagram: t.social_instagram || '', social_tiktok: t.social_tiktok || '',
    social_linkedin: t.social_linkedin || '', social_facebook: t.social_facebook || '',
    website: t.website || '',
    admin_notes: t.admin_notes || '', notes: t.notes || '',
  })
  const [positions, setPositions] = useState([])
  const [industries, setIndustries] = useState([])
  const [myPosIds, setMyPosIds] = useState([])
  const [myIndIds, setMyIndIds] = useState([])
  const [origPosIds, setOrigPosIds] = useState([])
  const [origIndIds, setOrigIndIds] = useState([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [attachments, setAttachments] = useState([])
  const [uploading, setUploading] = useState(false)

  function loadAttachments() {
    fetch(`${SB_URL}/attachments?talent_id=eq.${t.id}&select=*&order=created_at.desc`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setAttachments(d) }).catch(() => {})
  }

  async function uploadFile(file, kind, isPrimary = false) {
    setUploading(true)
    const ext = file.name.split('.').pop()
    const path = `${t.id}/${kind}/${Date.now()}.${ext}`
    // Upload to Supabase Storage
    await fetch(`${SB_URL}/storage/v1/object/talent-files/${path}`, {
      method: 'POST', headers: { ...HDR, 'Content-Type': file.type }, body: file,
    })
    const url = `${SB_URL}/storage/v1/object/public/talent-files/${path}`
    // If setting as primary photo, unset any existing primary
    if (isPrimary) {
      await fetch(`${SB_URL}/attachments?talent_id=eq.${t.id}&kind=eq.headshot&is_primary=eq.true`, {
        method: 'PATCH', headers: HDR, body: JSON.stringify({ is_primary: false }),
      })
    }
    // Record in attachments table
    await fetch(`${SB_URL}/attachments`, {
      method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' },
      body: JSON.stringify({ talent_id: t.id, kind, file_name: file.name, storage_path: path, url, mime_type: file.type, size_bytes: file.size, is_primary: isPrimary }),
    })
    setUploading(false)
    loadAttachments()
  }

  async function deleteAttachment(att) {
    await fetch(`${SB_URL}/storage/v1/object/talent-files/${att.storage_path}`, { method: 'DELETE', headers: HDR })
    await fetch(`${SB_URL}/attachments?id=eq.${att.id}`, { method: 'DELETE', headers: HDR })
    loadAttachments()
  }

  async function setPrimaryPhoto(att) {
    await fetch(`${SB_URL}/attachments?talent_id=eq.${t.id}&kind=eq.headshot&is_primary=eq.true`, {
      method: 'PATCH', headers: HDR, body: JSON.stringify({ is_primary: false }),
    })
    await fetch(`${SB_URL}/attachments?id=eq.${att.id}`, {
      method: 'PATCH', headers: HDR, body: JSON.stringify({ is_primary: true }),
    })
    loadAttachments()
  }

  useEffect(() => {
    loadAttachments()
    Promise.all([
      fetch(`${SB_URL}/positions?select=*&order=category,name&${ROLE_FILTER}`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/industries?select=*&order=name`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/talent_positions?talent_id=eq.${t.id}&select=position_id`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/talent_industries?talent_id=eq.${t.id}&select=industry_id`, { headers: HDR }).then(r => r.json()),
    ]).then(([posData, indData, myPosData, myIndData]) => {
      if (Array.isArray(posData)) setPositions(posData)
      if (Array.isArray(indData)) setIndustries(indData)
      const pIds = Array.isArray(myPosData) ? myPosData.map(p => p.position_id) : []
      const iIds = Array.isArray(myIndData) ? myIndData.map(i => i.industry_id) : []
      setMyPosIds(pIds); setOrigPosIds(pIds)
      setMyIndIds(iIds); setOrigIndIds(iIds)
    }).catch(() => {})
  }, [t.id])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSave() {
    setSaving(true)
    const patch = {
      first_name: form.first_name, last_name: form.last_name || null,
      email: form.email || null, phone: form.phone || null, phone2: form.phone2 || null,
      location: form.location || null, market_id: form.market_id ? parseInt(form.market_id) : null,
      status: form.status, tier: form.tier || null,
      bio: form.bio || null, height: form.height || null, weight: form.weight || null,
      day_rate: form.day_rate ? parseFloat(form.day_rate) : null,
      hourly_rate: form.hourly_rate ? parseFloat(form.hourly_rate) : null,
      rating: form.rating ? parseFloat(form.rating) : null,
      social_instagram: form.social_instagram || null, social_tiktok: form.social_tiktok || null,
      social_linkedin: form.social_linkedin || null, social_facebook: form.social_facebook || null,
      website: form.website || null,
      admin_notes: form.admin_notes || null, notes: form.notes || null,
    }
    await onSave(t.id, patch)

    // Sync positions
    const posToRemove = origPosIds.filter(p => !myPosIds.includes(p))
    const posToAdd = myPosIds.filter(p => !origPosIds.includes(p))
    for (const pid of posToRemove) await fetch(`${SB_URL}/talent_positions?talent_id=eq.${t.id}&position_id=eq.${pid}`, { method: 'DELETE', headers: HDR })
    for (const pid of posToAdd) await fetch(`${SB_URL}/talent_positions`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: t.id, position_id: pid }) })
    setOrigPosIds([...myPosIds])

    // Sync industries
    const indToRemove = origIndIds.filter(i => !myIndIds.includes(i))
    const indToAdd = myIndIds.filter(i => !origIndIds.includes(i))
    for (const iid of indToRemove) await fetch(`${SB_URL}/talent_industries?talent_id=eq.${t.id}&industry_id=eq.${iid}`, { method: 'DELETE', headers: HDR })
    for (const iid of indToAdd) await fetch(`${SB_URL}/talent_industries`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: t.id, industry_id: iid }) })
    setOrigIndIds([...myIndIds])

    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    setSaving(false)
  }

  const posByCategory = {}
  positions.forEach(p => { if (!posByCategory[p.category]) posByCategory[p.category] = []; posByCategory[p.category].push(p) })

  return (
    <div className={s.detailPanel}>
      <div className={s.detailHeader}>
        <h3>{t.first_name} {t.last_name || ''}</h3>
        <button className={s.miniBtnGhost} onClick={onClose}>Close</button>
      </div>
      {saved && <div className={s.savedMsg}>Saved.</div>}
      <div className={s.detailMeta}>
        <Badge status={t.status} />
        <span className={s.muted}>ID: {t.id?.slice(0, 8)}...</span>
        <span className={s.muted}>Source: {t.source?.join(', ')}</span>
        {t.source_detail?.length > 0 && <span className={s.muted}>Detail: {t.source_detail.join(', ')}</span>}
        <span className={s.muted}>Added: {t.created_at ? new Date(t.created_at).toLocaleDateString() : '—'}</span>
      </div>
      <div className={s.detailGrid}>
        <div className={s.field}><label>First Name</label><input className={s.input} value={form.first_name} onChange={e => set('first_name', e.target.value)} /></div>
        <div className={s.field}><label>Last Name</label><input className={s.input} value={form.last_name} onChange={e => set('last_name', e.target.value)} /></div>
        <div className={s.field}><label>Email</label><input className={s.input} value={form.email} onChange={e => set('email', e.target.value)} /></div>
        <div className={s.field}><label>Phone</label><input className={s.input} value={form.phone} onChange={e => set('phone', e.target.value)} /></div>
        <div className={s.field}><label>Phone 2</label><input className={s.input} value={form.phone2} onChange={e => set('phone2', e.target.value)} /></div>
        <div className={s.field}><label>Location</label><input className={s.input} value={form.location} onChange={e => set('location', e.target.value)} /></div>
        <div className={s.field}><label>Market</label>
          <select className={s.input} value={form.market_id} onChange={e => set('market_id', e.target.value)}>
            <option value="">Unassigned</option>
            {marketList.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Status</label>
          <select className={s.input} value={form.status} onChange={e => set('status', e.target.value)}>
            {['pending', 'active', 'inactive', 'published', 'do_not_hire'].map(st => <option key={st} value={st}>{statusLabel(st)}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Tier</label>
          <select className={s.input} value={form.tier} onChange={e => set('tier', e.target.value)}>
            <option value="">--</option>
            {['ambassador', 'lead', 'manager', 'specialist'].map(ti => <option key={ti} value={ti}>{ti}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Rating (1-5)</label><input className={s.input} type="number" step="0.1" min="1" max="5" value={form.rating} onChange={e => set('rating', e.target.value)} /></div>
        <div className={s.field}><label>Day Rate</label><input className={s.input} type="number" step="0.01" value={form.day_rate} onChange={e => set('day_rate', e.target.value)} placeholder="$" /></div>
        <div className={s.field}><label>Hourly Rate</label><input className={s.input} type="number" step="0.01" value={form.hourly_rate} onChange={e => set('hourly_rate', e.target.value)} placeholder="$" /></div>
        <div className={s.field}><label>Height</label><input className={s.input} value={form.height} onChange={e => set('height', e.target.value)} /></div>
        <div className={s.field}><label>Weight</label><input className={s.input} value={form.weight} onChange={e => set('weight', e.target.value)} /></div>
        <div className={s.field}><label>Instagram</label><input className={s.input} value={form.social_instagram} onChange={e => set('social_instagram', e.target.value)} /></div>
        <div className={s.field}><label>TikTok</label><input className={s.input} value={form.social_tiktok} onChange={e => set('social_tiktok', e.target.value)} /></div>
        <div className={s.field}><label>LinkedIn</label><input className={s.input} value={form.social_linkedin} onChange={e => set('social_linkedin', e.target.value)} /></div>
        <div className={s.field}><label>Facebook</label><input className={s.input} value={form.social_facebook} onChange={e => set('social_facebook', e.target.value)} /></div>
        <div className={s.field}><label>Website</label><input className={s.input} value={form.website} onChange={e => set('website', e.target.value)} /></div>
      </div>

      {/* Positions (chip selectors by category) */}
      {positions.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <label className={s.fieldLabel}>Positions / Roles</label>
          {Object.entries(posByCategory).map(([cat, poses]) => (
            <div key={cat} style={{ marginBottom: '.5rem' }}>
              <span style={{ fontSize: '.7rem', fontWeight: 600, color: 'var(--purple, #6c3fa0)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{cat}</span>
              <div className={s.chipGrid} style={{ marginTop: '.15rem' }}>
                {poses.map(p => (
                  <button key={p.id} type="button" className={`${s.chip} ${myPosIds.includes(p.id) ? s.chipActive : ''}`}
                    onClick={() => setMyPosIds(prev => prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id])}>{p.name}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Industries */}
      {industries.length > 0 && (
        <div style={{ marginTop: '.75rem' }}>
          <label className={s.fieldLabel}>Industry Experience</label>
          <div className={s.chipGrid}>
            {industries.map(i => (
              <button key={i.id} type="button" className={`${s.chip} ${myIndIds.includes(i.id) ? s.chipActive : ''}`}
                onClick={() => setMyIndIds(prev => prev.includes(i.id) ? prev.filter(x => x !== i.id) : [...prev, i.id])}>{i.name}</button>
            ))}
          </div>
        </div>
      )}

      {t.certifications?.length > 0 && (
        <div style={{ marginTop: '.75rem' }}><label className={s.fieldLabel}>Skills / Certifications</label>
          <div className={s.tagRow}>{t.certifications.map(c => <span key={c} className={s.tag}>{c}</span>)}</div>
        </div>
      )}
      {t.languages?.length > 0 && (
        <div style={{ marginTop: '.5rem' }}><label className={s.fieldLabel}>Languages</label>
          <p style={{ fontSize: '.88rem' }}>{t.languages.join(', ')}</p>
        </div>
      )}
      <div className={s.field} style={{ marginTop: '.75rem' }}><label>Bio (public)</label><textarea className={s.input} value={form.bio} onChange={e => set('bio', e.target.value)} rows={3} /></div>
      <div className={s.field}><label>Admin Notes (internal only)</label><textarea className={s.input} value={form.admin_notes} onChange={e => set('admin_notes', e.target.value)} rows={2} /></div>

      {/* Photos Section */}
      <div style={{ marginTop: '1.25rem', paddingTop: '.75rem', borderTop: '1px solid var(--line, #eee)' }}>
        <h4 className={s.sectionHead}>Photos</h4>
        {(() => {
          const photos = attachments.filter(a => a.kind === 'headshot' || a.kind === 'full_body' || a.kind === 'photo')
          const primary = photos.find(p => p.is_primary)
          const others = photos.filter(p => !p.is_primary)
          return (
            <>
              <div className={s.photoRow}>
                <div className={s.primaryPhoto}>
                  <span className={s.photoLabel}>Primary Photo</span>
                  {primary ? (
                    <div className={s.photoThumb}>
                      <img src={primary.url} alt="Primary" />
                      <button className={s.photoRemove} onClick={() => deleteAttachment(primary)} title="Remove">x</button>
                    </div>
                  ) : <span className={s.photoEmpty}>No primary photo</span>}
                  <label className={s.uploadBtn}>
                    {uploading ? 'Uploading...' : 'Upload Primary'}
                    <input type="file" accept="image/*" hidden onChange={e => e.target.files[0] && uploadFile(e.target.files[0], 'headshot', true)} />
                  </label>
                </div>
                <div className={s.additionalPhotos}>
                  <span className={s.photoLabel}>Additional Photos</span>
                  <div className={s.photoGrid}>
                    {others.map(p => (
                      <div key={p.id} className={s.photoThumb}>
                        <img src={p.url} alt={p.file_name} />
                        <div className={s.photoActions}>
                          <button className={s.photoBtn} onClick={() => setPrimaryPhoto(p)} title="Set as primary">Set Primary</button>
                          <button className={s.photoRemove} onClick={() => deleteAttachment(p)} title="Remove">x</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <label className={s.uploadBtn}>
                    {uploading ? 'Uploading...' : 'Add Photo'}
                    <input type="file" accept="image/*" hidden onChange={e => e.target.files[0] && uploadFile(e.target.files[0], 'headshot', false)} />
                  </label>
                </div>
              </div>
            </>
          )
        })()}
      </div>

      {/* Documents Section */}
      <div style={{ marginTop: '1.25rem', paddingTop: '.75rem', borderTop: '1px solid var(--line, #eee)' }}>
        <h4 className={s.sectionHead}>Documents</h4>
        {['resume', 'w9', 'drivers_license', 'certification'].map(docKind => {
          const docs = attachments.filter(a => a.kind === docKind)
          const labels = { resume: 'Resume', w9: 'W-9', drivers_license: "Driver's License", certification: 'Certifications' }
          return (
            <div key={docKind} className={s.docRow}>
              <span className={s.docLabel}>{labels[docKind]}</span>
              <div className={s.docFiles}>
                {docs.map(d => (
                  <span key={d.id} className={s.docFile}>
                    <a href={d.url} target="_blank" rel="noopener noreferrer">{d.file_name}</a>
                    <button className={s.photoRemove} onClick={() => deleteAttachment(d)} title="Remove">x</button>
                  </span>
                ))}
                {docs.length === 0 && <span className={s.muted} style={{ fontSize: '.8rem' }}>None uploaded</span>}
              </div>
              <label className={s.uploadBtn} style={{ fontSize: '.72rem' }}>
                Upload
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" hidden onChange={e => e.target.files[0] && uploadFile(e.target.files[0], docKind)} />
              </label>
            </div>
          )
        })}
      </div>

      <div className={s.detailActions}>
        <button className="btn btnPrimary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
        <button className={s.miniBtnGhost} onClick={onClose}>Cancel</button>
        <div style={{ marginLeft: 'auto' }}>
          {!confirmDelete ? (
            <button className={s.miniBtnDanger} onClick={() => setConfirmDelete(true)}>Delete Profile</button>
          ) : (
            <span style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
              <span style={{ color: '#c0392b', fontSize: '.85rem' }}>Permanently delete {t.first_name} {t.last_name}?</span>
              <button className={s.miniBtnDanger} disabled={deleting} onClick={async () => {
                setDeleting(true)
                await onDelete(t.id)
              }}>{deleting ? 'Deleting...' : 'Yes, Delete'}</button>
              <button className={s.miniBtnGhost} onClick={() => setConfirmDelete(false)}>No</button>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/* ── Admin sub-tabs (stubs that will be fleshed out) ── */
function AdminClients() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [dash, setDash] = useState(null)

  useEffect(() => {
    fetch(`${SB_URL}/clients?select=*&order=created_at.desc&limit=100`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setClients(d) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function updateClient(id, patch) {
    await fetch(`${SB_URL}/clients?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify(patch) })
    setClients(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c))
  }

  if (loading) return <p className={s.muted}>Loading clients...</p>
  if (dash) return (
    <div>
      <button className={s.miniBtnGhost} onClick={() => setDash(null)} style={{ marginBottom: '1rem' }}>Back to clients</button>
      <ClientDashboard clientId={dash} />
    </div>
  )

  return (
    <div>
      <h3>Clients ({clients.length})</h3>
      {clients.length === 0 ? <p className={s.muted}>No clients registered yet. Clients can register at the portal login or be added when a staffing request comes in.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Company</th><th>Contact</th><th>Email</th><th>Phone</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {clients.map(c => (
                <tr key={c.id}>
                  <td><strong>{c.company_name || c.company || '—'}</strong></td>
                  <td>{c.contact_name || '—'}</td>
                  <td>{c.email || c.contact_email || '—'}</td>
                  <td>{c.phone || c.contact_phone || '—'}</td>
                  <td><Badge status={c.status} /></td>
                  <td>
                    <div className={s.actionBtns}>
                      <button className={s.miniBtn} onClick={() => setDash(c.id)}>Dashboard</button>
                      {c.status !== 'active' && <button className={s.miniBtn} onClick={() => updateClient(c.id, { status: 'active' })}>Activate</button>}
                      {c.status !== 'inactive' && <button className={s.miniBtnGhost} onClick={() => updateClient(c.id, { status: 'inactive' })}>Deactivate</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function AdminRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${SB_URL}/staffing_requests?select=*,client:client_id(company_name,company,contact_name)&order=created_at.desc&limit=100`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setRequests(d) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function updateStatus(id, status) {
    await fetch(`${SB_URL}/staffing_requests?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status }) })
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r))
  }

  if (loading) return <p className={s.muted}>Loading requests...</p>

  const statusFlow = { new: ['reviewed'], reviewed: ['quoted'], quoted: ['booked', 'cancelled'], booked: ['completed'] }

  return (
    <div>
      <h3>Staffing Requests ({requests.length})</h3>
      {requests.length === 0 ? <p className={s.muted}>No staffing requests yet.</p> : (
        <div className={s.requestList}>
          {requests.map(r => (
            <div key={r.id} className={s.requestCard}>
              <div className={s.requestHeader}>
                <div>
                  <strong>{r.market}</strong>
                  <span className={s.muted}> — {r.client?.company_name || r.client?.company || 'Unknown client'}</span>
                </div>
                <Badge status={r.status} />
              </div>
              <div className={s.requestDetails}>
                {r.headcount && <span>{r.headcount} staff</span>}
                {r.dates && <span>{r.dates}</span>}
                {r.budget && <span>Budget: {r.budget}</span>}
                {r.roles?.length > 0 && <span>Roles: {r.roles.join(', ')}</span>}
              </div>
              {r.details && <p className={s.muted} style={{ fontSize: '.85rem', marginTop: '.35rem' }}>{r.details}</p>}
              <div className={s.actionBtns} style={{ marginTop: '.5rem' }}>
                {(statusFlow[r.status] || []).map(next => (
                  <button key={next} className={next === 'cancelled' ? s.miniBtnGhost : s.miniBtn} onClick={() => updateStatus(r.id, next)}>
                    {next.charAt(0).toUpperCase() + next.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function AdminCampaigns() {
  const [campaigns, setCampaigns] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', brand: '', type: '', status: 'draft' })

  useEffect(() => {
    fetch(`${SB_URL}/campaigns?select=*&order=created_at.desc&limit=100`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setCampaigns(d) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function createCampaign(e) {
    e.preventDefault()
    if (!form.name) return
    const res = await fetch(`${SB_URL}/campaigns`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(form) })
    const data = await res.json()
    if (res.ok && Array.isArray(data)) {
      setCampaigns(prev => [data[0], ...prev])
      setShowForm(false)
      setForm({ name: '', brand: '', type: '', status: 'draft' })
    }
  }

  if (loading) return <p className={s.muted}>Loading campaigns...</p>

  return (
    <div>
      <div className={s.sectionHeader}>
        <h3>Campaigns ({campaigns.length})</h3>
        <button className="btn btnPrimary" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : 'Create Campaign'}</button>
      </div>
      {showForm && (
        <form onSubmit={createCampaign} className={s.createForm}>
          <div className={s.formRow}>
            <div className={s.field}><label>Campaign Name</label><input className={s.input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Celsius Q1 Sampling" /></div>
            <div className={s.field}><label>Brand</label><input className={s.input} value={form.brand} onChange={e => setForm(f => ({ ...f, brand: e.target.value }))} /></div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>Type</label>
              <select className={s.input} value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                <option value="">Select type</option>
                {['Sampling', 'Activation', 'Trade Show', 'Mobile Tour', 'Festival', 'Corporate', 'Guerrilla'].map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className={s.field}><label>Status</label>
              <select className={s.input} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                {['draft', 'active', 'completed', 'cancelled'].map(st => <option key={st}>{st}</option>)}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btnPrimary" disabled={!form.name}>Create Campaign</button>
        </form>
      )}
      {campaigns.length === 0 ? <p className={s.muted}>No campaigns yet.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Name</th><th>Brand</th><th>Type</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {campaigns.map(c => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.brand || '—'}</td>
                  <td>{c.type || '—'}</td>
                  <td><Badge status={c.status} /></td>
                  <td className={s.muted}>{c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function AdminShifts() {
  const [shifts, setShifts] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [markets, setMarkets] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [assigning, setAssigning] = useState(null)
  const [form, setForm] = useState({ campaign_id: '', market_id: '', date: '', start_time: '', end_time: '', role: '', pay_rate: '', status: 'scheduled' })

  async function loadShifts() {
    const res = await fetch(`${SB_URL}/shifts?select=*,talent:talent_id(first_name,last_name),campaign:campaign_id(name)&order=date.desc&limit=200`, { headers: HDR })
    const data = await res.json()
    if (Array.isArray(data)) setShifts(data)
  }

  useEffect(() => {
    Promise.all([
      loadShifts(),
      fetch(`${SB_URL}/campaigns?select=id,name&order=name`, { headers: HDR }).then(r => r.json()).then(d => { if (Array.isArray(d)) setCampaigns(d) }),
      fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR }).then(r => r.json()).then(d => { if (Array.isArray(d)) setMarkets(d) }),
    ]).catch(() => {}).finally(() => setLoading(false))
  }, [])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function createShift(e) {
    e.preventDefault()
    if (!form.date || !form.role) return
    const body = {
      campaign_id: form.campaign_id || null,
      market_id: form.market_id ? parseInt(form.market_id) : null,
      date: form.date, start_time: form.start_time || null, end_time: form.end_time || null,
      role: form.role, pay_rate: form.pay_rate ? parseFloat(form.pay_rate) : null, status: form.status,
    }
    const res = await fetch(`${SB_URL}/shifts`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    if (res.ok) { setShowForm(false); setForm({ campaign_id: '', market_id: '', date: '', start_time: '', end_time: '', role: '', pay_rate: '', status: 'scheduled' }); loadShifts() }
  }

  async function updateShiftStatus(id, status) {
    await fetch(`${SB_URL}/shifts?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status }) })
    setShifts(prev => prev.map(sh => sh.id === id ? { ...sh, status } : sh))
  }

  async function assignTalent(shiftId, talentId, talentName) {
    await fetch(`${SB_URL}/shifts?id=eq.${shiftId}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ talent_id: talentId }) })
    loadShifts()
    setAssigning(null)
  }

  async function unassignTalent(shiftId) {
    await fetch(`${SB_URL}/shifts?id=eq.${shiftId}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ talent_id: null, status: 'scheduled' }) })
    loadShifts()
  }

  if (loading) return <p className={s.muted}>Loading shifts...</p>

  return (
    <div>
      <div className={s.sectionHeader}>
        <h3>Shifts ({shifts.length})</h3>
        <button className="btn btnPrimary" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : 'Create Shift'}</button>
      </div>
      {showForm && (
        <form onSubmit={createShift} className={s.createForm}>
          <div className={s.formRow}>
            <div className={s.field}><label>Campaign</label>
              <select className={s.input} value={form.campaign_id} onChange={e => set('campaign_id', e.target.value)}>
                <option value="">No campaign</option>
                {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className={s.field}><label>Market</label>
              <select className={s.input} value={form.market_id} onChange={e => set('market_id', e.target.value)}>
                <option value="">Select market</option>
                {markets.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
              </select>
            </div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>Date</label><input className={s.input} type="date" value={form.date} onChange={e => set('date', e.target.value)} /></div>
            <div className={s.field}><label>Role</label>
              <select className={s.input} value={form.role} onChange={e => set('role', e.target.value)}>
                <option value="">Select role</option>
                {['Brand Ambassador', 'Promotional Model', 'Bartender', 'Server', 'Team Lead', 'Field Manager', 'Street Team', 'Festival Staff', 'Demo Specialist', 'Setup / Teardown', 'Driver', 'Production Crew', 'Other'].map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>Start Time</label><input className={s.input} type="time" value={form.start_time} onChange={e => set('start_time', e.target.value)} /></div>
            <div className={s.field}><label>End Time</label><input className={s.input} type="time" value={form.end_time} onChange={e => set('end_time', e.target.value)} /></div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>Pay Rate ($/hr)</label><input className={s.input} type="number" step="0.01" value={form.pay_rate} onChange={e => set('pay_rate', e.target.value)} placeholder="25.00" /></div>
            <div className={s.field}><label>Status</label>
              <select className={s.input} value={form.status} onChange={e => set('status', e.target.value)}>
                {['scheduled', 'checked_in', 'completed', 'no_show', 'cancelled'].map(st => <option key={st}>{st}</option>)}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btnPrimary" disabled={!form.date || !form.role}>Create Shift</button>
        </form>
      )}
      {shifts.length === 0 ? <p className={s.muted}>No shifts yet.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Talent</th><th>Time</th><th>Rate</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {shifts.map(sh => (
                <tr key={sh.id}>
                  <td>{sh.date || '—'}</td>
                  <td>{sh.campaign?.name || '—'}</td>
                  <td>{sh.role || '—'}</td>
                  <td style={{ minWidth: '160px' }}>
                    {sh.talent ? (
                      <div className={s.assignedTalent}>
                        <span>{sh.talent.first_name} {sh.talent.last_name || ''}</span>
                        {sh.status !== 'completed' && sh.status !== 'cancelled' && (
                          <button className={s.miniBtnGhost} onClick={() => unassignTalent(sh.id)} style={{ fontSize: '.65rem', padding: '.1rem .3rem' }}>{'✕'}</button>
                        )}
                      </div>
                    ) : assigning === sh.id ? (
                      <TalentPicker shiftMarketId={sh.market_id} onAssign={(tid, name) => assignTalent(sh.id, tid, name)} onCancel={() => setAssigning(null)} />
                    ) : (
                      <button className={s.miniBtn} onClick={() => setAssigning(sh.id)}>Assign</button>
                    )}
                  </td>
                  <td>{sh.start_time && sh.end_time ? `${sh.start_time}–${sh.end_time}` : sh.start_time || '—'}</td>
                  <td>{sh.pay_rate ? `$${sh.pay_rate}` : '—'}</td>
                  <td><Badge status={sh.status} /></td>
                  <td>
                    <div className={s.actionBtns}>
                      {sh.status === 'scheduled' && sh.talent_id && <button className={s.miniBtn} onClick={() => updateShiftStatus(sh.id, 'checked_in')}>Check In</button>}
                      {sh.status === 'checked_in' && <button className={s.miniBtn} onClick={() => updateShiftStatus(sh.id, 'completed')}>Complete</button>}
                      {sh.status !== 'cancelled' && sh.status !== 'completed' && <button className={s.miniBtnGhost} onClick={() => updateShiftStatus(sh.id, 'cancelled')}>Cancel</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function TalentPicker({ shiftMarketId, onAssign, onCancel }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)

  async function doSearch(q) {
    if (!q || q.length < 2) { setResults([]); return }
    setSearching(true)
    let url = `${SB_URL}/talent?select=id,first_name,last_name,email,market_id,status,tier&status=eq.active&admin_only=not.eq.true&or=(first_name.ilike.*${encodeURIComponent(q)}*,last_name.ilike.*${encodeURIComponent(q)}*,email.ilike.*${encodeURIComponent(q)}*)&limit=10`
    if (shiftMarketId) url += `&market_id=eq.${shiftMarketId}`
    const res = await fetch(url, { headers: HDR })
    const data = await res.json()
    if (Array.isArray(data)) setResults(data)
    setSearching(false)
  }

  useEffect(() => { const t = setTimeout(() => doSearch(query), 300); return () => clearTimeout(t) }, [query])

  return (
    <div className={s.assignPicker}>
      <input className={s.input} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search talent..." autoFocus style={{ marginBottom: '.3rem', width: '100%' }} />
      {searching && <p className={s.muted} style={{ fontSize: '.72rem' }}>Searching...</p>}
      {results.length > 0 && (
        <div className={s.assignResults}>
          {results.map(t => (
            <button key={t.id} className={s.assignRow} onClick={() => onAssign(t.id, `${t.first_name} ${t.last_name || ''}`)}>
              <strong>{t.first_name} {t.last_name || ''}</strong>
              <span className={s.muted} style={{ fontSize: '.72rem' }}>{t.email || ''}</span>
            </button>
          ))}
        </div>
      )}
      <button className={s.miniBtnGhost} onClick={onCancel} style={{ marginTop: '.2rem' }}>Cancel</button>
    </div>
  )
}

function AdminReports() {
  const [reports, setReports] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [reportType, setReportType] = useState('recap')
  const [expanded, setExpanded] = useState(null)

  useEffect(() => {
    Promise.all([
      fetch(`${SB_URL}/reports?select=*&order=created_at.desc&limit=200`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/campaigns?select=id,name&order=name`, { headers: HDR }).then(r => r.json()),
    ]).then(([rData, cData]) => {
      if (Array.isArray(rData)) setReports(rData)
      if (Array.isArray(cData)) setCampaigns(cData)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function createReport(body) {
    const res = await fetch(`${SB_URL}/reports`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (res.ok && Array.isArray(data)) { setReports(prev => [data[0], ...prev]); setShowCreate(false) }
  }

  async function updateReportStatus(id, status) {
    await fetch(`${SB_URL}/reports?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status }) })
    setReports(prev => prev.map(r => r.id === id ? { ...r, status } : r))
  }

  if (loading) return <p className={s.muted}>Loading reports...</p>

  return (
    <div>
      <div className={s.sectionHeader}>
        <h3>Reports ({reports.length})</h3>
        <button className="btn btnPrimary" onClick={() => setShowCreate(!showCreate)}>{showCreate ? 'Cancel' : 'Create Report'}</button>
      </div>

      {showCreate && (
        <div className={s.createForm}>
          <div className={s.field} style={{ marginBottom: '1rem' }}>
            <label>Report Type</label>
            <div className={s.chipGrid}>
              {[['recap', 'Event Recap'], ['timesheet', 'Timesheet'], ['proposal', 'Staffing Proposal'], ['invoice', 'Invoice']].map(([k, label]) => (
                <button key={k} type="button" className={`${s.chip} ${reportType === k ? s.chipActive : ''}`} onClick={() => setReportType(k)}>{label}</button>
              ))}
            </div>
          </div>
          {reportType === 'recap' && <EventReportForm mode="admin" onDone={(r) => { if (r) setReports(prev => [r, ...prev]); setShowCreate(false) }} onCancel={() => setShowCreate(false)} />}
          {reportType === 'timesheet' && <TimesheetForm campaigns={campaigns} onSubmit={createReport} />}
          {reportType === 'proposal' && <ProposalForm campaigns={campaigns} onSubmit={createReport} />}
          {reportType === 'invoice' && <InvoiceForm campaigns={campaigns} onSubmit={createReport} />}
        </div>
      )}

      {reports.length === 0 ? <p className={s.muted}>No reports submitted yet. Create a report above.</p> : (
        <div>
          {reports.map(r => (
            <div key={r.id} className={s.reportCard} onClick={() => setExpanded(expanded === r.id ? null : r.id)}>
              <div className={s.requestHeader}>
                <div>
                  <strong>{r.title || 'Untitled'}</strong>
                  <span className={s.muted} style={{ marginLeft: '.5rem' }}>{r.report_type}</span>
                </div>
                <div className={s.actionBtns}>
                  <Badge status={r.status} />
                  {r.status === 'draft' && <button className={s.miniBtn} onClick={e => { e.stopPropagation(); updateReportStatus(r.id, 'sent') }}>Send</button>}
                  {r.status === 'sent' && <button className={s.miniBtn} onClick={e => { e.stopPropagation(); updateReportStatus(r.id, 'approved') }}>Approve</button>}
                </div>
              </div>
              <p className={s.muted} style={{ fontSize: '.78rem' }}>{r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}</p>
              {expanded === r.id && r.content && (
                <div className={s.reportContent}>
                  {r.report_type === 'recap' && <EventReportView data={r.content} />}
                  {r.report_type === 'timesheet' && <TimesheetDisplay data={r.content} />}
                  {r.report_type === 'proposal' && <ProposalDisplay data={r.content} />}
                  {r.report_type === 'invoice' && <InvoiceDisplay data={r.content} />}
                  {!['recap', 'timesheet', 'proposal', 'invoice'].includes(r.report_type) && <pre style={{ fontSize: '.82rem', whiteSpace: 'pre-wrap' }}>{JSON.stringify(r.content, null, 2)}</pre>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Report Creation Forms ── */
function RecapForm({ campaigns, onSubmit }) {
  const [f, setF] = useState({ campaign_id: '', date: '', market: '', attendance: '', impressions: '', samples: '', interactions: '', leads: '', feedback: '', weather: '' })
  const [recapPhotos, setRecapPhotos] = useState([])
  const [photoUploading, setPhotoUploading] = useState(false)
  function set(k, v) { setF(prev => ({ ...prev, [k]: v })) }
  async function uploadRecapPhoto(file) {
    setPhotoUploading(true)
    const ext = file.name.split('.').pop()
    const path = `recaps/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`
    await fetch(`${SB_URL}/storage/v1/object/talent-files/${path}`, { method: 'POST', headers: { ...HDR, 'Content-Type': file.type }, body: file })
    const url = `${SB_URL}/storage/v1/object/public/talent-files/${path}`
    setRecapPhotos(prev => [...prev, { url, name: file.name, path }])
    setPhotoUploading(false)
  }
  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit({ report_type: 'recap', title: `Recap: ${f.market || 'Event'} ${f.date}`, status: 'submitted', content: { ...f, attendance: +f.attendance || 0, impressions: +f.impressions || 0, samples: +f.samples || 0, interactions: +f.interactions || 0, leads: +f.leads || 0, photo_urls: recapPhotos.map(p => p.url), photo_count: recapPhotos.length } }) }}>
      <h4>Event Recap</h4>
      <div className={s.formRow}>
        <div className={s.field}><label>Campaign</label>
          <select className={s.input} value={f.campaign_id} onChange={e => set('campaign_id', e.target.value)}>
            <option value="">Select campaign</option>
            {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Date</label><input className={s.input} type="date" value={f.date} onChange={e => set('date', e.target.value)} /></div>
      </div>
      <div className={s.field}><label>Market / Location</label><input className={s.input} value={f.market} onChange={e => set('market', e.target.value)} placeholder="e.g. San Diego, CA — Costco Mission Valley" /></div>
      <div className={s.field}><label>Attendance (estimated count)</label><input className={s.input} type="number" value={f.attendance} onChange={e => set('attendance', e.target.value)} placeholder="Estimated total attendance" /></div>
      <div className={s.formRow}>
        <div className={s.field}><label>Impressions</label><input className={s.input} type="number" value={f.impressions} onChange={e => set('impressions', e.target.value)} /></div>
        <div className={s.field}><label>Samples Distributed</label><input className={s.input} type="number" value={f.samples} onChange={e => set('samples', e.target.value)} /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Interactions</label><input className={s.input} type="number" value={f.interactions} onChange={e => set('interactions', e.target.value)} /></div>
        <div className={s.field}><label>Leads Captured</label><input className={s.input} type="number" value={f.leads} onChange={e => set('leads', e.target.value)} /></div>
      </div>
      <div className={s.field}><label>Weather / Conditions</label><input className={s.input} value={f.weather} onChange={e => set('weather', e.target.value)} placeholder="Sunny, 75F, high traffic" /></div>
      <div className={s.field}><label>Consumer Feedback / Notes</label><textarea className={s.input} value={f.feedback} onChange={e => set('feedback', e.target.value)} rows={3} placeholder="What did consumers say? Reactions, questions, objections, notable moments." /></div>
      <div className={s.field}>
        <label>Event Photos</label>
        <div className={s.photoGrid}>
          {recapPhotos.map((p, i) => (
            <div key={i} className={s.photoThumb}><img src={p.url} alt={p.name} />
              <button className={s.photoRemove} onClick={() => setRecapPhotos(prev => prev.filter((_, j) => j !== i))} type="button">x</button>
            </div>
          ))}
        </div>
        <label className={s.uploadBtn} style={{ marginTop: '.5rem' }}>
          {photoUploading ? 'Uploading...' : `Upload Photos (${recapPhotos.length} added)`}
          <input type="file" accept="image/*" multiple hidden onChange={e => { for (const file of e.target.files) uploadRecapPhoto(file) }} />
        </label>
      </div>
      <button type="submit" className="btn btnPrimary">Submit Recap</button>
    </form>
  )
}

function TimesheetForm({ campaigns, onSubmit }) {
  const [f, setF] = useState({ campaign_id: '', date: '', start_time: '', end_time: '', hours: '', role: '', rate: '', notes: '' })
  function set(k, v) { setF(prev => ({ ...prev, [k]: v })) }
  return (
    <form onSubmit={e => { e.preventDefault(); const hrs = +f.hours || 0; const rt = +f.rate || 0; onSubmit({ report_type: 'timesheet', title: `Timesheet: ${f.date} (${hrs}h)`, status: 'submitted', content: { ...f, hours: hrs, rate: rt, total: hrs * rt } }) }}>
      <h4>Timesheet</h4>
      <div className={s.formRow}>
        <div className={s.field}><label>Campaign</label>
          <select className={s.input} value={f.campaign_id} onChange={e => set('campaign_id', e.target.value)}>
            <option value="">Select campaign</option>
            {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Date</label><input className={s.input} type="date" value={f.date} onChange={e => set('date', e.target.value)} /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Start Time</label><input className={s.input} type="time" value={f.start_time} onChange={e => set('start_time', e.target.value)} /></div>
        <div className={s.field}><label>End Time</label><input className={s.input} type="time" value={f.end_time} onChange={e => set('end_time', e.target.value)} /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Total Hours</label><input className={s.input} type="number" step="0.5" value={f.hours} onChange={e => set('hours', e.target.value)} /></div>
        <div className={s.field}><label>Rate ($/hr)</label><input className={s.input} type="number" step="0.01" value={f.rate} onChange={e => set('rate', e.target.value)} /></div>
      </div>
      <div className={s.field}><label>Role</label><input className={s.input} value={f.role} onChange={e => set('role', e.target.value)} placeholder="Brand Ambassador, Team Lead, etc." /></div>
      <div className={s.field}><label>Notes</label><textarea className={s.input} value={f.notes} onChange={e => set('notes', e.target.value)} rows={2} /></div>
      <button type="submit" className="btn btnPrimary">Submit Timesheet</button>
    </form>
  )
}

function ProposalForm({ campaigns, onSubmit }) {
  const [f, setF] = useState({ client: '', campaign: '', market: '', dates: '', headcount: '', roles: '', rate_type: 'hourly', rate: '', total_budget: '', scope: '', requirements: '' })
  function set(k, v) { setF(prev => ({ ...prev, [k]: v })) }
  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit({ report_type: 'proposal', title: `Proposal: ${f.client || f.campaign || 'New Program'}`, status: 'draft', content: f }) }}>
      <h4>Staffing Proposal</h4>
      <div className={s.formRow}>
        <div className={s.field}><label>Client / Brand</label><input className={s.input} value={f.client} onChange={e => set('client', e.target.value)} /></div>
        <div className={s.field}><label>Campaign / Program Name</label><input className={s.input} value={f.campaign} onChange={e => set('campaign', e.target.value)} /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Market</label><input className={s.input} value={f.market} onChange={e => set('market', e.target.value)} /></div>
        <div className={s.field}><label>Dates</label><input className={s.input} value={f.dates} onChange={e => set('dates', e.target.value)} placeholder="Jan 15-17, 2027" /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Headcount</label><input className={s.input} type="number" value={f.headcount} onChange={e => set('headcount', e.target.value)} /></div>
        <div className={s.field}><label>Roles Needed</label><input className={s.input} value={f.roles} onChange={e => set('roles', e.target.value)} placeholder="Brand Ambassador (4), Team Lead (1)" /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Rate Type</label>
          <select className={s.input} value={f.rate_type} onChange={e => set('rate_type', e.target.value)}>
            {['hourly', 'day', 'flat'].map(rt => <option key={rt}>{rt}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Rate ($)</label><input className={s.input} type="number" step="0.01" value={f.rate} onChange={e => set('rate', e.target.value)} /></div>
      </div>
      <div className={s.field}><label>Total Budget</label><input className={s.input} value={f.total_budget} onChange={e => set('total_budget', e.target.value)} placeholder="$5,000" /></div>
      <div className={s.field}><label>Scope of Work</label><textarea className={s.input} value={f.scope} onChange={e => set('scope', e.target.value)} rows={3} placeholder="Describe the activation, deliverables, and expected outcomes..." /></div>
      <div className={s.field}><label>Requirements / Attire</label><textarea className={s.input} value={f.requirements} onChange={e => set('requirements', e.target.value)} rows={2} placeholder="Dress code, certifications, language requirements..." /></div>
      <button type="submit" className="btn btnPrimary">Save Proposal (Draft)</button>
    </form>
  )
}

function InvoiceForm({ campaigns, onSubmit }) {
  const [f, setF] = useState({ client: '', campaign_id: '', date: '', due_date: '', line_items: [{ desc: '', qty: '', rate: '' }], notes: '' })
  function set(k, v) { setF(prev => ({ ...prev, [k]: v })) }
  function setLine(i, k, v) { setF(prev => { const items = [...prev.line_items]; items[i] = { ...items[i], [k]: v }; return { ...prev, line_items: items } }) }
  function addLine() { setF(prev => ({ ...prev, line_items: [...prev.line_items, { desc: '', qty: '', rate: '' }] })) }
  const total = f.line_items.reduce((sum, li) => sum + ((+li.qty || 0) * (+li.rate || 0)), 0)
  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit({ report_type: 'invoice', title: `Invoice: ${f.client || 'Client'} ${f.date}`, status: 'draft', content: { ...f, total, line_items: f.line_items.map(li => ({ ...li, qty: +li.qty || 0, rate: +li.rate || 0, amount: (+li.qty || 0) * (+li.rate || 0) })) } }) }}>
      <h4>Invoice</h4>
      <div className={s.formRow}>
        <div className={s.field}><label>Client</label><input className={s.input} value={f.client} onChange={e => set('client', e.target.value)} /></div>
        <div className={s.field}><label>Campaign</label>
          <select className={s.input} value={f.campaign_id} onChange={e => set('campaign_id', e.target.value)}>
            <option value="">Select campaign</option>
            {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Invoice Date</label><input className={s.input} type="date" value={f.date} onChange={e => set('date', e.target.value)} /></div>
        <div className={s.field}><label>Due Date</label><input className={s.input} type="date" value={f.due_date} onChange={e => set('due_date', e.target.value)} /></div>
      </div>
      <label className={s.fieldLabel} style={{ marginTop: '.75rem', display: 'block' }}>Line Items</label>
      {f.line_items.map((li, i) => (
        <div key={i} className={s.lineItemRow}>
          <input className={s.input} value={li.desc} onChange={e => setLine(i, 'desc', e.target.value)} placeholder="Description" style={{ flex: 2 }} />
          <input className={s.input} type="number" value={li.qty} onChange={e => setLine(i, 'qty', e.target.value)} placeholder="Qty/Hrs" style={{ width: '80px' }} />
          <input className={s.input} type="number" step="0.01" value={li.rate} onChange={e => setLine(i, 'rate', e.target.value)} placeholder="Rate" style={{ width: '90px' }} />
          <span className={s.muted} style={{ minWidth: '70px', textAlign: 'right' }}>${((+li.qty || 0) * (+li.rate || 0)).toFixed(2)}</span>
        </div>
      ))}
      <button type="button" className={s.miniBtnGhost} onClick={addLine} style={{ marginTop: '.35rem' }}>+ Add Line</button>
      <div style={{ textAlign: 'right', fontSize: '1.1rem', fontWeight: 700, marginTop: '.75rem' }}>Total: ${total.toFixed(2)}</div>
      <div className={s.field} style={{ marginTop: '.5rem' }}><label>Notes / Terms</label><textarea className={s.input} value={f.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Payment terms, additional notes..." /></div>
      <button type="submit" className="btn btnPrimary">Save Invoice (Draft)</button>
    </form>
  )
}

/* ── Report Display Components ── */
function RecapDisplay({ data }) {
  return (
    <div className={s.reportData}>
      {data.market && <div><strong>Market:</strong> {data.market}</div>}
      {data.date && <div><strong>Date:</strong> {data.date}</div>}
      {data.attendance > 0 && <div><strong>Attendance (est.):</strong> {data.attendance.toLocaleString()}</div>}
      {data.impressions > 0 && <div><strong>Impressions:</strong> {data.impressions.toLocaleString()}</div>}
      {data.samples > 0 && <div><strong>Samples:</strong> {data.samples.toLocaleString()}</div>}
      {data.interactions > 0 && <div><strong>Interactions:</strong> {data.interactions.toLocaleString()}</div>}
      {data.leads > 0 && <div><strong>Leads:</strong> {data.leads.toLocaleString()}</div>}
      {data.weather && <div><strong>Conditions:</strong> {data.weather}</div>}
      {data.feedback && <div style={{ gridColumn: '1 / -1' }}><strong>Feedback:</strong> {data.feedback}</div>}
      {data.photo_urls?.length > 0 && (
        <div style={{ gridColumn: '1 / -1', marginTop: '.5rem' }}>
          <strong>Photos ({data.photo_urls.length}):</strong>
          <div className={s.photoGrid} style={{ marginTop: '.35rem' }}>
            {data.photo_urls.map((url, i) => <div key={i} className={s.photoThumb}><a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`Event photo ${i + 1}`} /></a></div>)}
          </div>
        </div>
      )}
    </div>
  )
}

function TimesheetDisplay({ data }) {
  return (
    <div className={s.reportData}>
      {data.date && <div><strong>Date:</strong> {data.date}</div>}
      {data.start_time && <div><strong>Time:</strong> {data.start_time}{data.end_time ? `–${data.end_time}` : ''}</div>}
      {data.hours > 0 && <div><strong>Hours:</strong> {data.hours}</div>}
      {data.role && <div><strong>Role:</strong> {data.role}</div>}
      {data.rate > 0 && <div><strong>Rate:</strong> ${data.rate}/hr</div>}
      {data.total > 0 && <div><strong>Total:</strong> ${data.total.toFixed(2)}</div>}
      {data.notes && <div style={{ gridColumn: '1 / -1' }}><strong>Notes:</strong> {data.notes}</div>}
    </div>
  )
}

function ProposalDisplay({ data }) {
  return (
    <div className={s.reportData}>
      {data.client && <div><strong>Client:</strong> {data.client}</div>}
      {data.campaign && <div><strong>Campaign:</strong> {data.campaign}</div>}
      {data.market && <div><strong>Market:</strong> {data.market}</div>}
      {data.dates && <div><strong>Dates:</strong> {data.dates}</div>}
      {data.headcount && <div><strong>Headcount:</strong> {data.headcount}</div>}
      {data.roles && <div><strong>Roles:</strong> {data.roles}</div>}
      {data.rate && <div><strong>Rate:</strong> ${data.rate}/{data.rate_type || 'hr'}</div>}
      {data.total_budget && <div><strong>Budget:</strong> {data.total_budget}</div>}
      {data.scope && <div style={{ gridColumn: '1 / -1' }}><strong>Scope:</strong> {data.scope}</div>}
      {data.requirements && <div style={{ gridColumn: '1 / -1' }}><strong>Requirements:</strong> {data.requirements}</div>}
    </div>
  )
}

function InvoiceDisplay({ data }) {
  return (
    <div>
      <div className={s.reportData}>
        {data.client && <div><strong>Client:</strong> {data.client}</div>}
        {data.date && <div><strong>Invoice Date:</strong> {data.date}</div>}
        {data.due_date && <div><strong>Due Date:</strong> {data.due_date}</div>}
      </div>
      {data.line_items?.length > 0 && (
        <div className={s.tableWrap} style={{ marginTop: '.5rem' }}>
          <table className={s.table}>
            <thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
            <tbody>
              {data.line_items.map((li, i) => (
                <tr key={i}><td>{li.desc}</td><td>{li.qty}</td><td>${li.rate}</td><td>${li.amount?.toFixed(2) || '0.00'}</td></tr>
              ))}
              <tr><td colSpan={3} style={{ textAlign: 'right', fontWeight: 700 }}>Total</td><td style={{ fontWeight: 700 }}>${data.total?.toFixed(2) || '0.00'}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      {data.notes && <p className={s.muted} style={{ marginTop: '.5rem' }}>{data.notes}</p>}
    </div>
  )
}

/* ─────────────────── TALENT DASHBOARD ─────────────────── */
/* ── Talent Recaps Tab ── */
function TalentRecapsTab({ talentId }) {
  const [recaps, setRecaps] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined') return
    fetch(`${SB_URL}/reports?report_type=eq.recap&talent_id=eq.${talentId}&select=*&order=created_at.desc&limit=50`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setRecaps(d) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [talentId])

  if (loading) return <p className={s.muted}>Loading recaps...</p>

  return (
    <div>
      <h3>My Submitted Recaps ({recaps.length})</h3>
      {recaps.length === 0 ? <p className={s.muted}>No recaps submitted yet. After completing a shift, use the "Submit Recap" button on your past shifts to log your numbers and feedback.</p> : (
        <div>
          {recaps.map(r => (
            <div key={r.id} className={s.reportCard}>
              <div className={s.requestHeader}>
                <strong>{r.title || 'Event Recap'}</strong>
                <Badge status={r.status} />
              </div>
              <p className={s.muted} style={{ fontSize: '.78rem' }}>{r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}</p>
              {r.content && <div style={{ marginTop: '.5rem' }}><EventReportView data={r.content} /></div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Talent Shifts Tab (assigned + open shifts + recap submission) ── */
function TalentShiftsTab({ talentId, marketId, myShifts }) {
  const [openShifts, setOpenShifts] = useState([])
  const [recapShift, setRecapShift] = useState(null)
  const [reportedIds, setReportedIds] = useState([])
  const [recapForm, setRecapForm] = useState({ attendance: '', impressions: '', samples: '', interactions: '', leads: '', feedback: '', weather: '' })
  const [recapPhotos, setRecapPhotos] = useState([])
  const [photoUploading, setPhotoUploading] = useState(false)
  const [recapSaved, setRecapSaved] = useState(false)
  const [requesting, setRequesting] = useState(null)

  async function uploadRecapPhoto(file) {
    setPhotoUploading(true)
    const ext = file.name.split('.').pop()
    const path = `recaps/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`
    await fetch(`${SB_URL}/storage/v1/object/talent-files/${path}`, { method: 'POST', headers: { ...HDR, 'Content-Type': file.type }, body: file })
    const url = `${SB_URL}/storage/v1/object/public/talent-files/${path}`
    setRecapPhotos(prev => [...prev, { url, name: file.name }])
    setPhotoUploading(false)
  }

  useEffect(() => {
    if (typeof window === 'undefined' || !marketId) return
    // Fetch open (unassigned) shifts in this talent's market
    fetch(`${SB_URL}/shifts?talent_id=is.null&market_id=eq.${marketId}&status=eq.scheduled&select=*,campaign:campaign_id(name)&order=date.asc&limit=20`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setOpenShifts(d) }).catch(() => {})
  }, [marketId])

  async function requestShift(shiftId) {
    setRequesting(shiftId)
    // For now, assign the talent directly (in production this would be a request that admin approves)
    await fetch(`${SB_URL}/shifts?id=eq.${shiftId}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ talent_id: talentId }) })
    setOpenShifts(prev => prev.filter(s => s.id !== shiftId))
    setRequesting(null)
  }

  async function submitRecap(e) {
    e.preventDefault()
    if (!recapShift) return
    await fetch(`${SB_URL}/reports`, {
      method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' },
      body: JSON.stringify({
        report_type: 'recap',
        title: `Recap: ${recapShift.role || 'Shift'} ${recapShift.date}`,
        status: 'submitted',
        content: {
          shift_id: recapShift.id,
          date: recapShift.date,
          role: recapShift.role,
          attendance: +recapForm.attendance || 0,
          impressions: +recapForm.impressions || 0,
          samples: +recapForm.samples || 0,
          interactions: +recapForm.interactions || 0,
          leads: +recapForm.leads || 0,
          feedback: recapForm.feedback,
          weather: recapForm.weather,
          photo_urls: recapPhotos.map(p => p.url),
          photo_count: recapPhotos.length,
        },
      }),
    })
    setRecapSaved(true)
    setTimeout(() => { setRecapSaved(false); setRecapShift(null) }, 2500)
    setRecapForm({ attendance: '', impressions: '', samples: '', interactions: '', leads: '', feedback: '', weather: '' })
    setRecapPhotos([])
  }

  const upcoming = myShifts.filter(sh => sh.status === 'scheduled' || sh.status === 'checked_in')
  const completed = myShifts.filter(sh => sh.status === 'completed')
  const past = myShifts.filter(sh => sh.status !== 'scheduled' && sh.status !== 'checked_in')

  return (
    <div>
      {/* My Assigned Shifts */}
      <h3>My Shifts ({myShifts.length})</h3>

      {upcoming.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h4 style={{ fontSize: '.88rem', color: 'var(--purple, #6c3fa0)', marginBottom: '.5rem' }}>Upcoming</h4>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Time</th><th>Rate</th><th>Status</th></tr></thead>
              <tbody>
                {upcoming.map(sh => (
                  <tr key={sh.id}>
                    <td><strong>{sh.date ? new Date(sh.date + 'T12:00:00').toLocaleDateString() : 'TBD'}</strong></td>
                    <td>{sh.campaign?.name || '—'}</td>
                    <td>{sh.role || '—'}</td>
                    <td>{sh.start_time && sh.end_time ? `${sh.start_time}–${sh.end_time}` : '—'}</td>
                    <td>{sh.pay_rate ? `$${sh.pay_rate}/hr` : '—'}</td>
                    <td><Badge status={sh.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {past.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h4 style={{ fontSize: '.88rem', color: 'var(--muted, #888)', marginBottom: '.5rem' }}>Past Shifts</h4>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Time</th><th>Rate</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {past.map(sh => (
                  <tr key={sh.id}>
                    <td>{sh.date ? new Date(sh.date + 'T12:00:00').toLocaleDateString() : 'TBD'}</td>
                    <td>{sh.campaign?.name || '—'}</td>
                    <td>{sh.role || '—'}</td>
                    <td>{sh.start_time && sh.end_time ? `${sh.start_time}–${sh.end_time}` : '—'}</td>
                    <td>{sh.pay_rate ? `$${sh.pay_rate}/hr` : '—'}</td>
                    <td><Badge status={sh.status} /></td>
                    <td>{(sh.status === 'completed' || sh.status === 'checked_in') && !reportedIds.includes(sh.id) && <button className={s.miniBtn} onClick={() => { setRecapShift(sh); setTimeout(() => document.getElementById('event-report')?.scrollIntoView({ behavior: 'smooth' }), 50) }}>Submit Report</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {myShifts.length === 0 && <p className={s.muted}>No shifts assigned yet.</p>}

      {/* Open Shifts in Market */}
      {marketId && (
        <div style={{ marginTop: '2rem' }}>
          <h3>Open Shifts in Your Market ({openShifts.length})</h3>
          {openShifts.length === 0 ? (
            <p className={s.muted}>No open shifts in your market right now. Check back when new campaigns launch.</p>
          ) : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Time</th><th>Rate</th><th></th></tr></thead>
                <tbody>
                  {openShifts.map(sh => (
                    <tr key={sh.id}>
                      <td><strong>{sh.date ? new Date(sh.date + 'T12:00:00').toLocaleDateString() : 'TBD'}</strong></td>
                      <td>{sh.campaign?.name || '—'}</td>
                      <td>{sh.role || '—'}</td>
                      <td>{sh.start_time && sh.end_time ? `${sh.start_time}–${sh.end_time}` : '—'}</td>
                      <td>{sh.pay_rate ? `$${sh.pay_rate}/hr` : '—'}</td>
                      <td><button className={s.miniBtn} disabled={requesting === sh.id} onClick={() => requestShift(sh.id)}>{requesting === sh.id ? 'Requesting...' : 'Request Shift'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!marketId && <p className={s.muted} style={{ marginTop: '1.5rem' }}>Set your market in Edit Profile to see open shifts in your area.</p>}

      {/* Event report */}
      {recapShift && (
        <div style={{ marginTop: '1.5rem' }} id="event-report">
          <EventReportForm shiftId={recapShift.id} talentId={talentId} mode="talent" onCancel={() => setRecapShift(null)} onDone={() => setReportedIds(prev => [...prev, recapShift.id])} />
        </div>
      )}
    </div>
  )
}

function TalentView({ session, onUpdate }) {
  const t = session.profile
  const [tab, setTab] = useTabHistory(['profile', 'shifts', 'recaps', 'edit'], 'profile')
  const [showFull, setShowFull] = useState(false)
  const [market, setMarket] = useState(null)
  const [shifts, setShifts] = useState([])
  const [positions, setPositions] = useState([])
  const [industries, setIndustries] = useState([])
  const [myPositions, setMyPositions] = useState([])
  const [myIndustries, setMyIndustries] = useState([])
  const [form, setForm] = useState({
    phone: t.phone || '', location: t.location || '',
    height: t.height || '', weight: t.weight || '',
    bio: t.bio || '', stats: t.stats || '',
    social_instagram: t.social_instagram || '', social_tiktok: t.social_tiktok || '',
    social_linkedin: t.social_linkedin || '', social_facebook: t.social_facebook || '',
    website: t.website || '',
  })
  const [editPositions, setEditPositions] = useState([])
  const [editIndustries, setEditIndustries] = useState([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    async function load() {
      const [mktData, shiftData, posData, indData, myPosData, myIndData] = await Promise.all([
        t.market_id ? fetch(`${SB_URL}/markets?id=eq.${t.market_id}&select=*&limit=1`, { headers: HDR }).then(r => r.json()) : [],
        fetch(`${SB_URL}/shifts?talent_id=eq.${t.id}&select=*,campaign:campaign_id(name)&order=date.desc`, { headers: HDR }).then(r => r.json()),
        fetch(`${SB_URL}/positions?select=*&order=category,name&${ROLE_FILTER}`, { headers: HDR }).then(r => r.json()),
        fetch(`${SB_URL}/industries?select=*&order=name`, { headers: HDR }).then(r => r.json()),
        fetch(`${SB_URL}/talent_positions?talent_id=eq.${t.id}&select=position_id`, { headers: HDR }).then(r => r.json()),
        fetch(`${SB_URL}/talent_industries?talent_id=eq.${t.id}&select=industry_id`, { headers: HDR }).then(r => r.json()),
      ])
      if (Array.isArray(mktData) && mktData.length > 0) setMarket(mktData[0])
      if (Array.isArray(shiftData)) setShifts(shiftData)
      if (Array.isArray(posData)) setPositions(posData)
      if (Array.isArray(indData)) setIndustries(indData)
      const pIds = Array.isArray(myPosData) ? myPosData.map(p => p.position_id) : []
      const iIds = Array.isArray(myIndData) ? myIndData.map(i => i.industry_id) : []
      setMyPositions(pIds)
      setMyIndustries(iIds)
      setEditPositions(pIds)
      setEditIndustries(iIds)
    }
    load()
  }, [t.id, t.market_id])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function toggleEditPos(id) {
    setEditPositions(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id])
  }
  function toggleEditInd(id) {
    setEditIndustries(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id])
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    // Save profile fields
    const res = await fetch(`${SB_URL}/talent?id=eq.${t.id}`, {
      method: 'PATCH', headers: { ...HDR, Prefer: 'return=representation' },
      body: JSON.stringify({
        phone: form.phone || null, location: form.location || null,
        height: form.height || null, weight: form.weight || null,
        bio: form.bio || null, stats: form.stats || null,
        social_instagram: form.social_instagram || null, social_tiktok: form.social_tiktok || null,
        social_linkedin: form.social_linkedin || null, social_facebook: form.social_facebook || null,
        website: form.website || null,
      }),
    })
    const data = await res.json()
    if (res.ok && Array.isArray(data) && data.length > 0) onUpdate(data[0])

    // Sync positions: delete removed, add new
    const posToRemove = myPositions.filter(p => !editPositions.includes(p))
    const posToAdd = editPositions.filter(p => !myPositions.includes(p))
    for (const pid of posToRemove) {
      await fetch(`${SB_URL}/talent_positions?talent_id=eq.${t.id}&position_id=eq.${pid}`, { method: 'DELETE', headers: HDR })
    }
    for (const pid of posToAdd) {
      await fetch(`${SB_URL}/talent_positions`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: t.id, position_id: pid }) })
    }
    setMyPositions([...editPositions])

    // Sync industries
    const indToRemove = myIndustries.filter(i => !editIndustries.includes(i))
    const indToAdd = editIndustries.filter(i => !myIndustries.includes(i))
    for (const iid of indToRemove) {
      await fetch(`${SB_URL}/talent_industries?talent_id=eq.${t.id}&industry_id=eq.${iid}`, { method: 'DELETE', headers: HDR })
    }
    for (const iid of indToAdd) {
      await fetch(`${SB_URL}/talent_industries`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: t.id, industry_id: iid }) })
    }
    setMyIndustries([...editIndustries])

    setSaved(true); setTimeout(() => setSaved(false), 3000)
    setSaving(false)
  }

  const posMap = {}; positions.forEach(p => { posMap[p.id] = p })
  const indMap = {}; industries.forEach(i => { indMap[i.id] = i })

  // Group positions by category for display
  const posByCategory = {}
  positions.forEach(p => { if (!posByCategory[p.category]) posByCategory[p.category] = []; posByCategory[p.category].push(p) })

  const completeness = (() => {
    let filled = 0, total = 8
    if (t.phone) filled++
    if (t.location || t.market_id) filled++
    if (t.bio) filled++
    if (t.certifications?.length > 0) filled++
    if (myPositions.length > 0) filled++
    if (t.height) filled++
    if (t.social_instagram || t.social_linkedin) filled++
    if (t.languages?.length > 0) filled++
    return Math.round((filled / total) * 100)
  })()

  const tabs = [['profile', 'My Profile'], ['shifts', 'My Shifts'], ['recaps', 'My Recaps'], ['edit', 'Edit Profile']]

  return (
    <div>
      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'profile' && (
        <div>
          <div className={s.selfProfileBar}>
            <div><strong>Your full profile</strong><span className={s.muted}>Photos, roles, stats, languages and uniform sizes that clients see</span></div>
            <button className="btn btnPrimary" onClick={() => setShowFull(true)}>View and edit full profile</button>
          </div>
          {showFull && <TalentProfile talentId={t.id} mode="self" onClose={() => setShowFull(false)} />}
          {/* Profile completion bar */}
          {completeness < 100 && (
            <div className={s.completionBar}>
              <div className={s.completionTrack}><div className={s.completionFill} style={{ width: `${completeness}%` }} /></div>
              <span className={s.muted}>Profile {completeness}% complete {'—'} <button className={s.link} onClick={() => setTab('edit')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, font: 'inherit' }}>Complete your profile</button></span>
            </div>
          )}

          <div className={s.profileGrid}>
            <div className={s.profileCard}>
              {t.photo_url ? <img src={t.photo_url} alt={t.first_name} className={s.avatarBig} style={{ objectFit: 'cover' }} /> : <div className={s.avatarBig}>{(t.first_name?.[0] || '').toUpperCase()}{(t.last_name?.[0] || '').toUpperCase()}</div>}
              <h3>{t.first_name} {t.last_name || ''}</h3>
              <p className={s.muted}>{t.email}</p>
              {t.phone && <p className={s.muted}>{t.phone}</p>}
              <div style={{ marginTop: '.5rem' }}>
                <Badge status={t.status} />
                {t.tier && <span className={s.tag} style={{ marginLeft: '.35rem' }}>{t.tier}</span>}
              </div>
              {t.height && <p style={{ fontSize: '.82rem', marginTop: '.5rem' }}>Height: {t.height}{t.weight ? ` / Weight: ${t.weight}` : ''}</p>}
            </div>

            <div className={s.profileCard}>
              <h4>Market</h4>
              <p>{market ? `${market.name}, ${market.state}` : t.location || 'Not assigned'}</p>
              {t.location && market && <p className={s.muted} style={{ fontSize: '.82rem' }}>City: {t.location}</p>}
            </div>

            <div className={s.profileCard}>
              <h4>Positions / Roles</h4>
              {myPositions.length > 0 ? (
                <div className={s.tagRow}>{myPositions.map(pid => posMap[pid] ? <span key={pid} className={s.tag}>{posMap[pid].name}</span> : null)}</div>
              ) : <p className={s.muted}>No positions selected. Edit your profile to add roles you can fill.</p>}
            </div>

            <div className={s.profileCard}>
              <h4>Skills / Certifications</h4>
              {t.certifications?.length > 0 ? (
                <div className={s.tagRow}>{t.certifications.map(c => <span key={c} className={s.tag}>{c}</span>)}</div>
              ) : <p className={s.muted}>No skills listed yet.</p>}
            </div>

            <div className={s.profileCard}>
              <h4>Industry Experience</h4>
              {myIndustries.length > 0 ? (
                <div className={s.tagRow}>{myIndustries.map(iid => indMap[iid] ? <span key={iid} className={s.tag}>{indMap[iid].name}</span> : null)}</div>
              ) : <p className={s.muted}>No industries selected.</p>}
            </div>

            <div className={s.profileCard}>
              <h4>Languages</h4>
              <p>{t.languages?.length > 0 ? t.languages.join(', ') : 'Not specified'}</p>
            </div>

            {t.bio && (
              <div className={`${s.profileCard} ${s.wide}`}>
                <h4>About</h4>
                <p style={{ whiteSpace: 'pre-line' }}>{t.bio}</p>
              </div>
            )}

            <div className={s.profileCard}>
              <h4>Social</h4>
              <div className={s.socialList}>
                {t.social_instagram && <span>Instagram: {t.social_instagram}</span>}
                {t.social_tiktok && <span>TikTok: {t.social_tiktok}</span>}
                {t.social_linkedin && <span>LinkedIn: {t.social_linkedin}</span>}
                {t.social_facebook && <span>Facebook: {t.social_facebook}</span>}
                {t.website && <span>Website: {t.website}</span>}
                {!t.social_instagram && !t.social_tiktok && !t.social_linkedin && !t.social_facebook && !t.website && <p className={s.muted}>None added</p>}
              </div>
            </div>

            <div className={s.profileCard}>
              <h4>Account</h4>
              <div className={s.detailRow}><span className={s.muted}>Status</span><Badge status={t.status} /></div>
              <div className={s.detailRow}><span className={s.muted}>Tier</span><span>{t.tier || 'ambassador'}</span></div>
              <div className={s.detailRow}><span className={s.muted}>Joined</span><span>{t.created_at ? new Date(t.created_at).toLocaleDateString() : '—'}</span></div>
              {t.rating && <div className={s.detailRow}><span className={s.muted}>Rating</span><span>{t.rating}/5</span></div>}
            </div>
          </div>
        </div>
      )}

      {tab === 'shifts' && <TalentShiftsTab talentId={t.id} marketId={t.market_id} myShifts={shifts} />}

      {tab === 'recaps' && <TalentRecapsTab talentId={t.id} />}

      {tab === 'edit' && (
        <form onSubmit={handleSave} className={s.editForm}>
          <h3>Edit Profile</h3>
          {saved && <div className={s.savedMsg}>Profile updated.</div>}

          <h4 className={s.editSection}>Contact</h4>
          <div className={s.formRow}>
            <div className={s.field}><label>Phone</label><input className={s.input} value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="(555) 555-5555" /></div>
            <div className={s.field}><label>City / State</label><input className={s.input} value={form.location} onChange={e => set('location', e.target.value)} placeholder="San Diego, CA" /></div>
          </div>

          <h4 className={s.editSection}>Physical</h4>
          <div className={s.formRow}>
            <div className={s.field}><label>Height</label><input className={s.input} value={form.height} onChange={e => set('height', e.target.value)} placeholder={`5'10"`} /></div>
            <div className={s.field}><label>Weight</label><input className={s.input} value={form.weight} onChange={e => set('weight', e.target.value)} placeholder="165 lbs" /></div>
          </div>
          <div className={s.field}><label>Additional Stats (measurements, shoe size, etc.)</label><input className={s.input} value={form.stats} onChange={e => set('stats', e.target.value)} placeholder="e.g. 32-26-34, shoe size 9" /></div>

          <h4 className={s.editSection}>Positions / Roles You Can Fill</h4>
          <p className={s.muted} style={{ marginBottom: '.5rem' }}>Select all that apply.</p>
          {Object.entries(posByCategory).map(([cat, poses]) => (
            <div key={cat} style={{ marginBottom: '.75rem' }}>
              <label className={s.fieldLabel}>{cat}</label>
              <div className={s.chipGrid}>
                {poses.map(p => (
                  <button key={p.id} type="button" className={`${s.chip} ${editPositions.includes(p.id) ? s.chipActive : ''}`} onClick={() => toggleEditPos(p.id)}>{p.name}</button>
                ))}
              </div>
            </div>
          ))}

          <h4 className={s.editSection}>Industry Experience</h4>
          <p className={s.muted} style={{ marginBottom: '.5rem' }}>Select industries you have worked in.</p>
          <div className={s.chipGrid}>
            {industries.map(i => (
              <button key={i.id} type="button" className={`${s.chip} ${editIndustries.includes(i.id) ? s.chipActive : ''}`} onClick={() => toggleEditInd(i.id)}>{i.name}</button>
            ))}
          </div>

          <h4 className={s.editSection}>About You</h4>
          <div className={s.field}><label>Bio / Experience Summary</label><textarea className={s.input} value={form.bio} onChange={e => set('bio', e.target.value)} rows={4} placeholder="Tell us about your event experience, strengths, and what makes you a great fit..." /></div>

          <h4 className={s.editSection}>Social / Online Presence</h4>
          <div className={s.formRow}>
            <div className={s.field}><label>Instagram</label><input className={s.input} value={form.social_instagram} onChange={e => set('social_instagram', e.target.value)} placeholder="@handle" /></div>
            <div className={s.field}><label>TikTok</label><input className={s.input} value={form.social_tiktok} onChange={e => set('social_tiktok', e.target.value)} placeholder="@handle" /></div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>LinkedIn</label><input className={s.input} value={form.social_linkedin} onChange={e => set('social_linkedin', e.target.value)} /></div>
            <div className={s.field}><label>Facebook</label><input className={s.input} value={form.social_facebook} onChange={e => set('social_facebook', e.target.value)} /></div>
          </div>
          <div className={s.field}><label>Website / Portfolio</label><input className={s.input} value={form.website} onChange={e => set('website', e.target.value)} placeholder="https://" /></div>

          <button type="submit" className="btn btnPrimary" disabled={saving} style={{ marginTop: '1rem' }}>{saving ? 'Saving...' : 'Save Profile'}</button>
        </form>
      )}
    </div>
  )
}

/* ─────────────────── CLIENT DASHBOARD ─────────────────── */
function ClientView({ session }) {
  const c = session.profile
  const [tab, setTab] = useTabHistory(['overview', 'campaigns', 'shifts', 'requests', 'talent', 'shortlist', 'reports'], 'overview')
  const [campaigns, setCampaigns] = useState([])
  const [requests, setRequests] = useState([])
  const [reports, setReports] = useState([])
  const [shortlist, setShortlist] = useState([])
  const [shifts, setShifts] = useState([])

  useEffect(() => {
    if (typeof window === 'undefined') return
    Promise.all([
      fetch(`${SB_URL}/campaigns?client_id=eq.${c.id}&select=*&order=created_at.desc`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/staffing_requests?client_id=eq.${c.id}&select=*&order=created_at.desc`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/reports?client_id=eq.${c.id}&select=*&order=created_at.desc`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/shortlists?client_id=eq.${c.id}&select=*,talent:talent_id(first_name,last_name,location,certifications,tier,photo_url),campaign:campaign_id(name),market:market_id(name,state)&order=created_at.desc`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/shifts?client_id=eq.${c.id}&select=*,talent:talent_id(first_name,last_name),campaign:campaign_id(name)&order=date.desc`, { headers: HDR }).then(r => r.json()),
    ]).then(([campData, reqData, repData, slData, shData]) => {
      if (Array.isArray(campData)) setCampaigns(campData)
      if (Array.isArray(reqData)) setRequests(reqData)
      if (Array.isArray(repData)) setReports(repData)
      if (Array.isArray(slData)) setShortlist(slData)
      if (Array.isArray(shData)) setShifts(shData)
    }).catch(() => {})
  }, [c.id])

  const activeCampaigns = campaigns.filter(c => c.status === 'active')
  const pendingRequests = requests.filter(r => r.status === 'new' || r.status === 'reviewed')
  const upcomingShifts = shifts.filter(sh => sh.status === 'scheduled' || sh.status === 'checked_in')

  const tabs = [['overview', 'Dashboard'], ['campaigns', 'Campaigns'], ['shifts', 'Shifts'], ['requests', 'Requests'], ['talent', 'Talent Map'], ['shortlist', 'Assigned Staff'], ['reports', 'Reports']]

  return (
    <div>
      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && <ClientDashboard clientId={c.id} onRequestStaff={() => setTab('requests')} />}

      {tab === 'campaigns' && (
        <div>
          <h3>Your Campaigns ({campaigns.length})</h3>
          {campaigns.length === 0 ? <p className={s.muted}>No campaigns yet. Submit a staffing request to get started.</p> : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead><tr><th>Name</th><th>Brand</th><th>Type</th><th>Dates</th><th>Status</th></tr></thead>
                <tbody>
                  {campaigns.map(c => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong></td>
                      <td>{c.brand || '—'}</td>
                      <td>{c.type || '—'}</td>
                      <td className={s.muted}>{c.start_date && c.end_date ? `${c.start_date} – ${c.end_date}` : c.start_date || '—'}</td>
                      <td><Badge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'shifts' && (
        <div>
          <h3>Shifts ({shifts.length})</h3>
          {shifts.length === 0 ? <p className={s.muted}>No shifts scheduled yet. Shifts appear here once campaigns are active and staff are assigned.</p> : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Talent</th><th>Time</th><th>Status</th></tr></thead>
                <tbody>
                  {shifts.map(sh => (
                    <tr key={sh.id}>
                      <td>{sh.date || '—'}</td>
                      <td>{sh.campaign?.name || '—'}</td>
                      <td>{sh.role || '—'}</td>
                      <td>{sh.talent ? `${sh.talent.first_name} ${sh.talent.last_name || ''}` : <em className={s.muted}>Unassigned</em>}</td>
                      <td>{sh.start_time && sh.end_time ? `${sh.start_time}–${sh.end_time}` : '—'}</td>
                      <td><Badge status={sh.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div>
          <h3>Staffing Requests</h3>
          <ClientRequestForm clientId={c.id} onCreated={(r) => setRequests(prev => [r, ...prev])} />
          {requests.length > 0 && (
            <div className={s.requestList} style={{ marginTop: '1.5rem' }}>
              {requests.map(r => (
                <div key={r.id} className={s.requestCard}>
                  <div className={s.requestHeader}>
                    <strong>{r.market}</strong>
                    <Badge status={r.status} />
                  </div>
                  <div className={s.requestDetails}>
                    {r.headcount && <span>{r.headcount} staff</span>}
                    {r.dates && <span>{r.dates}</span>}
                    {r.budget && <span>Budget: {r.budget}</span>}
                    {r.roles?.length > 0 && <span>Roles: {r.roles.join(', ')}</span>}
                  </div>
                  {r.details && <p className={s.muted} style={{ fontSize: '.82rem', marginTop: '.25rem' }}>{r.details}</p>}
                  <p className={s.muted} style={{ fontSize: '.72rem', marginTop: '.25rem' }}>Submitted {r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'talent' && <TalentBrowse session={session} />}

      {tab === 'shortlist' && (
        <div>
          <h3>Assigned Staff ({shortlist.length})</h3>
          {shortlist.length === 0 ? <p className={s.muted}>No staff assigned yet. Open the Talent Map, select people, and choose Assign to campaign.</p> : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead><tr><th>Name</th><th>Campaign</th><th>Market</th><th>Role</th><th>Status</th></tr></thead>
                <tbody>
                  {shortlist.map(sl => (
                    <tr key={sl.id}>
                      <td><span style={{ display: 'flex', alignItems: 'center', gap: '.6rem' }}>{sl.talent?.photo_url ? <img src={sl.talent.photo_url} alt="" style={{ width: 40, height: 40, borderRadius: 10, objectFit: 'cover' }} /> : null}<strong>{sl.talent?.first_name} {sl.talent?.last_name ? sl.talent.last_name[0] + '.' : ''}</strong></span></td>
                      <td>{sl.campaign?.name || '—'}</td>
                      <td>{sl.market ? `${sl.market.name}${sl.market.state ? ', ' + sl.market.state : ''}` : '—'}</td>
                      <td>{sl.role || '—'}</td>
                      <td><Badge status={sl.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div>
          <h3>Reports ({reports.length})</h3>
          {reports.length === 0 ? <p className={s.muted}>No reports yet. Campaign recaps, timesheets, and invoices will appear here as your campaigns generate data.</p> : (
            <div>
              {reports.map(r => (
                <div key={r.id} className={s.reportCard}>
                  <div className={s.requestHeader}>
                    <div>
                      <strong>{r.title || 'Report'}</strong>
                      <span className={s.muted} style={{ marginLeft: '.5rem' }}>{r.report_type}</span>
                    </div>
                    <Badge status={r.status} />
                  </div>
                  <p className={s.muted} style={{ fontSize: '.78rem' }}>{r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}</p>
                  {r.content && r.report_type === 'recap' && <EventReportView data={r.content} />}
                  {r.content && r.report_type === 'invoice' && <InvoiceDisplay data={r.content} />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ClientRequestForm({ clientId, onCreated }) {
  const [form, setForm] = useState({ market: '', dates: '', headcount: '', roles: '', budget: '', details: '' })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.market) return
    setSubmitting(true)
    const body = {
      client_id: clientId,
      market: form.market,
      dates: form.dates || null,
      headcount: form.headcount ? parseInt(form.headcount) : null,
      roles: form.roles ? form.roles.split(',').map(r => r.trim()) : [],
      budget: form.budget || null,
      details: form.details || null,
      status: 'new',
    }
    const res = await fetch(`${SB_URL}/staffing_requests`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (res.ok && Array.isArray(data)) { onCreated(data[0]); setSubmitted(true); setTimeout(() => setSubmitted(false), 3000); setForm({ market: '', dates: '', headcount: '', roles: '', budget: '', details: '' }) }
    setSubmitting(false)
  }

  return (
    <form onSubmit={handleSubmit} className={s.createForm}>
      <h4>Submit a Staffing Request</h4>
      {submitted && <div className={s.savedMsg}>Request submitted. We will review and respond shortly.</div>}
      <div className={s.formRow}>
        <div className={s.field}><label>Market / City</label><input className={s.input} value={form.market} onChange={e => setForm(f => ({ ...f, market: e.target.value }))} placeholder="e.g. San Diego, CA" /></div>
        <div className={s.field}><label>Dates</label><input className={s.input} value={form.dates} onChange={e => setForm(f => ({ ...f, dates: e.target.value }))} placeholder="e.g. Jan 15-17, 2027" /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Staff Needed</label><input className={s.input} type="number" value={form.headcount} onChange={e => setForm(f => ({ ...f, headcount: e.target.value }))} /></div>
        <div className={s.field}><label>Roles (comma separated)</label><input className={s.input} value={form.roles} onChange={e => setForm(f => ({ ...f, roles: e.target.value }))} placeholder="Brand Ambassador, Team Lead" /></div>
      </div>
      <div className={s.formRow}>
        <div className={s.field}><label>Budget</label><input className={s.input} value={form.budget} onChange={e => setForm(f => ({ ...f, budget: e.target.value }))} placeholder="e.g. $5,000" /></div>
      </div>
      <div className={s.field}><label>Details / Requirements</label><textarea className={s.input} value={form.details} onChange={e => setForm(f => ({ ...f, details: e.target.value }))} rows={3} placeholder="Tell us about the activation, requirements, attire, timing..." /></div>
      <button type="submit" className="btn btnPrimary" disabled={!form.market || submitting}>{submitting ? 'Submitting...' : 'Submit Request'}</button>
    </form>
  )
}

/* ─────────────────── GUEST / PUBLIC TALENT BROWSE ─────────────────── */
function PublicTalentBrowse({ clientId, onShortlist, shortlistIds = [], isAdmin } = {}) {
  const [talent, setTalent] = useState([])
  const [markets, setMarkets] = useState([])
  const [photos, setPhotos] = useState({}) // talent_id → url
  const [filters, setFilters] = useState({ market_id: '', search: '' })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(new Set())
  const [favorites, setFavorites] = useState(() => { try { return JSON.parse(localStorage.getItem('sfs_favs') || '[]') } catch { return [] } })
  const [groups, setGroups] = useState(() => { try { return JSON.parse(localStorage.getItem('sfs_groups') || '{}') } catch { return {} } })
  const [activeTab, setActiveTab] = useState('all') // all | favorites | group name
  const [profileOpen, setProfileOpen] = useState(null)
  const [showGroupModal, setShowGroupModal] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [showMap, setShowMap] = useState(true)

  useEffect(() => { try { localStorage.setItem('sfs_favs', JSON.stringify(favorites)) } catch {} }, [favorites])
  useEffect(() => { try { localStorage.setItem('sfs_groups', JSON.stringify(groups)) } catch {} }, [groups])

  useEffect(() => {
    fetch(`${SB_URL}/markets?select=id,name,state,lat,lng,region&active=eq.true&order=name`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setMarkets(d) }).catch(() => {})
    searchTalent()
  }, [])

  async function searchTalent() {
    setLoading(true)
    let url = `${SB_URL}/talent?select=id,first_name,last_name,location,market_id,certifications,languages,bio,tier,social_instagram,social_tiktok,social_linkedin,height,weight&status=eq.active&admin_only=not.eq.true&order=rating.desc.nullslast,created_at.desc&limit=100`
    if (filters.market_id) url += `&market_id=eq.${filters.market_id}`
    if (filters.search) url += `&or=(first_name.ilike.*${encodeURIComponent(filters.search)}*,last_name.ilike.*${encodeURIComponent(filters.search)}*)`
    const res = await fetch(url, { headers: HDR })
    const data = await res.json()
    if (Array.isArray(data)) {
      setTalent(data)
      // Load primary photos for these talent
      const ids = data.map(t => t.id)
      if (ids.length > 0) {
        const photoRes = await fetch(`${SB_URL}/attachments?talent_id=in.(${ids.join(',')})&kind=in.(headshot,photo,full_body)&is_primary=eq.true&select=talent_id,url`, { headers: HDR })
        const photoData = await photoRes.json()
        if (Array.isArray(photoData)) {
          const pm = {}; photoData.forEach(p => { pm[p.talent_id] = p.url }); setPhotos(pm)
        }
      }
    }
    setLoading(false)
  }

  const marketMap = {}; markets.forEach(m => { marketMap[m.id] = `${m.name}, ${m.state || ''}` })
  // Market talent counts
  const marketCounts = {}; talent.forEach(t => { if (t.market_id) marketCounts[t.market_id] = (marketCounts[t.market_id] || 0) + 1 })
  // Markets grouped by region
  const byRegion = {}; markets.forEach(m => { if (!byRegion[m.region]) byRegion[m.region] = []; byRegion[m.region].push(m) })

  function toggleFav(id) { setFavorites(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]) }
  function toggleSelect(id) { setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n }) }
  function saveGroup() { if (!newGroupName.trim()) return; setGroups(g => ({ ...g, [newGroupName.trim()]: [...selected] })); setShowGroupModal(false); setNewGroupName('') }

  // Filter talent based on active tab
  let displayTalent = talent
  if (activeTab === 'favorites') displayTalent = talent.filter(t => favorites.includes(t.id))
  else if (activeTab !== 'all' && groups[activeTab]) displayTalent = talent.filter(t => groups[activeTab].includes(t.id))

  return (
    <div>
      {/* Coverage Map */}
      {showMap && markets.length > 0 && (
        <div className={s.coverageMap}>
          <div className={s.mapContainer}>
            <svg viewBox="0 0 960 600" className={s.mapSvg}>
              {/* Simple US outline background */}
              <rect x="0" y="0" width="960" height="600" fill="var(--bg-alt, #f8f7fc)" rx="8" />
              {/* Market dots */}
              {markets.filter(m => m.lat && m.lng).map(m => {
                const x = ((parseFloat(m.lng) + 130) / 65) * 900 + 30
                const y = ((50 - parseFloat(m.lat)) / 28) * 520 + 40
                const count = marketCounts[m.id] || 0
                const r = Math.max(6, Math.min(22, 6 + count * 0.3))
                return (
                  <g key={m.id} style={{ cursor: 'pointer' }} onClick={() => { setFilters(f => ({ ...f, market_id: String(m.id) })); setTimeout(() => searchTalent(), 0) }}>
                    <circle cx={x} cy={y} r={r} fill="var(--purple, #6c3fa0)" opacity={filters.market_id === String(m.id) ? 1 : 0.5} stroke="#fff" strokeWidth="2" />
                    {count > 0 && r >= 10 && <text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">{count}</text>}
                    <text x={x} y={y + r + 12} textAnchor="middle" fill="var(--muted, #888)" fontSize="9" fontWeight="600">{m.name}</text>
                  </g>
                )
              })}
            </svg>
          </div>
          <div className={s.marketList}>
            <h4 style={{ margin: '0 0 .5rem', fontSize: '.85rem' }}>Markets by Region</h4>
            {Object.entries(byRegion).sort().map(([region, ms]) => (
              <div key={region} style={{ marginBottom: '.75rem' }}>
                <span style={{ fontSize: '.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--purple, #6c3fa0)', letterSpacing: '.04em' }}>{region}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.25rem', marginTop: '.2rem' }}>
                  {ms.map(m => (
                    <button key={m.id} className={`${s.marketChip} ${filters.market_id === String(m.id) ? s.marketChipActive : ''}`}
                      onClick={() => { setFilters(f => ({ ...f, market_id: f.market_id === String(m.id) ? '' : String(m.id) })); setTimeout(() => searchTalent(), 0) }}>
                      {m.name}{m.state ? `, ${m.state}` : ''}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <button className={s.miniBtnGhost} onClick={() => setShowMap(!showMap)} style={{ marginBottom: '.75rem', fontSize: '.72rem' }}>{showMap ? 'Hide Map' : 'Show Coverage Map'}</button>

      {/* Search + Tabs */}
      <form onSubmit={e => { e.preventDefault(); searchTalent() }} className={s.filterBar}>
        <input className={s.input} value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} placeholder="Search by name" />
        <select className={s.input} value={filters.market_id} onChange={e => setFilters(f => ({ ...f, market_id: e.target.value }))}>
          <option value="">All Markets</option>
          {markets.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
        </select>
        <button type="submit" className="btn btnPrimary">Search</button>
      </form>

      {/* Tabs: All / Favorites / Groups */}
      <div className={s.browseTabs}>
        <button className={`${s.browseTab} ${activeTab === 'all' ? s.browseTabActive : ''}`} onClick={() => setActiveTab('all')}>All ({talent.length})</button>
        <button className={`${s.browseTab} ${activeTab === 'favorites' ? s.browseTabActive : ''}`} onClick={() => setActiveTab('favorites')}>Favorites ({favorites.length})</button>
        {Object.entries(groups).map(([name, ids]) => (
          <button key={name} className={`${s.browseTab} ${activeTab === name ? s.browseTabActive : ''}`} onClick={() => setActiveTab(name)}>{name} ({ids.length})</button>
        ))}
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className={s.bulkBar}>
          <span style={{ fontSize: '.82rem' }}>{selected.size} selected</span>
          <button className={s.miniBtn} onClick={() => setShowGroupModal(true)}>Save to Group</button>
          <button className={s.miniBtn} onClick={() => { /* TODO: request flow */ }}>Request Staff ({selected.size})</button>
          <button className={s.miniBtnGhost} onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {loading ? <p className={s.muted}>Loading talent...</p> : displayTalent.length === 0 ? <p className={s.muted}>No talent found.</p> : (
        <div className={s.talentGrid}>
          {displayTalent.map(t => (
            <div key={t.id} className={`${s.talentCard} ${selected.has(t.id) ? s.talentCardSelected : ''}`}>
              <div className={s.cardSelect} onClick={e => { e.stopPropagation(); toggleSelect(t.id) }}>
                <input type="checkbox" checked={selected.has(t.id)} readOnly />
              </div>
              <button className={s.favBtn} onClick={e => { e.stopPropagation(); toggleFav(t.id) }} title={favorites.includes(t.id) ? 'Remove from favorites' : 'Add to favorites'}>
                {favorites.includes(t.id) ? '♥' : '♡'}
              </button>
              <div className={s.talentPhoto} onClick={() => setProfileOpen(t)}>
                {photos[t.id] ? <img src={photos[t.id]} alt={t.first_name} /> : <span className={s.talentInitials}>{(t.first_name?.[0] || '').toUpperCase()}{(t.last_name?.[0] || '').toUpperCase()}</span>}
              </div>
              <h4 onClick={() => setProfileOpen(t)} style={{ cursor: 'pointer' }}>{t.first_name} {t.last_name?.[0] ? t.last_name[0] + '.' : ''}</h4>
              <p className={s.muted} style={{ fontSize: '.78rem' }}>{t.market_id ? (marketMap[t.market_id] || '') : (t.location || '')}</p>
              {t.tier === 'all_star' && <span className={s.allStarLabel}>All Star</span>}
              {t.tier && t.tier !== 'all_star' && <span className={s.tag} style={{ marginTop: '.2rem' }}>{statusLabel(t.tier)}</span>}
              {t.certifications?.length > 0 && (
                <div className={s.tagRow} style={{ marginTop: '.3rem' }}>{t.certifications.slice(0, 3).map(c => <span key={c} className={s.tag}>{c}</span>)}</div>
              )}
              {clientId && onShortlist && (
                <div style={{ marginTop: '.4rem' }}>
                  {shortlistIds.includes(t.id) ? <span className={s.muted} style={{ fontSize: '.72rem' }}>Shortlisted</span> : <button className={s.miniBtn} onClick={() => onShortlist(t.id)}>Shortlist</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Profile Modal */}
      {profileOpen && (
        <div className={s.profileOverlay} onClick={() => setProfileOpen(null)}>
          <div className={s.profileModal} onClick={e => e.stopPropagation()}>
            <button className={s.profileClose} onClick={() => setProfileOpen(null)}>x</button>
            <div className={s.profileHeader}>
              <img src="/sfstaffing-logo.png" alt="Stress Free Staffing" className={s.profileLogo} onError={e => { e.target.style.display = 'none' }} />
            </div>
            <div className={s.profileBody}>
              <div className={s.profilePhotoLg}>
                {photos[profileOpen.id] ? <img src={photos[profileOpen.id]} alt={profileOpen.first_name} /> : <span className={s.talentInitials} style={{ fontSize: '2rem', width: '120px', height: '120px' }}>{(profileOpen.first_name?.[0] || '').toUpperCase()}{(profileOpen.last_name?.[0] || '').toUpperCase()}</span>}
              </div>
              <h3 style={{ margin: '.5rem 0 0' }}>{profileOpen.first_name} {profileOpen.last_name?.[0] ? profileOpen.last_name[0] + '.' : ''}</h3>
              <p className={s.muted}>{profileOpen.market_id ? (marketMap[profileOpen.market_id] || '') : (profileOpen.location || '')}</p>
              {profileOpen.tier === 'all_star' && <span className={s.allStarLabel} style={{ marginTop: '.3rem' }}>All Star</span>}
              {profileOpen.tier && profileOpen.tier !== 'all_star' && <span className={s.tag}>{statusLabel(profileOpen.tier)}</span>}
              {profileOpen.height && <p style={{ fontSize: '.82rem', margin: '.3rem 0 0' }}>Height: {profileOpen.height} | Weight: {profileOpen.weight || '—'}</p>}
              {profileOpen.bio && <p style={{ fontSize: '.85rem', marginTop: '.75rem', lineHeight: 1.5 }}>{profileOpen.bio}</p>}
              {profileOpen.certifications?.length > 0 && <div style={{ marginTop: '.5rem' }}><strong style={{ fontSize: '.78rem' }}>Skills:</strong><div className={s.tagRow} style={{ marginTop: '.2rem' }}>{profileOpen.certifications.map(c => <span key={c} className={s.tag}>{c}</span>)}</div></div>}
              {profileOpen.languages?.length > 0 && <p style={{ fontSize: '.82rem', marginTop: '.35rem' }}>Languages: {profileOpen.languages.join(', ')}</p>}
              <div style={{ display: 'flex', gap: '.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                {profileOpen.social_instagram && <a href={`https://instagram.com/${profileOpen.social_instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className={s.miniBtn}>Instagram</a>}
                {profileOpen.social_tiktok && <a href={`https://tiktok.com/@${profileOpen.social_tiktok.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className={s.miniBtn}>TikTok</a>}
                {profileOpen.social_linkedin && <a href={profileOpen.social_linkedin.startsWith('http') ? profileOpen.social_linkedin : `https://linkedin.com/in/${profileOpen.social_linkedin}`} target="_blank" rel="noopener noreferrer" className={s.miniBtn}>LinkedIn</a>}
              </div>
            </div>
            <div className={s.profileFooter}>
              <span style={{ fontSize: '.72rem', color: '#fff', opacity: 0.8 }}>Stress Free Staffing & Events</span>
            </div>
          </div>
        </div>
      )}

      {/* Save Group Modal */}
      {showGroupModal && (
        <div className={s.profileOverlay} onClick={() => setShowGroupModal(false)}>
          <div className={s.groupModal} onClick={e => e.stopPropagation()}>
            <h4>Save {selected.size} staff to a group</h4>
            <input className={s.input} placeholder="Group name, e.g. Coachella Team A" value={newGroupName} onChange={e => setNewGroupName(e.target.value)} autoFocus onKeyDown={e => e.key === 'Enter' && saveGroup()} />
            <div style={{ display: 'flex', gap: '.5rem', marginTop: '.75rem' }}>
              <button className="btn btnPrimary" onClick={saveGroup}>Save Group</button>
              <button className={s.miniBtnGhost} onClick={() => setShowGroupModal(false)}>Cancel</button>
            </div>
            {Object.keys(groups).length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <span className={s.muted} style={{ fontSize: '.75rem' }}>Or add to existing group:</span>
                <div style={{ display: 'flex', gap: '.3rem', flexWrap: 'wrap', marginTop: '.3rem' }}>
                  {Object.keys(groups).map(name => (
                    <button key={name} className={s.miniBtn} onClick={() => { setGroups(g => ({ ...g, [name]: [...new Set([...g[name], ...selected])] })); setShowGroupModal(false) }}>{name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function GuestView() {
  return (
    <div>
      <div className={s.guestBanner}>
        <h2>Browse Our Talent Network</h2>
        <p>Explore our nationwide network of event and promotional professionals. Log in for full access, or browse publicly available profiles below.</p>
        <div className={s.guestActions}>
          <a href="/join" className="btn btnPrimary">Join as Talent</a>
          <a href="#contact" className="btn btnGhost">Request a Proposal</a>
        </div>
      </div>
      <TalentBrowse session={null} />
    </div>
  )
}

/* ─────────────────── MAIN PORTAL ─────────────────── */
export default function Portal({ initialView }) {
  const [session, setSession] = useState(null) // { role, email, name, profile? }
  const [view, setView] = useState(initialView || 'guest') // guest | login | dashboard

  // Restore session
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.location.hash === '#login') setView('login')
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const s = JSON.parse(saved)
        if (s?.role && s?.email) { setSession(s); setView('dashboard') }
      }
    } catch { /* ignore */ }
  }, [])

  function handleLogin(s) {
    setSession(s)
    setView('dashboard')
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)) } catch { /* ignore */ }
  }

  function handleLogout() {
    setSession(null)
    setView('guest')
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
  }

  function handleTalentUpdate(profile) {
    const updated = { ...session, profile }
    setSession(updated)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(updated)) } catch { /* ignore */ }
  }

  const [viewAs, setViewAs] = useState(null) // admin only: { role, name, profile }
  const [pickAs, setPickAs] = useState(false)
  const isRealAdmin = session?.role === 'admin'
  const eff = isRealAdmin && viewAs ? viewAs : session
  const roleLabel = session?.role === 'admin' ? 'Admin' : session?.role === 'talent' ? 'Talent' : session?.role === 'client' ? 'Client' : ''

  return (
    <section className={s.section}>
      <div className="container">
        {/* Header with session info */}
        <button type="button" className={s.backBtn} onClick={goBack} aria-label="Go back to the previous page">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          Back
        </button>
        <div className={s.portalHeader}>
          <div>
            <h1>Portal</h1>
            {session && <p className={s.muted}>{session.name} — {roleLabel} Dashboard</p>}
            {!session && view === 'guest' && <p className={s.muted}>Stress Free Staffing and Events — Talent Management System</p>}
          </div>
          <div className={s.headerActions}>
            {!session && view === 'guest' && <button className="btn btnPrimary" onClick={() => setView('login')}>Log In</button>}
            {!session && view === 'login' && <button className="btn btnGhost" onClick={() => setView('guest')}>Back to Browse</button>}
            {session && (
              <div className={s.sessionBar}>
                {isRealAdmin && <button className="btn btnGhost" onClick={() => setPickAs(true)}>View as</button>}
                <span className={s.roleBadge}>{roleLabel}</span>
                <button className="btn btnGhost" onClick={handleLogout}>Sign Out</button>
              </div>
            )}
          </div>
        </div>

        {isRealAdmin && viewAs && (
          <div className={s.viewAsBar} role="status">
            <span>Viewing as <strong>{viewAs.name}</strong> ({viewAs.role === 'guest' ? 'public visitor' : viewAs.role}). Anything you change here is saved for real.</span>
            <div className={s.actionBtns}>
              <button className={s.miniBtn} onClick={() => setPickAs(true)}>Switch</button>
              <button className={s.miniBtn} onClick={() => setViewAs(null)}>Exit view</button>
            </div>
          </div>
        )}
        {pickAs && <ViewAsPicker onPick={(v) => { setViewAs(v); setPickAs(false) }} onClose={() => setPickAs(false)} />}

        {/* Route to the right view */}
        {(view === 'guest' || (view === 'dashboard' && eff?.role === 'guest')) && <GuestView />}
        {view === 'login' && <PortalLogin onLogin={handleLogin} />}
        {view === 'dashboard' && eff?.role === 'admin' && <AdminView session={eff} />}
        {view === 'dashboard' && eff?.role === 'talent' && <TalentView key={eff.profile?.id} session={eff} onUpdate={viewAs ? () => {} : handleTalentUpdate} />}
        {view === 'dashboard' && eff?.role === 'client' && <ClientView key={eff.profile?.id} session={eff} />}
      </div>
    </section>
  )
}

/* ── Admin: pick who to view the portal as ── */
function ViewAsPicker({ onPick, onClose }) {
  const [role, setRole] = useState('talent')
  const [q, setQ] = useState('')
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (role === 'guest') { setRows([]); return }
    const t = setTimeout(async () => {
      setBusy(true)
      const term = encodeURIComponent(q.trim())
      const url = role === 'talent'
        ? `${SB_URL}/talent?select=id,first_name,last_name,email,location,photo_url,status&order=photo_url.asc.nullslast,first_name.asc&limit=25${q.trim() ? `&or=(first_name.ilike.*${term}*,last_name.ilike.*${term}*,email.ilike.*${term}*)` : '&status=eq.active'}`
        : `${SB_URL}/clients?select=id,company,company_name,contact_name,email,contact_email&order=created_at.desc&limit=25${q.trim() ? `&or=(company.ilike.*${term}*,company_name.ilike.*${term}*,contact_name.ilike.*${term}*)` : ''}`
      const d = await fetch(url, { headers: HDR }).then(r => r.json()).catch(() => [])
      setRows(Array.isArray(d) ? d : [])
      setBusy(false)
    }, 250)
    return () => clearTimeout(t)
  }, [role, q])

  async function pickTalent(id) {
    const d = await fetch(`${SB_URL}/talent?id=eq.${id}&select=*`, { headers: HDR }).then(r => r.json()).catch(() => [])
    if (Array.isArray(d) && d[0]) onPick({ role: 'talent', name: `${d[0].first_name} ${d[0].last_name || ''}`.trim(), email: d[0].email, profile: d[0] })
  }
  async function pickClient(id) {
    const d = await fetch(`${SB_URL}/clients?id=eq.${id}&select=*`, { headers: HDR }).then(r => r.json()).catch(() => [])
    if (Array.isArray(d) && d[0]) onPick({ role: 'client', name: d[0].company_name || d[0].company || d[0].contact_name || 'Client', email: d[0].email || d[0].contact_email, profile: d[0] })
  }

  return (
    <div className={s.viewAsOverlay} onClick={onClose}>
      <div className={s.viewAsModal} onClick={e => e.stopPropagation()} role="dialog" aria-label="View the portal as">
        <div className={s.requestHeader}><h3>View the portal as</h3><button className={s.miniBtnGhost} onClick={onClose}>Close</button></div>
        <div className={s.chipGrid} style={{ margin: '.75rem 0' }}>
          {[['talent', 'A talent'], ['client', 'A client'], ['guest', 'A public visitor']].map(([k, l]) => (
            <button key={k} type="button" className={`${s.chip} ${role === k ? s.chipActive : ''}`} onClick={() => { setRole(k); setQ('') }}>{l}</button>
          ))}
        </div>
        {role === 'guest' ? (
          <div>
            <p className={s.muted}>See the portal the way someone who is not logged in sees it: the map and public profiles only.</p>
            <button className="btn btnPrimary" style={{ marginTop: '.75rem' }} onClick={() => onPick({ role: 'guest', name: 'Public visitor' })}>View as a public visitor</button>
          </div>
        ) : (
          <>
            <input className={s.input} autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={role === 'talent' ? 'Search talent by name or email' : 'Search clients by company or contact'} />
            <div className={s.viewAsList}>
              {busy && <p className={s.muted}>Searching...</p>}
              {!busy && rows.length === 0 && <p className={s.muted}>{role === 'client' ? 'No clients found yet.' : 'No talent found.'}</p>}
              {rows.map(r => role === 'talent' ? (
                <button key={r.id} className={s.viewAsRow} onClick={() => pickTalent(r.id)}>
                  {r.photo_url ? <img src={r.photo_url} alt="" className={s.miniPhoto} /> : <span className={s.miniPhotoEmpty}>{(r.first_name || '?')[0]}</span>}
                  <span><strong>{r.first_name} {r.last_name || ''}</strong><small>{[r.location, r.email, statusLabel(r.status)].filter(Boolean).join(' · ')}</small></span>
                </button>
              ) : (
                <button key={r.id} className={s.viewAsRow} onClick={() => pickClient(r.id)}>
                  <span className={s.miniPhotoEmpty}>{(r.company_name || r.company || '?')[0]}</span>
                  <span><strong>{r.company_name || r.company || 'Client'}</strong><small>{[r.contact_name, r.email || r.contact_email].filter(Boolean).join(' · ')}</small></span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
