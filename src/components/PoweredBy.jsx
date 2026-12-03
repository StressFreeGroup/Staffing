import s from './PoweredBy.module.css'

export default function PoweredBy() {
  return (
    <a href="https://www.stressfreegroup.com" target="_blank" rel="noreferrer" className={s.bar}>
      <div className={s.inner}>
        <img src="/brand/abm-emblem.png" alt="Stress Free Group" width="22" height="22" className={s.emblem} />
        <span className={s.text}>
          Formerly <strong>Alternative Brand Marketing</strong> &amp; <strong>Stateside Staffing</strong>
          <span className={s.divider}>|</span>
          <span className={s.since}>25+ years of expertise, now Stress Free Staffing</span>
        </span>
      </div>
    </a>
  )
}
