import { useState, useEffect } from 'react'
import s from './AdminDashboard.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }
const ADMIN_EMAILS = ['mike@stressfreegroup.com', 'understandinc@gmail.com']

async function sbCount(table, filter = '') {
  const res = await fetch(`${SB_URL}/${table}?select=id&limit=0${filter}`, { headers: { ...HDR, Prefer: 'count=exact' } })
  return parseInt(res.headers.get('content-range')?.split('/')[1] || '0', 10)
}

/* ── Overview ── */
function Overview() {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    if (typeof window === 'undefined') return
    async function load() {
      const [talent, talentNew, clients, campaigns, requests, reqNew, shifts, reports, markets] = await Promise.all([
        sbCount('talent'),
        sbCount('talent', '&status=eq.new'),
        sbCount('clients'),
        sbCount('campaigns'),
        sbCount('staffing_requests'),
        sbCount('staffing_requests', '&status=eq.new'),
        sbCount('shifts'),
        sbCount('reports'),
        sbCount('markets'),
      ])
      setStats({ talent, talentNew, clients, campaigns, requests, reqNew, shifts, reports, markets })
    }
    load()
  }, [])

  if (!stats) return <p className={s.muted}>Loading stats...</p>

  return (
    <div>
      <div className={s.statGrid}>
        <div className={s.stat}><strong>{stats.talent.toLocaleString()}</strong><span>Total Talent</span></div>
        <div className={s.stat + ' ' + (stats.talentNew > 0 ? s.statAlert : '')}><strong>{stats.talentNew}</strong><span>New (Unvetted)</span></div>
        <div className={s.stat}><strong>{stats.clients}</strong><span>Clients</span></div>
        <div className={s.stat}><strong>{stats.campaigns}</strong><span>Campaigns</span></div>
        <div className={s.stat + ' ' + (stats.reqNew > 0 ? s.statAlert : '')}><strong>{stats.reqNew}</strong><span>New Requests</span></div>
        <div className={s.stat}><strong>{stats.shifts}</strong><span>Shifts</span></div>
        <div className={s.stat}><strong>{stats.reports}</strong><span>Reports</span></div>
        <div className={s.stat}><strong>{stats.markets}</strong><span>Markets</span></div>
      </div>

      <div className={s.panel} style={{ marginTop: '1.5rem' }}>
        <h3>Quick Actions</h3>
        <p className={s.muted}>Manage your TMS from here. Each tab gives you full CRUD access to the Supabase tables.</p>
      </div>
    </div>
  )
}

/* ── Talent Manager ── */
function TalentManager() {
  const [talent, setTalent] = useState([])
  const [markets, setMarkets] = useState({})
  const [filters, setFilters] = useState({ search: '', market_id: '', status: '', source: '' })
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [editing, setEditing] = useState(null)
  const PAGE = 25

  useEffect(() => {
    fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR })
      .then(r => r.json()).then(d => { const m = {}; if (Array.isArray(d)) d.forEach(x => { m[x.id] = `${x.name}${x.state ? ', ' + x.state : ''}` }); setMarkets(m) }).catch(() => {})
  }, [])

  async function search(pg = 0) {
    let url = `${SB_URL}/talent?select=id,first_name,last_name,email,phone,location,market_id,status,tier,source,source_detail,certifications,rating,created_at&order=created_at.desc`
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
    setEditing(null)
  }

  return (
    <div>
      <form onSubmit={e => { e.preventDefault(); search(0) }} className={s.filterBar}>
        <input className={s.input} value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} placeholder="Search name or email" />
        <select className={s.input} value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Status</option>
          {['new', 'active', 'inactive', 'do-not-use'].map(st => <option key={st}>{st}</option>)}
        </select>
        <select className={s.input} value={filters.source} onChange={e => setFilters(f => ({ ...f, source: e.target.value }))}>
          <option value="">All Sources</option>
          {['Alternative Brand Marketing', 'Look Media | The Sampling Agency', 'Stress Free Group'].map(src => <option key={src}>{src}</option>)}
        </select>
        <button type="submit" className="btn btnPrimary">Search</button>
      </form>

      <p className={s.resultCount}>{total.toLocaleString()} talent found</p>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Market</th><th>Status</th><th>Tier</th><th>Source</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {talent.map(t => (
              <tr key={t.id}>
                <td><strong>{t.first_name} {t.last_name || ''}</strong></td>
                <td>{t.email || '—'}</td>
                <td>{t.market_id ? (markets[t.market_id] || t.market_id) : (t.location || '—')}</td>
                <td><span className={`${s.badge} ${s['b_' + (t.status || 'new')]}`}>{t.status || 'new'}</span></td>
                <td>{t.tier || '—'}</td>
                <td className={s.sourceCell}>{t.source?.join(', ') || '—'}</td>
                <td>
                  <div className={s.actionBtns}>
                    {t.status !== 'active' && <button className={s.miniBtn} onClick={() => updateTalent(t.id, { status: 'active', tier: 'vetted' })}>Approve</button>}
                    {t.status !== 'inactive' && <button className={s.miniBtnGhost} onClick={() => updateTalent(t.id, { status: 'inactive' })}>Deactivate</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={s.pagination}>
        {page > 0 && <button className="btn btnGhost" onClick={() => search(page - 1)}>Prev</button>}
        <span className={s.muted}>Page {page + 1} of {Math.ceil(total / PAGE) || 1}</span>
        {(page + 1) * PAGE < total && <button className="btn btnGhost" onClick={() => search(page + 1)}>Next</button>}
      </div>
    </div>
  )
}

/* ── Requests Manager ── */
function RequestsManager() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${SB_URL}/staffing_requests?select=*&order=created_at.desc&limit=100`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setRequests(d) }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function updateStatus(id, status, notes) {
    await fetch(`${SB_URL}/staffing_requests?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status, admin_notes: notes || null }) })
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status, admin_notes: notes } : r))
  }

  if (loading) return <p className={s.muted}>Loading requests...</p>

  return (
    <div>
      <h3>Staffing Requests ({requests.length})</h3>
      {requests.length === 0 ? <p className={s.muted}>No staffing requests yet.</p> : (
        <div className={s.requestList}>
          {requests.map(r => (
            <div key={r.id} className={s.requestCard}>
              <div className={s.requestHeader}>
                <div>
                  <strong>{r.market || 'No market'}</strong>
                  <span className={s.muted}> — {r.dates || 'No dates'} — {r.headcount || '?'} staff</span>
                </div>
                <span className={`${s.badge} ${s['b_' + (r.status || 'new')]}`}>{r.status || 'new'}</span>
              </div>
              {r.roles?.length > 0 && <p className={s.muted}>Roles: {r.roles.join(', ')}</p>}
              {r.budget && <p className={s.muted}>Budget: {r.budget}</p>}
              {r.details && <p className={s.muted}>{r.details}</p>}
              <div className={s.requestActions}>
                {r.status === 'new' && (
                  <>
                    <button className={s.miniBtn} onClick={() => updateStatus(r.id, 'reviewing')}>Mark Reviewing</button>
                    <button className={s.miniBtn} onClick={() => updateStatus(r.id, 'proposal_sent')}>Proposal Sent</button>
                  </>
                )}
                {r.status === 'reviewing' && <button className={s.miniBtn} onClick={() => updateStatus(r.id, 'proposal_sent')}>Proposal Sent</button>}
                {(r.status === 'proposal_sent' || r.status === 'reviewing') && (
                  <>
                    <button className={s.miniBtn} onClick={() => updateStatus(r.id, 'approved')}>Approved</button>
                    <button className={s.miniBtnGhost} onClick={() => updateStatus(r.id, 'declined')}>Declined</button>
                  </>
                )}
              </div>
              <span className={s.muted} style={{ fontSize: '.75rem' }}>{new Date(r.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Campaign Creator ── */
function CampaignManager() {
  const [campaigns, setCampaigns] = useState([])
  const [clients, setClients] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', brand: '', type: '', client_id: '', start_date: '', end_date: '', objective: '', status: 'draft' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch(`${SB_URL}/campaigns?select=*&order=created_at.desc`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/clients?select=id,company,company_name,email&order=company`, { headers: HDR }).then(r => r.json()),
    ]).then(([c, cl]) => {
      if (Array.isArray(c)) setCampaigns(c)
      if (Array.isArray(cl)) setClients(cl)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function createCampaign(e) {
    e.preventDefault()
    if (!form.name) return
    const body = {
      name: form.name,
      brand: form.brand || null,
      type: form.type || null,
      client_id: form.client_id || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      objective: form.objective || null,
      status: form.status,
    }
    const res = await fetch(`${SB_URL}/campaigns`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (res.ok && Array.isArray(data)) { setCampaigns(prev => [data[0], ...prev]); setShowForm(false); setForm({ name: '', brand: '', type: '', client_id: '', start_date: '', end_date: '', objective: '', status: 'draft' }) }
  }

  if (loading) return <p className={s.muted}>Loading campaigns...</p>

  return (
    <div>
      <div className={s.sectionHeader}>
        <h3>Campaigns ({campaigns.length})</h3>
        <button className="btn btnPrimary" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : 'New Campaign'}</button>
      </div>

      {showForm && (
        <form onSubmit={createCampaign} className={s.createForm}>
          <div className={s.formRow}>
            <div className={s.field}><label>Campaign Name</label><input className={s.input} value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Southwest Retail Q1" /></div>
            <div className={s.field}><label>Brand</label><input className={s.input} value={form.brand} onChange={e => set('brand', e.target.value)} placeholder="Client brand name" /></div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>Type</label>
              <select className={s.input} value={form.type} onChange={e => set('type', e.target.value)}>
                <option value="">Select</option>
                {['Sampling', 'Trade Show', 'Festival', 'Mobile Tour', 'Corporate', 'Retail', 'Nightlife', 'Production', 'Other'].map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className={s.field}><label>Client</label>
              <select className={s.input} value={form.client_id} onChange={e => set('client_id', e.target.value)}>
                <option value="">No client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.company_name || c.company || c.email}</option>)}
              </select>
            </div>
          </div>
          <div className={s.formRow}>
            <div className={s.field}><label>Start Date</label><input className={s.input} type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)} /></div>
            <div className={s.field}><label>End Date</label><input className={s.input} type="date" value={form.end_date} onChange={e => set('end_date', e.target.value)} /></div>
          </div>
          <div className={s.field}><label>Objective</label><textarea className={s.input} value={form.objective} onChange={e => set('objective', e.target.value)} rows={2} placeholder="Campaign goals and notes" /></div>
          <button type="submit" className="btn btnPrimary">Create Campaign</button>
        </form>
      )}

      {campaigns.length === 0 ? <p className={s.muted}>No campaigns created yet.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Name</th><th>Brand</th><th>Type</th><th>Dates</th><th>Status</th></tr></thead>
            <tbody>
              {campaigns.map(c => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.brand || '—'}</td>
                  <td>{c.type || '—'}</td>
                  <td>{c.start_date ? `${c.start_date} to ${c.end_date || '?'}` : '—'}</td>
                  <td><span className={`${s.badge} ${s['b_' + c.status]}`}>{c.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/* ── Reports Viewer ── */
function ReportsViewer() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${SB_URL}/reports?select=*&order=created_at.desc&limit=100`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setReports(d) }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <p className={s.muted}>Loading reports...</p>

  return (
    <div>
      <h3>Submitted Reports ({reports.length})</h3>
      {reports.length === 0 ? <p className={s.muted}>No reports submitted yet.</p> : (
        <div className={s.requestList}>
          {reports.map(r => (
            <div key={r.id} className={s.requestCard}>
              <div className={s.requestHeader}>
                <strong>{r.title || 'Untitled'}</strong>
                <span className={`${s.badge} ${s['b_' + (r.status || 'submitted')]}`}>{r.status || 'submitted'}</span>
              </div>
              <p className={s.muted}>{r.report_type} — {new Date(r.created_at).toLocaleString()}</p>
              {r.content && (
                <div className={s.reportData}>
                  {r.content.market && <span>Market: {r.content.market}</span>}
                  {r.content.impressions > 0 && <span>Impressions: {r.content.impressions.toLocaleString()}</span>}
                  {r.content.samples > 0 && <span>Samples: {r.content.samples.toLocaleString()}</span>}
                  {r.content.interactions > 0 && <span>Interactions: {r.content.interactions.toLocaleString()}</span>}
                  {r.content.leads > 0 && <span>Leads: {r.content.leads.toLocaleString()}</span>}
                </div>
              )}
              {r.content?.feedback && <p className={s.muted} style={{ fontSize: '.82rem' }}>{r.content.feedback}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Clients Manager ── */
function ClientsManager() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${SB_URL}/clients?select=*&order=created_at.desc&limit=200`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setClients(d) }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function updateStatus(id, status) {
    await fetch(`${SB_URL}/clients?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status }) })
    setClients(prev => prev.map(c => c.id === id ? { ...c, status } : c))
  }

  if (loading) return <p className={s.muted}>Loading clients...</p>

  return (
    <div>
      <h3>Clients ({clients.length})</h3>
      {clients.length === 0 ? <p className={s.muted}>No clients registered yet.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Company</th><th>Contact</th><th>Email</th><th>Phone</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead>
            <tbody>
              {clients.map(c => (
                <tr key={c.id}>
                  <td><strong>{c.company_name || c.company || '—'}</strong></td>
                  <td>{c.contact_name || '—'}</td>
                  <td>{c.email || c.contact_email || '—'}</td>
                  <td>{c.phone || c.contact_phone || '—'}</td>
                  <td><span className={`${s.badge} ${s['b_' + (c.status || 'pending')]}`}>{c.status || 'pending'}</span></td>
                  <td>{c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}</td>
                  <td>
                    <div className={s.actionBtns}>
                      {c.status !== 'active' && <button className={s.miniBtn} onClick={() => updateStatus(c.id, 'active')}>Activate</button>}
                      {c.status === 'active' && <button className={s.miniBtnGhost} onClick={() => updateStatus(c.id, 'inactive')}>Deactivate</button>}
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

/* ── Shifts Manager ── */
function ShiftsManager() {
  const [shifts, setShifts] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [markets, setMarkets] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ campaign_id: '', market_id: '', date: '', start_time: '', end_time: '', role: '', pay_rate: '', status: 'open' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch(`${SB_URL}/shifts?select=*,talent:talent_id(first_name,last_name),campaign:campaign_id(name)&order=date.desc&limit=200`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/campaigns?select=id,name&order=name`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR }).then(r => r.json()),
    ]).then(([sh, ca, mk]) => {
      if (Array.isArray(sh)) setShifts(sh)
      if (Array.isArray(ca)) setCampaigns(ca)
      if (Array.isArray(mk)) setMarkets(mk)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function createShift(e) {
    e.preventDefault()
    if (!form.date || !form.role) return
    const body = {
      campaign_id: form.campaign_id || null,
      market_id: form.market_id ? parseInt(form.market_id) : null,
      date: form.date,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      role: form.role,
      pay_rate: form.pay_rate ? parseFloat(form.pay_rate) : null,
      status: form.status,
    }
    const res = await fetch(`${SB_URL}/shifts`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (res.ok && Array.isArray(data)) {
      setShifts(prev => [data[0], ...prev])
      setShowForm(false)
      setForm({ campaign_id: '', market_id: '', date: '', start_time: '', end_time: '', role: '', pay_rate: '', status: 'open' })
    }
  }

  async function updateShiftStatus(id, status) {
    await fetch(`${SB_URL}/shifts?id=eq.${id}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status }) })
    setShifts(prev => prev.map(sh => sh.id === id ? { ...sh, status } : sh))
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
                {['open', 'assigned', 'confirmed', 'completed', 'cancelled'].map(st => <option key={st}>{st}</option>)}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btnPrimary" disabled={!form.date || !form.role}>Create Shift</button>
        </form>
      )}

      {shifts.length === 0 ? <p className={s.muted}>No shifts created yet. Create a campaign first, then add shifts to it.</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>Date</th><th>Campaign</th><th>Role</th><th>Talent</th><th>Time</th><th>Rate</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {shifts.map(sh => (
                <tr key={sh.id}>
                  <td>{sh.date || '—'}</td>
                  <td>{sh.campaign?.name || '—'}</td>
                  <td>{sh.role || '—'}</td>
                  <td>{sh.talent ? `${sh.talent.first_name} ${sh.talent.last_name || ''}` : <em className={s.muted}>Unassigned</em>}</td>
                  <td>{sh.start_time && sh.end_time ? `${sh.start_time}–${sh.end_time}` : sh.start_time || '—'}</td>
                  <td>{sh.pay_rate ? `$${sh.pay_rate}` : '—'}</td>
                  <td><span className={`${s.badge} ${s['b_' + sh.status]}`}>{sh.status}</span></td>
                  <td>
                    <div className={s.actionBtns}>
                      {sh.status === 'open' && <button className={s.miniBtn} onClick={() => updateShiftStatus(sh.id, 'confirmed')}>Confirm</button>}
                      {sh.status === 'confirmed' && <button className={s.miniBtn} onClick={() => updateShiftStatus(sh.id, 'completed')}>Complete</button>}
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

/* ── Main Admin ── */
export default function AdminDashboard() {
  const [auth, setAuth] = useState(false)
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [tab, setTab] = useState('overview')

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const saved = localStorage.getItem('sfs_admin')
      if (saved && ADMIN_EMAILS.includes(saved.toLowerCase())) setAuth(true)
    } catch { /* ignore */ }
  }, [])

  function handleLogin(e) {
    e.preventDefault()
    if (ADMIN_EMAILS.includes(email.trim().toLowerCase())) {
      setAuth(true)
      try { localStorage.setItem('sfs_admin', email.trim().toLowerCase()) } catch { /* ignore */ }
    } else {
      setErr('Not an authorized admin email.')
    }
  }

  function handleLogout() {
    setAuth(false)
    try { localStorage.removeItem('sfs_admin') } catch { /* ignore */ }
  }

  if (!auth) {
    return (
      <section className={s.section}>
        <div className="container">
          <div className={s.loginWrap}>
            <form onSubmit={handleLogin} className={s.loginForm}>
              <h2>Admin Access</h2>
              <p className={s.muted}>Restricted to authorized Stress Free Staffing administrators.</p>
              <div className={s.field}><label>Admin Email</label><input className={s.input} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@stressfreegroup.com" /></div>
              {err && <p className={s.err}>{err}</p>}
              <button type="submit" className="btn btnPrimary" style={{ width: '100%' }}>Sign In</button>
            </form>
          </div>
        </div>
      </section>
    )
  }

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
    <section className={s.section}>
      <div className="container">
        <div className={s.adminHeader}>
          <div>
            <h1>TMS Admin</h1>
            <p className={s.muted}>Stress Free Staffing — Team Management System</p>
          </div>
          <button className="btn btnGhost" onClick={handleLogout}>Sign Out</button>
        </div>

        <div className={s.tabs}>
          {tabs.map(([k, label]) => (
            <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {tab === 'overview' && <Overview />}
        {tab === 'talent' && <TalentManager />}
        {tab === 'clients' && <ClientsManager />}
        {tab === 'requests' && <RequestsManager />}
        {tab === 'campaigns' && <CampaignManager />}
        {tab === 'shifts' && <ShiftsManager />}
        {tab === 'reports' && <ReportsViewer />}
      </div>
    </section>
  )
}
