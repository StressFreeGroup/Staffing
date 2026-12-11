import { useState, useEffect, useMemo } from 'react'
import s from './ClientDashboard.module.css'
import { PHOTO_SLOTS, EventReportView } from './EventReport'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }

async function getJson(url) {
  const r = await fetch(url, { headers: HDR })
  const d = await r.json().catch(() => null)
  return Array.isArray(d) ? d : []
}
const mkLabel = (m) => (m ? `${m.name}${m.state ? ', ' + m.state : ''}` : 'Market TBD')
const n = (v) => (v == null ? '—' : Number(v).toLocaleString())
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + Number(b), 0) / arr.length : null)
const today = () => new Date().toISOString().slice(0, 10)
const fmtDate = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'TBD')
const fmtTime = (t) => (t ? String(t).slice(0, 5) : '')
const TOP_CATS = ['consumers', 'staff_consumer', 'product', 'interactions', 'setup', 'staff_group']

/* Group shifts into events: same campaign, market, venue and date. */
function buildEvents(shifts, reports) {
  const map = new Map()
  shifts.forEach((sh) => {
    const key = [sh.campaign_id, sh.market_id, sh.venue || '', sh.date].join('|')
    if (!map.has(key)) map.set(key, { key, date: sh.date, start: sh.start_time, end: sh.end_time, venue: sh.venue, market: sh.market, campaign: sh.campaign, brand: sh.brand || sh.campaign?.brand, shifts: [], reports: [] })
    const ev = map.get(key)
    ev.shifts.push(sh)
    if (sh.start_time && (!ev.start || sh.start_time < ev.start)) ev.start = sh.start_time
    if (sh.end_time && (!ev.end || sh.end_time > ev.end)) ev.end = sh.end_time
  })
  const byShift = {}
  reports.forEach((r) => { if (r.shift_id) byShift[r.shift_id] = r })
  map.forEach((ev) => {
    ev.shifts.forEach((sh) => { if (byShift[sh.id]) ev.reports.push(byShift[sh.id]) })
    const st = ev.shifts.map((x) => x.status)
    const d = today()
    if (st.every((x) => x === 'cancelled')) ev.status = 'cancelled'
    else if (st.some((x) => x === 'checked_in') || (ev.date === d && !st.every((x) => x === 'completed'))) ev.status = 'active'
    else if (ev.date && ev.date > d) ev.status = 'upcoming'
    else ev.status = 'completed'
  })
  // Reports with no matching shift still count as completed events
  reports.filter((r) => !r.shift_id || !shifts.some((sh) => sh.id === r.shift_id)).forEach((r) => {
    map.set('r' + r.id, { key: 'r' + r.id, date: r.event_date || r.content?.date, start: r.content?.start_time, end: r.content?.end_time, venue: r.content?.venue, market: r.market, campaign: r.campaign, brand: r.content?.brand, shifts: [], reports: [r], status: 'completed' })
  })
  return [...map.values()]
}

/**
 * Client reporting dashboard. clientId picks the client; admins can pass any.
 */
export default function ClientDashboard({ clientId, onRequestStaff }) {
  const [data, setData] = useState(null)
  const [f, setF] = useState({ brand: '', campaign: '', market: '' })
  const [evTab, setEvTab] = useState('upcoming')
  const [photoFilter, setPhotoFilter] = useState('all')
  const [openReport, setOpenReport] = useState(null)
  const [lightbox, setLightbox] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !clientId) return
    setData(null)
    ;(async () => {
      const [client] = await getJson(`${SB_URL}/clients?id=eq.${clientId}&select=*`)
      const campaigns = await getJson(`${SB_URL}/campaigns?client_id=eq.${clientId}&select=id,name,brand,status,start_date,end_date,markets&order=start_date.desc.nullslast`)
      const cids = campaigns.map((c) => c.id)
      const or = cids.length ? `or=(client_id.eq.${clientId},campaign_id.in.(${cids.join(',')}))` : `client_id=eq.${clientId}`
      const [shifts, reports, shops, benchR, benchS] = await Promise.all([
        getJson(`${SB_URL}/shifts?${or}&select=id,date,start_time,end_time,status,role,venue,brand,campaign_id,market_id,talent_id,market:market_id(id,name,state),campaign:campaign_id(id,name,brand),talent:talent_id(first_name,last_name)&order=date.asc`),
        getJson(`${SB_URL}/reports?${or}&report_type=eq.recap&status=neq.draft&select=*,market:market_id(id,name,state),campaign:campaign_id(id,name,brand)&order=event_date.desc.nullslast`),
        getJson(`${SB_URL}/mystery_shops?client_id=eq.${clientId}&select=*,market:market_id(name,state)`),
        getJson(`${SB_URL}/reports?report_type=eq.recap&rating=not.is.null&select=rating&limit=5000`),
        getJson(`${SB_URL}/mystery_shops?score=not.is.null&select=score&limit=5000`),
      ])
      setData({ client, campaigns, shifts, reports, shops, bench: { rating: avg(benchR.map((r) => r.rating)), shop: avg(benchS.map((r) => r.score)) } })
    })()
  }, [clientId])

  const view = useMemo(() => {
    if (!data) return null
    const keep = (campId, mktId, brand) =>
      (!f.campaign || campId === f.campaign) && (!f.market || String(mktId) === f.market) &&
      (!f.brand || (brand || '').toLowerCase() === f.brand.toLowerCase())
    const campBrand = Object.fromEntries(data.campaigns.map((c) => [c.id, c.brand]))
    const shifts = data.shifts.filter((sh) => keep(sh.campaign_id, sh.market_id, sh.brand || campBrand[sh.campaign_id]))
    const reports = data.reports.filter((r) => keep(r.campaign_id, r.market_id, r.content?.brand || campBrand[r.campaign_id]))
    const shops = data.shops.filter((x) => keep(x.campaign_id, x.market_id, campBrand[x.campaign_id]))
    const events = buildEvents(shifts, reports)
    const brands = [...new Set([...data.campaigns.map((c) => c.brand), ...data.reports.map((r) => r.content?.brand)].filter(Boolean))]
    const marketsAll = new Map()
    ;[...data.shifts, ...data.reports].forEach((x) => { if (x.market) marketsAll.set(x.market.id, x.market) })
    const sum = (k) => reports.reduce((a, r) => a + (Number(r[k] ?? r.content?.[k]) || 0), 0)
    const ratings = reports.map((r) => r.rating ?? r.content?.rating).filter(Boolean)
    // per-market breakdown
    const byMarket = {}
    events.forEach((ev) => {
      const id = ev.market?.id || 0
      const m = (byMarket[id] ||= { market: ev.market, events: 0, completed: 0, upcoming: 0, attendance: 0, interactions: 0, samples: 0, ratings: [] })
      m.events++
      if (ev.status === 'completed') m.completed++
      if (ev.status === 'upcoming' || ev.status === 'active') m.upcoming++
      ev.reports.forEach((r) => {
        m.attendance += Number(r.attendance ?? r.content?.attendance) || 0
        m.interactions += Number(r.interactions ?? r.content?.interactions) || 0
        m.samples += Number(r.samples ?? r.content?.samples) || 0
        const rt = r.rating ?? r.content?.rating; if (rt) m.ratings.push(rt)
      })
    })
    // photos with context
    const photos = []
    reports.forEach((r) => {
      const c = r.content || {}
      const list = c.photos || (c.photo_urls || []).map((url) => ({ url, category: 'other' }))
      list.forEach((p) => photos.push({ ...p, report: r, market: r.market ? mkLabel(r.market) : c.market, venue: c.venue, date: r.event_date || c.date, time: c.start_time ? `${c.start_time} to ${c.end_time || ''}` : '', campaign: r.campaign?.name, brand: c.brand, rating: r.rating ?? c.rating }))
    })
    const top = TOP_CATS.flatMap((cat) => photos.filter((p) => p.category === cat).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (b.rating || 0) - (a.rating || 0)).slice(0, 2)).slice(0, 8)
    return {
      events, brands, markets: [...marketsAll.values()].sort((a, b) => a.name.localeCompare(b.name)),
      kpi: { markets: new Set(events.map((e) => e.market?.id).filter(Boolean)).size, events: events.filter((e) => e.status !== 'cancelled').length, attendance: sum('attendance'), interactions: sum('interactions'), samples: sum('samples') },
      rating: avg(ratings), ratingCount: ratings.length, shop: avg(shops.map((x) => x.score)), shopCount: shops.length,
      byMarket: Object.values(byMarket).sort((a, b) => b.events - a.events), photos, top,
    }
  }, [data, f])

  if (!clientId) return <p className={s.muted}>No client selected.</p>
  if (!data || !view) return <p className={s.muted}>Loading dashboard...</p>

  const counts = { upcoming: 0, active: 0, completed: 0, cancelled: 0 }
  view.events.forEach((e) => { counts[e.status]++ })
  const evList = view.events.filter((e) => e.status === evTab).sort((a, b) => (evTab === 'completed' || evTab === 'cancelled' ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || '')))
  const shownPhotos = photoFilter === 'all' ? view.photos : view.photos.filter((p) => p.category === photoFilter)
  const vsBench = (v, b, unit = '') => (v == null || b == null ? null : `${v >= b ? '+' : ''}${(v - b).toFixed(1)}${unit} vs network`)

  return (
    <div className={s.wrap}>
      {/* Header */}
      <section className={s.header}>
        <div>
          <p className={s.eyebrow}>Client dashboard</p>
          <h2>{data.client?.company_name || data.client?.company || 'Client'}</h2>
          <div className={s.metaLine}>
            <span><b>Brands</b> {view.brands.join(', ') || '—'}</span>
            <span><b>Campaigns</b> {data.campaigns.map((c) => c.name).join(', ') || '—'}</span>
            <span><b>Markets</b> {view.markets.map((m) => m.name).join(', ') || '—'}</span>
          </div>
        </div>
        {onRequestStaff && <button className="btn btnPrimary" onClick={onRequestStaff}>Request staff</button>}
      </section>

      {/* Filters */}
      <div className={s.filters}>
        <select className={s.select} value={f.brand} onChange={(e) => setF((p) => ({ ...p, brand: e.target.value }))} aria-label="Brand"><option value="">All brands</option>{view.brands.map((b) => <option key={b}>{b}</option>)}</select>
        <select className={s.select} value={f.campaign} onChange={(e) => setF((p) => ({ ...p, campaign: e.target.value }))} aria-label="Campaign"><option value="">All campaigns</option>{data.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className={s.select} value={f.market} onChange={(e) => setF((p) => ({ ...p, market: e.target.value }))} aria-label="Market"><option value="">All markets</option>{view.markets.map((m) => <option key={m.id} value={m.id}>{mkLabel(m)}</option>)}</select>
        {(f.brand || f.campaign || f.market) && <button className={s.link} onClick={() => setF({ brand: '', campaign: '', market: '' })}>Clear filters</button>}
      </div>

      {/* KPI row */}
      <div className={s.kpis}>
        <div><b>{n(view.kpi.markets)}</b><span>Markets</span></div>
        <div><b>{n(view.kpi.events)}</b><span>Events</span></div>
        <div><b>{n(view.kpi.attendance)}</b><span>Total attendance</span></div>
        <div><b>{n(view.kpi.interactions)}</b><span>Consumer interactions</span></div>
        <div><b>{n(view.kpi.samples)}</b><span>Samples distributed</span></div>
      </div>

      {/* Scores */}
      <div className={s.scores}>
        <div className={s.score}>
          <span className={s.scoreLabel}>Average event rating</span>
          <b>{view.rating != null ? view.rating.toFixed(1) : '—'}<small> of 5</small></b>
          <span className={s.scoreSub}>{view.ratingCount ? `From ${view.ratingCount} event reports` : 'No reports yet'}</span>
        </div>
        <div className={s.score}>
          <span className={s.scoreLabel}>Mystery shop score</span>
          <b>{view.shop != null ? Math.round(view.shop) : '—'}<small> of 100</small></b>
          <span className={s.scoreSub}>{view.shopCount ? `From ${view.shopCount} shops` : 'No shops yet'}</span>
        </div>
        <div className={s.score}>
          <span className={s.scoreLabel}>Benchmark</span>
          <b>{data.bench.rating != null ? data.bench.rating.toFixed(1) : '—'}<small> rating</small> · {data.bench.shop != null ? Math.round(data.bench.shop) : '—'}<small> shop</small></b>
          <span className={s.scoreSub}>{[vsBench(view.rating, data.bench.rating), vsBench(view.shop, data.bench.shop)].filter(Boolean).join(' · ') || 'Stress Free Staffing network average'}</span>
        </div>
      </div>

      {/* Market breakdown */}
      <section className={s.panel}>
        <h3>Events by market</h3>
        {view.byMarket.length === 0 ? <p className={s.muted}>No events scheduled yet.</p> : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Market</th><th>Events</th><th>Completed</th><th>Upcoming</th><th>Attendance</th><th>Interactions</th><th>Samples</th><th>Avg rating</th></tr></thead>
              <tbody>
                {view.byMarket.map((m) => (
                  <tr key={m.market?.id || 0}>
                    <td><button className={s.cellLink} onClick={() => m.market && setF((p) => ({ ...p, market: String(m.market.id) }))}>{mkLabel(m.market)}</button></td>
                    <td>{m.events}</td><td>{m.completed}</td><td>{m.upcoming}</td>
                    <td>{n(m.attendance)}</td><td>{n(m.interactions)}</td><td>{n(m.samples)}</td>
                    <td>{m.ratings.length ? avg(m.ratings).toFixed(1) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Top photos */}
      {view.top.length > 0 && (
        <section className={s.panel}>
          <h3>Top photos</h3>
          <div className={s.topGrid}>
            {view.top.map((p) => <PhotoCard key={p.url} p={p} onOpen={() => setLightbox(p)} big />)}
          </div>
        </section>
      )}

      {/* Events */}
      <section className={s.panel}>
        <h3>Events</h3>
        <div className={s.tabs} role="tablist">
          {[['upcoming', 'Upcoming'], ['active', 'Active now'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={evTab === k} className={evTab === k ? s.tabOn : ''} onClick={() => setEvTab(k)}>{l} <span>{counts[k]}</span></button>
          ))}
        </div>
        {evList.length === 0 ? <p className={s.muted}>No {evTab === 'active' ? 'active' : evTab} events.</p> : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Date</th><th>Time</th><th>Market</th><th>Venue</th><th>Campaign</th><th>Staff</th>{evTab === 'completed' && <><th>Attendance</th><th>Rating</th><th></th></>}</tr></thead>
              <tbody>
                {evList.map((ev) => {
                  const rep = ev.reports[0]
                  const att = ev.reports.reduce((a, r) => a + (Number(r.attendance ?? r.content?.attendance) || 0), 0)
                  const rts = ev.reports.map((r) => r.rating ?? r.content?.rating).filter(Boolean)
                  return (
                    <tr key={ev.key}>
                      <td>{fmtDate(ev.date)}</td>
                      <td>{ev.start ? `${fmtTime(ev.start)} to ${fmtTime(ev.end)}` : '—'}</td>
                      <td>{mkLabel(ev.market)}</td>
                      <td>{ev.venue || '—'}</td>
                      <td>{ev.campaign?.name || ev.brand || '—'}</td>
                      <td>{ev.shifts.length ? ev.shifts.filter((x) => x.talent).map((x) => `${x.talent.first_name} ${x.talent.last_name ? x.talent.last_name[0] + '.' : ''}`).join(', ') || `${ev.shifts.length} to be assigned` : '—'}</td>
                      {evTab === 'completed' && <>
                        <td>{ev.reports.length ? n(att) : '—'}</td>
                        <td>{rts.length ? avg(rts).toFixed(1) : '—'}</td>
                        <td>{rep ? <button className={s.cellLink} onClick={() => setOpenReport(rep)}>View report</button> : <span className={s.muted}>Report pending</span>}</td>
                      </>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* All photos */}
      <section className={s.panel}>
        <div className={s.panelHead}>
          <h3>All photos <span className={s.count}>{view.photos.length}</span></h3>
          <select className={s.select} value={photoFilter} onChange={(e) => setPhotoFilter(e.target.value)} aria-label="Photo type">
            <option value="all">All photo types</option>
            {PHOTO_SLOTS.map((sl) => <option key={sl.key} value={sl.key}>{sl.label}</option>)}
          </select>
        </div>
        {shownPhotos.length === 0 ? <p className={s.muted}>Photos appear here as event reports come in.</p> : (
          <div className={s.photoGrid}>{shownPhotos.map((p) => <PhotoCard key={p.url} p={p} onOpen={() => setLightbox(p)} />)}</div>
        )}
      </section>

      {openReport && (
        <div className={s.overlay} onClick={() => setOpenReport(null)}>
          <div className={s.modal} onClick={(e) => e.stopPropagation()}>
            <div className={s.panelHead}><h3>{openReport.title || 'Event report'}</h3><button className={s.close} onClick={() => setOpenReport(null)}>Close</button></div>
            <EventReportView data={openReport.content} />
          </div>
        </div>
      )}
      {lightbox && (
        <div className={s.overlay} onClick={() => setLightbox(null)}>
          <div className={s.lightbox} onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.url} alt={PHOTO_SLOTS.find((x) => x.key === lightbox.category)?.label || 'Event photo'} />
            <div className={s.lbInfo}>
              <b>{PHOTO_SLOTS.find((x) => x.key === lightbox.category)?.label || 'Event photo'}</b>
              <span>{[lightbox.market, lightbox.venue].filter(Boolean).join(' · ')}</span>
              <span>{[fmtDate(lightbox.date), lightbox.time, lightbox.campaign].filter(Boolean).join(' · ')}</span>
              {lightbox.report && <button className={s.cellLink} onClick={() => { setOpenReport(lightbox.report); setLightbox(null) }}>Open the event report</button>}
              <button className={s.close} onClick={() => setLightbox(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function PhotoCard({ p, onOpen, big }) {
  const label = PHOTO_SLOTS.find((x) => x.key === p.category)?.label
  return (
    <button className={big ? s.photoBig : s.photo} onClick={onOpen}>
      <img src={p.url} alt={label || 'Event photo'} loading="lazy" />
      <span className={s.cap}><b>{p.market || 'Market'}</b>{[p.venue, fmtDate(p.date)].filter(Boolean).join(' · ')}</span>
    </button>
  )
}
