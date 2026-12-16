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
  mapImage = null,
  realMap = false,
  mapAlt = 'Map of the venue with the plan marked',
}: {
  text: AnnexureText
  venue: string
  when: string
  mockLine: string
  language: Language
  /** The plan link (B24): printed with a QR code when it is short enough. */
  link?: string | null
  /** The one-page plan's map picture (B29), printed after the recommendation. */
  mapImage?: string | null
  /** The picture is of the real map, so it carries the map credit. */
  realMap?: boolean
  mapAlt?: string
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
      {text.recommendation?.lines && (
        <div className="ax-rec">
          <h2>{text.recommendation.title}</h2>
          <ul>
            {text.recommendation.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      {/* B29: the plan's map, with the QR code and how to open the plan beside it. */}
      <div className="ax-top">
      {mapImage && (
        <figure className="ax-map">
          <img src={mapImage} alt={mapAlt} />
          {realMap && <figcaption>{language === 'hi' ? 'नक्शे का डेटा' : 'Map data'}: OpenStreetMap contributors, OpenFreeMap.</figcaption>}
        </figure>
      )}
      {link && (
        <div className="ax-link">
          {qr && (
            <svg className="ax-qr" viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code of the plan link" shapeRendering="crispEdges">
              <rect width={qr.size} height={qr.size} fill="#fff" />
              <path d={qr.d} fill="#000" />
            </svg>
          )}
          {/* B29: no raw link on paper (it ran to 1,800 characters); the QR code and the plan file carry it. */}
          <p>
            <strong>{language === 'hi' ? 'यह योजना खोलें और दोबारा चलाएँ:' : 'Open this plan and run it again:'}</strong>{' '}
            {qr
              ? language === 'hi'
                ? 'फ़ोन से QR कोड स्कैन करें, या आयोजक से योजना फ़ाइल माँगें (MelaSafe में "Download plan file")।'
                : 'scan the QR code with a phone, or ask the organiser for the plan file ("Download plan file" in MelaSafe).'
              : language === 'hi'
                ? 'आयोजक से योजना फ़ाइल माँगें (MelaSafe में "Download plan file")।'
                : 'ask the organiser for the plan file ("Download plan file" in MelaSafe).'}
          </p>
        </div>
      )}
      </div>
      <p className="ax-intro">{text.intro}</p>
      {text.sections.map((s) => (
        <div className={`ax-section${s.num === '9' ? ' ax-approve' : ''}`} key={s.num}>
          <h2>
            {s.num}. {s.title}
            {/* B29: a heading MelaSafe leaves to the organiser takes one line. */}
            {s.items.length === 0 && <span className="ax-fill-inline">: {text.toFill}</span>}
          </h2>
          {s.items.map((i) => (
            <div className="ax-item" key={i.num + i.title}>
              {i === text.recommendation ? (
                <>
                  <h3>{i.title}</h3>
                  <p className="ax-fill">{text.recSeeAbove}</p>
                </>
              ) : (
                <>
              <h3>
                {i.num && <span className="ax-num">{i.num}</span>} {i.title}
                {/* B29: a short single answer shares the heading's line. */}
                {i.lines && i.lines.length === 1 && i.lines[0].length <= 40 && <span className="ax-inline">: {i.lines[0]}</span>}
              </h3>
              {i.lines === null ? (
                empty
              ) : i.lines.length === 1 && i.lines[0].length <= 40 ? null : i.lines.length === 0 ? (
                <p className="ax-blank" aria-hidden="true" />
              ) : (
                <ul className={i.lines.length > 5 ? 'ax-cols' : undefined}>
                  {i.lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
                </>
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
        <ul className="ax-small ax-cols">
          {text.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>
      <p className="pp-foot">{text.footer}</p>
    </section>
  )
}
