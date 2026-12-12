import { expect, test } from '@playwright/test'
import { readPressStates } from './specimen-press-states.ts'

// Forces the order of the off-canvas slide's end: every timer of SLIDE_MS (250 ms) fires at DIAG_SLIDE_TIMER_MS instead,
// so that the panel's CSS transition ends before (a larger number) or after (a smaller one) the hook's 'settled'
const ADDRESS = process.env.DIAG_ADDR ?? '/specimens/off-canvas--phone'
const TIMER_MS = Number(process.env.DIAG_SLIDE_TIMER_MS ?? '250')

test.describe('diag order', () => {
  test.use({ viewport: { width: 1280, height: 720 } })
  test(`diag order ${ADDRESS} timer ${String(TIMER_MS)}`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.addInitScript((timerMs: number) => {
      const original = window.setTimeout.bind(window)
      // Only the slide's own timer of 250 ms is moved
      window.setTimeout = ((handler: TimerHandler, delay?: number, ...rest: unknown[]) =>
        original(handler, delay === 250 ? timerMs : delay, ...rest)) as typeof window.setTimeout
    }, TIMER_MS)
    const found = await readPressStates(page, ADDRESS, 'mouse')
    console.log(found.join('\n'))
    expect(found).toEqual([])
  })
})
