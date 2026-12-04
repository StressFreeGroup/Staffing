import { useState, useEffect } from 'react'
import s from './TalentNetwork.module.css'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
const HDR = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }

async function sbFetch(path, extra = {}) {
  const res = await fetch(`${SB_URL}${path}`, { headers: { ...HDR, ...extra } })
  return res
}

export default function TalentNetwork() {
  const [markets, setMarkets] = useState([])
  const [counts, setCounts] = useState({})
  const [total, setTotal] = useState(0)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    let cancelled = false

    async function load() {
      try {
        // Markets
        const mktsRes = await sbFetch('/markets?select=*&order=name')
        const mkts = await mktsRes.json()

        // Talent market counts — paginate to get all rows
        let allTalent = [], from = 0
        while (true) {
          const talentRes = await sbFetch(`/talent?select=market_id&market_id=not.is.null&offset=${from}&limit=1000`)
          const batch = await talentRes.json()
          if (!Array.isArray(batch) || batch.length === 0) break
          allTalent = allTalent.concat(batch)
          if (batch.length < 1000) break
          from += batch.length
        }
        const c = {}
        for (const t of allTalent) c[t.market_id] = (c[t.market_id] || 0) + 1

        // Total count
        const countRes = await sbFetch('/talent?select=id&limit=0', { Prefer: 'count=exact' })
        const tot = parseInt(countRes.headers.get('content-range')?.split('/')[1] || '0', 10)

        if (!cancelled) {
          setMarkets(Array.isArray(mkts) ? mkts : [])
          setCounts(c)
          setTotal(tot)
          setLoaded(true)
        }
      } catch (e) {
        console.error('[TalentNetwork] Load failed:', e)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (!loaded) return null

  const totalStaffed = Object.values(counts).reduce((a, b) => a + b, 0)
  const topMarkets = markets
    .map(m => ({ ...m, count: counts[m.id] || 0 }))
    .filter(m => m.count > 0)
    .sort((a, b) => b.count - a.count)

  return (
    <section className={`section ${s.section}`}>
      <div className="container">
        {/* Stats bar — rounded figures only, no exact internal counts */}
        <div className={`${s.statsBar} visible`}>
          <div className={s.statBox}><strong>{markets.length}+</strong><span>Markets</span></div>
          <div className={s.statBox}><strong>25+</strong><span>Years Experience</span></div>
          <div className={s.statBox}><strong>Nationwide</strong><span>Coverage</span></div>
          <div className={s.statBox}><strong>3</strong><span>Dedicated Portals</span></div>
        </div>

        {/* Market highlights — no specific counts, just presence */}
        {topMarkets.length > 0 && (
          <div className={`${s.marketsSection} visible`}>
            <h3 className={s.marketsTitle}>Nationwide Market Coverage</h3>
            <p className={s.marketsSub}>Talent ready to activate in {markets.length} markets across {new Set(markets.map(m => m.state)).size} states — from major metros to regional venues.</p>
            <div className={s.marketsGrid}>
              {topMarkets.slice(0, 12).map((m) => (
                <div key={m.id} className={s.marketCard}>
                  <div className={s.marketInfo}>
                    <strong>{m.name}</strong>
                    <span>{m.state}</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
              <a href="/portal/#coverage" className="btn btnGhost">View all {markets.length} markets</a>
            </div>
          </div>
        )}

        {/* Dual CTA */}
        <div className={`${s.ctaRow} visible`}>
          <div className={s.ctaCard}>
            <h3>Join our talent network</h3>
            <p>Brand ambassadors, models, bartenders, event staff — register and get matched to campaigns in your market.</p>
            <a href="/portal/#join" className="btn btnPrimary">Join Now</a>
          </div>
          <div className={s.ctaCard}>
            <h3>Need staff for your next event?</h3>
            <p>Tell us your market, dates, and headcount. We'll reply with a custom proposal and matched talent.</p>
            <a href="#contact" className="btn btnPrimary">Request a Quote</a>
          </div>
        </div>
      </div>
    </section>
  )
}
