import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VolunteerCard } from './printText'
import { dutyInHindi } from './hindi'
import { cardSpeech, createReader, pickVoice, sentences, speechText } from './speak'

const gateCard: VolunteerCard = {
  id: 'V1',
  people: 8,
  place: 'the main steps (north)',
  duty: 'Keep the gate clear; stop entry if people stand still inside (about 251 people a minute at the peak; one person per 30 a minute is our rule of thumb)',
  stop: {
    rule: 'Stop entry: count people going in. If more than this have gone in by the time shown, close for 5 minutes and send word to the main post.',
    lines: ['By 5:30 AM: 200. Counted:', 'By 6:00 AM: 1,400. Counted:'],
  },
  window: '5:49 AM to 7:30 AM',
}

describe('duties in Hindi (B44)', () => {
  it('translates each duty the planner writes, with its numbers', () => {
    expect(dutyInHindi(gateCard.duty)).toBe(
      'द्वार खाली रखें; अगर अंदर लोग रुक जाएँ तो प्रवेश रोकें (सबसे व्यस्त समय में लगभग 251 लोग प्रति मिनट; हर 30 लोग प्रति मिनट पर एक व्यक्ति, यह हमारा अनुमान है)',
    )
    expect(dutyInHindi('Direct cars; when full, close it and send cars to Parking B')).toBe('गाड़ियों को रास्ता दिखाएँ; भर जाने पर इसे बंद करें और गाड़ियों को Parking B भेजें')
    expect(dutyInHindi('Direct cars; when full, close it and turn cars away politely (about 12 cars a minute at the peak; one person per 8 a minute is our rule of thumb)')).toBe(
      'गाड़ियों को रास्ता दिखाएँ; भर जाने पर इसे बंद करें और गाड़ियों को विनम्रता से लौटा दें (सबसे व्यस्त समय में लगभग 12 गाड़ियाँ प्रति मिनट; हर 8 गाड़ियाँ प्रति मिनट पर एक व्यक्ति, यह हमारा अनुमान है)',
    )
    expect(dutyInHindi('Stop cars while people cross')).toBe('जब लोग सड़क पार करें, तब गाड़ियाँ रोकें')
    expect(dutyInHindi('Keep people moving; if it gets packed, tell the gate to pause entry')).toBe('लोगों को चलते रहने दें; भीड़ ठसाठस हो जाए तो द्वार पर प्रवेश रुकवाएँ')
  })

  it('translates merged posts sentence by sentence, and leaves an unknown sentence as it is', () => {
    expect(dutyInHindi('Stop cars while people cross. Keep people moving; if it gets packed, tell the gate to pause entry')).toBe(
      'जब लोग सड़क पार करें, तब गाड़ियाँ रोकें। लोगों को चलते रहने दें; भीड़ ठसाठस हो जाए तो द्वार पर प्रवेश रुकवाएँ',
    )
    expect(dutyInHindi('Hand out water at the shed')).toBe('Hand out water at the shed')
  })
})

describe('what is read aloud (B44)', () => {
  it('reads the English card: place, duty, time and the stop-entry counts, without the blanks to write in', () => {
    expect(cardSpeech(gateCard, 'en')).toBe(
      'V1, 8 people. Place: near the main steps (north). Duty: ' +
        gateCard.duty +
        '. Time: 5:49 AM to 7:30 AM. Stop entry: count people going in. If more than this have gone in by the time shown, close for 5 minutes and send word to the main post. By 5:30 AM: 200. By 6:00 AM: 1,400.',
    )
  })

  it('reads the Hindi card as printed (B47 makes it): place, duty, time and counts', () => {
    const hiCard: VolunteerCard = {
      id: 'V1',
      people: 1,
      place: 'Main steps (north)',
      duty: dutyInHindi(gateCard.duty),
      stop: { rule: 'प्रवेश रोकें: अंदर जाने वालों को गिनें।', lines: ['5:30 AM तक: 200। गिनती:'] },
      window: '5:49 AM से 7:30 AM तक',
    }
    expect(cardSpeech(hiCard, 'hi')).toBe(
      'V1, 1 व्यक्ति। जगह: Main steps (north) के पास। काम: ' +
        dutyInHindi(gateCard.duty) +
        '। समय: 5:49 AM से 7:30 AM तक। प्रवेश रोकें: अंदर जाने वालों को गिनें। 5:30 AM तक: 200।',
    )
  })

  it('reads a card with no time and no stop rule', () => {
    const plain: VolunteerCard = { id: 'V3', people: 2, place: 'Parking A', duty: 'Stop cars while people cross', window: '' }
    expect(cardSpeech(plain, 'en')).toBe('V3, 2 people. Place: near Parking A. Duty: Stop cars while people cross.')
  })

  it('drops arrows and other marks a voice would read out', () => {
    expect(speechText('Go → Gate 2 ↑ now • quickly')).toBe('Go Gate 2 now quickly')
  })

  it('says m² in words and splits into sentences without breaking numbers', () => {
    expect(speechText('crush risk at 5/m² and 0.7 people per m²')).toBe('crush risk at 5 per square metre and 0.7 people per square metre')
    expect(speechText('5 लोग प्रति m²', 'hi')).toBe('5 लोग प्रति वर्ग मीटर')
    expect(sentences('V1, 8 people. By 5:30 AM: 1,400. Done.')).toEqual(['V1, 8 people.', 'By 5:30 AM: 1,400.', 'Done.'])
    expect(sentences('V1, 1 व्यक्ति। जगह: Gate के पास।')).toEqual(['V1, 1 व्यक्ति।', 'जगह: Gate के पास।'])
  })
})

const voice = (lang: string, name = lang) => ({ lang, name }) as SpeechSynthesisVoice

describe('picking a voice (B44)', () => {
  it('takes a Hindi voice for Hindi, and nothing else', () => {
    expect(pickVoice([voice('en-US'), voice('hi-IN', 'Google हिन्दी')], 'hi')?.name).toBe('Google हिन्दी')
    expect(pickVoice([voice('en-IN'), voice('en-US')], 'hi')).toBeNull()
  })

  it('prefers Indian English, then any English', () => {
    expect(pickVoice([voice('en-US'), voice('en-IN')], 'en')?.lang).toBe('en-IN')
    expect(pickVoice([voice('fr-FR'), voice('en_GB')], 'en')?.lang).toBe('en_GB')
    expect(pickVoice([voice('fr-FR')], 'en')).toBeNull()
  })
})

class FakeUtterance {
  text: string
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  rate = 1
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

function fakeSynth(voices: SpeechSynthesisVoice[]) {
  const listeners: (() => void)[] = []
  return {
    spoken: [] as FakeUtterance[],
    voices,
    getVoices() {
      return this.voices
    },
    speak(u: FakeUtterance) {
      this.spoken.push(u)
    },
    cancel: vi.fn(),
    addEventListener: (_: string, f: () => void) => listeners.push(f),
    removeEventListener: vi.fn(),
    fireVoices() {
      listeners.forEach((f) => f())
    },
  }
}

describe('the reader (B44)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is missing when the browser has no speechSynthesis', () => {
    expect(createReader(undefined)).toBeNull()
  })

  it('reads with the chosen voice, stops the card before, and reports the end', () => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    const synth = fakeSynth([voice('en-US'), voice('hi-IN')])
    const reader = createReader(synth as unknown as SpeechSynthesis)!
    const done = vi.fn()
    expect(reader.speak('नमस्ते', 'hi', done)).toBe(true)
    const u = synth.spoken[0]
    expect(u.lang).toBe('hi-IN')
    expect(u.voice?.lang).toBe('hi-IN')
    expect(synth.cancel).toHaveBeenCalled()
    u.onend?.()
    expect(done).toHaveBeenCalled()
  })

  it('never reads Hindi with an English voice', () => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    const synth = fakeSynth([voice('en-US')])
    const reader = createReader(synth as unknown as SpeechSynthesis)!
    expect(reader.has('hi')).toBe(false)
    expect(reader.speak('नमस्ते', 'hi', () => {})).toBe(false)
    expect(synth.spoken).toHaveLength(0)
  })

  it('switching cards or language mid-reading: the new one starts after a pause (Chrome drops it otherwise), unless stopped', () => {
    vi.useFakeTimers()
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    const synth = { ...fakeSynth([voice('en-IN'), voice('hi-IN')]), speaking: false }
    const reader = createReader(synth as unknown as SpeechSynthesis)!
    reader.speak('One.', 'en', () => {})
    expect(synth.spoken).toHaveLength(1)
    synth.speaking = true
    reader.speak('दो।', 'hi', () => {})
    expect(synth.spoken).toHaveLength(1)
    // the cut-off English sentence errors late: it must not cancel the Hindi one
    const cancels = synth.cancel.mock.calls.length
    synth.spoken[0].onerror?.()
    expect(synth.cancel.mock.calls.length).toBe(cancels)
    vi.advanceTimersByTime(200)
    expect(synth.spoken.map((u) => u.lang)).toEqual(['en-IN', 'hi-IN'])
    reader.speak('Three.', 'en', () => {})
    reader.stop()
    vi.advanceTimersByTime(200)
    expect(synth.spoken).toHaveLength(2)
    vi.useRealTimers()
  })

  it('finds voices that load late', () => {
    const synth = fakeSynth([])
    const reader = createReader(synth as unknown as SpeechSynthesis)!
    const changed = vi.fn()
    reader.onVoices(changed)
    expect(reader.has('hi')).toBe(false)
    synth.voices = [voice('hi-IN')]
    synth.fireVoices()
    expect(changed).toHaveBeenCalled()
    expect(reader.has('hi')).toBe(true)
  })
})
