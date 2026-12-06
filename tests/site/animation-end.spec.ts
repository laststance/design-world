import { expect, test } from '@playwright/test'

import { unfinishedAnimationsOf } from './animation-end.ts'

// The judge of the axe rule's animations is tried here on pages that are wrong in one way each, so that a judge that names
// nothing can be told from a page that has nothing to name (as `phone-overflow.spec.ts` does for the overflow).

test('the judge takes an arrival of 750 ms to its end and names nothing, though the page has stalled for 2.5 s since it began', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<style>
      @keyframes rise { from { opacity: 0 } to { opacity: 1 } }
      .stage { animation: rise 620ms linear 130ms both; }
    </style>
    <div class="stage">Arrived</div>`)
  // The page's thread is held for 2.5 s: its animation has run its time by the clock, and no frame has said so
  await page.evaluate(() => {
    const until = performance.now() + 2_500
    // The thread does nothing else until the time is up
    while (performance.now() < until) {
      // Busy
    }
  })

  // Act
  const named = await unfinishedAnimationsOf(page, 2_000)
  const opacity = await page
    .locator('.stage')
    .evaluate((element) => getComputedStyle(element).opacity)

  // Assert
  expect(named).toEqual([])
  expect(opacity).toBe('1')
})

test('the judge names an animation of 3 s, which does not end in time, and leaves it running', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<style>
      @keyframes rise { from { opacity: 0 } to { opacity: 1 } }
      .slow { animation: rise 3s linear both; }
    </style>
    <div class="slow">Arriving</div>`)

  // Act
  const named = await unfinishedAnimationsOf(page, 2_000)

  // Assert
  expect(named).toEqual([
    'running on <div class="slow">, 3000 ms for 1 turns after 0 ms',
  ])
})

test('the judge names an animation that is paused, whatever its length, since it will never end', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<style>
      @keyframes rise { from { opacity: 0 } to { opacity: 1 } }
      .held { animation: rise 200ms linear both paused; }
    </style>
    <div class="held">Held</div>`)

  // Act
  const named = await unfinishedAnimationsOf(page, 2_000)

  // Assert
  expect(named).toEqual([
    'paused on <div class="held">, 200 ms for 1 turns after 0 ms',
  ])
})

test('the judge leaves out an animation that repeats for ever and one on an element that is not shown', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<style>
      @keyframes pulse { from { opacity: 0.5 } to { opacity: 1 } }
      .pulse { animation: pulse 1s linear infinite; }
      .hidden { display: none; animation: pulse 5s linear both; }
    </style>
    <div class="pulse">Loading</div>
    <div class="hidden">Not shown</div>`)

  // Act
  const named = await unfinishedAnimationsOf(page, 2_000)

  // Assert
  expect(named).toEqual([])
})
