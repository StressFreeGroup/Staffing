import { useState, useEffect, memo } from 'react'
import { ComposableMap, Geographies, Geography, Marker, Annotation } from 'react-simple-maps'
import s from './CoverageMap.module.css'

const GEO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json'

const tiers = {
  best:    { label: 'Best',    color: '#6c3fa0' },
  better:  { label: 'Better',  color: '#8257b5' },
  good:    { label: 'Good',    color: '#a380cc' },
  limited: { label: 'Limited', color: '#c9b8e0' },
}

const stateTiers = {
  '36':'best','34':'best','09':'best','42':'best','06':'best','12':'best','48':'best','17':'best','13':'best','25':'best',
  '39':'better','26':'better','37':'better','51':'better','24':'better','53':'better','41':'better','08':'better','04':'better',
  '47':'better','27':'better','55':'better','29':'better','18':'better','45':'better',
  '30':'limited','56':'limited','38':'limited','46':'limited','16':'limited','02':'limited',
}

function getTier(fips) { return stateTiers[fips] || 'good' }

const fipsNames = {
  '01':'Alabama','02':'Alaska','04':'Arizona','05':'Arkansas','06':'California','08':'Colorado','09':'Connecticut',
  '10':'Delaware','11':'District of Columbia','12':'Florida','13':'Georgia','15':'Hawaii','16':'Idaho','17':'Illinois',
  '18':'Indiana','19':'Iowa','20':'Kansas','21':'Kentucky','22':'Louisiana','23':'Maine','24':'Maryland','25':'Massachusetts',
  '26':'Michigan','27':'Minnesota','28':'Mississippi','29':'Missouri','30':'Montana','31':'Nebraska','32':'Nevada',
  '33':'New Hampshire','34':'New Jersey','35':'New Mexico','36':'New York','37':'North Carolina','38':'North Dakota',
  '39':'Ohio','40':'Oklahoma','41':'Oregon','42':'Pennsylvania','44':'Rhode Island','45':'South Carolina',
  '46':'South Dakota','47':'Tennessee','48':'Texas','49':'Utah','50':'Vermont','51':'Virginia','53':'Washington',
  '54':'West Virginia','55':'Wisconsin','56':'Wyoming',
}

const MapChart = memo(function MapChart({ hover, setHover, markets, marketCounts }) {
  return (
    <ComposableMap
      projection="geoAlbersUsa"
      projectionConfig={{ scale: 1000 }}
      className={s.map}
    >
      <Geographies geography={GEO_URL}>
        {({ geographies }) =>
          geographies.map((geo) => {
            const fips = geo.id
            const tier = getTier(fips)
            const color = tiers[tier].color
            return (
              <Geography
                key={geo.rsmKey}
                geography={geo}
                fill={color}
                stroke="rgba(255,255,255,0.5)"
                strokeWidth={0.5}
                onMouseEnter={() => setHover(fips)}
                onMouseLeave={() => setHover(null)}
                style={{
                  default: { fill: color, outline: 'none', opacity: 0.88 },
                  hover: { fill: color, outline: 'none', opacity: 1, strokeWidth: 1.5, stroke: '#1a1a2e' },
                  pressed: { fill: color, outline: 'none' },
                }}
              />
            )
          })
        }
      </Geographies>

      {/* Market bubbles sized by talent count */}
      {markets.map((m) => {
        const count = marketCounts[m.id] || 0
        if (!count) return null
        const r = Math.max(4, Math.min(18, Math.sqrt(count) * 1.6))
        return (
          <Marker key={m.id} coordinates={[m.lng, m.lat]}>
            <circle r={r} fill="rgba(108,63,160,0.25)" stroke="rgba(108,63,160,0.5)" strokeWidth={1} />
            <circle r={3} fill="rgba(108,63,160,0.8)" stroke="white" strokeWidth={1} />
          </Marker>
        )
      })}

      <Annotation
        subject={[-117.1611, 32.7157]}
        dx={-30}
        dy={-20}
        connectorProps={{ stroke: '#6c3fa0', strokeWidth: 1 }}
      >
        <text fill="#6c3fa0" fontSize={10} fontWeight="700" fontFamily="var(--body, sans-serif)" textAnchor="end">
          HQ: San Diego
        </text>
      </Annotation>
    </ComposableMap>
  )
})

export default function CoverageMap() {
  const [hover, setHover] = useState(null)
  const [markets, setMarkets] = useState([])
  const [marketCounts, setMarketCounts] = useState({})
  const [stats, setStats] = useState({ total: 0, marketCount: 0 })

  useEffect(() => {
    async function load() {
      try {
        const SB = 'https://jutedzwwfzqksapreqfb.supabase.co/rest/v1'
        const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'
        const hdr = { apikey: KEY, Authorization: `Bearer ${KEY}` }

        // Fetch markets
        const mktsRes = await fetch(`${SB}/markets?select=*&order=name`, { headers: hdr })
        const mkts = await mktsRes.json()
        if (Array.isArray(mkts)) setMarkets(mkts)

        // Fetch talent market_ids for counts
        const talentRes = await fetch(`${SB}/talent?select=market_id&market_id=not.is.null`, { headers: hdr })
        const talent = await talentRes.json()
        if (Array.isArray(talent)) {
          const counts = {}
          for (const t of talent) counts[t.market_id] = (counts[t.market_id] || 0) + 1
          setMarketCounts(counts)
        }

        // Fetch total count
        const countRes = await fetch(`${SB}/talent?select=id&limit=0`, { headers: { ...hdr, Prefer: 'count=exact' } })
        const total = parseInt(countRes.headers.get('content-range')?.split('/')[1] || '0', 10)
        setStats({ total, marketCount: mkts?.length || 0 })
      } catch (e) {
        console.error('[CoverageMap] Data load failed:', e)
      }
    }
    load()
  }, [])

  const hoverName = hover ? fipsNames[hover] : null
  const hoverTier = hover ? tiers[getTier(hover)] : null
  const totalStaffed = Object.values(marketCounts).reduce((a, b) => a + b, 0)

  // Top markets sorted by count
  const topMarkets = markets
    .map(m => ({ ...m, count: marketCounts[m.id] || 0 }))
    .filter(m => m.count > 0)
    .sort((a, b) => b.count - a.count)

  return (
    <section className={`section ${s.section}`} id="coverage">
      <div className="container">
        <div className="sectionHead reveal">
          <span className="eyebrow">Talent Network</span>
          <h2 className="h2">Event talent nationwide, <em>local to every market.</em></h2>
          <p className="lede">Every major U.S. city with a 60-mile talent radius. Search coverage by state, open a market, and browse the people who live there.</p>
        </div>

        {/* Live stats bar */}
        {stats.total > 0 && (
          <div className={`${s.statsBar} reveal`}>
            <div className={s.statBox}><strong>{stats.marketCount}</strong><span>Markets</span></div>
            <div className={s.statBox}><strong>{totalStaffed.toLocaleString()}</strong><span>Staffed Now</span></div>
            <div className={s.statBox}><strong>{stats.total.toLocaleString()}</strong><span>Talent</span></div>
            <div className={s.statBox}><strong>50</strong><span>States + DC</span></div>
          </div>
        )}

        <div className={`${s.mapWrap} reveal`}>
          <MapChart hover={hover} setHover={setHover} markets={markets} marketCounts={marketCounts} />

          {hoverName && (
            <div className={s.tooltip}>
              <strong>{hoverName}</strong> — {hoverTier.label} coverage
            </div>
          )}

          <div className={s.legend}>
            {Object.values(tiers).map((t) => (
              <div key={t.label} className={s.legendItem}>
                <span className={s.legendDot} style={{ background: t.color }} />
                {t.label}
              </div>
            ))}
            <div className={s.legendItem}>
              <span className={s.legendDot} style={{ background: 'rgba(108,63,160,0.3)', borderRadius: '50%' }} />
              Staff Markets
            </div>
          </div>
        </div>

        {/* Top Markets Grid */}
        {topMarkets.length > 0 && (
          <div className={`${s.marketsSection} reveal`}>
            <h3 className={s.marketsTitle}>Top Markets by Talent</h3>
            <div className={s.marketsGrid}>
              {topMarkets.slice(0, 12).map((m, i) => (
                <a key={m.id} href={`/portal/#coverage`} className={s.marketCard}>
                  <span className={s.marketRank}>{i + 1}</span>
                  <div className={s.marketInfo}>
                    <strong>{m.name}</strong>
                    <span>{m.state}</span>
                  </div>
                  <span className={s.marketCount}>{m.count}</span>
                </a>
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
              <a href="/portal/#coverage" className="btn btnGhost">View all {stats.marketCount} markets</a>
            </div>
          </div>
        )}

        <div className={`${s.ctaRow} reveal`}>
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
