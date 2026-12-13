import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/** How Cancel is drawn: the ground of its box, the colour of its words, and whether it says it is disabled. */
interface CancelLook {
  readonly ground: string
  readonly ink: string
  readonly isDisabled: boolean
}

/**
 * Opens one specimen on its own page and waits until it has run.
 *
 * @param page - The page.
 * @param variantId - The variant's id.
 */
async function openSpecimen(page: Page, variantId: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads how Cancel is drawn, from its word up to the box that paints its ground.
 *
 * @param word - The element whose whole text is "Cancel".
 * @returns The ground, the ink and the disabled mark of the box that draws Cancel.
 */
async function cancelLookOf(word: Locator): Promise<CancelLook> {
  return word.evaluate((element) => {
    let drawn: Element = element
    // Up from the word to the box that paints a ground: the button, or the picture of one
    while (
      getComputedStyle(drawn).backgroundColor === 'rgba(0, 0, 0, 0)' &&
      drawn.parentElement !== null
    ) {
      drawn = drawn.parentElement
    }
    const style = getComputedStyle(drawn)
    return {
      ground: style.backgroundColor,
      ink: style.color,
      isDisabled: drawn.hasAttribute('data-disabled'),
    }
  })
}

/**
 * Reads how the live job draws its Cancel now, with the pointer away from it.
 *
 * @param page - The page with the take-over specimen open.
 * @returns How the live Cancel is drawn.
 */
async function liveCancel(page: Page): Promise<CancelLook> {
  await page.mouse.move(0, 0)
  return cancelLookOf(
    page
      .getByRole('region', {
        name: 'Browser window the assistant is working in',
      })
      .getByRole('button', { name: 'Cancel' })
      .getByText('Cancel', { exact: true }),
  )
}

/**
 * Reads how the state key's sample of one state draws its Cancel.
 *
 * @param page - The page with the take-over specimen open.
 * @param state - The state's name, as the key heads it.
 * @returns How the sample's Cancel is drawn.
 */
async function sampleCancel(page: Page, state: string): Promise<CancelLook> {
  return cancelLookOf(
    page
      .locator('li')
      .filter({ has: page.getByRole('heading', { level: 3, name: state }) })
      .getByText('Cancel', { exact: true }),
  )
}

/**
 * Turns the job's clock by a time, a step at a time, so that each step of the job is drawn before the next is due.
 *
 * @param page - The page whose clock is installed.
 * @param totalMs - How long to turn the clock, in ms.
 */
async function runJobFor(page: Page, totalMs: number): Promise<void> {
  // Each step is its own run of the clock
  for (let elapsed = 0; elapsed < totalMs; elapsed += 100) {
    await page.clock.runFor(100)
  }
}

/**
 * The live upload of the status specimen: the card a reader tries.
 *
 * @param page - The page with the status specimen open.
 * @returns The card.
 */
function liveUpload(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Try it: upload the file' }),
  })
}

/**
 * Holds every animation of the page that ends by itself at its first moment, so that a state the run shows for a time
 * is read on the run's own timeline and not on the machine's clock.
 *
 * @param page - The page.
 */
async function holdRunAtItsStart(page: Page): Promise<void> {
  await page.evaluate(() => {
    // Each run of the page, paused at its first moment
    for (const animation of document.getAnimations()) {
      animation.pause()
      animation.currentTime = 0
    }
  })
}

/**
 * Brings every animation of the page that ends by itself to its end: the run is over.
 *
 * @param page - The page.
 */
async function finishRun(page: Page): Promise<void> {
  await page.evaluate(() => {
    const ending = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect?.getComputedTiming().endTime !== Infinity,
      )
    // Each run that ends, at its end
    for (const animation of ending) {
      animation.finish()
    }
  })
}

test("each sample of the take-over key draws Cancel as the live job draws it in that state, its colours and whether it is disabled, so that the key's Agent finished shows Cancel dimmed", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await openSpecimen(page, 'visibility-of-system-status--agent-takeover-cues')
  const window = page.getByRole('region', {
    name: 'Browser window the assistant is working in',
  })
  const lives: Record<string, CancelLook> = {}

  // Act
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(window).toHaveAttribute('data-tone', 'agent')
  lives['Agent working'] = await liveCancel(page)
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(window).toHaveAttribute('data-tone', 'held')
  lives['Paused'] = await liveCancel(page)
  await page.getByRole('button', { name: 'Take control' }).click()
  await expect(window).toHaveAttribute('data-tone', 'taken')
  lives['Person took control'] = await liveCancel(page)
  await page.getByRole('button', { name: 'Start again' }).click()
  await window.getByRole('button', { name: 'Cancel' }).click()
  await expect(window).toHaveAttribute('data-tone', 'stopped')
  lives['Stopped'] = await liveCancel(page)
  await page.getByRole('button', { name: 'Start again' }).click()
  await runJobFor(page, 7000)
  await expect(window).toHaveAttribute('data-tone', 'finished')
  lives['Agent finished'] = await liveCancel(page)
  const samples: Record<string, CancelLook> = {}
  // Each state's sample, read beside the live job's look in that state
  for (const state of Object.keys(lives)) {
    samples[state] = await sampleCancel(page, state)
  }

  // Assert
  expect(samples).toEqual(lives)
  expect(lives['Agent finished']?.isDisabled).toBe(true)
  expect(lives['Agent working']?.isDisabled).toBe(false)
})

test('under reduced motion the take-over job that waits for Play says in its bar that it is ready to start, in the held frame, and says it is working only once Play is pressed', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await openSpecimen(page, 'visibility-of-system-status--agent-takeover-cues')
  const window = page.getByRole('region', {
    name: 'Browser window the assistant is working in',
  })

  // Act
  await page.clock.runFor(9000)
  const waiting = [
    await window.getAttribute('data-tone'),
    await window.locator('p').first().innerText(),
  ]
  await page.getByRole('button', { name: 'Play' }).click()

  // Assert
  expect(waiting).toEqual([
    'held',
    'Brindle is ready to start. Press Play, or take control.',
  ])
  await expect(window).toHaveAttribute('data-tone', 'agent')
  await expect(window.locator('p').first()).toHaveText(
    'Brindle is working in this window.',
  )
})

test('a press on Upload file goes from Idle to Working, with Cancel, and on to Done, with Upload another file, which brings Idle back', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'visibility-of-system-status--states')
  const live = liveUpload(page)

  // Act
  await live.getByText('Upload file', { exact: true }).click()
  await holdRunAtItsStart(page)
  const working = [
    await live.getByText('Cancel', { exact: true }).isVisible(),
    await live.getByText('Upload file', { exact: true }).isVisible(),
  ]
  await finishRun(page)
  const done = [
    await live.getByText('Upload another file', { exact: true }).isVisible(),
    await live.getByText('Cancel', { exact: true }).isVisible(),
  ]
  await live.getByText('Upload another file', { exact: true }).click()

  // Assert
  expect(working).toEqual([true, false])
  expect(done).toEqual([true, false])
  await expect(live.getByText('Upload file', { exact: true })).toBeVisible()
})

test('Cancel takes a running upload back to Idle, where Upload file stands in its place', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'visibility-of-system-status--states')
  const live = liveUpload(page)
  // The press would bring the button into the window: it is brought there first, so that both places are read in one
  await live.getByText('Upload file', { exact: true }).scrollIntoViewIfNeeded()
  const before = await live
    .getByText('Upload file', { exact: true })
    .boundingBox()

  // Act
  await live.getByText('Upload file', { exact: true }).click()
  await holdRunAtItsStart(page)
  const cancel = await live.getByText('Cancel', { exact: true }).boundingBox()
  await live.getByText('Cancel', { exact: true }).click()

  // Assert
  await expect(live.getByText('Upload file', { exact: true })).toBeVisible()
  expect(cancel).toEqual(before)
})

test('the keyboard reaches the live upload from Play in one Tab, past the four cards that are pictures, and Space starts it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'visibility-of-system-status--states')
  const live = liveUpload(page)
  await page.getByLabel('Play').focus()

  // Act
  await pressTab(page)
  const focusedInLive = await live.locator(':focus').count()
  await page.keyboard.press('Space')
  await holdRunAtItsStart(page)

  // Assert
  expect(focusedInLive).toBe(1)
  await expect(live.getByText('Cancel', { exact: true })).toBeVisible()
})
