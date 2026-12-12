import type { AnnexureText } from './annexureText'
import { othersLabel } from './annexureText'
import './annexure.css'
import type { Language } from '../shared/types'
import { qrPath } from './planQr'

/** The permission annexure page (B22), A4 portrait, printed from the print pack. */
export function AnnexurePage({
  text,
  venue,
  when,
  mockLine,
  language,
  link = null,
}: {
  text: AnnexureText
  venue: string
  when: string
  mockLine: string
  language: Language
  /** The plan link (B24): printed with a QR code when it is short enough. */
  link?: string | null
}) {
  const empty = <p className="ax-fill">{text.toFill}</p>
  const qr = link ? qrPath(link) : null
  return (
    <section className="pp-page ax-page" lang={language}>
      <h1>{text.title}</h1>
      <p className="pp-when">
        {venue}. {when}.
      </p>
      {mockLine && <p className="pp-mock">{mockLine}</p>}
      <p className="ax-intro">{text.intro}</p>
      {link && (
        <div className="ax-link">
          {qr && (
            <svg className="ax-qr" viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code of the plan link" shapeRendering="crispEdges">
              <rect width={qr.size} height={qr.size} fill="#fff" />
              <path d={qr.d} fill="#000" />
            </svg>
          )}
          <p>
            <strong>{language === 'hi' ? 'यह योजना खोलें और दोबारा चलाएँ:' : 'Open this plan and run it again:'}</strong>{' '}
            {qr
              ? language === 'hi'
                ? 'QR कोड स्कैन करें या यह लिंक खोलें।'
                : 'scan the QR code or open this link.'
              : language === 'hi'
                ? 'यह लिंक खोलें, या आयोजक से योजना फ़ाइल माँगें।'
                : 'open this link, or ask the organiser for the plan file.'}
            <span className="ax-url">{link}</span>
          </p>
        </div>
      )}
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
