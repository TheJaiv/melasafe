// Which page a URL opens (B18): the front page at /, the tool at /plan, plus /demos, /status and /validation (B19).

export type Page = 'home' | 'plan' | 'check' | 'demos' | 'status' | 'validation' | 'go'

export const PLAN_HREF = '/plan'
/** "Create My Event" on the front page (B33): the simple check. */
export const CHECK_HREF = '/check'
/** "See an example plan": the Pushkar demo, run as soon as it opens. */
export const EXAMPLE_HREF = '/plan?demo=pushkar'

export function route(pathname: string, search: string): Page {
  const path = pathname.replace(/\/+$/, '')
  if (path === '/status') return 'status'
  if (path === '/demos') return 'demos'
  if (path === '/validation') return 'validation'
  if (path === '/plan') return 'plan'
  if (path === '/check') return 'check' // the simple check (B26)
  if (path === '/go') return 'go' // the visitor page (D09)
  // Links made before B18 open demos at /?demo=<id>.
  if (path === '' && new URLSearchParams(search).has('demo')) return 'plan'
  return 'home'
}
