// Every word and figure on the front page, in English and Hindi.
//
// The Pushkar verdict, actions, banner, volunteer card and message are what the app prints for that example; the two
// pictures and their figures come from scripts/home-figure.ts. Update them if the engine or the demo changes.
// "Tested against" is what /validation and docs/backtest*.md show. Do not call it validated, and do not add events the
// model was not run on.

const en = {
  skip: 'Skip to content',
  navLabel: 'More on MelaSafe',
  languageLabel: 'Language',
  demos: 'Example events',
  accuracy: 'How accurate is it?',
  planner: 'Full planner',

  title: 'Check the crowd before you sign the permission.',
  intro:
    'MelaSafe simulates your event on a map and says how many people the place can safely hold. For the officer who approves a mela, temple event or pandal, and the organiser who applies.',
  start: 'Start a quick check',
  startNote: 'Four questions. Is it safe, and how many fit. No sign-up.',
  englishOnly: '',
  example: 'See an example plan',
  trust:
    'Built by team lemmaipsum at Rack It Up 2026. Tested against lab crowd data and two real crushes rebuilt from public reports: Mumbai 2017 and Bengaluru 2025.',

  outside: 'people outside',
  onGround: 'people at the temple',
  atCrush: 'standing at crush density',
  heroCaption: 'Simulation, not footage. Brahma Temple, Pushkar, on Kartik Purnima. The crowd of 6,700 is an estimate.',
  heroAlt:
    'Simulation of Brahma Temple at Pushkar: people, shown as green dots, walk in along the streets and pack at the sanctum, where the dots turn amber, red and dark red.',
  play: 'Play',
  pause: 'Pause',

  storyTitle: 'From four questions to a plan on the ground',
  storyIntro:
    'Say where your event is, where people go, where they come from, and how many over how long. Below is what the app gives for the Brahma Temple at Pushkar on Kartik Purnima, with an estimated 6,700 people.',

  verdictTitle: 'Is it safe, and how many fit',
  verdictText: 'A plain verdict, a safe number, and where and when a crush would start.',
  verdict: 'Not safe',
  claimed: '6,700',
  claimedLabel: 'people claimed',
  holds: 'about 1,700',
  holdsLabel: 'is what the place holds safely',
  crush: 'Crush risk near the sanctum, 5:51 to 7:30 AM.',
  pictureClaimed: '6,700 people: 99 minutes with a spot at crush risk.',
  pictureSafe: '1,600 people: no minute at crush risk.',
  pictureClaimedAlt: 'Plan of the temple ground with 6,700 people: dense red and dark red patches where the crowd is packed at crush risk.',
  pictureSafeAlt: 'The same plan with 1,600 people: the crowd is spread out, with no red patches.',

  actionsTitle: 'What to do, and when',
  actionsText: 'Up to three actions, with times and numbers.',
  actions: [
    '5:51 to 7:30 AM: pause entry at the sanctum and let people in in batches.',
    'Have 16 volunteers in place by 4:30 AM.',
    '66 cars will not fit: ask guests to share cars or come by auto, or find more parking.',
  ],

  bannerTitle: 'Banners to print',
  bannerText: 'One page for each banner, with where to put it up.',
  bannerWords: 'Parking ground',
  bannerSecond: '',
  bannerFoot: 'S1, for cars, put it near the main steps (north)',
  bannerFoot2: 'S2, for cars',
  arrows: { straight: 'Arrow: straight on', right: 'Arrow: turn right' },

  cardTitle: 'Volunteer cards',
  cardText: 'A card for each post: place, duty, time, and when to stop entry.',
  card: {
    people: '8 people',
    placeLabel: 'Place:',
    place: 'near the main steps (north)',
    dutyLabel: 'Duty:',
    duty: 'Keep the gate clear; stop entry if people stand still inside.',
    timeLabel: 'Time:',
    time: '5:49 AM to 7:30 AM',
    stop: 'Stop entry if more have gone in than:',
    tallies: ['200 by 5:30', '800 by 6:00', '1,400 by 6:30'],
  },

  moreTitle: 'Also in every plan',
  siteTitle: 'Parking and site plan',
  site: ['Parking ground: 66 cars find no space.', 'Banners: S1 to S4, to lead cars to it.', 'Volunteers: 16 people at 5 posts, 4:30 AM to 7:30 AM.'],
  messageTitle: 'A message for your guests',
  messageNote: 'Ready for WhatsApp. You choose who gets it.',
  message: [
    'Kartik Purnima morning at Brahma Temple, Pushkar Mela: it starts at 5:00 AM.',
    'Please come in by the main steps (north).',
    'Parking: please use Parking ground.',
    'Please walk slowly, do not push, and keep children by the hand.',
  ],
  paperTitle: 'Paper for the permission',
  paper: [
    'A one-page plan, and an annexure to attach to the application.',
    'Laid out under NDMA’s plan headings, in English or Hindi. What the model cannot know is left for you to fill in.',
  ],
  saferTitle: 'Making it safer, and if more people come',
  safer: ['Both ways of checking also show the crowd moving, changes that make it safer, and what happens if more people come.'],

  finaleTitle: '3 lakh people around one stadium',
  finaleText: 'Chinnaswamy Stadium, Bengaluru, 4 June 2025, with three gates open. Which three is our assumption. Simulation, not footage.',
  finaleAlt:
    'Simulation of the streets around Chinnaswamy Stadium from 2 PM to 5:30 PM with 3 lakh people: the roads fill and turn dark red, and stay that way after the stadium is full.',
  full: 'Stadium full: 35,000',
  keyTitle: 'People per square metre',
  bands: ['under 3', '3 to 5', '5 to 7: crush risk', '7 or more'],
  time: 'Time of day',
  deaths: 'Where people died is from the state government’s memo to the Karnataka High Court.',
  howRun: 'How we ran it',
  gates: {
    G1: ['Gate 1', '1 died'],
    G2: ['Gate 2, open', ''],
    G6: ['Gate 6', '2 died'],
    G7: ['Gate 7, open', '4 died'],
    G18: ['Gate 18, open', '4 died at Gates 17 to 21'],
  },

  whyTitle: 'The crowd that comes is often not the crowd in the permission',
  why: [
    ['80,000', 'people in the permission sought'],
    ['2.5 to 3 lakh', 'people came'],
    ['121', 'people died'],
  ],
  whyWhere: 'Hathras, Uttar Pradesh, 2024.',
  openPlanner: 'Open the full planner',

  team: 'MelaSafe, by team lemmaipsum, Rack It Up 2026.',
  contact: 'Contact us on GitHub',
  source: 'Source code',
  sources: 'Sources for every fact',
  credit: 'Map data © OpenStreetMap contributors.',
  disclaimer: 'Flags risky spots. Does not certify an event as safe.',
}

const hi: typeof en = {
  skip: 'सीधे सामग्री पर जाएँ',
  navLabel: 'MelaSafe के बारे में',
  languageLabel: 'भाषा',
  demos: 'उदाहरण कार्यक्रम',
  accuracy: 'यह कितना सटीक है?',
  planner: 'पूरा प्लानर',

  title: 'अनुमति पर दस्तख़त से पहले भीड़ की जाँच करें।',
  intro:
    'MelaSafe नक्शे पर आपके कार्यक्रम का सिमुलेशन करता है और बताता है कि जगह पर कितने लोग सुरक्षित रूप से आ सकते हैं। मेला, मंदिर कार्यक्रम या पंडाल को अनुमति देने वाले अधिकारी और आवेदन करने वाले आयोजक के लिए।',
  start: 'जल्दी जाँच शुरू करें',
  startNote: 'चार सवाल। क्या यह सुरक्षित है, और कितने लोग आ सकते हैं। साइन-अप नहीं।',
  englishOnly: 'जाँच के सवाल अभी अंग्रेज़ी में हैं; छपने वाले कागज़ हिंदी में मिलते हैं।',
  example: 'उदाहरण प्लान देखें',
  trust:
    'Rack It Up 2026 में टीम lemmaipsum ने बनाया। प्रयोगशाला के भीड़ आँकड़ों पर, और सार्वजनिक रिपोर्टों से दोबारा बनाई गई दो असली भगदड़ों (मुंबई 2017 और बेंगलुरु 2025) पर परखा गया।',

  outside: 'लोग बाहर',
  onGround: 'लोग मंदिर पर',
  atCrush: 'लोग भगदड़ वाली भीड़ में',
  heroCaption: 'सिमुलेशन, असली फ़ुटेज नहीं। कार्तिक पूर्णिमा पर पुष्कर का ब्रह्मा मंदिर। 6,700 की भीड़ एक अनुमान है।',
  heroAlt: 'सिमुलेशन: पुष्कर के ब्रह्मा मंदिर पर लोग (हरे बिंदु) सड़कों से आते हैं और गर्भगृह पर जमा होते हैं, जहाँ बिंदु पीले, लाल और गहरे लाल हो जाते हैं।',
  play: 'चलाएँ',
  pause: 'रोकें',

  storyTitle: 'चार सवालों से मैदान के प्लान तक',
  storyIntro:
    'बताइए कि कार्यक्रम कहाँ है, लोग कहाँ जाएँगे, कहाँ से आएँगे, और कितने लोग कितनी देर में आएँगे। नीचे वही है जो ऐप कार्तिक पूर्णिमा पर पुष्कर के ब्रह्मा मंदिर के लिए देता है, अनुमानित 6,700 लोगों के साथ।',

  verdictTitle: 'क्या यह सुरक्षित है, और कितने आ सकते हैं',
  verdictText: 'साफ़ फ़ैसला, सुरक्षित संख्या, और भगदड़ कहाँ और कब शुरू हो सकती है।',
  verdict: 'सुरक्षित नहीं',
  claimed: '6,700',
  claimedLabel: 'लोगों का दावा',
  holds: 'लगभग 1,700',
  holdsLabel: 'लोग ही यहाँ सुरक्षित रह सकते हैं',
  crush: 'गर्भगृह के पास भगदड़ का खतरा, सुबह 5:51 से 7:30 तक।',
  pictureClaimed: '6,700 लोग: 99 मिनट तक कहीं न कहीं भगदड़ का खतरा।',
  pictureSafe: '1,600 लोग: एक मिनट भी खतरा नहीं।',
  pictureClaimedAlt: '6,700 लोगों के साथ मंदिर के मैदान का नक्शा: जहाँ भीड़ ठसाठस है वहाँ घने लाल और गहरे लाल धब्बे।',
  pictureSafeAlt: 'वही नक्शा 1,600 लोगों के साथ: भीड़ फैली हुई है, कोई लाल धब्बा नहीं।',

  actionsTitle: 'क्या करें, और कब',
  actionsText: 'तीन तक काम, समय और संख्या के साथ।',
  actions: [
    'सुबह 5:51 से 7:30: गर्भगृह पर प्रवेश रोकें और लोगों को टुकड़ियों में अंदर जाने दें।',
    'सुबह 4:30 तक 16 स्वयंसेवक तैनात करें।',
    '66 गाड़ियों के लिए जगह नहीं है: मेहमानों से गाड़ी साझा करने या ऑटो से आने को कहें, या और पार्किंग खोजें।',
  ],

  bannerTitle: 'छापने के बैनर',
  bannerText: 'हर बैनर का एक पन्ना, साथ में उसे कहाँ लगाना है।',
  bannerWords: 'पार्किंग मैदान',
  bannerSecond: 'Parking ground',
  bannerFoot: 'S1, गाड़ियों के लिए, इसे main steps (north) के पास लगाएँ',
  bannerFoot2: 'S2, गाड़ियों के लिए',
  arrows: { straight: 'तीर: सीधे जाएँ', right: 'तीर: दाएँ मुड़ें' },

  cardTitle: 'स्वयंसेवक कार्ड',
  cardText: 'हर चौकी का एक कार्ड: जगह, काम, समय, और प्रवेश कब रोकना है।',
  card: {
    people: '8 लोग',
    placeLabel: 'जगह:',
    place: 'main steps (north) के पास',
    dutyLabel: 'काम:',
    duty: 'द्वार खाली रखें; अगर अंदर लोग रुक जाएँ तो प्रवेश रोकें।',
    timeLabel: 'समय:',
    time: 'सुबह 5:49 से 7:30',
    stop: 'इससे ज़्यादा लोग अंदर जा चुके हों तो प्रवेश रोकें:',
    tallies: ['5:30 तक 200', '6:00 तक 800', '6:30 तक 1,400'],
  },

  moreTitle: 'हर प्लान में यह भी',
  siteTitle: 'पार्किंग और साइट प्लान',
  site: ['पार्किंग मैदान: 66 गाड़ियों को जगह नहीं।', 'बैनर: S1 से S4, गाड़ियों को वहाँ तक ले जाने के लिए।', 'स्वयंसेवक: 5 चौकियों पर 16 लोग, सुबह 4:30 से 7:30।'],
  messageTitle: 'मेहमानों के लिए संदेश',
  messageNote: 'WhatsApp के लिए तैयार। किसे भेजना है, आप तय करें।',
  message: [
    'कार्तिक पूर्णिमा की सुबह, ब्रह्मा मंदिर, पुष्कर मेला: कार्यक्रम 5:00 बजे शुरू होगा।',
    'कृपया main steps (north) से अंदर आएँ।',
    'पार्किंग: कृपया Parking ground का उपयोग करें।',
    'कृपया धीरे चलें, धक्का न दें, और बच्चों का हाथ पकड़े रखें।',
  ],
  paperTitle: 'अनुमति के लिए कागज़',
  paper: [
    'एक पन्ने का प्लान, और आवेदन के साथ लगाने के लिए अनुलग्नक।',
    'NDMA के प्लान शीर्षकों के अनुसार, अंग्रेज़ी या हिंदी में। जो बात मॉडल नहीं जान सकता, वह आपके भरने के लिए खाली रहती है।',
  ],
  saferTitle: 'और सुरक्षित बनाना, और ज़्यादा लोग आएँ तो',
  safer: ['जाँच के दोनों तरीकों में चलती भीड़, सुरक्षा बढ़ाने वाले बदलाव, और ज़्यादा लोग आने पर क्या होगा, यह भी दिखता है।'],

  finaleTitle: 'एक स्टेडियम के चारों ओर 3 लाख लोग',
  finaleText: 'चिन्नास्वामी स्टेडियम, बेंगलुरु, 4 जून 2025, तीन द्वार खुले। कौन से तीन, यह हमारा अनुमान है। सिमुलेशन, असली फ़ुटेज नहीं।',
  finaleAlt: 'सिमुलेशन: 3 लाख लोगों के साथ स्टेडियम के आसपास की सड़कें दोपहर 2 से शाम 5:30 तक भरती हैं, गहरी लाल हो जाती हैं, और स्टेडियम भरने के बाद भी वैसी ही रहती हैं।',
  full: 'स्टेडियम भर गया: 35,000',
  keyTitle: 'प्रति वर्ग मीटर लोग',
  bands: ['3 से कम', '3 से 5', '5 से 7: भगदड़ का खतरा', '7 या ज़्यादा'],
  time: 'दिन का समय',
  deaths: 'लोग कहाँ मरे, यह कर्नाटक हाई कोर्ट को राज्य सरकार के ज्ञापन से है।',
  howRun: 'हमने इसे कैसे चलाया',
  gates: {
    G1: ['द्वार 1', '1 की मौत'],
    G2: ['द्वार 2, खुला', ''],
    G6: ['द्वार 6', '2 की मौत'],
    G7: ['द्वार 7, खुला', '4 की मौत'],
    G18: ['द्वार 18, खुला', 'द्वार 17 से 21 पर 4 की मौत'],
  },

  whyTitle: 'जो भीड़ आती है, वह अक्सर अनुमति वाली भीड़ नहीं होती',
  why: [
    ['80,000', 'लोगों की अनुमति माँगी गई'],
    ['2.5 से 3 लाख', 'लोग आए'],
    ['121', 'लोगों की मौत हुई'],
  ],
  whyWhere: 'हाथरस, उत्तर प्रदेश, 2024.',
  openPlanner: 'पूरा प्लानर खोलें',

  team: 'MelaSafe, टीम lemmaipsum, Rack It Up 2026.',
  contact: 'GitHub पर संपर्क करें',
  source: 'सोर्स कोड',
  sources: 'हर तथ्य के स्रोत',
  credit: 'नक्शे का डेटा © OpenStreetMap के योगदानकर्ता।',
  disclaimer: 'जोखिम वाली जगहें दिखाता है। किसी कार्यक्रम को सुरक्षित होने का प्रमाण नहीं देता।',
}

export const COPY = { en, hi }
export type Copy = typeof en
