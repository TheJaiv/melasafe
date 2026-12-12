import type { AnnexureText } from './annexureText'
import { othersLabel } from './annexureText'
import './annexure.css'
import type { Language } from '../shared/types'

/** The permission annexure page (B22), A4 portrait, printed from the print pack. */
export function AnnexurePage({ text, venue, when, mockLine, language }: { text: AnnexureText; venue: string; when: string; mockLine: string; language: Language }) {
  const empty = <p className="ax-fill">{text.toFill}</p>
  return (
    <section className="pp-page ax-page" lang={language}>
      <h1>{text.title}</h1>
      <p className="pp-when">
        {venue}. {when}.
      </p>
      {mockLine && <p className="pp-mock">{mockLine}</p>}
      <p className="ax-intro">{text.intro}</p>
      {text.sections.map((s) => (
        <div className="ax-section" key={s.num}>
          <h2>
            {s.num}. {s.title}
          </h2>
          {s.items.length === 0 && empty}
          {s.items.map((i) => (
            <div className="ax-item" key={i.num + i.title}>
              <h3>
                {i.num && <span className="ax-num">{i.num}</span>} {i.title}
              </h3>
              {i.lines === null ? (
                empty
              ) : i.lines.length === 0 ? (
                <p className="ax-blank" aria-hidden="true" />
              ) : (
                <ul>
                  {i.lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {s.rest && (
            <p className="ax-rest">
              {othersLabel(language)} ({s.rest}): <em>{text.toFill}</em>
            </p>
          )}
        </div>
      ))}
      <div className="ax-section">
        <h2>{text.assumptionsTitle}</h2>
        <ul className="ax-small">
          {text.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>
      <p className="pp-foot">{text.footer}</p>
    </section>
  )
}
