import { useState, useEffect } from 'react'
import s from './Portal.module.css'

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

function Badge({ status }) {
  return <span className={`${s.badge} ${s['b_' + (status || 'new')]}`}>{status || 'new'}</span>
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
function AdminView() {
  const [tab, setTab] = useState('overview')
  const tabs = [
    ['overview', 'Overview'],
    ['talent', 'Talent'],
    ['clients', 'Clients'],
    ['requests', 'Requests'],
    ['campaigns', 'Campaigns'],
    ['shifts', 'Shifts'],
    ['reports', 'Reports'],
  ]

  return (
    <div>
      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <AdminOverview />}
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
      <div className={s.statGrid}>
        <div className={s.stat}><strong>{stats.talent.toLocaleString()}</strong><span>Active Talent</span></div>
        <div className={`${s.stat} ${stats.pending > 0 ? s.statAlert : ''}`}><strong>{stats.pending}</strong><span>Pending Review</span></div>
        <div className={s.stat}><strong>{stats.clients}</strong><span>Clients</span></div>
        <div className={s.stat}><strong>{stats.campaigns}</strong><span>Campaigns</span></div>
        <div className={`${s.stat} ${stats.reqNew > 0 ? s.statAlert : ''}`}><strong>{stats.reqNew}</strong><span>New Requests</span></div>
        <div className={s.stat}><strong>{stats.shifts}</strong><span>Shifts</span></div>
        <div className={s.stat}><strong>{stats.reports}</strong><span>Reports</span></div>
        <div className={s.stat}><strong>{stats.markets}</strong><span>Markets</span></div>
      </div>
    </div>
  )
}

function AdminTalent() {
  const [talent, setTalent] = useState([])
  const [markets, setMarkets] = useState({})
  const [marketList, setMarketList] = useState([])
  const [filters, setFilters] = useState({ search: '', market_id: '', status: '', source: '', showHidden: false })
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState(null)
  const PAGE = 25

  useEffect(() => {
    fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR })
      .then(r => r.json()).then(d => {
        const m = {}; if (Array.isArray(d)) { d.forEach(x => { m[x.id] = `${x.name}${x.state ? ', ' + x.state : ''}` }); setMarketList(d) }
        setMarkets(m)
      }).catch(() => {})
  }, [])

  async function search(pg = 0) {
    let url = `${SB_URL}/talent?select=*&order=created_at.desc`
    if (!filters.showHidden) url += '&admin_only=not.eq.true'
    if (filters.search) url += `&or=(first_name.ilike.*${encodeURIComponent(filters.search)}*,last_name.ilike.*${encodeURIComponent(filters.search)}*,email.ilike.*${encodeURIComponent(filters.search)}*)`
    if (filters.market_id) url += `&market_id=eq.${filters.market_id}`
    if (filters.status) url += `&status=eq.${filters.status}`
    if (filters.source) url += `&source=cs.{${encodeURIComponent(filters.source)}}`
    url += `&offset=${pg * PAGE}&limit=${PAGE}`
    const res = await fetch(url, { headers: { ...HDR, Prefer: 'count=exact' } })
    const data = await res.json()
    const tot = parseInt(res.headers.get('content-range')?.split('/')[1] || '0', 10)
    if (Array.isArray(data)) { setTalent(data); setTotal(tot); setPage(pg) }
  }

  useEffect(() => { search(0) }, [])

  async function updateTalent(id, patch) {
    await fetch(`${SB_URL}/talent?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify(patch) })
    search(page)
    setSelected(null)
  }

  async function openDetail(t) {
    const res = await fetch(`${SB_URL}/talent?id=eq.${t.id}&select=*`, { headers: HDR })
    const data = await res.json()
    if (Array.isArray(data) && data.length > 0) setSelected(data[0])
  }

  return (
    <div>
      {selected && <TalentDetailPanel talent={selected} markets={markets} marketList={marketList} onSave={updateTalent} onClose={() => setSelected(null)} />}

      <form onSubmit={e => { e.preventDefault(); search(0) }} className={s.filterBar}>
        <input className={s.input} value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} placeholder="Search name or email" />
        <select className={s.input} value={filters.market_id} onChange={e => setFilters(f => ({ ...f, market_id: e.target.value }))}>
          <option value="">All Markets</option>
          {marketList.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
        </select>
        <select className={s.input} value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Status</option>
          {['pending', 'active', 'inactive', 'do_not_hire'].map(st => <option key={st}>{st}</option>)}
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
            <tr><th>Name</th><th>Email</th><th>Phone</th><th>Market</th><th>Status</th><th>Tier</th><th>Source</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {talent.map(t => (
              <tr key={t.id} className={t.admin_only ? s.rowDim : ''} onClick={() => openDetail(t)} style={{ cursor: 'pointer' }}>
                <td><strong>{t.first_name} {t.last_name || ''}</strong></td>
                <td>{t.email || '—'}</td>
                <td>{t.phone || '—'}</td>
                <td>{t.market_id ? (markets[t.market_id] || t.market_id) : (t.location || '—')}</td>
                <td><Badge status={t.status} /></td>
                <td>{t.tier || '—'}</td>
                <td className={s.sourceCell}>{t.source?.join(', ') || '—'}</td>
                <td>
                  <div className={s.actionBtns}>
                    {t.status !== 'active' && <button className={s.miniBtn} onClick={e => { e.stopPropagation(); updateTalent(t.id, { status: 'active' }) }}>Activate</button>}
                    {t.status === 'active' && <button className={s.miniBtnGhost} onClick={e => { e.stopPropagation(); updateTalent(t.id, { status: 'inactive' }) }}>Deactivate</button>}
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
function TalentDetailPanel({ talent: t, markets, marketList, onSave, onClose }) {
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
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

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
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    setSaving(false)
  }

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
            {['pending', 'active', 'inactive', 'published', 'do_not_hire'].map(st => <option key={st}>{st}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Tier</label>
          <select className={s.input} value={form.tier} onChange={e => set('tier', e.target.value)}>
            <option value="">--</option>
            {['ambassador', 'lead', 'manager', 'specialist'].map(t => <option key={t}>{t}</option>)}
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
      {t.certifications?.length > 0 && (
        <div style={{ marginTop: '.75rem' }}><label className={s.fieldLabel}>Skills</label>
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
      <div className={s.detailActions}>
        <button className="btn btnPrimary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
        <button className={s.miniBtnGhost} onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}

/* ── Admin sub-tabs (stubs that will be fleshed out) ── */
function AdminClients() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)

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
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${SB_URL}/reports?select=*&order=created_at.desc&limit=100`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setReports(d) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <p className={s.muted}>Loading reports...</p>

  return (
    <div>
      <h3>Reports ({reports.length})</h3>
      {reports.length === 0 ? <p className={s.muted}>No reports submitted yet.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Title</th><th>Type</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              {reports.map(r => (
                <tr key={r.id}>
                  <td><strong>{r.title || 'Untitled'}</strong></td>
                  <td>{r.report_type}</td>
                  <td><Badge status={r.status} /></td>
                  <td className={s.muted}>{r.created_at ? new Date(r.created_at).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/* ─────────────────── TALENT DASHBOARD ─────────────────── */
function TalentView({ session, onUpdate }) {
  const t = session.profile
  const [tab, setTab] = useState('profile')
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
        fetch(`${SB_URL}/positions?select=*&order=category,name`, { headers: HDR }).then(r => r.json()),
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

  const tabs = [['profile', 'My Profile'], ['shifts', 'My Shifts'], ['edit', 'Edit Profile']]

  return (
    <div>
      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'profile' && (
        <div>
          {/* Profile completion bar */}
          {completeness < 100 && (
            <div className={s.completionBar}>
              <div className={s.completionTrack}><div className={s.completionFill} style={{ width: `${completeness}%` }} /></div>
              <span className={s.muted}>Profile {completeness}% complete {'—'} <button className={s.link} onClick={() => setTab('edit')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, font: 'inherit' }}>Complete your profile</button></span>
            </div>
          )}

          <div className={s.profileGrid}>
            <div className={s.profileCard}>
              <div className={s.avatarBig}>{(t.first_name?.[0] || '').toUpperCase()}{(t.last_name?.[0] || '').toUpperCase()}</div>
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

      {tab === 'shifts' && (
        <div>
          <h3>My Shifts</h3>
          {shifts.length === 0 ? (
            <p className={s.muted}>No shifts assigned yet. When a campaign opens in your market, available shifts will appear here.</p>
          ) : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Time</th><th>Rate</th><th>Status</th></tr></thead>
                <tbody>
                  {shifts.map(sh => (
                    <tr key={sh.id}>
                      <td>{sh.date ? new Date(sh.date + 'T12:00:00').toLocaleDateString() : 'TBD'}</td>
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
          )}
        </div>
      )}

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
  const [tab, setTab] = useState('overview')
  const [campaigns, setCampaigns] = useState([])
  const [requests, setRequests] = useState([])

  useEffect(() => {
    if (typeof window === 'undefined') return
    fetch(`${SB_URL}/campaigns?client_id=eq.${c.id}&select=*&order=created_at.desc`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setCampaigns(d) }).catch(() => {})
    fetch(`${SB_URL}/staffing_requests?client_id=eq.${c.id}&select=*&order=created_at.desc`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setRequests(d) }).catch(() => {})
  }, [c.id])

  const tabs = [['overview', 'Overview'], ['campaigns', 'Campaigns'], ['requests', 'Requests'], ['talent', 'Talent Search'], ['reports', 'Reports']]

  return (
    <div>
      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div>
          <div className={s.statGrid}>
            <div className={s.stat}><strong>{campaigns.length}</strong><span>Campaigns</span></div>
            <div className={s.stat}><strong>{requests.length}</strong><span>Staffing Requests</span></div>
            <div className={s.stat}><strong>{campaigns.filter(c => c.status === 'active').length}</strong><span>Active</span></div>
          </div>
          <div className={s.panel} style={{ marginTop: '1.5rem' }}>
            <h3>Welcome, {session.name}</h3>
            <p className={s.muted}>View your campaigns, submit staffing requests, browse talent, and access reporting from your dashboard.</p>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div>
          <h3>Your Campaigns ({campaigns.length})</h3>
          {campaigns.length === 0 ? <p className={s.muted}>No campaigns yet. Contact us to get started with your first campaign.</p> : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead><tr><th>Name</th><th>Brand</th><th>Type</th><th>Status</th></tr></thead>
                <tbody>
                  {campaigns.map(c => (
                    <tr key={c.id}><td><strong>{c.name}</strong></td><td>{c.brand || '—'}</td><td>{c.type || '—'}</td><td><Badge status={c.status} /></td></tr>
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
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'talent' && <PublicTalentBrowse />}

      {tab === 'reports' && (
        <div>
          <h3>Reports</h3>
          <p className={s.muted}>Campaign reports and recaps will appear here as your campaigns generate data.</p>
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
function PublicTalentBrowse() {
  const [talent, setTalent] = useState([])
  const [markets, setMarkets] = useState([])
  const [filters, setFilters] = useState({ market_id: '', search: '' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setMarkets(d) }).catch(() => {})
    searchTalent()
  }, [])

  async function searchTalent() {
    setLoading(true)
    let url = `${SB_URL}/talent?select=id,first_name,last_name,location,market_id,certifications,languages,bio,tier,social_instagram&status=eq.active&admin_only=not.eq.true&order=rating.desc.nullslast,created_at.desc&limit=50`
    if (filters.market_id) url += `&market_id=eq.${filters.market_id}`
    if (filters.search) url += `&or=(first_name.ilike.*${encodeURIComponent(filters.search)}*,last_name.ilike.*${encodeURIComponent(filters.search)}*)`
    const res = await fetch(url, { headers: HDR })
    const data = await res.json()
    if (Array.isArray(data)) setTalent(data)
    setLoading(false)
  }

  const marketMap = {}
  markets.forEach(m => { marketMap[m.id] = `${m.name}, ${m.state}` })

  return (
    <div>
      <form onSubmit={e => { e.preventDefault(); searchTalent() }} className={s.filterBar}>
        <input className={s.input} value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} placeholder="Search by name" />
        <select className={s.input} value={filters.market_id} onChange={e => setFilters(f => ({ ...f, market_id: e.target.value }))}>
          <option value="">All Markets</option>
          {markets.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
        </select>
        <button type="submit" className="btn btnPrimary">Search</button>
      </form>
      {loading ? <p className={s.muted}>Loading talent...</p> : talent.length === 0 ? <p className={s.muted}>No talent found matching your criteria.</p> : (
        <div className={s.talentGrid}>
          {talent.map(t => (
            <div key={t.id} className={s.talentCard}>
              <div className={s.talentAvatar}>{(t.first_name?.[0] || '').toUpperCase()}{(t.last_name?.[0] || '').toUpperCase()}</div>
              <h4>{t.first_name} {t.last_name?.[0] ? t.last_name[0] + '.' : ''}</h4>
              <p className={s.muted}>{t.market_id ? (marketMap[t.market_id] || '') : (t.location || '')}</p>
              {t.certifications?.length > 0 && (
                <div className={s.tagRow}>{t.certifications.slice(0, 4).map(c => <span key={c} className={s.tag}>{c}</span>)}{t.certifications.length > 4 && <span className={s.muted}>+{t.certifications.length - 4}</span>}</div>
              )}
              {t.tier && <span className={s.tag} style={{ marginTop: '.35rem' }}>{t.tier}</span>}
            </div>
          ))}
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
      <PublicTalentBrowse />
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

  const roleLabel = session?.role === 'admin' ? 'Admin' : session?.role === 'talent' ? 'Talent' : session?.role === 'client' ? 'Client' : ''

  return (
    <section className={s.section}>
      <div className="container">
        {/* Header with session info */}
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
                <span className={s.roleBadge}>{roleLabel}</span>
                <button className="btn btnGhost" onClick={handleLogout}>Sign Out</button>
              </div>
            )}
          </div>
        </div>

        {/* Route to the right view */}
        {view === 'guest' && <GuestView />}
        {view === 'login' && <PortalLogin onLogin={handleLogin} />}
        {view === 'dashboard' && session?.role === 'admin' && <AdminView />}
        {view === 'dashboard' && session?.role === 'talent' && <TalentView session={session} onUpdate={handleTalentUpdate} />}
        {view === 'dashboard' && session?.role === 'client' && <ClientView session={session} />}
      </div>
    </section>
  )
}
