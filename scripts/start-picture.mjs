// The picture on the start page: the example's own result page, taken from the running app.
//   npm i --no-save puppeteer-core, npm run dev -- --port 5180, then: node scripts/start-picture.mjs http://localhost:5180
import puppeteer from 'puppeteer-core'

const base = process.argv[2] ?? 'http://localhost:5180'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
for (const look of ['dark', 'light']) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.5 })
  await page.evaluateOnNewDocument((d) => localStorage.setItem('melasafe.dark.v1', d), look === 'dark' ? '1' : '0')
  await page.goto(`${base}/check`, { waitUntil: 'networkidle2' })
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /example/.test(b.innerText))?.click())
  // Every page has its finding, then the crowd at its worst.
  await page.waitForFunction(() => document.querySelector('.rs-verdict') && !/Working/.test(document.querySelector('.rs')?.innerText ?? 'Working'), { timeout: 400_000 })
  await page.waitForFunction(() => /5:5[5-9] AM/.test(document.querySelector('.rs-clock')?.textContent ?? ''), { timeout: 120_000 })
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText === 'Pause')?.click())
  await page.screenshot({ path: `public/home/result-${look}.jpg`, quality: 78 })
  console.log(look, await page.evaluate(() => document.querySelector('.rs-strip').innerText.replace(/\n/g, ' | ')))
  await page.close()
}
await browser.close()
