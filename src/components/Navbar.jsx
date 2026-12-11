import { useState, useEffect } from 'react'
import s from './Navbar.module.css'

const links = [['About', 'about'], ['Services', 'services'], ['Case Studies', 'work']]

export default function Navbar({ home = true }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24)
    fn()
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])


  return (
    <header className={`${s.nav} ${scrolled ? s.scrolled : ''}`}>
      <div className={`container ${s.inner}`}>
        {/* Log in and register, side by side — top left */}
        <div className={s.authBtns}>
          <a href="/portal#login" className={s.portalBtn}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>
            Log In
          </a>
          <a href="/join" className={`${s.portalBtn} ${s.registerBtn}`}>Register</a>
        </div>

        <a href={home ? '#top' : '/'} className={s.logo} aria-label="Stress Free Staffing — home">
          <img src="/brand/logo-full.webp" alt="Stress Free Staffing Nationwide" width="600" height="300" />
        </a>
        <nav aria-label="Primary">
          <ul id="nav-menu" className={`${s.links} ${open ? s.open : ''}`}>
            {links.map(([label, id]) => (
              <li key={id}><a href={home ? `#${id}` : `/#${id}`} onClick={() => setOpen(false)}>{label}</a></li>
            ))}
            <li><a href="#contact" className={`btn btnPrimary ${s.cta}`} onClick={() => setOpen(false)}>Request for Proposal</a></li>
          </ul>
        </nav>
        <button className={`${s.burger} ${open ? s.x : ''}`} onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open} aria-controls="nav-menu">
          <span /><span /><span />
        </button>
      </div>
    </header>
  )
}
