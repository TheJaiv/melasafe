import { useEffect, useState } from 'react'
import { DarkSwitch } from './DarkSwitch'
import { CHECK_HREF, PLAN_HREF } from './flow'
import { COPY } from './home/copy'
import { Finale } from './home/Finale'
import { Hero } from './home/Hero'
import { type Lang, savedLang, saveLang } from './home/lang'
import { Story } from './home/Story'
import { Mark } from './Mark'
import './home/landing.css'

const REPO = 'https://github.com/TheJaiv/melasafe'
const HATHRAS = 'https://theprint.in/india/hathras-stampede-judicial-panel-faults-organisers-mismanagement-negligence-by-officials/2535514'

/** Front page: the run behind the headline, what a check gives back, then a whole big run to play through. */
export function Home() {
  const [lang, setLang] = useState<Lang>(savedLang)
  const t = COPY[lang]

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const pick = (to: Lang) => {
    saveLang(to)
    setLang(to)
  }

  return (
    <div className="landing">
      <a className="ld-skip" href="#main">
        {t.skip}
      </a>
      <header className="ld-bar">
        <p className="ld-name">
          <Mark />
          MelaSafe
        </p>
        <nav aria-label={t.navLabel}>
          <a href="/demos">{t.demos}</a>
          <a href="/validation">{t.accuracy}</a>
          <a className="ld-nav-button" href={PLAN_HREF}>
            {t.planner}
          </a>
        </nav>
        <div className="ld-lang" role="group" aria-label={t.languageLabel}>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => pick('en')}>
            EN
          </button>
          <button type="button" lang="hi" aria-pressed={lang === 'hi'} onClick={() => pick('hi')}>
            हिन्दी
          </button>
        </div>
        <DarkSwitch />
      </header>

      <main id="main" tabIndex={-1}>
        <Hero t={t} lang={lang} />
        <Story t={t} />
        <Finale t={t} lang={lang} />

        <section className="ld-section ld-why">
          <h2>{t.whyTitle}</h2>
          <div className="ld-numbers">
            {t.why.map(([figure, label]) => (
              <p key={label}>
                <strong>{figure}</strong>
                <span>{label}</span>
              </p>
            ))}
          </div>
          <p className="ld-lead">
            {t.whyWhere} <a href={HATHRAS}>ThePrint</a>
          </p>
          <div className="ld-cta">
            <a className="ld-primary" href={CHECK_HREF}>
              {t.start} <span aria-hidden="true">→</span>
            </a>
            <a className="ld-quiet" href={PLAN_HREF}>
              {t.openPlanner}
            </a>
          </div>
        </section>
      </main>

      <footer className="ld-foot">
        <p>{t.team}</p>
        <nav>
          <a href={`${REPO}/issues`}>{t.contact}</a>
          <a href={REPO}>{t.source}</a>
          <a href="/validation">{t.accuracy}</a>
          <a href={`${REPO}/blob/main/docs/need-research.md`}>{t.sources}</a>
        </nav>
        <p>{t.credit}</p>
        <p>{t.disclaimer}</p>
      </footer>
    </div>
  )
}
