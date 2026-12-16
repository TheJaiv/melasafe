// B44: read a volunteer's card aloud with the phone's own voice (window.speechSynthesis), in Hindi or English.
// No server and no cost. The words are the printed card's (printText.ts volunteerCards), in English or, through
// B47's one Hindi switch, in Hindi (hindi.ts), so what is heard is what is printed.
import type { VolunteerCard } from './printText'

export type SpeakLang = 'en' | 'hi'

/** Text for a voice: no arrows, bullets or dashes, "per m²" and "5/m²" in words, single spaces. */
export function speechText(s: string, lang: SpeakLang = 'en'): string {
  const m2 = lang === 'hi' ? 'प्रति वर्ग मीटर' : 'per square metre'
  return s
    .replace(/(\d)\s*\/\s*m²/g, `$1 ${m2}`)
    .replace(/(प्रति |per )?m²/g, m2)
    .replace(/[→←↑↓•·–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const end = (s: string, stop: string) => (/[.।]$/.test(s) ? s : s + stop)

/** What is read for one card, in the card's own words: id, people, place, duty, time, then the stop-entry rule and counts. */
export function cardSpeech(card: VolunteerCard, lang: SpeakLang): string {
  const hi = lang === 'hi'
  const stop = hi ? '।' : '.'
  const parts = hi
    ? [`${card.id}, ${card.people} ${card.people === 1 ? 'व्यक्ति' : 'लोग'}`, `जगह: ${card.place} के पास`, `काम: ${card.duty}`]
    : [`${card.id}, ${card.people} ${card.people === 1 ? 'person' : 'people'}`, `Place: near ${card.place}`, `Duty: ${card.duty}`]
  if (card.window) parts.push(hi ? `समय: ${card.window}` : `Time: ${card.window}`)
  const lines = [...parts.map((p) => end(p, stop))]
  if (card.stop) {
    lines.push(end(card.stop.rule, stop))
    // The printed card leaves a blank after "Counted:" to write in; there is nothing to read there.
    for (const l of card.stop.lines) lines.push(end(l.replace(/\s*(Counted|गिनती):\s*$/, '').replace(/[.।]$/, ''), stop))
  }
  return speechText(lines.join(' '), lang)
}

/** Hindi: a voice whose lang starts with "hi", or none. English: en-IN, else any English. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: SpeakLang): SpeechSynthesisVoice | null {
  const tag = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
  if (lang === 'hi') return voices.find((v) => tag(v).startsWith('hi')) ?? null
  return voices.find((v) => tag(v) === 'en-in') ?? voices.find((v) => tag(v).startsWith('en')) ?? null
}

/** Sentences to speak one at a time: split after ". " or "। ", never inside a number like "1,400" or "5:30". */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.।])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 0)
}

export interface Reader {
  /** Is there a voice for this language on this device? */
  has: (lang: SpeakLang) => boolean
  /** Read one text, stopping whatever was being read. False (and silent) when there is no voice for the language. */
  speak: (text: string, lang: SpeakLang, onDone: () => void) => boolean
  stop: () => void
  /** Voices load late in Chrome: called when they change. Returns the unsubscribe. */
  onVoices: (f: () => void) => () => void
}

/** A reader on the browser's speechSynthesis, or null when the browser has none. */
export function createReader(synth: SpeechSynthesis | undefined = typeof window === 'undefined' ? undefined : window.speechSynthesis): Reader | null {
  if (!synth) return null
  const voice = (lang: SpeakLang) => pickVoice(synth.getVoices(), lang)
  // Chrome drops speech queued straight after cancel() of speech in progress, so a new card waits a moment; a stop() or a newer
  // card in that moment wins.
  let turn = 0
  return {
    has: (lang) => voice(lang) !== null,
    speak(text, lang, onDone) {
      const v = voice(lang)
      if (!v) return false
      const busy = synth.speaking || synth.pending
      synth.cancel()
      const mine = ++turn
      // Chrome stops long utterances part way: one sentence each, queued; done after the last (or the first error).
      const parts = sentences(text)
      let left = parts.length
      let over = false
      const finish = () => {
        if (over) return
        over = true
        onDone()
      }
      const go = () => {
        if (mine !== turn) return
        for (const part of parts) {
          const u = new SpeechSynthesisUtterance(part)
          u.voice = v
          u.lang = v.lang
          u.rate = lang === 'hi' ? 0.9 : 0.95
          u.onend = () => {
            if (--left === 0) finish()
          }
          u.onerror = () => {
            // A reading cut off by a newer one errors late: leave the newer one alone.
            if (mine === turn) synth.cancel()
            finish()
          }
          synth.speak(u)
        }
      }
      if (busy) setTimeout(go, 150)
      else go()
      return true
    },
    stop: () => {
      turn++
      synth.cancel()
    },
    onVoices(f) {
      synth.addEventListener('voiceschanged', f)
      return () => synth.removeEventListener('voiceschanged', f)
    },
  }
}
