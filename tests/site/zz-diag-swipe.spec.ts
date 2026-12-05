import { expect, test } from '@playwright/test'

import { swipe } from './swipe.ts'

// Diagnostic only (a `diag/` branch, never main): what the runner's Chromium does under the two swipes of the remote's
// screen, the browser's synthesized scroll gesture and real touch events
test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

for (const way of ['synthesized scroll gesture', 'touch events']) {
  test(`diag: the remote's screen under the ${way}`, async ({ page }) => {
    await page.goto('/specimens/ten-foot-ui--remote?state=closed')
    await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
    const scroller = page.locator('[data-tv-window]')
    const box = await scroller.boundingBox()
    const x = Math.round((box?.x ?? 0) + (box?.width ?? 0) / 2)
    const y = Math.round((box?.y ?? 0) + (box?.height ?? 0) / 2)
    const before = await scroller.evaluate((element) => ({
      scrollLeft: element.scrollLeft,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      touchAction: getComputedStyle(element).touchAction,
      overflowX: getComputedStyle(element).overflowX,
      anyPointer: matchMedia('(any-pointer: coarse)').matches,
    }))
    if (way === 'touch events') {
      await swipe(page, { x, y }, { x: -240, y: 0 })
    } else {
      const client = await page.context().newCDPSession(page)
      await client.send('Input.synthesizeScrollGesture', {
        x,
        y,
        xDistance: -240,
        yDistance: 0,
        gestureSourceType: 'touch',
      })
    }
    await page.waitForTimeout(1500)
    const after = await scroller.evaluate((element) => element.scrollLeft)
    console.log(`DIAG ${way}: ${JSON.stringify({ at: { x, y }, before, after })}`)
    expect(after).toBeGreaterThanOrEqual(0)
  })
}
