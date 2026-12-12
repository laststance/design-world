import { expect, test } from '@playwright/test'
import { readPressStates } from './specimen-press-states.ts'

const ADDRESSES = (process.env.DIAG_ADDR ?? '').split(',').filter(Boolean)
const MODE = (process.env.DIAG_MODE ?? 'mouse') as 'mouse' | 'finger'

test.describe('diag', () => {
  test.use(MODE === 'mouse' ? { viewport: { width: 1280, height: 720 } } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  for (const address of ADDRESSES) {
    test(`diag ${MODE} ${address}`, async ({ page }) => {
      test.setTimeout(120_000)
      const watch = process.env.DIAG_WATCH ?? ''
      page.on('console', (message) => { if (message.text().startsWith('PRESS ')) console.log(message.text()) })
      page.on('frameattached', () => {})
      await page.addInitScript((watchWords: string) => {
        const scrollers = () => Array.from(document.querySelectorAll('*')).filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY))
        document.addEventListener('click', (event) => {
          const target = (event.target as Element).closest('button, a, input, select, label, summary') as HTMLElement | null
          if (!target) return
          const words = (target.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30)
          if (watchWords && !words.includes(watchWords)) return
          const before = target.getBoundingClientRect().top
          const tops = new Map(scrollers().map((e) => [e, e.scrollTop]))
          const winY = scrollY
          setTimeout(() => {
            const after = target.isConnected ? target.getBoundingClientRect().top : NaN
            const moved = Array.from(tops).filter(([e, t]) => e.scrollTop !== t).map(([e, t]) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} ${t}->${e.scrollTop}`)
            const newScrollers = scrollers().filter((e) => !tops.has(e)).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}@${e.scrollTop}`)
            console.log(`PRESS "${words}" top ${Math.round(before)} -> ${Math.round(after)} win ${winY}->${scrollY} scrolled [${moved.join('; ')}] new [${newScrollers.join('; ')}] active=${document.activeElement?.tagName}.${String((document.activeElement as HTMLElement | null)?.className ?? '').split(' ')[0]}`)
          }, 700)
        }, true)
      }, watch)
      const found = await readPressStates(page, address, MODE)
      console.log(found.join('\n'))
      expect(found).toEqual([])
    })
  }
})
