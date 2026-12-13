import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// One missing bracket in a stylesheet is harmless on the dev server, which loads each file by itself, and in the built site
// swallows every rule after it: dark mode went that way on 13 December (B42).
// Read from disk: Vitest hands back an empty string for an imported stylesheet.
const dir = fileURLToPath(new URL('../src/', import.meta.url))
const sheets = Object.fromEntries(
  (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(dir + f, 'utf8')]),
)

describe('stylesheets', () => {
  it('finds them', () => expect(Object.keys(sheets).length).toBeGreaterThan(10))
  it.each(Object.entries(sheets))('%s closes every bracket it opens', (_, css) => {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'/g, '')
    let depth = 0
    for (const ch of code) {
      if (ch === '{') depth++
      if (ch === '}') depth--
      expect(depth).toBeGreaterThanOrEqual(0)
    }
    expect(depth).toBe(0)
  })
})
