import Icon from './Icon'
import s from './About.module.css'

const points = [
  { icon: 'users', t: 'Dedicated contacts', d: 'A primary and secondary point of contact on every campaign. One line of communication, no inter-office confusion.' },
  { icon: 'chart', t: 'Reporting you can use', d: 'GPS clock-in/out, photo check-ins, live scheduling and post-event recaps with numbers, photos and consumer feedback.' },
  { icon: 'tag', t: 'Competitive pricing', d: 'A lean core team and low overhead mean sharper rates — without cutting corners on talent or training.' },
  { icon: 'shield', t: 'Fully compliant', d: 'Insurance, permits, licenses, certificates and union requirements handled before your team ever clocks in.' },
]

export default function About() {
  return (
    <section className={`section ${s.section}`} id="about">
      <div className={`container ${s.grid}`}>
        <div className={`${s.photo} reveal`}>
          <img src="/work/remy-team.webp" width="1400" height="933" alt="Event hosts at a Rémy Martin VIP nightlife activation — spirits promotion staffing" loading="lazy" />
          <img className={s.inset} src="/work/aqua-lineup.webp" width="1400" height="788" alt="AQUAhydrate sampling team at a food and beverage brand activation" loading="lazy" />
        </div>
        <div className="reveal">
          <span className="eyebrow">Why Stress Free</span>
          <h2 className="h2">Twenty-five years of field experience, <em>none of the stress.</em></h2>
          <p className="lede">
            Stress Free Staffing &amp; Events is the staffing and experiential marketing division of{' '}
            <a className={s.link} href="https://www.stressfreegroup.com" target="_blank" rel="noreferrer">Stress Free Group LLC</a>.
            Built on the combined legacy of <strong>Alternative Brand Marketing</strong> and <strong>Stateside Staffing</strong>,
            it carries 25+ years of hands-on campaign expertise — from street teams and guerilla marketing in New York
            to nationwide sampling programs, festival activations, trade shows, conventions, concerts, campouts, corporate
            events, retail demos, tastings, on and off premise promotions, nightlife, spirits, food &amp; beverage, technology
            demonstrations, education and training programs.
          </p>
          <p className="lede">
            Founder Michael Katz built this playbook running campaigns for agencies like Red Peg, Revolution and Massive Media —
            hundreds of activations helping brands build awareness, drive customer loyalty, increase sales and revenue growth,
            and gain exposure in markets across the country. Now, that entire operation is united under one brand, purpose-built
            for the modern era of experiential marketing.
          </p>
          <div className={s.points}>
            {points.map((p) => (
              <div key={p.t} className={s.point}>
                <span className={s.icon}><Icon name={p.icon} /></span>
                <div><h3>{p.t}</h3><p>{p.d}</p></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
