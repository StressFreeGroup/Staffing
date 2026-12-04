import { useState, useEffect } from 'react'
import s from './ClientPortal.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }

const PROGRAM_TYPES = ['Sampling & demos', 'Trade shows & conventions', 'Festivals & concerts', 'Mobile / experiential tours', 'Product launches', 'Corporate events', 'Retail activations', 'Nightlife & spirits', 'Sports & stadium', 'Street teams', 'Production & crew', 'Photo & video']
const INDUSTRIES = ['Spirits', 'Beer & Wine', 'Energy & Beverage', 'Food & CPG', 'Tech & Electronics', 'Automotive', 'Fashion & Beauty', 'Sports & Fitness', 'Music Festivals', 'Gaming', 'Health & Wellness', 'Financial Services', 'Nightlife', 'Trade Shows & Conventions', 'Retail', 'Hospitality & Travel']

function ChipSelect({ items, selected, onToggle }) {
  return (
    <div className={s.chips}>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          className={`${s.chip} ${selected.has(item) ? s.chipOn : ''}`}
          onClick={() => onToggle(item)}
        >
          {item}
        </button>
      ))}
    </div>
  )
}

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
      const res = await fetch(`${SB_URL}/clients?email=eq.${encodeURIComponent(email)}&select=*&limit=1`, { headers: HDR })
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        onLogin(data[0])
      } else {
        setErr('No client account found for this email. Register below.')
      }
    } catch { setErr('Connection error. Please try again.') }
    setLoading(false)
  }

  return (
    <form className={s.loginForm} onSubmit={handleLogin}>
      <h2>Client Login</h2>
      <p className={s.muted}>Sign in with the email used to register your client account.</p>
      <div className={s.field}>
        <label htmlFor="loginEmail">Work Email</label>
        <input id="loginEmail" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" className={s.input} />
      </div>
      {err && <p className={s.err}>{err}</p>}
      <button type="submit" className={`btn btnPrimary ${s.submitBtn}`} disabled={loading}>
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>
  )
}

function RegisterForm({ onRegister }) {
  const [form, setForm] = useState({ company: '', type: '', contact: '', title: '', email: '', phone: '', website: '', events: '', staff: '', heard: '', notes: '' })
  const [programs, setPrograms] = useState(new Set())
  const [industries, setIndustries] = useState(new Set())
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }
  function toggleSet(s, setS, v) { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); setS(n) }

  async function handleSubmit(e) {
    e.preventDefault()
    setErr('')
    const miss = []
    if (!form.company) miss.push('company name')
    if (!form.contact) miss.push('contact name')
    if (!form.email.includes('@')) miss.push('valid email')
    if (!form.phone) miss.push('phone')
    if (miss.length) { setErr('Still needed: ' + miss.join(', ') + '.'); return }

    setLoading(true)
    try {
      const body = {
        company_name: form.company,
        company_type: form.type || null,
        contact_name: form.contact,
        contact_title: form.title || null,
        email: form.email,
        phone: form.phone,
        website: form.website || null,
        events_per_year: form.events || null,
        typical_staff: form.staff || null,
        program_types: [...programs],
        industries: [...industries],
        heard_about: form.heard || null,
        notes: form.notes || null,
        status: 'pending',
      }
      const res = await fetch(`${SB_URL}/clients`, {
        method: 'POST',
        headers: { ...HDR, Prefer: 'return=representation' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok && Array.isArray(data) && data.length > 0) {
        onRegister(data[0])
      } else {
        const msg = data?.message || data?.details || 'Registration failed.'
        setErr(msg.includes('duplicate') ? 'An account with this email already exists. Try signing in.' : msg)
      }
    } catch { setErr('Connection error. Please try again.') }
    setLoading(false)
  }

  return (
    <form className={s.regForm} onSubmit={handleSubmit}>
      <h2>New Client Registration</h2>
      <p className={s.muted}>Register as a client to save shortlists, request talent by market, and get a custom proposal from the Stress Free Staffing team.</p>

      <div className={s.grid}>
        <div className={s.field + ' ' + s.c2}><label>Company Name</label><input className={s.input} value={form.company} onChange={e => set('company', e.target.value)} /></div>
        <div className={s.field + ' ' + s.c2}>
          <label>Company Type</label>
          <select className={s.input} value={form.type} onChange={e => set('type', e.target.value)}>
            <option value="">Select</option>
            {['Brand', 'Agency', 'Production Company', 'Venue', 'Non-Profit', 'Other'].map(t => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className={s.field}><label>Contact Name</label><input className={s.input} value={form.contact} onChange={e => set('contact', e.target.value)} /></div>
        <div className={s.field}><label>Title</label><input className={s.input} value={form.title} onChange={e => set('title', e.target.value)} /></div>
        <div className={s.field}><label>Work Email</label><input className={s.input} type="email" value={form.email} onChange={e => set('email', e.target.value)} /></div>
        <div className={s.field}><label>Phone</label><input className={s.input} type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} /></div>
        <div className={s.field + ' ' + s.c2}><label>Website</label><input className={s.input} value={form.website} onChange={e => set('website', e.target.value)} placeholder="https://" /></div>
        <div className={s.field}>
          <label>Events Per Year</label>
          <select className={s.input} value={form.events} onChange={e => set('events', e.target.value)}>
            <option value="">Select</option>
            {['1 to 2', '3 to 10', '11 to 25', '26 to 50', '50+'].map(t => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className={s.field}>
          <label>Typical Staff Per Event</label>
          <select className={s.input} value={form.staff} onChange={e => set('staff', e.target.value)}>
            <option value="">Select</option>
            {['1 to 5', '6 to 15', '16 to 50', '51 to 150', '150+'].map(t => <option key={t}>{t}</option>)}
          </select>
        </div>
      </div>

      <div className={s.field + ' ' + s.full}>
        <label>Program Types</label>
        <ChipSelect items={PROGRAM_TYPES} selected={programs} onToggle={v => toggleSet(programs, setPrograms, v)} />
      </div>

      <div className={s.field + ' ' + s.full}>
        <label>Industry</label>
        <ChipSelect items={INDUSTRIES} selected={industries} onToggle={v => toggleSet(industries, setIndustries, v)} />
      </div>

      <div className={s.field + ' ' + s.full}>
        <label>How Did You Hear About Us?</label>
        <select className={s.input} value={form.heard} onChange={e => set('heard', e.target.value)}>
          <option value="">Select</option>
          {['Referral', 'Google search', 'AI search', 'Instagram', 'LinkedIn', 'Past client', 'Event or trade show', 'Other'].map(t => <option key={t}>{t}</option>)}
        </select>
      </div>

      <div className={s.field + ' ' + s.full}>
        <label>Anything We Should Know?</label>
        <textarea className={s.input} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Upcoming dates, markets, special requirements" rows={3} />
      </div>

      {err && <p className={s.err}>{err}</p>}
      <button type="submit" className={`btn btnPrimary ${s.submitBtn}`} disabled={loading}>
        {loading ? 'Creating account...' : 'Create Client Account'}
      </button>
      <p className={s.small}>Talent contact details stay private. All bookings go through Stress Free Staffing.</p>
    </form>
  )
}

function Dashboard({ client, onLogout }) {
  const [campaigns, setCampaigns] = useState([])
  const [requests, setRequests] = useState([])
  const [tab, setTab] = useState('overview')

  useEffect(() => {
    async function load() {
      const [campRes, reqRes] = await Promise.all([
        fetch(`${SB_URL}/campaigns?client_id=eq.${client.id}&select=*&order=created_at.desc`, { headers: HDR }),
        fetch(`${SB_URL}/staffing_requests?client_id=eq.${client.id}&select=*&order=created_at.desc`, { headers: HDR }),
      ])
      const camps = await campRes.json()
      const reqs = await reqRes.json()
      if (Array.isArray(camps)) setCampaigns(camps)
      if (Array.isArray(reqs)) setRequests(reqs)
    }
    load()
  }, [client.id])

  const tabs = [
    ['overview', 'Overview'],
    ['campaigns', 'Campaigns'],
    ['requests', 'Requests'],
    ['talent', 'Talent Search'],
    ['shortlist', 'Shortlist'],
  ]

  return (
    <div>
      <div className={s.dashHeader}>
        <div>
          <h2>{client.company_name}</h2>
          <p className={s.muted}>{client.contact_name}{client.contact_title ? ` — ${client.contact_title}` : ''}</p>
        </div>
        <button className="btn btnGhost" onClick={onLogout}>Sign Out</button>
      </div>

      <div className={s.tabs}>
        {tabs.map(([k, label]) => (
          <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className={s.overviewGrid}>
          <div className={s.statCard}>
            <strong>{campaigns.length}</strong>
            <span>Campaigns</span>
          </div>
          <div className={s.statCard}>
            <strong>{requests.length}</strong>
            <span>Staffing Requests</span>
          </div>
          <div className={s.statCard}>
            <strong>{client.program_types?.length || 0}</strong>
            <span>Program Types</span>
          </div>
          <div className={s.statCard}>
            <strong>{client.status === 'active' ? 'Active' : 'Pending'}</strong>
            <span>Account Status</span>
          </div>

          <div className={s.infoPanel}>
            <h3>Account Details</h3>
            <dl className={s.details}>
              <dt>Company</dt><dd>{client.company_name}</dd>
              <dt>Type</dt><dd>{client.company_type || '—'}</dd>
              <dt>Contact</dt><dd>{client.contact_name}</dd>
              <dt>Email</dt><dd>{client.email}</dd>
              <dt>Phone</dt><dd>{client.phone || '—'}</dd>
              <dt>Website</dt><dd>{client.website || '—'}</dd>
              <dt>Events/Year</dt><dd>{client.events_per_year || '—'}</dd>
              <dt>Typical Staff</dt><dd>{client.typical_staff || '—'}</dd>
            </dl>
            {client.program_types?.length > 0 && (
              <>
                <h4>Program Types</h4>
                <div className={s.tags}>{client.program_types.map(p => <span key={p} className={s.tag}>{p}</span>)}</div>
              </>
            )}
            {client.industries?.length > 0 && (
              <>
                <h4>Industries</h4>
                <div className={s.tags}>{client.industries.map(p => <span key={p} className={s.tag}>{p}</span>)}</div>
              </>
            )}
          </div>

          <div className={s.infoPanel}>
            <h3>Quick Actions</h3>
            <div className={s.actions}>
              <button className="btn btnPrimary" onClick={() => setTab('talent')}>Search Talent</button>
              <button className="btn btnGhost" onClick={() => setTab('requests')}>Submit Staffing Request</button>
              <button className="btn btnGhost" onClick={() => setTab('shortlist')}>View Shortlist</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div className={s.panel}>
          <h3>Campaigns</h3>
          {campaigns.length === 0 ? (
            <p className={s.muted}>No campaigns yet. The Stress Free team will set up your first campaign after your staffing request is reviewed.</p>
          ) : (
            <div className={s.campaignList}>
              {campaigns.map(c => (
                <div key={c.id} className={s.campaignCard}>
                  <div>
                    <strong>{c.name}</strong>
                    {c.brand && <span className={s.muted}> — {c.brand}</span>}
                  </div>
                  <div className={s.campaignMeta}>
                    <span className={`${s.statusBadge} ${s['status_' + c.status]}`}>{c.status}</span>
                    {c.start_date && <span>{c.start_date} to {c.end_date}</span>}
                  </div>
                  {c.objective && <p className={s.muted}>{c.objective}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'requests' && <RequestForm clientId={client.id} onSubmitted={r => setRequests(prev => [r, ...prev])} />}

      {tab === 'talent' && <TalentSearch clientId={client.id} campaigns={campaigns} />}

      {tab === 'shortlist' && <ShortlistView clientId={client.id} />}
    </div>
  )
}

function RequestForm({ clientId, onSubmitted }) {
  const [form, setForm] = useState({ market: '', dates: '', headcount: '', roles: '', budget: '', details: '' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.market) return
    setLoading(true)
    try {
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
      const res = await fetch(`${SB_URL}/staffing_requests`, {
        method: 'POST',
        headers: { ...HDR, Prefer: 'return=representation' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok && Array.isArray(data) && data.length > 0) {
        onSubmitted(data[0])
        setSuccess(true)
        setForm({ market: '', dates: '', headcount: '', roles: '', budget: '', details: '' })
      }
    } catch { /* ignore */ }
    setLoading(false)
  }

  return (
    <div className={s.panel}>
      <h3>Submit Staffing Request</h3>
      <p className={s.muted}>Tell us what you need and we will reply with a custom proposal and matched talent.</p>
      {success && <div className={s.successMsg}>Request submitted. The Stress Free team will follow up with a proposal.</div>}
      <form onSubmit={handleSubmit} className={s.grid}>
        <div className={s.field + ' ' + s.c2}><label>Market / City</label><input className={s.input} value={form.market} onChange={e => set('market', e.target.value)} placeholder="e.g. New York, Los Angeles" /></div>
        <div className={s.field}><label>Dates</label><input className={s.input} value={form.dates} onChange={e => set('dates', e.target.value)} placeholder="e.g. Jan 15-17, 2027" /></div>
        <div className={s.field}><label>Headcount</label><input className={s.input} type="number" value={form.headcount} onChange={e => set('headcount', e.target.value)} placeholder="Number of staff" /></div>
        <div className={s.field + ' ' + s.c2}><label>Roles Needed</label><input className={s.input} value={form.roles} onChange={e => set('roles', e.target.value)} placeholder="Brand ambassadors, bartenders, team lead" /></div>
        <div className={s.field + ' ' + s.c2}><label>Budget</label><input className={s.input} value={form.budget} onChange={e => set('budget', e.target.value)} placeholder="Budget range or day rate target" /></div>
        <div className={s.field + ' ' + s.full}><label>Details</label><textarea className={s.input} value={form.details} onChange={e => set('details', e.target.value)} placeholder="Event type, special requirements, uniform needs, anything else" rows={3} /></div>
        <div className={s.full}>
          <button type="submit" className="btn btnPrimary" disabled={loading || !form.market}>
            {loading ? 'Submitting...' : 'Submit Request'}
          </button>
        </div>
      </form>
    </div>
  )
}

function TalentSearch({ clientId, campaigns }) {
  const [markets, setMarkets] = useState([])
  const [talent, setTalent] = useState([])
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({ market_id: '', search: '', skill: '' })
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [shortlisted, setShortlisted] = useState(new Set())
  const PAGE_SIZE = 20

  useEffect(() => {
    if (typeof window === 'undefined') return
    fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setMarkets(d) }).catch(() => {})
    // Load existing shortlist IDs
    fetch(`${SB_URL}/shortlists?client_id=eq.${clientId}&select=talent_id`, { headers: HDR })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setShortlisted(new Set(d.map(x => x.talent_id))) }).catch(() => {})
  }, [clientId])

  async function search(pg = 0) {
    setLoading(true)
    let url = `${SB_URL}/talent?select=id,first_name,last_name,email,location,market_id,certifications,languages,social_instagram,social_tiktok,bio,status&profile_published=not.eq.false&admin_only=not.eq.true&order=first_name`

    if (filters.market_id) url += `&market_id=eq.${filters.market_id}`
    if (filters.search) url += `&or=(first_name.ilike.*${encodeURIComponent(filters.search)}*,last_name.ilike.*${encodeURIComponent(filters.search)}*,location.ilike.*${encodeURIComponent(filters.search)}*)`
    if (filters.skill) url += `&certifications=cs.{${encodeURIComponent(filters.skill)}}`

    url += `&offset=${pg * PAGE_SIZE}&limit=${PAGE_SIZE}`

    try {
      const res = await fetch(url, { headers: { ...HDR, Prefer: 'count=exact' } })
      const data = await res.json()
      const tot = parseInt(res.headers.get('content-range')?.split('/')[1] || '0', 10)
      if (Array.isArray(data)) { setTalent(data); setTotal(tot); setPage(pg) }
    } catch { /* ignore */ }
    setLoading(false)
  }

  function handleSearch(e) { e.preventDefault(); search(0) }

  async function toggleShortlist(talentId) {
    if (shortlisted.has(talentId)) {
      await fetch(`${SB_URL}/shortlists?client_id=eq.${clientId}&talent_id=eq.${talentId}`, { method: 'DELETE', headers: HDR })
      setShortlisted(prev => { const n = new Set(prev); n.delete(talentId); return n })
    } else {
      await fetch(`${SB_URL}/shortlists`, {
        method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' },
        body: JSON.stringify({ client_id: clientId, talent_id: talentId, status: 'saved' }),
      })
      setShortlisted(prev => new Set(prev).add(talentId))
    }
  }

  const mktMap = {}
  markets.forEach(m => { mktMap[m.id] = `${m.name}${m.state ? ', ' + m.state : ''}` })

  return (
    <div className={s.panel}>
      <h3>Talent Search</h3>
      <p className={s.muted}>Search our nationwide talent network. Filter by market, skills, or name. Add talent to your shortlist for campaign staffing.</p>

      <form onSubmit={handleSearch} className={s.searchBar}>
        <input className={s.input} value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} placeholder="Search by name or location" />
        <select className={s.input} value={filters.market_id} onChange={e => setFilters(f => ({ ...f, market_id: e.target.value }))}>
          <option value="">All Markets</option>
          {markets.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
        </select>
        <select className={s.input} value={filters.skill} onChange={e => setFilters(f => ({ ...f, skill: e.target.value }))}>
          <option value="">All Skills</option>
          {['Brand Ambassador', 'Promotional Model', 'Product Sampling', 'Event Staff', 'Bartender', 'Server', 'Trade Show Rep', 'Street Team', 'Festival Staff', 'Emcee / Host', 'Demo Specialist', 'Merchandiser', 'Field Manager', 'Team Lead', 'Photographer', 'Driver'].map(sk => <option key={sk}>{sk}</option>)}
        </select>
        <button type="submit" className="btn btnPrimary" disabled={loading}>{loading ? 'Searching...' : 'Search'}</button>
      </form>

      {talent.length > 0 && (
        <>
          <p className={s.resultCount}>{total.toLocaleString()} talent found{filters.market_id ? ` in ${mktMap[parseInt(filters.market_id)] || 'selected market'}` : ''}</p>
          <div className={s.talentGrid}>
            {talent.map(t => (
              <div key={t.id} className={s.talentCard}>
                <div className={s.talentTop}>
                  <div className={s.talentAvatar}>{(t.first_name?.[0] || '').toUpperCase()}{(t.last_name?.[0] || '').toUpperCase()}</div>
                  <div>
                    <strong>{t.first_name} {t.last_name || ''}</strong>
                    <span className={s.talentLoc}>{t.location || (t.market_id && mktMap[t.market_id]) || ''}</span>
                  </div>
                  <button
                    className={`${s.starBtn} ${shortlisted.has(t.id) ? s.starred : ''}`}
                    onClick={() => toggleShortlist(t.id)}
                    title={shortlisted.has(t.id) ? 'Remove from shortlist' : 'Add to shortlist'}
                  >
                    {shortlisted.has(t.id) ? '★' : '☆'}
                  </button>
                </div>
                {t.certifications?.length > 0 && (
                  <div className={s.talentSkills}>
                    {t.certifications.slice(0, 4).map(c => <span key={c} className={s.skillTag}>{c}</span>)}
                    {t.certifications.length > 4 && <span className={s.skillTag}>+{t.certifications.length - 4}</span>}
                  </div>
                )}
                {t.languages?.length > 0 && (
                  <span className={s.talentLangs}>{t.languages.join(', ')}</span>
                )}
                <div className={s.talentSocial}>
                  {t.social_instagram && <span>IG: {t.social_instagram}</span>}
                  {t.social_tiktok && <span>TT: {t.social_tiktok}</span>}
                </div>
              </div>
            ))}
          </div>
          <div className={s.pagination}>
            {page > 0 && <button className="btn btnGhost" onClick={() => search(page - 1)}>Previous</button>}
            <span className={s.muted}>Page {page + 1} of {Math.ceil(total / PAGE_SIZE)}</span>
            {(page + 1) * PAGE_SIZE < total && <button className="btn btnGhost" onClick={() => search(page + 1)}>Next</button>}
          </div>
        </>
      )}

      {talent.length === 0 && !loading && total === 0 && page === 0 && (
        <p className={s.muted} style={{ textAlign: 'center', marginTop: '2rem' }}>Use the filters above and hit Search to browse talent in your target market.</p>
      )}
    </div>
  )
}

function ShortlistView({ clientId }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [markets, setMarkets] = useState({})

  useEffect(() => {
    if (typeof window === 'undefined') return
    async function load() {
      try {
        const [slRes, mktRes] = await Promise.all([
          fetch(`${SB_URL}/shortlists?client_id=eq.${clientId}&select=id,talent_id,status,created_at,talent:talent_id(id,first_name,last_name,location,market_id,certifications,social_instagram)&order=created_at.desc`, { headers: HDR }),
          fetch(`${SB_URL}/markets?select=id,name,state`, { headers: HDR }),
        ])
        const sl = await slRes.json()
        const mkts = await mktRes.json()
        if (Array.isArray(sl)) setItems(sl)
        const m = {}
        if (Array.isArray(mkts)) mkts.forEach(mk => { m[mk.id] = `${mk.name}${mk.state ? ', ' + mk.state : ''}` })
        setMarkets(m)
      } catch { /* ignore */ }
      setLoading(false)
    }
    load()
  }, [clientId])

  async function remove(shortlistId, talentId) {
    await fetch(`${SB_URL}/shortlists?id=eq.${shortlistId}`, { method: 'DELETE', headers: HDR })
    setItems(prev => prev.filter(x => x.id !== shortlistId))
  }

  return (
    <div className={s.panel}>
      <h3>Your Shortlist</h3>
      <p className={s.muted}>Talent you've saved for campaigns. Share this list with the Stress Free team when submitting a staffing request.</p>

      {loading ? (
        <p className={s.muted}>Loading...</p>
      ) : items.length === 0 ? (
        <p className={s.muted} style={{ textAlign: 'center', marginTop: '1.5rem' }}>No talent shortlisted yet. Use the Talent Search tab to find and save talent.</p>
      ) : (
        <div className={s.talentGrid}>
          {items.map(sl => {
            const t = sl.talent
            if (!t) return null
            return (
              <div key={sl.id} className={s.talentCard}>
                <div className={s.talentTop}>
                  <div className={s.talentAvatar}>{(t.first_name?.[0] || '').toUpperCase()}{(t.last_name?.[0] || '').toUpperCase()}</div>
                  <div>
                    <strong>{t.first_name} {t.last_name || ''}</strong>
                    <span className={s.talentLoc}>{t.location || (t.market_id && markets[t.market_id]) || ''}</span>
                  </div>
                  <button className={s.removeBtn} onClick={() => remove(sl.id, t.id)} title="Remove from shortlist">Remove</button>
                </div>
                {t.certifications?.length > 0 && (
                  <div className={s.talentSkills}>
                    {t.certifications.slice(0, 4).map(c => <span key={c} className={s.skillTag}>{c}</span>)}
                  </div>
                )}
                {t.social_instagram && <span className={s.talentSocial}>IG: {t.social_instagram}</span>}
                <span className={s.muted} style={{ fontSize: '.75rem' }}>Added {new Date(sl.created_at).toLocaleDateString()}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function ClientPortal() {
  const [view, setView] = useState('login') // login | register | dashboard
  const [client, setClient] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const saved = localStorage.getItem('sfs_client')
      if (saved) {
        const c = JSON.parse(saved)
        if (c?.id) { setClient(c); setView('dashboard') }
      }
    } catch { /* ignore */ }
  }, [])

  function handleLogin(c) {
    setClient(c)
    setView('dashboard')
    try { localStorage.setItem('sfs_client', JSON.stringify(c)) } catch { /* ignore */ }
  }

  function handleLogout() {
    setClient(null)
    setView('login')
    try { localStorage.removeItem('sfs_client') } catch { /* ignore */ }
  }

  return (
    <section className={s.section}>
      <div className="container">
        <div className={s.header}>
          <h1>Client Portal</h1>
          <p>Your campaign command center. Submit requests, review staff, approve teams, and track every activation.</p>
        </div>

        {view === 'dashboard' && client ? (
          <Dashboard client={client} onLogout={handleLogout} />
        ) : (
          <div className={s.authLayout}>
            <div className={s.authMain}>
              {view === 'login' && (
                <>
                  <LoginForm onLogin={handleLogin} />
                  <p className={s.switchText}>
                    New to Stress Free Staffing? <button className={s.linkBtn} onClick={() => setView('register')}>Register as a client</button>
                  </p>
                </>
              )}
              {view === 'register' && (
                <>
                  <RegisterForm onRegister={handleLogin} />
                  <p className={s.switchText}>
                    Already have an account? <button className={s.linkBtn} onClick={() => setView('login')}>Sign in</button>
                  </p>
                </>
              )}
            </div>
            <aside className={s.authSide}>
              <h3>Why Register?</h3>
              <ul>
                <li>Search our nationwide talent network by market</li>
                <li>Build and save shortlists for your campaigns</li>
                <li>Submit staffing requests and get custom proposals</li>
                <li>Track campaigns, shifts, and reporting in real time</li>
                <li>Access invoices and budget tracking</li>
              </ul>
              <div className={s.trustBar}>
                <strong>75+ brands served</strong>
                <span>25+ years of expertise</span>
                <span>50 states covered</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  )
}
