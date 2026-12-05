import { expect, test } from '@playwright/test'
import type { JSHandle, Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'
import { pressTab } from './tab-key.ts'

/**
 * Every specimen page is a document of its own, outside the site's frame, so the site's rule of the focus mark
 * (`site-rules.spec.ts`) leaves it out. A reader who works the keyboard goes through a specimen as well: this file
 * Tabs through each specimen page and holds every stop to what that reader needs.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The windows a reader opens a specimen in: a laptop's, and a phone's, where the stage wraps to one column. */
const WINDOWS = [
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'phone', width: 390, height: 844 },
] as const

/** The most Tab stops a specimen has. The largest one has 28; a page that goes past this holds the focus in a loop. */
const MOST_STOPS = 80

/** The time a test that opens a part of the specimens allows for each page: its load, its Tab stops and their pictures. */
const MS_PER_PAGE = 30_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** A box may reach this far past the viewport before it counts as outside it: the browser rounds a box to the pixel. */
const ROUNDING_PX = 1

/** What the page says of a Tab stop's name and kind. */
interface StopIdentity {
  /** The control's tag. */
  readonly tag: string
  /** The control's id, empty when it has none. */
  readonly id: string
  /** The control's `class` attribute, `null` when it has none. */
  readonly className: string | null
  /** The words that name the control: its `aria-label`, else its label's text, else its own text. */
  readonly words: string
  /** Whether the stop is a state that the specimen holds on by its `is-focus` class, which draws its ring without the focus. */
  readonly isHeldOn: boolean
  /** Whether the browser put the focus on a guard of the page's own, which moves it on at once and is no stop of the reader's. */
  readonly isGuard: boolean
  /** Whether the control has a label. */
  readonly hasLabel: boolean
}

/** What the page says of where a Tab stop stands, read once the browser has scrolled it to its place. */
interface StopPlace {
  /** Whether the control is hidden to a pixel or two, or at no opacity, so that a label draws it. */
  readonly isHidden: boolean
  /** The box the reader sees: the control's, or its label's where the control is hidden. */
  readonly box: {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
  }
  /** The viewport the box is read in. */
  readonly viewport: { readonly width: number; readonly height: number }
  /** Whether the control, or what draws it, shows at the centre of one of its lines (a wrapped link has a box for each line). */
  readonly isReached: boolean
  /** The element that stands at the centre of the control's first line instead of it, as `<tag class="…">`; `null` when none does. */
  readonly covering: string | null
}

/**
 * Waits until the box of a control has not moved for three frames, or for a second at most.
 *
 * It runs in the page. A browser scrolls a focused control into view after the key (WebKit does so a frame later), and
 * a box read before that is not where the reader sees the control.
 *
 * @param control - The element that holds the focus.
 * @returns Nothing; the promise settles when the box has held still.
 *
 * @example
 * ```ts
 * await element.evaluate(waitUntilSettled)
 * ```
 */
async function waitUntilSettled(control: Element): Promise<void> {
  await new Promise<void>((resolve) => {
    let still = 0
    let last = ''
    const giveUp = setTimeout(resolve, 1_000)
    const frame = (): void => {
      const { left, top, width, height } = control.getBoundingClientRect()
      const now = `${String(left)},${String(top)},${String(width)},${String(height)}`
      still = now === last ? still + 1 : 0
      last = now
      // Three frames in the same place end the wait
      if (still >= 3) {
        clearTimeout(giveUp)
        resolve()
        return
      }
      requestAnimationFrame(frame)
    }
    frame()
  })
}

/**
 * Gives the label of a control, the one that draws it when the control is hidden.
 *
 * It runs in the page.
 *
 * @param control - The element that holds the focus.
 * @returns The label of a form control, `null` for any other element or a form control with no label.
 *
 * @example
 * ```ts
 * const label = await element.evaluateHandle(labelOf)
 * ```
 */
function labelOf(control: Element): Element | null {
  return control instanceof HTMLInputElement
    ? (control.labels?.[0] ?? control.closest('label'))
    : null
}

/**
 * Reads the name and the kind of a Tab stop.
 *
 * It runs in the page, where the tree can be asked.
 *
 * @param control - The element that holds the focus.
 * @param label - The control's label, from {@link labelOf}.
 * @returns The plain facts that {@link nameOf} and the walk judge in the test.
 *
 * @example
 * ```ts
 * const identity = await element.evaluate(readIdentity, label)
 * ```
 */
function readIdentity(control: Element, label: Element | null): StopIdentity {
  return {
    tag: control.localName,
    id: control.id,
    className: control.getAttribute('class'),
    words: (
      control.getAttribute('aria-label') ??
      label?.textContent ??
      control.textContent
    )
      .replace(/\s+/gu, ' ')
      .trim()
      .slice(0, 30),
    // The class of a held-on state stands on the control, on its label or on a box round them
    isHeldOn: [control, label].some(
      (holder) => holder?.closest('.is-focus') instanceof Element,
    ),
    isGuard: control.hasAttribute('data-base-ui-focus-guard'),
    hasLabel: label !== null,
  }
}

/**
 * Reads where a Tab stop stands: its box, the viewport, and what stands at the centre of its lines.
 *
 * It runs in the page, where the box and what stands at a point can be read. The box that counts is the one the reader
 * sees: a control hidden to a pixel (a check box behind its label) is drawn by its label.
 *
 * @param control - The element that holds the focus.
 * @param label - The control's label, from {@link labelOf}.
 * @returns The plain facts that {@link placeProblemsOf} judges in the test.
 *
 * @example
 * ```ts
 * const place = await element.evaluate(readPlace, label)
 * ```
 */
function readPlace(control: Element, label: Element | null): StopPlace {
  const own = control.getBoundingClientRect()
  const isHidden =
    own.width < 4 || own.height < 4 || getComputedStyle(control).opacity === '0'
  const standIn = isHidden && label !== null ? label : control
  const { left, top, right, bottom } = standIn.getBoundingClientRect()
  const hits = [...standIn.getClientRects()]
    .filter((line) => line.width > 0 && line.height > 0)
    .map((line) =>
      document.elementFromPoint(
        line.left + line.width / 2,
        line.top + line.height / 2,
      ),
    )
  const covering = hits.find((hit) => hit !== null) ?? null
  return {
    isHidden,
    box: { left, top, right, bottom },
    viewport: { width: innerWidth, height: innerHeight },
    // The control, or what draws it, must show at one of its own points
    isReached: hits.some(
      (hit) => hit !== null && (standIn.contains(hit) || control.contains(hit)),
    ),
    covering:
      covering === null
        ? null
        : `<${covering.localName} class="${covering.getAttribute('class') ?? ''}">`,
  }
}

/**
 * Names a Tab stop for a failure: its tag, id and classes, and the words that name it.
 *
 * @param identity - What the page says of the stop's name.
 * @returns The name, such as `<button#save.btn> "Save"`.
 *
 * @example
 * ```ts
 * nameOf({ tag: 'button', id: 'save', className: 'btn', words: 'Save' }) // => '<button#save.btn> "Save"'
 * ```
 */
function nameOf(
  identity: Pick<StopIdentity, 'tag' | 'id' | 'className' | 'words'>,
): string {
  const id = identity.id === '' ? '' : `#${identity.id}`
  const classes = (identity.className?.trim().split(/\s+/u) ?? [])
    .map((word) => `.${word}`)
    .join('')
  return `<${identity.tag}${id}${classes}> "${identity.words}"`
}

/**
 * Lists what is wrong with where a Tab stop stands: no label to draw it, outside the viewport, or covered.
 *
 * @param hasLabel - Whether the control has a label.
 * @param place - What the page says of where the stop stands.
 * @param roundingPx - How far a box may reach past the viewport, because a browser rounds a box to the pixel.
 * @returns One line for each problem, none when the stop is in place.
 *
 * @example
 * ```ts
 * placeProblemsOf(true, place, 1) // => ['it stands outside the 1280x720 viewport, at left 289.0, …']
 * ```
 */
function placeProblemsOf(
  hasLabel: boolean,
  place: StopPlace,
  roundingPx: number,
): string[] {
  // A control with nothing on the screen to carry it leaves the reader without a mark to look for, and its place says no more
  if (place.isHidden && !hasLabel) {
    return ['it is hidden and no label draws it']
  }
  const { left, top, right, bottom } = place.box
  const problems: string[] = []
  // The reader sees the whole box only when it lies inside the viewport
  if (
    left < -roundingPx ||
    top < -roundingPx ||
    right > place.viewport.width + roundingPx ||
    bottom > place.viewport.height + roundingPx
  ) {
    problems.push(
      `it stands outside the ${String(place.viewport.width)}x${String(place.viewport.height)} viewport, at left ${left.toFixed(1)}, top ${top.toFixed(1)}, right ${right.toFixed(1)}, bottom ${bottom.toFixed(1)}`,
    )
  }
  // No line of the control shows at its own point: name what stands there instead
  if (!place.isReached) {
    problems.push(
      place.covering === null
        ? 'its centre is outside the page'
        : `${place.covering} covers its centre`,
    )
  }
  return problems
}

/**
 * Takes the picture of the viewport as it is: still, with no motion and no caret, so that two pictures differ only
 * where the focus, or a held-on class, changes what is drawn.
 *
 * The whole viewport is compared, not the control's box: a mark may be drawn off the control, on a part of it that
 * spreads over its row (`after:absolute after:inset-0`), and a change anywhere in the viewport is a change the reader
 * sees.
 *
 * @param page - The page with the stop.
 * @returns The picture's PNG.
 */
async function pictureOfViewport(page: Page): Promise<Buffer> {
  return page.screenshot({ animations: 'disabled', caret: 'hide' })
}

/**
 * Says whether the focus changes what the viewport shows: its picture with the focus on the stop against the picture
 * with the focus off it. A state that the specimen holds on is judged by its class instead: the picture with the
 * class against the picture without it, because the state draws its ring with no focus at all.
 *
 * It puts the focus back on the stop, so that the next Tab goes on from there.
 *
 * @param page - The page with the stop.
 * @param control - The element that holds the focus.
 * @param isHeldOn - Whether a class holds the stop's state on.
 * @returns Whether the stop draws a mark.
 */
async function showsAMark(
  page: Page,
  control: JSHandle<Element>,
  isHeldOn: boolean,
): Promise<boolean> {
  const focused = await pictureOfViewport(page)
  await control.evaluate((element) => {
    // Only an HTML element has a blur() to take the focus off
    if (element instanceof HTMLElement) {
      element.blur()
    }
  })
  const blurred = await pictureOfViewport(page)
  // A state held on by its class draws its ring with the class alone: take the class off to see what it adds
  if (isHeldOn) {
    await control.evaluate((element) => {
      const label =
        element instanceof HTMLInputElement ? element.labels?.[0] : undefined
      // The class comes off the stop's own box and the boxes round it, and no other held state of the page
      for (const holder of [element, label]) {
        // Up the tree from the stop, or from its label, to the root
        for (let box = holder ?? null; box !== null; box = box.parentElement) {
          box.classList.replace('is-focus', 'was-focus')
        }
      }
    })
  }
  const withoutClass = isHeldOn ? await pictureOfViewport(page) : blurred
  await control.evaluate((element) => {
    // The class goes back on, and the focus goes back to the stop
    for (const box of document.querySelectorAll('.was-focus')) {
      box.classList.replace('was-focus', 'is-focus')
    }
    // Only an HTML element has a focus() to put the focus back
    if (element instanceof HTMLElement) {
      element.focus({ preventScroll: true })
    }
  })
  return isHeldOn ? !blurred.equals(withoutClass) : !focused.equals(blurred)
}

/**
 * Tabs through the open page, once round, and lists what is wrong with each stop: its mark, its place and its cover.
 *
 * It ends when the focus leaves the page, comes back to a stop it has been at, or has gone through {@link MOST_STOPS}
 * stops (that is a fault of its own: a page that holds the focus).
 *
 * @param page - The page, whole, with the focus still on the document.
 * @returns How many stops the page has, and what is wrong with them, one line for each.
 *
 * @example
 * ```ts
 * await walkTabStops(page) // => { stops: 8, problems: ['stop 1 <button.btn.ring-none> "Save": the focus changes nothing that it draws'] }
 * ```
 */
async function walkTabStops(
  page: Page,
): Promise<{ stops: number; problems: string[] }> {
  const visited: JSHandle<Element>[] = []
  const problems: string[] = []
  let stops = 0
  // One Tab for each stop, up to the most a specimen has
  for (let tab = 0; tab < MOST_STOPS; tab++) {
    await pressTab(page)
    const element = (
      await page.evaluateHandle(() => document.activeElement)
    ).asElement()
    // The focus has left the page for the browser
    if (element === null) {
      return { stops, problems }
    }
    const isPageItself = await element.evaluate(
      (active) =>
        active === document.body || active === document.documentElement,
    )
    const hasBeenHere = await element.evaluate(
      (active, before) => before.includes(active),
      visited,
    )
    // The focus is back on the page itself, or round again to a stop it was at
    if (isPageItself || hasBeenHere) {
      return { stops, problems }
    }
    visited.push(element)
    await element.evaluate(waitUntilSettled)
    const label = await element.evaluateHandle(labelOf)
    const identity = await element.evaluate(readIdentity, label)
    // A guard of the page's own passes the focus on, so that it is no stop of the reader's
    if (identity.isGuard) {
      continue
    }
    stops += 1
    const place = await element.evaluate(readPlace, label)
    const found = placeProblemsOf(identity.hasLabel, place, ROUNDING_PX)
    // A box that is off the screen or covered shows no mark whatever it draws, and its picture would say no more
    if (
      found.length === 0 &&
      !(await showsAMark(page, element, identity.isHeldOn))
    ) {
      found.push(
        identity.isHeldOn
          ? 'its held-on class draws no ring'
          : 'the focus changes nothing that the page draws',
      )
    }
    problems.push(
      ...found.map(
        (problem) => `stop ${String(stops)} ${nameOf(identity)}: ${problem}`,
      ),
    )
  }
  problems.push(
    `the focus went through ${String(MOST_STOPS)} stops and did not leave the page`,
  )
  return { stops, problems }
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

// Each window in turn
for (const viewport of WINDOWS) {
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    test(
      `every Tab stop of a specimen page shows the focus, lies in the viewport and is not covered, in a ${viewport.name} window (${part.name})`,
      { tag: part.lane },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        // The marks are read as they stand: for this reader nothing eases in or moves
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        })
        const found: string[] = []
        let stopsOfPart = 0

        // Act
        for (const address of part.addresses) {
          await openSpecimen(page, address)
          const walked = await walkTabStops(page)
          stopsOfPart += walked.stops
          found.push(
            ...walked.problems.map((problem) => `${address}, ${problem}`),
          )
        }

        // Assert
        expect(SPECIMEN_PAGES).toEqual(
          expect.arrayContaining([
            '/specimens/checkbox--states',
            '/specimens/focus-ring--states',
            '/specimens/modal--confirm',
          ]),
        )
        // A walk that reached no stop would pass on every page
        expect(stopsOfPart).toBeGreaterThan(0)
        expect(found).toEqual([])
      },
    )
  }
}

test('the walk reports a Tab stop whose focus ring is taken off, and a held-on state that draws none, and passes the ones that draw it', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <style>
      button { margin: 8px; }
      #ringed:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
      #bare:focus-visible { outline: none; }
      #held-ringed.is-focus { outline: 3px solid #7cb7ff; outline-offset: 2px; }
    </style>
    <button id="ringed">Ringed</button>
    <button id="bare">Bare</button>
    <button id="held-ringed" class="is-focus">Held with a ring</button>
    <button id="held-bare" class="is-focus">Held with none</button>
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  expect(walked).toEqual({
    stops: 4,
    problems: [
      'stop 2 <button#bare> "Bare": the focus changes nothing that the page draws',
      'stop 4 <button#held-bare.is-focus> "Held with none": its held-on class draws no ring',
    ],
  })
})

test('the walk reports a Tab stop that something covers, a stop outside the viewport, and a hidden input that no label draws', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  // The viewport line makes a phone's browser lay the page out 800 px wide, as a desktop's does: with none a phone
  // lays it out 980 px wide and the walk names that width
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      button:focus-visible, input:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
      #covered { position: absolute; top: 200px; left: 200px; }
      .veil { position: fixed; top: 180px; left: 180px; width: 200px; height: 100px; }
      #far { position: fixed; top: 3000px; left: 0; }
      .vh { position: absolute; top: 400px; left: 400px; width: 1px; height: 1px; clip: rect(0 0 0 0); }
    </style>
    <button id="covered">Covered</button>
    <div class="veil"></div>
    <button id="far">Far</button>
    <input id="lonely" class="vh" type="checkbox" aria-label="Lonely">
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  expect(walked.stops).toBe(3)
  expect(walked.problems).toEqual([
    'stop 1 <button#covered> "Covered": <div class="veil"> covers its centre',
    expect.stringMatching(
      /^stop 2 <button#far> "Far": it stands outside the 800x600 viewport, at left 0\.0, top 3000\.0,/u,
    ),
    'stop 2 <button#far> "Far": its centre is outside the page',
    'stop 3 <input#lonely.vh> "Lonely": it is hidden and no label draws it',
  ])
})
