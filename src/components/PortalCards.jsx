import s from './PortalCards.module.css'

const portals = [
  {
    slug: 'talent-portal',
    href: '/portal/#coverage',
    title: 'Talent Portal',
    desc: 'Where our 20,000+ professionals manage profiles, availability, certifications, shifts, training, and earnings.',
    highlights: ['Profile & skills management', 'Shift assignments & GPS check-in', 'Training materials & brand education', 'Earnings history & documents'],
    color: 'var(--purple, #6c3fa0)',
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    slug: 'client-portal',
    href: '/portal/#client',
    title: 'Client Portal',
    desc: 'Your campaign command center. Submit requests, review staff, approve teams, and track every activation in real time.',
    highlights: ['Submit staffing requests', 'Review & approve talent', 'Real-time shift tracking', 'Invoices & budget tracking'],
    color: '#2d8a4e',
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
        <line x1="8" y1="21" x2="16" y2="21" />
        <line x1="12" y1="17" x2="12" y2="21" />
        <path d="M6 8h.01M9 8h.01" />
        <path d="M6 11h12" />
      </svg>
    ),
  },
  {
    slug: 'reporting-portal',
    href: '/portal/#reports',
    title: 'Reporting Portal',
    desc: 'Quantitative and qualitative reporting that drives smarter campaigns. Real numbers, real photos, real feedback.',
    highlights: ['Impressions & interaction data', 'GPS-verified attendance', 'Photo documentation', 'ROI dashboards & exports'],
    color: '#3a7bd5',
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
        <path d="M2 20h20" />
      </svg>
    ),
  },
]

export default function PortalCards() {
  return (
    <section className={`section ${s.section}`} id="portals">
      <div className="container">
        <div className="sectionHead reveal">
          <span className="eyebrow">Technology</span>
          <h2 className="h2">Purpose-built portals for <em>every stakeholder.</em></h2>
          <p className="lede">Staff, clients, and campaign managers each get their own dedicated portal with the tools and visibility they need.</p>
        </div>
        <div className={s.grid}>
          {portals.map((p) => (
            <a key={p.slug} href={p.href} className={`${s.card} reveal`} style={{ '--card-accent': p.color }}>
              <div className={s.iconWrap}>{p.icon}</div>
              <h3>{p.title}</h3>
              <p>{p.desc}</p>
              <ul>
                {p.highlights.map((h) => (
                  <li key={h}><span className={s.check}>&#10003;</span>{h}</li>
                ))}
              </ul>
              <span className={s.link}>Open portal &#8594;</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
