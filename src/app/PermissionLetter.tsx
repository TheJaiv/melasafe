import { useEffect, useRef } from 'react'
import type { Language } from '../shared/types'
import { OFFICERS, officerTitle, type Applicant, type LetterText } from './permissionLetterText'
import './permissionLetter.css'

/** The organiser's own details for the police letter (C17). Kept in this tab only: never sent, saved or put in the plan link. */
export function LetterForm({
  applicant,
  onChange,
  language,
  disabled,
  onPrint,
}: {
  applicant: Applicant
  onChange: (a: Applicant) => void
  language: Language
  disabled: boolean
  onPrint: () => void
}) {
  // The form opens under the buttons, often below the fold, so it is brought into view.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' }) // braces: newer browsers return a promise, which React would take for a clean-up
  }, [])
  const set = <K extends keyof Applicant>(key: K, value: Applicant[K]) => onChange({ ...applicant, [key]: value })
  const text = (key: Exclude<keyof Applicant, 'officer' | 'loudspeaker'>, label: string, hint = '') => (
    <label>
      {label}
      <input type="text" value={applicant[key]} placeholder={hint} onChange={(e) => set(key, e.target.value)} />
    </label>
  )
  return (
    <div className="pl-form small" ref={box}>
      <p className="muted">
        A draft of the application to the police, filled from this plan. Type what only you know; anything left empty prints as a blank line to
        fill by hand. These details stay in this tab: they are not sent anywhere, not saved, and not put in the plan link.
      </p>
      <label>
        To
        <select value={applicant.officer} onChange={(e) => set('officer', e.target.value as Applicant['officer'])}>
          {OFFICERS.map((o) => (
            <option key={o} value={o}>
              {officerTitle(o, 'en')}
            </option>
          ))}
        </select>
      </label>
      {text('office', 'Police station or office', 'e.g. Pushkar police station, Ajmer')}
      {text('name', 'Your name')}
      {text('organisation', 'Organisation or committee')}
      {text('phone', 'Phone')}
      {text('address', 'Address')}
      <label>
        Loudspeaker
        <select value={applicant.loudspeaker} onChange={(e) => set('loudspeaker', e.target.value as Applicant['loudspeaker'])}>
          <option value="">Not said (blank on the letter)</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>
      {applicant.loudspeaker === 'yes' && text('loudspeakerHours', 'Loudspeaker hours', 'e.g. 7 PM to 9.30 PM')}
      {text('firstAid', 'First aid', 'e.g. first-aid desk by the gate, nurse on duty')}
      {text('fire', 'Fire safety', 'e.g. 6 extinguishers, sand buckets by the kitchen')}
      {text('security', 'Security agency', 'name and licence, or none')}
      <button type="button" className="btn btn-main" disabled={disabled} onClick={onPrint}>
        Print the letter{language === 'hi' ? ' (Hindi)' : ''}
      </button>
    </div>
  )
}

/** The letter, A4 portrait, printed from the print pack (C17). */
export function PermissionLetterPage({ text, language, mockLine }: { text: LetterText; language: Language; mockLine: string }) {
  return (
    <section className="pp-page pl-page" lang={language}>
      {mockLine && <p className="pp-mock">{mockLine}</p>}
      <div className="pl-head">
        <div>
          <p className="pl-label">{text.fromTitle}</p>
          {text.from.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
        <p>{text.date}</p>
      </div>
      <div className="pl-to">
        <p className="pl-label">{text.toTitle}</p>
        {text.to.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
      <p className="pl-subject">{text.subject}</p>
      <p>{text.salutation}</p>
      <p>{text.opening}</p>
      <ol className="pl-blocks">
        {text.blocks.map((b) => (
          <li key={b.title}>
            <strong>{b.title}.</strong>{' '}
            {b.lines.length === 1 ? (
              b.lines[0]
            ) : (
              <ul>
                {b.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className="pl-label">{text.undertakingTitle}</p>
      <p>{text.undertaking}</p>
      <p className="pl-label">{text.enclosuresTitle}</p>
      {text.enclosures.map((e) => (
        <p key={e} className="pl-enclosure">
          {e}
        </p>
      ))}
      <div className="pl-sign">
        <p>{text.closing}</p>
        {text.signature.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
      <p className="pl-footer">{text.footer}</p>
    </section>
  )
}
