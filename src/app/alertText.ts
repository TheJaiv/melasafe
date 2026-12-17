// B53: the words of a crowd alert, in English or Hindi, from its card (A44). Used by the On the day page and by the visitor page and
// sending page (D10), so it must not load the simulator: types only from src/sim.
import type { AlertCard } from '../sim/alerts'
import { clockAt } from './scenario'
import type { VisitorPayload } from './visitorLink'
import type { VisitorLang } from './visitorText'

export type AlertGroup = 'notLeft' | 'onTheWay' | 'here'
export const ALERT_GROUPS: AlertGroup[] = ['notLeft', 'onTheWay', 'here']

/** `head` says where; the other three say what each group does. */
export type AlertWords = Record<'head' | AlertGroup, string>

export const GROUP_LABELS: Record<VisitorLang, Record<AlertGroup, string>> = {
  en: { notLeft: 'Not left yet', onTheWay: 'On the way', here: 'At the place' },
  hi: { notLeft: 'अभी निकले नहीं', onTheWay: 'रास्ते में', here: 'वहाँ पहुँचे हुए' },
}

export function alertWords(card: AlertCard, start: string, lang: VisitorLang): AlertWords {
  const hi = lang === 'hi'
  const named = (name: string, en: string, inHindi: string) => name.trim() || (hi ? inHindi : en)
  const waitAt = named(card.hold ?? '', 'the place where you arrive', 'जहाँ आप पहुँचते हैं')

  if (card.id === 'full') {
    const place = named(card.name, 'The place', 'स्थान')
    return {
      head: hi ? `${place} भर गया है।` : `${place} is full.`,
      notLeft: hi ? 'कृपया अभी न आएँ।' : 'Please do not come now.',
      onTheWay: hi ? `${waitAt} पर रुकें।` : `Wait at ${waitAt}.`,
      here: hi ? 'जहाँ स्वयंसेवक कहें, वहीं रुकें।' : 'Stay where the volunteers ask you to.',
    }
  }

  const gate = named(card.name, 'the gate', 'द्वार')
  const after = card.comeAfterMin === undefined ? undefined : clockAt(start, card.comeAfterMin)
  // A diversion the simulator found unsafe is never given to visitors.
  const onTheWay =
    card.check === 'newCrush'
      ? hi
        ? 'स्वयंसेवकों के बताए रास्ते पर चलें।'
        : 'Follow the volunteers.'
      : card.use !== undefined
        ? hi
          ? `${named(card.use, 'another way in', 'दूसरे रास्ते')} से अंदर जाएँ।`
          : `Go in by ${named(card.use, 'another way in', 'दूसरे रास्ते')}.`
        : hi
          ? `${waitAt} पर रुकें। स्वयंसेवक लोगों को टोलियों में अंदर भेजेंगे।`
          : `Wait at ${waitAt}; volunteers will let people in in groups.`
  const leave = card.leave === undefined ? undefined : named(card.leave, 'another way out', 'दूसरे रास्ते')
  return {
    head: hi ? `${gate} पर बहुत भीड़ है।` : `Crowd at ${gate}.`,
    notLeft: after
      ? hi
        ? `कृपया ${after} के बाद आएँ।`
        : `Please come after ${after}.`
      : hi
        ? 'अभी घर से न निकलें। भीड़ छँटने के संदेश का इंतज़ार करें।'
        : 'Do not set out now. Wait for the all clear.',
    onTheWay,
    here:
      leave === undefined
        ? hi
          ? 'धक्का न दें। जहाँ हैं वहीं रहें, स्वयंसेवक आपको बाहर निकालेंगे।'
          : 'Do not push. Stay where you are; volunteers will guide you out.'
        : hi
          ? `धक्का न दें। ${leave} से बाहर निकलें।`
          : `Do not push. Leave by ${leave}.`,
  }
}

/** For the organiser: what the simulator said of the advice. '' for the "full" alert, which advises no diversion. */
export function checkLine(card: AlertCard, lang: VisitorLang): string {
  if (card.id === 'full') return ''
  const hi = lang === 'hi'
  if (card.check === 'notChecked' || !card.crush) return hi ? 'सिमुलेटर में जाँचा नहीं गया।' : 'Not checked in the simulator.'
  const [before, after] = card.crush.map((m) => Math.round(m))
  if (card.check === 'newCrush') {
    const at = card.newAt?.trim() || (hi ? 'दूसरी जगह' : 'another place')
    return hi
      ? `जाँच: इस रास्ते से ${at} पर भीड़ बढ़ती है, इसलिए संदेश में स्वयंसेवकों के पीछे चलने को कहा गया है।`
      : `Checked: this would pack ${at}, so the alert says to follow the volunteers instead.`
  }
  if (card.check === 'noGain')
    return hi
      ? `जाँच: नई भीड़ नहीं बनती, पर ख़तरे का समय कम नहीं होता (${before} से ${after} मिनट, अनुमान)।`
      : `Checked: no new crush, but it does not cut the time at crush risk (${before} to ${after} min, estimate).`
  if (before === 0 && after === 0) return hi ? 'जाँच: दोनों तरह से कुचलने का ख़तरा नहीं।' : 'Checked: no crush risk with or without it.'
  return hi ? `जाँच: ख़तरे का समय ${before} से घटकर ${after} मिनट (अनुमान)।` : `Checked: cuts time at crush risk from ${before} to ${after} min (estimate).`
}

export const allClearText = (lang: VisitorLang): string => (lang === 'hi' ? 'अब सब ठीक है। पहले वाला संदेश समाप्त।' : 'All clear. The earlier alert is over.')

/** For an alert id the page's link does not know (the plan changed after the link was made). */
export const unknownAlertText = (lang: VisitorLang): string =>
  lang === 'hi' ? 'आयोजक के अनुसार भीड़ है। स्वयंसेवकों की बात मानें।' : 'The organiser reports a crowd. Follow the volunteers.'

/** "6:10 AM" on this device's clock; `sentAt` is the server's time in milliseconds. */
export function sentTime(sentAt: number): string {
  const d = new Date(sentAt)
  return clockAt('00:00', d.getHours() * 60 + d.getMinutes())
}

/** The WhatsApp text the organiser sends: the whole alert, and the link to the visitor page. The link carries no alert. */
export function alertMessage(p: Pick<VisitorPayload, 'place' | 'start'>, alert: AlertCard | 'clear', sentAt: number, link: string, lang: VisitorLang): string {
  const hi = lang === 'hi'
  const map = `${hi ? 'नक्शा और ताज़ा जानकारी' : 'Map and updates'}: ${link}`
  if (alert === 'clear') return `${p.place} (${sentTime(sentAt)})\n${allClearText(lang)}\n${map}`
  const words = alertWords(alert, p.start, lang)
  return [`${p.place}: ${words.head} (${sentTime(sentAt)})`, ...ALERT_GROUPS.map((g) => `${GROUP_LABELS[lang][g]}: ${words[g]}`), map].join('\n')
}
