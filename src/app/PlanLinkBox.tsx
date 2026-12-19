// B24: copy the plan link, or save and open the plan as a file when the link is too long for a QR code.
import { useEffect, useRef, useState } from 'react'
import { copyText } from './copyText'
import { parsePlanFile, planLink, QR_MAX_CHARS, type PlanPayload } from './planLink'
import { isShortLink } from './shortLink'
import { useShortLink } from './useShortLink'

/** The link for this payload, made again whenever the plan changes (compressing is async). It is the long link at once and the short
 * one (C26) a moment later, when the store keeps a copy; if it cannot, the long one stays. */
export function usePlanLink(payload: PlanPayload): string | null {
  const [long, setLink] = useState<string | null>(null)
  const key = JSON.stringify(payload)
  useEffect(() => {
    let live = true
    planLink(location.origin, payload)
      .then((l) => live && setLink(l))
      .catch(() => live && setLink(null))
    return () => {
      live = false
    }
    // The key is the payload's content.
  }, [key])
  return useShortLink(long)
}

export function PlanLinkBox({ link, payload, onOpen }: { link: string | null; payload: PlanPayload; onOpen?: (p: PlanPayload) => void }) {
  const [note, setNote] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const long = !!link && link.length > QR_MAX_CHARS

  async function copy() {
    if (!link) return
    setNote((await copyText(link)) ? 'Plan link copied. Whoever opens it sees this plan and can change the crowd and run it again.' : 'Could not copy the link.')
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${payload.layout.name.replace(/[^\w-]+/g, '-')}.plan.json` })
    a.click()
    URL.revokeObjectURL(url)
  }

  async function open(f: File | undefined) {
    if (!f || !onOpen) return
    const p = parsePlanFile(await f.text())
    if (p) onOpen(p)
    else setNote('That file is not a MelaSafe plan file.')
    if (file.current) file.current.value = ''
  }

  return (
    <>
      <h2>This plan, as a link</h2>
      <div className="pp-grid">
        <button type="button" className="btn" disabled={!link} onClick={copy}>
          Copy plan link
        </button>
        <button type="button" className="btn" onClick={download}>
          Download plan file
        </button>
      </div>
      {onOpen && (
        <button type="button" className="pp-textlink small" onClick={() => file.current?.click()}>
          Open a plan file someone sent you
        </button>
      )}
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => void open(e.target.files?.[0])} />
      <p className="muted small" aria-live="polite">
        {note ||
          (long
            ? 'This plan is too big for a QR code, so the annexure prints the link only; send the plan file as well.'
            : isShortLink(link ?? '')
              ? 'This is a short link: the drawn plan and the crowd (never a photo or map picture) are kept on our server for a year, and only people with the link can open them. The annexure prints it with a QR code.'
              : 'The link holds the drawn plan and the crowd, never a photo or map picture. The annexure prints it with a QR code.')}
      </p>
    </>
  )
}
