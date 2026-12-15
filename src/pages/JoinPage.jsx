import { useState, useEffect } from 'react'
import { ROLE_FILTER } from './TalentProfile'
import s from './JoinPage.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }

const SKILLS = [
  'Brand Ambassador', 'Promotional Model', 'Product Sampling', 'Event Staff',
  'Bartender', 'Server', 'Barista', 'Conventions / Trade Show Staff',
  'Street Team', 'Festival Staff', 'Emcee / Host', 'Demo Specialist',
  'Merchandiser', 'Field Manager', 'Team Lead', 'Photographer',
  'Videographer', 'Setup / Teardown', 'Warehouse', 'Driver',
]

function ChipSelect({ options, selected, onChange, label }) {
  function toggle(opt) {
    onChange(selected.includes(opt) ? selected.filter(x => x !== opt) : [...selected, opt])
  }
  return (
    <div className={s.chipGroup}>
      <label className={s.chipLabel}>{label}</label>
      <div className={s.chips}>
        {options.map(opt => (
          <button key={opt} type="button" className={`${s.chip} ${selected.includes(opt) ? s.chipOn : ''}`} onClick={() => toggle(opt)}>{opt}</button>
        ))}
      </div>
    </div>
  )
}

export default function JoinPage() {
  const [step, setStep] = useState(1)
  const [markets, setMarkets] = useState([])
  const [positions, setPositions] = useState([])
  const [industries, setIndustries] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    location: '', market_id: '',
    height: '', weight: '',
    bio: '',
    languages: [],
    social_instagram: '', social_tiktok: '', social_linkedin: '',
    website: '',
    skills: [],
    positionIds: [],
    industryIds: [],
    experience: '',
    availability: '',
    travel: false,
    has_vehicle: false,
    over_21: false,
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    Promise.all([
      fetch(`${SB_URL}/markets?select=id,name,state&order=name`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/positions?select=*&order=category,name&${ROLE_FILTER}`, { headers: HDR }).then(r => r.json()),
      fetch(`${SB_URL}/industries?select=*&order=name`, { headers: HDR }).then(r => r.json()),
    ]).then(([mkts, pos, ind]) => {
      if (Array.isArray(mkts)) setMarkets(mkts)
      if (Array.isArray(pos)) setPositions(pos)
      if (Array.isArray(ind)) setIndustries(ind)
    }).catch(() => {})
  }, [])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); setErr('') }

  async function handleSubmit(e) {
    e.preventDefault()
    setErr('')

    const req = ['first_name', 'email']
    const miss = req.filter(k => !form[k].trim())
    if (miss.length) { setErr('First name and email are required.'); return }

    setLoading(true)
    try {
      // Check if email already exists
      const check = await fetch(`${SB_URL}/talent?select=id&email=eq.${encodeURIComponent(form.email.trim())}&limit=1`, { headers: HDR })
      const existing = await check.json()
      if (Array.isArray(existing) && existing.length > 0) {
        setErr('This email is already registered. Contact us if you need to update your profile.')
        setLoading(false)
        return
      }

      const payload = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || null,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        location: form.location.trim() || null,
        market_id: form.market_id ? parseInt(form.market_id) : null,
        height: form.height.trim() || null,
        weight: form.weight.trim() || null,
        bio: [
          form.bio.trim(),
          form.experience.trim() ? `Experience: ${form.experience.trim()}` : '',
          form.availability.trim() ? `Availability: ${form.availability.trim()}` : '',
          form.travel ? 'Willing to travel' : '',
          form.has_vehicle ? 'Has personal vehicle' : '',
          form.over_21 ? 'Over 21' : '',
        ].filter(Boolean).join('\n') || null,
        languages: form.languages.length ? form.languages : null,
        social_instagram: form.social_instagram.trim() || null,
        social_tiktok: form.social_tiktok.trim() || null,
        social_linkedin: form.social_linkedin.trim() || null,
        website: form.website.trim() || null,
        certifications: form.skills.length ? form.skills : null,
        source: ['Stress Free Group'],
        source_detail: ['SFS-JOIN'],
        status: 'pending',
        available_travel: form.travel ? true : null,
        has_vehicle: form.has_vehicle ? true : null,
      }

      const res = await fetch(`${SB_URL}/talent`, {
        method: 'POST',
        headers: { ...HDR, Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const txt = await res.text()
        throw new Error(txt)
      }

      const created = await res.json()
      const talentId = Array.isArray(created) && created[0] ? created[0].id : null

      // Write position and industry junction records
      if (talentId) {
        const posWrites = form.positionIds.map(pid =>
          fetch(`${SB_URL}/talent_positions`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: talentId, position_id: pid }) }).catch(() => {})
        )
        const indWrites = form.industryIds.map(iid =>
          fetch(`${SB_URL}/talent_industries`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify({ talent_id: talentId, industry_id: iid }) }).catch(() => {})
        )
        await Promise.all([...posWrites, ...indWrites])
      }

      setSubmitted(true)
    } catch (e) {
      setErr('Something went wrong. Please try again or email Mike@StressFreeGroup.com.')
      console.error('[Join] Submit error:', e)
    }
    setLoading(false)
  }

  if (submitted) {
    return (
      <section className={s.section}>
        <div className="container">
          <div className={s.successPanel}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--purple, #6c3fa0)" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>
            <h2>You're in.</h2>
            <p>Your profile has been submitted to the Stress Free Staffing talent network. We'll review your info and reach out when opportunities match your market and skills.</p>
            <p className={s.muted}>Questions? Email <a href="mailto:Mike@StressFreeGroup.com">Mike@StressFreeGroup.com</a> or call <a href="tel:+16196637262">(619) 663-7262</a>.</p>
            <a href="/" className="btn btnPrimary">Back to Home</a>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className={s.section}>
      <div className="container">
        <div className={s.header}>
          <h1>Join Our Talent Network</h1>
          <p>Brand ambassadors, models, bartenders, event staff, festival crews, production teams — register and get matched to paid campaigns in your market.</p>
        </div>

        <div className={s.layout}>
          <div className={s.formSide}>
            {/* Step indicators */}
            <div className={s.steps}>
              <button className={`${s.stepDot} ${step >= 1 ? s.stepActive : ''}`} onClick={() => setStep(1)}>1. Basics</button>
              <button className={`${s.stepDot} ${step >= 2 ? s.stepActive : ''}`} onClick={() => step >= 2 && setStep(2)}>2. Skills</button>
              <button className={`${s.stepDot} ${step >= 3 ? s.stepActive : ''}`} onClick={() => step >= 3 && setStep(3)}>3. Details</button>
            </div>

            {err && <div className={s.errMsg}>{err}</div>}

            <form onSubmit={handleSubmit}>
              {step === 1 && (
                <div className={s.stepContent}>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label>First Name *</label>
                      <input className={s.input} value={form.first_name} onChange={e => set('first_name', e.target.value)} placeholder="First name" />
                    </div>
                    <div className={s.field}>
                      <label>Last Name</label>
                      <input className={s.input} value={form.last_name} onChange={e => set('last_name', e.target.value)} placeholder="Last name" />
                    </div>
                  </div>
                  <div className={s.field}>
                    <label>Email *</label>
                    <input className={s.input} type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@email.com" />
                  </div>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label>Phone</label>
                      <input className={s.input} type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="(555) 555-5555" />
                    </div>
                    <div className={s.field}>
                      <label>City / State</label>
                      <input className={s.input} value={form.location} onChange={e => set('location', e.target.value)} placeholder="San Diego, CA" />
                    </div>
                  </div>
                  <div className={s.field}>
                    <label>Nearest Market</label>
                    <select className={s.input} value={form.market_id} onChange={e => set('market_id', e.target.value)}>
                      <option value="">Select a market</option>
                      {markets.map(m => <option key={m.id} value={m.id}>{m.name}{m.state ? `, ${m.state}` : ''}</option>)}
                    </select>
                  </div>
                  <div className={s.navRow}>
                    <span />
                    <button type="button" className="btn btnPrimary" onClick={() => { if (!form.first_name.trim() || !form.email.trim()) { setErr('First name and email are required.'); return }; setStep(2) }}>Next: Skills</button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className={s.stepContent}>
                  <ChipSelect label="Skills and experience (select all that apply)" options={SKILLS} selected={form.skills} onChange={v => set('skills', v)} />

                  {/* DB-driven positions grouped by category */}
                  {positions.length > 0 && (() => {
                    const byCategory = {}
                    positions.forEach(p => { if (!byCategory[p.category]) byCategory[p.category] = []; byCategory[p.category].push(p) })
                    return (
                      <div className={s.chipGroup}>
                        <label className={s.chipLabel}>Positions / Roles you can fill</label>
                        {Object.entries(byCategory).map(([cat, poses]) => (
                          <div key={cat} style={{ marginBottom: '.5rem' }}>
                            <span className={s.catLabel}>{cat}</span>
                            <div className={s.chips}>
                              {poses.map(p => (
                                <button key={p.id} type="button" className={`${s.chip} ${form.positionIds.includes(p.id) ? s.chipOn : ''}`}
                                  onClick={() => set('positionIds', form.positionIds.includes(p.id) ? form.positionIds.filter(x => x !== p.id) : [...form.positionIds, p.id])}>{p.name}</button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  })()}

                  {/* DB-driven industries */}
                  {industries.length > 0 && (
                    <div className={s.chipGroup}>
                      <label className={s.chipLabel}>Industry experience (select all that apply)</label>
                      <div className={s.chips}>
                        {industries.map(i => (
                          <button key={i.id} type="button" className={`${s.chip} ${form.industryIds.includes(i.id) ? s.chipOn : ''}`}
                            onClick={() => set('industryIds', form.industryIds.includes(i.id) ? form.industryIds.filter(x => x !== i.id) : [...form.industryIds, i.id])}>{i.name}</button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className={s.field}>
                    <label>Languages spoken</label>
                    <input className={s.input} value={form.languages.join(', ')} onChange={e => set('languages', e.target.value.split(',').map(x => x.trim()).filter(Boolean))} placeholder="English, Spanish" />
                  </div>

                  <div className={s.checkRow}>
                    <label className={s.checkLabel}><input type="checkbox" checked={form.over_21} onChange={e => set('over_21', e.target.checked)} /> I am 21 or older</label>
                    <label className={s.checkLabel}><input type="checkbox" checked={form.has_vehicle} onChange={e => set('has_vehicle', e.target.checked)} /> I have a personal vehicle</label>
                    <label className={s.checkLabel}><input type="checkbox" checked={form.travel} onChange={e => set('travel', e.target.checked)} /> Willing to travel for events</label>
                  </div>

                  <div className={s.navRow}>
                    <button type="button" className="btn btnGhost" onClick={() => setStep(1)}>Back</button>
                    <button type="button" className="btn btnPrimary" onClick={() => setStep(3)}>Next: Details</button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className={s.stepContent}>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label>Height</label>
                      <input className={s.input} value={form.height} onChange={e => set('height', e.target.value)} placeholder={`5'10"`} />
                    </div>
                    <div className={s.field}>
                      <label>Weight</label>
                      <input className={s.input} value={form.weight} onChange={e => set('weight', e.target.value)} placeholder="165 lbs" />
                    </div>
                  </div>

                  <div className={s.field}>
                    <label>About you / experience</label>
                    <textarea className={s.input} value={form.bio} onChange={e => set('bio', e.target.value)} placeholder="Tell us about your experience with events, promotions, hospitality, or relevant work." rows={3} />
                  </div>

                  <div className={s.field}>
                    <label>Availability</label>
                    <input className={s.input} value={form.availability} onChange={e => set('availability', e.target.value)} placeholder="Weekends, full-time, specific dates..." />
                  </div>

                  <div className={s.row}>
                    <div className={s.field}>
                      <label>Instagram</label>
                      <input className={s.input} value={form.social_instagram} onChange={e => set('social_instagram', e.target.value)} placeholder="@handle" />
                    </div>
                    <div className={s.field}>
                      <label>TikTok</label>
                      <input className={s.input} value={form.social_tiktok} onChange={e => set('social_tiktok', e.target.value)} placeholder="@handle" />
                    </div>
                  </div>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label>LinkedIn</label>
                      <input className={s.input} value={form.social_linkedin} onChange={e => set('social_linkedin', e.target.value)} placeholder="linkedin.com/in/..." />
                    </div>
                    <div className={s.field}>
                      <label>Website / Portfolio</label>
                      <input className={s.input} value={form.website} onChange={e => set('website', e.target.value)} placeholder="yoursite.com" />
                    </div>
                  </div>

                  <div className={s.navRow}>
                    <button type="button" className="btn btnGhost" onClick={() => setStep(2)}>Back</button>
                    <button type="submit" className="btn btnPrimary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Application'}</button>
                  </div>
                </div>
              )}
            </form>
          </div>

          <aside className={s.infoSide}>
            <div className={s.infoCard}>
              <h3>Why join?</h3>
              <ul>
                <li>Get matched to paid campaigns in your market</li>
                <li>Work with brands like Celsius, H&M, Dunkin', Boost Mobile, and more</li>
                <li>Flexible scheduling — pick the shifts that work for you</li>
                <li>Build your portfolio with real brand experience</li>
                <li>GPS check-in, shift tracking, and transparent pay</li>
              </ul>
            </div>
            <div className={s.infoCard}>
              <h3>What we look for</h3>
              <ul>
                <li>Outgoing personality and professional appearance</li>
                <li>Reliable, punctual, and self-directed</li>
                <li>Comfortable engaging consumers and representing brands</li>
                <li>Experience in events, hospitality, retail, or promotions is a plus</li>
                <li>21+ for alcohol-related activations</li>
              </ul>
            </div>
            <div className={s.infoCard}>
              <h3>How it works</h3>
              <ol>
                <li>Submit your profile here</li>
                <li>We review and match you to your market</li>
                <li>When a campaign opens in your area, you get notified</li>
                <li>Accept the shift, check in with GPS, get paid</li>
              </ol>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
