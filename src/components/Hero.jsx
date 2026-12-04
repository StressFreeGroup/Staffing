import s from './Hero.module.css'

const stats = [
  ['Nationwide', 'Talent network'],
  ['75+', 'Brands served'],
  ['25+', 'Years in the field'],
  ['42+', 'Markets covered'],
]

export default function Hero() {
  return (
    <section className={s.hero} id="top">
      <div className={`container ${s.grid}`}>
        <div className={s.copy}>
          <span className={`eyebrow ${s.eyebrowFull}`}>Event Staffing · Experiential Marketing · Sampling · Brand Activations</span>
          <span className={`eyebrow ${s.eyebrowMobile}`}>Event Staffing · Sampling · Brand Activations</span>
          <h1>Brand teams that <span>show up</span> and deliver — in every market.</h1>
          <p className={s.merger}>
            <strong>Alternative Brand Marketing</strong> &amp; <strong>Stateside Staffing</strong> have merged and are now part of <strong>Stress Free Staffing</strong> — bringing 25+ years of expertise into a modern, nationwide staffing powerhouse.
          </p>
          <p>
            From sampling programs and tastings to trade shows, festivals, concerts, corporate events, guerilla marketing,
            retail demos and mobile tours — we build, train and deploy on-site teams that drive brand awareness, customer
            loyalty and revenue growth across all 50 states. Backed by decades running campaigns for Celsius, H&amp;M, MTV,
            Dunkin', Boost Mobile and 75+ other leading brands.
          </p>
          <div className={s.btns}>
            <a href="#contact" className="btn btnPrimary">Request for Proposal</a>
            <a href="#work" className="btn btnGhost">View Case Studies</a>
          </div>
        </div>
        <div className={s.mosaic} aria-hidden="false">
          <figure className={s.big}>
            <img src="/work/celsius-team.webp" width="1800" height="1200" alt="Celsius brand ambassador team at the Arnold Sports Festival — nationwide event staffing by Stress Free Staffing" fetchPriority="high" />
            <figcaption>Celsius · Arnold Sports Festival</figcaption>
          </figure>
          <figure className={s.small}>
            <img src="/work/hm-dome-night.webp" width="1800" height="1350" alt="H&M festival dome brand activation at All Points West — experiential marketing" />
            <figcaption>H&amp;M · All Points West</figcaption>
          </figure>
          <figure className={s.small}>
            <img src="/work/mtvu-crowd.webp" width="1600" height="1200" alt="Festival crowd engagement at mtvU Sunblock — concert and festival staffing" />
            <figcaption>mtvU · Sunblock Festival</figcaption>
          </figure>
        </div>
      </div>
      <div className="container">
        <dl className={s.stats}>
          {stats.map(([n, l]) => (
            <div key={l} className={s.stat}><dt>{n}</dt><dd>{l}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  )
}
