import { useState, useEffect } from 'react'
import s from './ReportingPortal.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }

// Demo campaign data for showcase
const DEMO_CAMPAIGNS = [
  {
    id: 'demo-1',
    name: 'Southwest Retail Sampling',
    brand: 'Demo Sparkling Water',
    markets: ['San Diego, CA', 'Los Angeles, CA', 'Las Vegas, NV', 'Phoenix, AZ'],
    status: 'active',
    dates: 'Oct 2026 — Feb 2027',
    kpis: { shifts: 24, impressions: 18400, samples: 14200, interactions: 6800, leads: 920, photos: 48 },
    goals: { shifts: 30, impressions: 25000, samples: 20000, interactions: 10000, leads: 1500 },
  },
  {
    id: 'demo-2',
    name: 'Summer Festival Tour',
    brand: 'Demo Energy Drink',
    markets: ['Austin, TX', 'Nashville, TN', 'Chicago, IL'],
    status: 'active',
    dates: 'Nov 2026 — Apr 2027',
    kpis: { shifts: 12, impressions: 42000, samples: 28500, interactions: 15200, leads: 3100, photos: 86 },
    goals: { shifts: 18, impressions: 50000, samples: 35000, interactions: 20000, leads: 4000 },
  },
]

function pct(val, goal) { return goal > 0 ? Math.min(100, Math.round((val / goal) * 100)) : 0 }

function KpiCard({ label, value, goal, unit }) {
  const p = pct(value, goal)
  return (
    <div className={s.kpiCard}>
      <div className={s.kpiValue}>{typeof value === 'number' ? value.toLocaleString() : value}{unit && <span className={s.kpiUnit}>{unit}</span>}</div>
      <div className={s.kpiLabel}>{label}</div>
      {goal > 0 && (
        <div className={s.kpiProgress}>
          <div className={s.kpiBar}><div className={s.kpiFill} style={{ width: `${p}%` }} /></div>
          <span className={s.kpiPct}>{p}% of {goal.toLocaleString()}</span>
        </div>
      )}
    </div>
  )
}

function CampaignReport({ campaign }) {
  const k = campaign.kpis
  const g = campaign.goals
  return (
    <div className={s.campaignReport}>
      <div className={s.reportHeader}>
        <div>
          <h3>{campaign.name}</h3>
          <p className={s.muted}>{campaign.brand} — {campaign.dates}</p>
        </div>
        <span className={`${s.statusBadge} ${s['status_' + campaign.status]}`}>{campaign.status}</span>
      </div>
      <div className={s.marketTags}>
        {campaign.markets.map(m => <span key={m} className={s.marketTag}>{m}</span>)}
      </div>
      <div className={s.kpiGrid}>
        <KpiCard label="Shifts Completed" value={k.shifts} goal={g.shifts} />
        <KpiCard label="Impressions" value={k.impressions} goal={g.impressions} />
        <KpiCard label="Samples Distributed" value={k.samples} goal={g.samples} />
        <KpiCard label="Interactions" value={k.interactions} goal={g.interactions} />
        <KpiCard label="Leads Captured" value={k.leads} goal={g.leads} />
        <KpiCard label="Photos Documented" value={k.photos} goal={0} />
      </div>
    </div>
  )
}

function RecapForm({ onSubmit }) {
  const [form, setForm] = useState({ campaign: '', date: '', market: '', impressions: '', samples: '', interactions: '', leads: '', feedback: '', weather: '' })
  const [submitted, setSubmitted] = useState(false)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit(form)
    setSubmitted(true)
    setTimeout(() => setSubmitted(false), 3000)
    setForm({ campaign: '', date: '', market: '', impressions: '', samples: '', interactions: '', leads: '', feedback: '', weather: '' })
  }

  return (
    <div className={s.panel}>
      <h3>Submit Event Recap</h3>
      <p className={s.muted}>After each shift, submit your event recap with numbers, photos, and consumer feedback.</p>
      {submitted && <div className={s.successMsg}>Recap submitted. Thank you.</div>}
      <form onSubmit={handleSubmit} className={s.grid}>
        <div className={s.field + ' ' + s.c2}><label>Campaign / Event Name</label><input className={s.input} value={form.campaign} onChange={e => set('campaign', e.target.value)} placeholder="e.g. Southwest Retail Sampling" /></div>
        <div className={s.field}><label>Date</label><input className={s.input} type="date" value={form.date} onChange={e => set('date', e.target.value)} /></div>
        <div className={s.field}><label>Market</label><input className={s.input} value={form.market} onChange={e => set('market', e.target.value)} placeholder="e.g. San Diego, CA" /></div>
        <div className={s.field}><label>Impressions</label><input className={s.input} type="number" value={form.impressions} onChange={e => set('impressions', e.target.value)} /></div>
        <div className={s.field}><label>Samples Distributed</label><input className={s.input} type="number" value={form.samples} onChange={e => set('samples', e.target.value)} /></div>
        <div className={s.field}><label>Interactions</label><input className={s.input} type="number" value={form.interactions} onChange={e => set('interactions', e.target.value)} /></div>
        <div className={s.field}><label>Leads Captured</label><input className={s.input} type="number" value={form.leads} onChange={e => set('leads', e.target.value)} /></div>
        <div className={s.field + ' ' + s.full}><label>Consumer Feedback</label><textarea className={s.input} value={form.feedback} onChange={e => set('feedback', e.target.value)} placeholder="What did consumers say? Questions asked, enthusiasm level, objections, notable reactions." rows={3} /></div>
        <div className={s.field + ' ' + s.full}><label>Weather / Conditions</label><input className={s.input} value={form.weather} onChange={e => set('weather', e.target.value)} placeholder="e.g. Sunny, 75F, high foot traffic" /></div>
        <div className={s.full}>
          <button type="submit" className="btn btnPrimary" disabled={!form.campaign}>Submit Recap</button>
        </div>
      </form>
    </div>
  )
}

function SubmittedRecaps() {
  const [recaps, setRecaps] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined') return
    fetch(`${SB_URL}/reports?select=*&order=created_at.desc&limit=50`, { headers: HDR })
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setRecaps(d) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p className={s.muted}>Loading recaps...</p>

  return (
    <div>
      {recaps.length === 0 ? (
        <div className={s.panel}>
          <h3>Submitted Recaps</h3>
          <p className={s.muted}>No recaps submitted yet. Use the Submit Recap tab after each shift to log impressions, samples, interactions, and consumer feedback.</p>
        </div>
      ) : (
        <div>
          <h3 style={{ marginBottom: '1rem' }}>Submitted Recaps ({recaps.length})</h3>
          {recaps.map(r => (
            <div key={r.id} className={s.campaignReport} style={{ marginBottom: '1rem' }}>
              <div className={s.reportHeader}>
                <div>
                  <h4 style={{ margin: 0 }}>{r.title || 'Event Recap'}</h4>
                  <p className={s.muted}>{r.report_type} — {new Date(r.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`${s.statusBadge} ${s['status_' + r.status]}`}>{r.status}</span>
              </div>
              {r.content && (
                <div className={s.kpiGrid} style={{ marginTop: '.75rem' }}>
                  {r.content.market && <div className={s.kpiCard}><div className={s.kpiValue}>{r.content.market}</div><div className={s.kpiLabel}>Market</div></div>}
                  {r.content.impressions > 0 && <KpiCard label="Impressions" value={r.content.impressions} goal={0} />}
                  {r.content.samples > 0 && <KpiCard label="Samples" value={r.content.samples} goal={0} />}
                  {r.content.interactions > 0 && <KpiCard label="Interactions" value={r.content.interactions} goal={0} />}
                  {r.content.leads > 0 && <KpiCard label="Leads" value={r.content.leads} goal={0} />}
                </div>
              )}
              {r.content?.feedback && <p style={{ marginTop: '.5rem', fontSize: '.88rem', color: 'var(--muted, #666)' }}><strong>Feedback:</strong> {r.content.feedback}</p>}
              {r.content?.weather && <p style={{ fontSize: '.82rem', color: 'var(--muted, #999)' }}>Conditions: {r.content.weather}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ReportingPortal() {
  const [tab, setTab] = useState('dashboard')
  const [talentStats, setTalentStats] = useState(null)
  const [liveCampaigns, setLiveCampaigns] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    async function loadStats() {
      try {
        const countRes = await fetch(`${SB_URL}/talent?select=id&limit=0`, { headers: { ...HDR, Prefer: 'count=exact' } })
        const total = parseInt(countRes.headers.get('content-range')?.split('/')[1] || '0', 10)

        const emailRes = await fetch(`${SB_URL}/talent?select=id&email=not.is.null&limit=0`, { headers: { ...HDR, Prefer: 'count=exact' } })
        const withEmail = parseInt(emailRes.headers.get('content-range')?.split('/')[1] || '0', 10)

        const phoneRes = await fetch(`${SB_URL}/talent?select=id&phone=not.is.null&limit=0`, { headers: { ...HDR, Prefer: 'count=exact' } })
        const withPhone = parseInt(phoneRes.headers.get('content-range')?.split('/')[1] || '0', 10)

        const marketRes = await fetch(`${SB_URL}/talent?select=id&market_id=not.is.null&limit=0`, { headers: { ...HDR, Prefer: 'count=exact' } })
        const withMarket = parseInt(marketRes.headers.get('content-range')?.split('/')[1] || '0', 10)

        setTalentStats({ total, withEmail, withPhone, withMarket })
      } catch { /* ignore */ }
    }

    async function loadCampaigns() {
      try {
        const res = await fetch(`${SB_URL}/campaigns?select=*&order=created_at.desc`, { headers: HDR })
        const data = await res.json()
        if (Array.isArray(data) && data.length > 0) setLiveCampaigns(data)
      } catch { /* ignore */ }
    }

    loadStats()
    loadCampaigns()
  }, [])

  // Use live campaigns if available, otherwise demo
  const campaigns = liveCampaigns || DEMO_CAMPAIGNS

  const tabs = [
    ['dashboard', 'Dashboard'],
    ['campaigns', 'Campaign Reports'],
    ['recap', 'Submit Recap'],
    ['recaps', 'Submitted Recaps'],
    ['network', 'Network Stats'],
  ]

  return (
    <section className={s.section}>
      <div className="container">
        <div className={s.header}>
          <h1>Reporting Portal</h1>
          <p>Campaign intelligence. Real numbers, real photos, real feedback — the data that proves campaigns work.</p>
        </div>

        <div className={s.tabs}>
          {tabs.map(([k, label]) => (
            <button key={k} className={`${s.tab} ${tab === k ? s.tabActive : ''}`} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {tab === 'dashboard' && (
          <div>
            <div className={s.summaryGrid}>
              <KpiCard label="Active Campaigns" value={campaigns.length} goal={0} />
              <KpiCard label="Total Shifts" value={campaigns.reduce((a, c) => a + (c.kpis?.shifts || 0), 0)} goal={campaigns.reduce((a, c) => a + (c.goals?.shifts || 0), 0)} />
              <KpiCard label="Total Impressions" value={campaigns.reduce((a, c) => a + (c.kpis?.impressions || 0), 0)} goal={campaigns.reduce((a, c) => a + (c.goals?.impressions || 0), 0)} />
              <KpiCard label="Total Samples" value={campaigns.reduce((a, c) => a + (c.kpis?.samples || 0), 0)} goal={campaigns.reduce((a, c) => a + (c.goals?.samples || 0), 0)} />
              <KpiCard label="Total Interactions" value={campaigns.reduce((a, c) => a + (c.kpis?.interactions || 0), 0)} goal={campaigns.reduce((a, c) => a + (c.goals?.interactions || 0), 0)} />
              <KpiCard label="Leads Captured" value={campaigns.reduce((a, c) => a + (c.kpis?.leads || 0), 0)} goal={campaigns.reduce((a, c) => a + (c.goals?.leads || 0), 0)} />
            </div>

            <div className={s.panel} style={{ marginTop: '2rem' }}>
              <h3>How Reporting Works</h3>
              <div className={s.stepsGrid}>
                <div className={s.step}>
                  <span className={s.stepNum}>01</span>
                  <div>
                    <strong>GPS Check-In</strong>
                    <p>Staff check in from their phone with GPS verification at shift start. Location and time are logged automatically.</p>
                  </div>
                </div>
                <div className={s.step}>
                  <span className={s.stepNum}>02</span>
                  <div>
                    <strong>Photo Documentation</strong>
                    <p>Timestamped, GPS-tagged photos during the shift: staff on-site, booth setup, consumer engagement, product displays.</p>
                  </div>
                </div>
                <div className={s.step}>
                  <span className={s.stepNum}>03</span>
                  <div>
                    <strong>Event Recap</strong>
                    <p>After each shift: impressions, samples distributed, interactions, leads captured, consumer feedback, and conditions.</p>
                  </div>
                </div>
                <div className={s.step}>
                  <span className={s.stepNum}>04</span>
                  <div>
                    <strong>ROI Dashboard</strong>
                    <p>Campaign-level rollup with KPIs against goals, market comparison, trend lines, and exportable reports for client presentations.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className={s.exportRow}>
              <div className={s.exportCard}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                <div><strong>PDF Recap Reports</strong><p>Branded recap reports for client distribution</p></div>
              </div>
              <div className={s.exportCard}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                <div><strong>Excel / CSV Exports</strong><p>Raw data exports for clients who want the numbers</p></div>
              </div>
              <div className={s.exportCard}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                <div><strong>Photo Packages</strong><p>Downloadable ZIP archives organized by campaign and market</p></div>
              </div>
            </div>
          </div>
        )}

        {tab === 'campaigns' && (
          <div>
            {campaigns.map(c => <CampaignReport key={c.id} campaign={c} />)}
            {!liveCampaigns && <p className={s.muted} style={{ textAlign: 'center', marginTop: '1.5rem' }}>Showing demo data. Campaign reports populate with real data as campaigns are created and recaps are submitted.</p>}
          </div>
        )}

        {tab === 'recap' && (
          <RecapForm onSubmit={(data) => {
            // Store in Supabase
            fetch(`${SB_URL}/reports`, {
              method: 'POST',
              headers: { ...HDR, Prefer: 'return=minimal' },
              body: JSON.stringify({
                report_type: 'recap',
                title: data.campaign,
                content: { date: data.date, market: data.market, impressions: +data.impressions || 0, samples: +data.samples || 0, interactions: +data.interactions || 0, leads: +data.leads || 0, feedback: data.feedback, weather: data.weather },
                status: 'submitted',
              }),
            }).catch(() => {})
          }} />
        )}

        {tab === 'recaps' && <SubmittedRecaps />}

        {tab === 'network' && talentStats && (
          <div>
            <div className={s.summaryGrid}>
              <KpiCard label="Total Talent" value={talentStats.total} goal={0} />
              <KpiCard label="With Email" value={talentStats.withEmail} goal={talentStats.total} />
              <KpiCard label="With Phone" value={talentStats.withPhone} goal={talentStats.total} />
              <KpiCard label="Market-Assigned" value={talentStats.withMarket} goal={talentStats.total} />
            </div>
            <div className={s.panel} style={{ marginTop: '1.5rem' }}>
              <h3>Talent Data Sources</h3>
              <div className={s.sourceList}>
                <div className={s.sourceRow}><strong>Alternative Brand Marketing</strong><span>3,520 talent</span></div>
                <div className={s.sourceRow}><strong>Look Media | The Sampling Agency</strong><span>2,598 talent</span></div>
                <div className={s.sourceRow}><strong>Stress Free Group</strong><span>333 talent</span></div>
              </div>
              <p className={s.muted} style={{ marginTop: '1rem' }}>Granular sub-sources (GCONTACTS, ABM-EMAIL, ROSTER, etc.) are preserved in admin view for data lineage tracking.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
