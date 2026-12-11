import { useState, useEffect } from 'react'
import s from './EventReport.module.css'

const BASE = 'https://jutedzwwfzqksapreqfb.supabase.co'
const SB_URL = `${BASE}/rest/v1`
const ST_URL = `${BASE}/storage/v1`
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }

/* Required photo set, in shooting order. min 0 = only if it applies. */
export const PHOTO_SLOTS = [
  { key: 'setup', label: 'Branded set-up', min: 1, hint: 'The full activation footprint, clean and ready before doors.' },
  { key: 'staff_solo', label: 'Branded staff, individually', min: 1, hint: 'Each staff member in uniform at the activation.' },
  { key: 'staff_group', label: 'Branded staff as a group', min: 0, hint: 'If more than one person worked, the whole team together.' },
  { key: 'location', label: 'Location', min: 1, hint: 'Storefront, venue entrance or signage that shows where you are.' },
  { key: 'product', label: 'Stylish product or brand shot', min: 1, hint: 'A clean, well-lit hero shot of the product.' },
  { key: 'staff_consumer', label: 'Staff with consumer and product', min: 2, hint: 'You and a consumer together, product in frame.' },
  { key: 'consumers', label: 'Consumers with the product', min: 3, hint: 'Best when you can get groups of 3 or more consumers with the brand.' },
  { key: 'interactions', label: 'Interactions with consumers', min: 2, hint: 'Candid sampling, conversations, demos in action.' },
]
export const RATING_TEXT = {
  1: 'Things went terribly. The team will follow up with you.',
  2: 'Significant problems.',
  3: 'Mixed. Some things worked, some did not.',
  4: 'Mostly good, a few things to improve.',
  5: 'Things went as expected and as they should.',
}

const sentences = (txt) => (txt.match(/[^.!?]+[.!?]+/g) || []).filter((x) => x.trim().split(/\s+/).length >= 3).length
const mkLabel = (m) => (m ? `${m.name}${m.state ? ', ' + m.state : ''}` : '')
const num = (v) => (v === '' || v == null ? null : Math.max(0, parseInt(String(v).replace(/[^\d]/g, ''), 10) || 0))

async function getJson(url) {
  const r = await fetch(url, { headers: HDR })
  const d = await r.json().catch(() => null)
  return Array.isArray(d) ? d : []
}

/**
 * Event report. Pass shiftId to autopopulate from the shift; otherwise the
 * admin picks campaign, market, date and times by hand.
 */
export default function EventReportForm({ shiftId, talentId, mode = 'talent', onDone, onCancel }) {
  const [ctx, setCtx] = useState(null)
  const [campaigns, setCampaigns] = useState([])
  const [markets, setMarkets] = useState([])
  const [f, setF] = useState({
    campaign_id: '', market_id: '', venue: '', brand: '', client: '', client_id: null,
    event_date: '', start_time: '', end_time: '',
    attendance: '', interactions: '', samples: '',
    feedback: '', quotes: '', issues: null, issues_detail: '',
    rating: 0, rating_reason: '', summary: '',
  })
  const [photos, setPhotos] = useState({})
  const [busy, setBusy] = useState('')
  const [tried, setTried] = useState(false)
  const [force, setForce] = useState(false)
  const [state, setState] = useState('')
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    if (typeof window === 'undefined') return
    getJson(`${SB_URL}/markets?select=id,name,state&order=name`).then(setMarkets)
    getJson(`${SB_URL}/campaigns?select=id,name,brand,client_id,client:client_id(company,company_name)&order=name`).then(setCampaigns)
    if (!shiftId) { setCtx({}); return }
    getJson(`${SB_URL}/shifts?id=eq.${shiftId}&select=*,campaign:campaign_id(id,name,brand,client_id),market:market_id(id,name,state),client:client_id(id,company,company_name)`).then(([sh]) => {
      if (!sh) { setCtx({}); return }
      const t = (x) => (x ? String(x).slice(0, 5) : '')
      const chk = (x) => (x ? new Date(x).toTimeString().slice(0, 5) : '')
      setCtx(sh)
      setF((p) => ({
        ...p,
        campaign_id: sh.campaign_id || '', market_id: sh.market_id || '', venue: sh.venue || '',
        brand: sh.brand || sh.campaign?.brand || '',
        client: sh.client?.company_name || sh.client?.company || '',
        client_id: sh.client_id || sh.campaign?.client_id || null,
        event_date: sh.date || '',
        start_time: chk(sh.checkin_time) || t(sh.start_time),
        end_time: chk(sh.checkout_time) || t(sh.end_time),
      }))
    })
  }, [shiftId])

  function pickCampaign(id) {
    const c = campaigns.find((x) => x.id === id)
    setF((p) => ({ ...p, campaign_id: id, brand: c?.brand || p.brand, client: c?.client?.company_name || c?.client?.company || p.client, client_id: c?.client_id || p.client_id }))
  }

  async function upload(slot, files) {
    for (const [i, file] of [...files].entries()) {
      setBusy(`${slot}:${i + 1}/${files.length}`)
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
      const path = `recaps/${f.event_date || 'undated'}/${shiftId || 'manual'}/${slot}-${Date.now()}-${i}.${ext}`
      const r = await fetch(`${ST_URL}/object/talent-files/${path}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true' }, body: file })
      if (r.ok) setPhotos((p) => ({ ...p, [slot]: [...(p[slot] || []), { url: `${ST_URL}/object/public/talent-files/${path}`, path, category: slot }] }))
    }
    setBusy('')
  }
  const removePhoto = (slot, i) => setPhotos((p) => ({ ...p, [slot]: p[slot].filter((_, j) => j !== i) }))

  // ---- validation ----
  const sumSentences = sentences(f.summary)
  const problems = []
  if (!f.event_date) problems.push('Event date')
  if (!f.market_id) problems.push('Market')
  if (!f.start_time || !f.end_time) problems.push('Start and end time')
  if (num(f.attendance) == null) problems.push('Consumer attendance')
  if (num(f.interactions) == null) problems.push('Consumer interactions')
  if (num(f.samples) == null) problems.push('Samples distributed')
  if (f.feedback.trim().length < 20) problems.push('Consumer feedback')
  if (f.issues == null) problems.push('Any issues or challenges, yes or no')
  if (f.issues === true && f.issues_detail.trim().length < 40) problems.push('Describe the issues in detail')
  if (!f.rating) problems.push('Your rating of the event')
  if (f.rating && f.rating < 5 && f.rating_reason.trim().length < 30) problems.push('Explain your rating')
  if (sumSentences < 4 || f.summary.trim().length < 250) problems.push('Event summary (at least 4 full sentences)')
  PHOTO_SLOTS.forEach((sl) => { if ((photos[sl.key] || []).length < sl.min) problems.push(`${sl.label} photos (${(photos[sl.key] || []).length} of ${sl.min})`) })
  const bad = (cond) => (tried && cond ? s.bad : '')

  async function submit(e) {
    e.preventDefault()
    setTried(true)
    const hard = !f.event_date || !f.market_id
    if (problems.length && (mode === 'talent' || !force || hard)) { setTimeout(() => document.getElementById('report-problems')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30); return }
    setState('saving')
    const market = markets.find((m) => m.id === Number(f.market_id))
    const allPhotos = PHOTO_SLOTS.flatMap((sl) => photos[sl.key] || [])
    const content = {
      market: mkLabel(market), venue: f.venue, brand: f.brand, client: f.client,
      date: f.event_date, start_time: f.start_time, end_time: f.end_time,
      attendance: num(f.attendance), interactions: num(f.interactions), samples: num(f.samples),
      feedback: f.feedback.trim(), quotes: f.quotes.trim(),
      issues: f.issues, issues_detail: f.issues ? f.issues_detail.trim() : '',
      rating: f.rating, rating_reason: f.rating_reason.trim(), summary: f.summary.trim(),
      photos: allPhotos, photo_urls: allPhotos.map((p) => p.url), photo_count: allPhotos.length,
      shift_id: shiftId || null, role: ctx?.role || null, submitted_by: mode,
    }
    const body = {
      report_type: 'recap', status: f.rating === 1 || f.issues ? 'needs_follow_up' : 'submitted',
      title: `${f.brand || 'Event'} · ${mkLabel(market) || 'Market'} · ${f.event_date}`,
      content, client_id: f.client_id || null, shift_id: shiftId || null, campaign_id: f.campaign_id || null,
      market_id: f.market_id ? Number(f.market_id) : null, talent_id: talentId || ctx?.talent_id || null,
      event_date: f.event_date || null, rating: f.rating || null,
      attendance: content.attendance, interactions: content.interactions, samples: content.samples,
    }
    const r = await fetch(`${SB_URL}/reports`, { method: 'POST', headers: { ...HDR, Prefer: 'return=representation' }, body: JSON.stringify(body) })
    if (!r.ok) { setState('error'); return }
    if (shiftId) await fetch(`${SB_URL}/shifts?id=eq.${shiftId}`, { method: 'PATCH', headers: HDR, body: JSON.stringify({ status: 'completed' }) })
    setState('done')
    const d = await r.json().catch(() => [])
    onDone?.(Array.isArray(d) ? d[0] : null)
  }

  if (!ctx) return <div className={s.wrap}><p className={s.muted}>Loading shift details...</p></div>
  if (state === 'done') return <div className={s.wrap}><h3>Report submitted</h3><p className={s.muted}>Thank you. Your report and photos are with the Stress Free Staffing team.</p>{onCancel && <button className="btn btnPrimary" onClick={onCancel}>Done</button>}</div>

  const auto = !!shiftId
  return (
    <form className={s.wrap} onSubmit={submit} noValidate>
      <div className={s.head}>
        <h3>Event report</h3>
        {onCancel && <button type="button" className={s.link} onClick={onCancel}>Cancel</button>}
      </div>

      <fieldset className={s.box}>
        <legend>Event details</legend>
        {auto && <p className={s.note}>Filled in from your shift. Correct anything that changed on the day.</p>}
        <div className={s.grid}>
          <label>Market (city, state)
            <select className={`${s.input} ${bad(!f.market_id)}`} value={f.market_id} onChange={(e) => set('market_id', e.target.value)}>
              <option value="">Choose a market</option>
              {markets.map((m) => <option key={m.id} value={m.id}>{mkLabel(m)}</option>)}
            </select>
          </label>
          <label>Venue or store<input className={s.input} value={f.venue} onChange={(e) => set('venue', e.target.value)} placeholder="e.g. Whole Foods, Mission Valley" /></label>
          {mode === 'admin' && !auto ? (
            <label>Campaign
              <select className={s.input} value={f.campaign_id} onChange={(e) => pickCampaign(e.target.value)}>
                <option value="">Choose a campaign</option>
                {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          ) : <label>Campaign<input className={s.input} value={ctx.campaign?.name || ''} readOnly /></label>}
          <label>Brand<input className={s.input} value={f.brand} onChange={(e) => set('brand', e.target.value)} /></label>
          <label>Client<input className={s.input} value={f.client} onChange={(e) => set('client', e.target.value)} /></label>
          <label>Event date<input type="date" className={`${s.input} ${bad(!f.event_date)}`} value={f.event_date} onChange={(e) => set('event_date', e.target.value)} /></label>
          <label>Event start time<input type="time" className={`${s.input} ${bad(!f.start_time)}`} value={f.start_time} onChange={(e) => set('start_time', e.target.value)} /></label>
          <label>Event end time<input type="time" className={`${s.input} ${bad(!f.end_time)}`} value={f.end_time} onChange={(e) => set('end_time', e.target.value)} /></label>
        </div>
      </fieldset>

      <fieldset className={s.box}>
        <legend>Numbers</legend>
        <div className={s.grid3}>
          <label>Consumer attendance<input inputMode="numeric" className={`${s.input} ${bad(num(f.attendance) == null)}`} value={f.attendance} onChange={(e) => set('attendance', e.target.value)} placeholder="Estimated foot traffic" /></label>
          <label>Consumer interactions<input inputMode="numeric" className={`${s.input} ${bad(num(f.interactions) == null)}`} value={f.interactions} onChange={(e) => set('interactions', e.target.value)} placeholder="People you spoke with" /></label>
          <label>Samples distributed<input inputMode="numeric" className={`${s.input} ${bad(num(f.samples) == null)}`} value={f.samples} onChange={(e) => set('samples', e.target.value)} placeholder="Total samples handed out" /></label>
        </div>
      </fieldset>

      <fieldset className={s.box}>
        <legend>Consumer feedback</legend>
        <label className={s.full}>Consumer feedback<textarea rows={3} className={`${s.input} ${bad(f.feedback.trim().length < 20)}`} value={f.feedback} onChange={(e) => set('feedback', e.target.value)} placeholder="What consumers said about the product: taste, price, where they would buy it, questions they asked." /></label>
        <label className={s.full}>Consumer quotes<textarea rows={3} className={s.input} value={f.quotes} onChange={(e) => set('quotes', e.target.value)} placeholder={'One quote per line, word for word. e.g. "I would buy this for my kids\' lunches."'} /></label>
      </fieldset>

      <fieldset className={s.box}>
        <legend>Issues or challenges</legend>
        <div className={s.row}>
          <span className={s.q}>Were there any issues or challenges?</span>
          <div className={`${s.seg} ${bad(f.issues == null)}`}>
            <button type="button" className={f.issues === false ? s.on : ''} onClick={() => set('issues', false)}>No</button>
            <button type="button" className={f.issues === true ? s.on : ''} onClick={() => set('issues', true)}>Yes</button>
          </div>
        </div>
        {f.issues === true && (
          <label className={s.full}>Describe in detail<textarea rows={4} className={`${s.input} ${bad(f.issues_detail.trim().length < 40)}`} value={f.issues_detail} onChange={(e) => set('issues_detail', e.target.value)} placeholder="What happened, when, who was involved, and how it was handled." /></label>
        )}
      </fieldset>

      <fieldset className={s.box}>
        <legend>Your rating of the event</legend>
        <div className={`${s.rating} ${bad(!f.rating)}`} role="radiogroup" aria-label="Event rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={f.rating === n} className={f.rating === n ? s.rateOn : ''} onClick={() => set('rating', n)}>{n}</button>
          ))}
        </div>
        <p className={s.scale}><span>1 · Things went terribly</span><span>5 · Went as expected</span></p>
        {f.rating > 0 && <p className={f.rating === 1 ? s.warn : s.note}>{RATING_TEXT[f.rating]}</p>}
        {f.rating > 0 && f.rating < 5 && (
          <label className={s.full}>{f.rating === 1 ? 'What went wrong? Give as much detail as you can.' : 'Explain your rating'}<textarea rows={3} className={`${s.input} ${bad(f.rating_reason.trim().length < 30)}`} value={f.rating_reason} onChange={(e) => set('rating_reason', e.target.value)} /></label>
        )}
      </fieldset>

      <fieldset className={s.box}>
        <legend>Staff feedback and event summary</legend>
        <label className={s.full}>Summary in full sentences, at least 4 lines<textarea rows={6} className={`${s.input} ${bad(sumSentences < 4 || f.summary.trim().length < 250)}`} value={f.summary} onChange={(e) => set('summary', e.target.value)} placeholder="How the day went from setup to breakdown: traffic, what drove interest, how consumers reacted, what you would change next time." /></label>
        <p className={sumSentences >= 4 && f.summary.trim().length >= 250 ? s.ok : s.note}>{sumSentences} of 4 sentences · {f.summary.trim().length} of 250 characters</p>
      </fieldset>

      <fieldset className={s.box}>
        <legend>Photos</legend>
        <p className={s.note}>Upload each set below. Minimums are required before you can submit.</p>
        <div className={s.slots}>
          {PHOTO_SLOTS.map((sl) => {
            const list = photos[sl.key] || []
            const met = list.length >= sl.min
            return (
              <div key={sl.key} className={`${s.slot} ${tried && !met ? s.slotBad : ''}`}>
                <div className={s.slotHead}>
                  <strong>{sl.label}</strong>
                  <span className={met && list.length ? s.countOk : s.count}>{sl.min ? `${list.length} of ${sl.min}` : list.length ? `${list.length} added` : 'If applicable'}</span>
                </div>
                <p className={s.hint}>{sl.hint}</p>
                {list.length > 0 && (
                  <div className={s.thumbs}>
                    {list.map((p, i) => (
                      <div key={p.path} className={s.thumb}><img src={p.url} alt={`${sl.label} ${i + 1}`} /><button type="button" onClick={() => removePhoto(sl.key, i)} aria-label="Remove photo">&times;</button></div>
                    ))}
                  </div>
                )}
                <label className={s.upload}>{busy.startsWith(sl.key + ':') ? `Uploading ${busy.split(':')[1]}...` : 'Add photos'}
                  <input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={(e) => { upload(sl.key, e.target.files); e.target.value = '' }} />
                </label>
              </div>
            )
          })}
        </div>
      </fieldset>

      {tried && problems.length > 0 && (
        <div id="report-problems" className={s.problems}>
          <strong>{mode === 'talent' ? 'Still needed before you can submit:' : 'Missing from this report:'}</strong>
          <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          {mode === 'admin' && (f.event_date && f.market_id
            ? <label className={s.force}><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} /> Submit anyway as an admin, with these items missing</label>
            : <p style={{ marginTop: '.4rem' }}>Event date and market are required even for admins.</p>)}
        </div>
      )}
      {state === 'error' && <p className={s.warn}>That didn't save. Check your connection and try again.</p>}
      <div className={s.actions}>
        {onCancel && <button type="button" className="btn btnGhost" onClick={onCancel}>Cancel</button>}
        <button className="btn btnPrimary" disabled={state === 'saving' || !!busy}>{state === 'saving' ? 'Submitting...' : 'Submit report'}</button>
      </div>
    </form>
  )
}

/* Read-only view of a submitted report, old and new formats. */
export function EventReportView({ data }) {
  if (!data) return null
  const byCat = {}
  ;(data.photos || []).forEach((p) => { (byCat[p.category] ||= []).push(p) })
  const legacy = !data.photos && data.photo_urls?.length ? data.photo_urls : null
  const fmt = (n) => (n == null || n === '' ? '—' : Number(n).toLocaleString())
  return (
    <div className={s.view}>
      <dl className={s.facts}>
        {data.market && <><dt>Market</dt><dd>{data.market}</dd></>}
        {data.venue && <><dt>Venue</dt><dd>{data.venue}</dd></>}
        {data.brand && <><dt>Brand</dt><dd>{data.brand}</dd></>}
        {data.client && <><dt>Client</dt><dd>{data.client}</dd></>}
        {data.date && <><dt>Date</dt><dd>{data.date}{data.start_time ? ` · ${data.start_time} to ${data.end_time || ''}` : ''}</dd></>}
      </dl>
      <div className={s.kpis}>
        <div><b>{fmt(data.attendance)}</b><span>Attendance</span></div>
        <div><b>{fmt(data.interactions)}</b><span>Interactions</span></div>
        <div><b>{fmt(data.samples)}</b><span>Samples</span></div>
        <div><b>{data.rating ? `${data.rating} of 5` : '—'}</b><span>Staff rating</span></div>
      </div>
      {data.rating_reason && <p><strong>Rating reason:</strong> {data.rating_reason}</p>}
      {data.feedback && <p><strong>Consumer feedback:</strong> {data.feedback}</p>}
      {data.quotes && <div><strong>Quotes</strong>{data.quotes.split('\n').filter(Boolean).map((q, i) => <blockquote key={i} className={s.quote}>{q}</blockquote>)}</div>}
      {data.issues === true && <p className={s.warn}><strong>Issues reported:</strong> {data.issues_detail}</p>}
      {data.issues === false && <p><strong>Issues:</strong> None reported</p>}
      {data.summary && <p><strong>Event summary:</strong> {data.summary}</p>}
      {PHOTO_SLOTS.filter((sl) => byCat[sl.key]?.length).map((sl) => (
        <div key={sl.key}><h4 className={s.catTitle}>{sl.label}</h4><div className={s.thumbs}>{byCat[sl.key].map((p) => <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" className={s.thumb}><img src={p.url} alt={sl.label} /></a>)}</div></div>
      ))}
      {legacy && <div className={s.thumbs}>{legacy.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className={s.thumb}><img src={u} alt="Event" /></a>)}</div>}
    </div>
  )
}
