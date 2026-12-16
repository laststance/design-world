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

/** What the take-over window says and what its made-up page draws at one moment, read in one task of the page. */
interface TakeoverMoment {
  /** The bar's sentence. */
  readonly banner: string
  /** The strip's step, or who is in charge. */
  readonly step: string
  /** Whether the rename dialog stands over the page. */
  readonly isDialogOpen: boolean
  /** The letters typed into the dialog's field. */
  readonly typed: string
}

/**
 * Reads the take-over window's words and its page's picture in one task of the page, so that no step of the job falls
 * between the two reads.
 *
 * @param page - The page with the take-over specimen open.
 * @returns The moment.
 */
async function takeoverMoment(page: Page): Promise<TakeoverMoment> {
  return page.evaluate(() => {
    const window = document.querySelector(
      'section[aria-label="Browser window the assistant is working in"]',
    )
    const title = Array.from(window?.querySelectorAll('p') ?? []).find(
      (paragraph) => paragraph.textContent === 'Rename note',
    )
    return {
      banner: window?.querySelector('p')?.textContent?.trim() ?? '',
      step: window?.querySelector('[role="status"]')?.textContent?.trim() ?? '',
      isDialogOpen: title !== undefined,
      typed: title?.nextElementSibling?.textContent?.trim() ?? '',
    }
  })
}

/** What the page must draw while the strip names each step: the words a reader trusts, held against the picture. */
const PICTURE_OF_STEP: Readonly<
  Record<string, (moment: TakeoverMoment) => boolean>
> = {
  'Ready to start': (moment) => !moment.isDialogOpen && moment.typed === '',
  'Opening the rename dialog': (moment) => moment.typed === '',
  'Entering the new name': (moment) => moment.isDialogOpen,
  'Saving the new name': (moment) =>
    moment.isDialogOpen && moment.typed === 'Spring seed list',
  'Opening the notes list': (moment) => !moment.isDialogOpen,
  Finished: (moment) => !moment.isDialogOpen,
}

/**
 * Says how a moment's words disagree with its picture.
 *
 * @param moment - The moment.
 * @returns Nothing when the picture is what the step says, else the step and the picture.
 */
function disagreementOf(moment: TakeoverMoment): string[] {
  const drawsTheStep = PICTURE_OF_STEP[moment.step]
  // A step the table does not know, or a picture unlike the step, is named
  return drawsTheStep?.(moment) === true
    ? []
    : [
        `${moment.step}: dialog ${moment.isDialogOpen ? 'open' : 'closed'}, typed "${moment.typed}"`,
      ]
}

/**
 * Holds the page's clock a second ahead of where it stands, so that no step of the job comes until the test turns it:
 * the clock runs on while the test asks for its time, so a pause any nearer could already lie in the past.
 *
 * @param page - The page whose clock is installed.
 */
async function holdClock(page: Page): Promise<void> {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
}

/**
 * Turns the held clock a step at a time through the whole job and reads a moment after each step.
 *
 * @param page - The page whose clock is held.
 * @returns The moments, one for each step of 100 ms over the job's six seconds.
 */
async function momentsOfTheJob(page: Page): Promise<TakeoverMoment[]> {
  const moments: TakeoverMoment[] = []
  // Each step of the clock, and the moment it draws
  for (let elapsed = 0; elapsed < 6200; elapsed += 100) {
    await page.clock.runFor(100)
    moments.push(await takeoverMoment(page))
  }
  return moments
}

// protects=a reader who asked for less motion reads that the job is ready to start over a page where it has not begun,
// and Play runs it from its first step, its words true of its page at every step (#1019, `v1-vl-701`: the page stood at
// the open dialog with "Spring see" typed under "Brindle is ready to start"; #985 gave the words); fails_when=the job
// waits for Play over a dialog or typed letters, Play starts it past its first step, or a step's words disagree with
// the page; no_claim=the frame's colours
test('under reduced motion the take-over job that waits for Play says in its bar that it is ready to start over the page before its first step, in the held frame, and Play runs it from that step with words true of its page', async ({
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
  const tone = await window.getAttribute('data-tone')
  const waiting = await takeoverMoment(page)
  await holdClock(page)
  await page.getByRole('button', { name: 'Play' }).click()
  const started = await takeoverMoment(page)
  const moments = await momentsOfTheJob(page)

  // Assert
  expect(tone).toBe('held')
  expect(waiting).toEqual({
    banner: 'Brindle is ready to start. Press Play, or take control.',
    step: 'Ready to start',
    isDialogOpen: false,
    typed: '',
  })
  expect(started).toEqual({
    banner: 'Brindle is working in this window.',
    step: 'Opening the rename dialog',
    isDialogOpen: false,
    typed: '',
  })
  expect(moments.flatMap(disagreementOf)).toEqual([])
  expect(moments.at(-1)?.step).toBe('Finished')
})

// protects=with motion the take-over's words follow what its page draws at every step, from its first (#1019 asks the
// words against the picture both ways); fails_when=the strip names a step that the page does not draw; no_claim=the
// shimmer of the words
test('with motion the take-over job runs through its steps from its first and its strip names, at every step, what its page draws', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 900 })
  // The page's clock is held from its first moment, so that a slow load runs no step of the job before the walk
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 1_000)
  await page.goto('/specimens/visibility-of-system-status--agent-takeover-cues')
  const window = page.getByRole('region', {
    name: 'Browser window the assistant is working in',
  })
  // React reveals the specimen on a timer of the held clock (304 ms), turned a frame at a time until the window shows
  for (let frame = 0; frame < 60 && !(await window.isVisible()); frame += 1) {
    await page.clock.runFor(16)
  }

  // Act
  const moments = [await takeoverMoment(page), ...(await momentsOfTheJob(page))]

  // Assert
  expect(moments.flatMap(disagreementOf)).toEqual([])
  expect(moments[0]?.step).toBe('Opening the rename dialog')
  expect(moments.map((moment) => moment.step)).toEqual(
    expect.arrayContaining([
      'Entering the new name',
      'Saving the new name',
      'Opening the notes list',
      'Finished',
    ]),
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

// protects=a keyboard reader starts the live upload with Enter as with Space, sees the focus mark on its button, and a
// second key cancels it (#1018, `v1-vl-700`: the button was a label of a hidden check box, which takes Space and no
// Enter, on the very page that warns of a press with no answer); fails_when=Enter on Upload file leaves the bar at
// Ready; no_claim=the run's timer, which the press tests hold
test('Enter and Space on the live Upload file each start the upload with the focus mark on the button, and a second key cancels it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'visibility-of-system-status--states')
  const live = liveUpload(page)
  const answers: string[] = []

  // Act
  // Each key that presses a button
  for (const key of ['Enter', 'Space']) {
    // The reader's Tab from Play, the stop before the live upload
    await page.getByLabel('Play').focus()
    await pressTab(page)
    const mark = await page.evaluate(() => {
      const focused = document.activeElement
      // Only a button draws the mark of the control it is; a hidden check box draws none of its own
      if (!(focused instanceof HTMLButtonElement)) {
        return `no button, ${focused?.localName ?? 'nothing'}`
      }
      const style = getComputedStyle(focused)
      return `${style.outlineStyle} ${style.outlineWidth}`
    })
    await page.keyboard.press(key)
    await holdRunAtItsStart(page)
    const isWorking = await live
      .getByText('Uploading report.pdf…', { exact: true })
      .isVisible()
    await page.keyboard.press(key)
    answers.push(`${key}: ${mark}, working ${String(isWorking)}`)
    await expect(
      live.getByText('Ready. Press Upload file.', { exact: true }),
    ).toBeVisible()
  }

  // Assert
  expect(answers).toEqual([
    'Enter: solid 3px, working true',
    'Space: solid 3px, working true',
  ])
})
