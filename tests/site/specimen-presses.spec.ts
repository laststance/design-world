import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Frame, Page } from '@playwright/test'

import { builtAddresses, pagesDealtOut, withOpenStates } from './built-pages.ts'
import {
  readArrivalPresses,
  readInTurnPresses,
  stageSurface,
} from './specimen-press-states.ts'
import { pageSurface, readPresses } from './specimen-presses.ts'
import type { PressState } from './specimen-presses.ts'

/**
 * A press leaves the page where it is, throws nothing from under the pointer, and leaves the focus on a control
 * (`DESIGN.md`, "Specimens", the rules "A link that leads inside a specimen does not scroll the page", "A press moves
 * nothing under the pointer" and "Focus never falls to the page body"), in every state of its specimen. Each test opens
 * every specimen page of a part and presses every shown link to a place of the page and every shown button, summary and
 * field (a hidden check box or radio through the chip that draws it), by a mouse in a laptop's window and by a finger in
 * a phone's, in the states of `tests/site/specimen-press-states.ts`: on arrival, each brought to the middle of the
 * window on the choices the page arrived with (the review of #566 found a Filter chip that moved 72px, `pr566-dr-101`);
 * in turn, after the other choices of its specimen changed and what a press brings; and in the entry's stage: where a
 * person operates a specimen to learn what it is. The page at its end and a press near the window's foot are not read:
 * they cost every pull request's Chromium run more than its 18 minutes, and no person looking for a name gains from them. A link may move 40px and a control that stays 8px, or up to 40px while the point still
 * lies inside it, 100ms after the press, and the window 40px; once the page rests the pressed control stands within 1px
 * of where it stood, what lay under the pointer of a control that left stands where it stood, and the page around the
 * stage has not moved; no other control that takes something away (remove, delete, trash, discard, clear, erase,
 * archive) may lie under the point 100ms later; a control that its press takes away (closed, removed, hidden, made
 * `inert`) leaves the focus on another control, and a link to a place keeps it, never on the page body. The reviews of
 * #242, #264, #265, #279, #306 and #318 found the faults page by page (`pr242-vl-104`, `pr265-wd-104`, `pr306-wd-102`,
 * `pr279-wd-101`, `pr318-wd-102`, `pr306-wd-101`, `pr265-wd-105`), the review of #562 and #563 the focus that fell
 * (`pr562-dr-101`, `pr563-dr-106`, `pr563-dr-104`; issue #574), and the reviews of #601 to #632 the later states (issue
 * #657); this reads every page for them.
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/**
 * How many specimen pages one test reads: each page is read in five states and in its entry's stage, so a part of ten
 * pages took up to 250s of its 400s on the development machine, and the parts are halved to keep each test well inside
 * its time on a loaded runner. The pages are dealt out to the parts ({@link pagesDealtOut}): the tea shelf's five pages
 * stood in one part, which took 150s of its 200s on CI.
 */
const PAGES_PER_TEST = 5

/** The time a test that opens a part of the specimens allows for each page: its load and its presses (a page of forty controls takes 20s). */
const MS_PER_PAGE = 40_000

/** The roles of a recorded accessibility tree that the sweep presses: its links, its buttons and its fields. */
const PRESSED_ROLE =
  /^\s*- (?:button|checkbox|combobox|link|menuitem|menuitemcheckbox|menuitemradio|option|radio|searchbox|slider|spinbutton|switch|tab|textbox|treeitem)\b/gmu

/**
 * Counts the controls of a specimen page as its recorded accessibility tree lists them
 * (`variants/<entry>/<variant>.aria.yml`, which `pnpm specimens:record` writes), the measure of what its presses cost:
 * the tea shelf lists 58 and its reads took 83 s in WebKit on the development machine, a page that lists 5 took 3 s
 * (#1061).
 *
 * {@link heaviestFirst} calls it for each specimen page as the file is read.
 *
 * @param address - A specimen page, or its open state (`?state=open`), which is counted as the page at rest.
 * @returns How many controls the tree lists; 0 for a variant whose tree is not recorded yet.
 *
 * @example
 * ```ts
 * controlsInTreeOf('/specimens/choice-overload--tea-shelf') // => 58
 * ```
 */
function controlsInTreeOf(address: string): number {
  const variant = address.replace(/^\/specimens\//u, '').replace(/\?.*$/u, '')
  const tree = new URL(
    `../../variants/${variant.slice(0, variant.indexOf('--'))}/${variant}.aria.yml`,
    import.meta.url,
  )
  // A variant whose tree is not recorded yet has nothing to count, and is dealt among the lightest
  if (!existsSync(tree)) {
    return 0
  }
  return readFileSync(tree, 'utf8').match(PRESSED_ROLE)?.length ?? 0
}

/**
 * Orders the specimen pages by the controls they hold, the most first, so that {@link pagesDealtOut} gives each part one
 * of the heaviest pages at the most. Dealt in the order of their names, two heavy pages stood in one part (the tabbed
 * table and the rule editor, 97 s of a finger's reads on the development machine) and three parts took 132 to 162 s of
 * their 200 s in WebKit on CI (#1061).
 *
 * The two sweeps of this file call it once each, as the file is read.
 *
 * @param addresses - The specimen pages, in the build's order.
 * @returns The same pages, the most controls first, pages of as many controls in the build's order.
 *
 * @example
 * ```ts
 * heaviestFirst(['/specimens/badge--dot', '/specimens/choice-overload--tea-shelf'])
 * // => ['/specimens/choice-overload--tea-shelf', '/specimens/badge--dot']
 * ```
 */
function heaviestFirst(addresses: readonly string[]): string[] {
  const controls = new Map(
    addresses.map((address) => [address, controlsInTreeOf(address)]),
  )
  return addresses.toSorted(
    (first, second) => (controls.get(second) ?? 0) - (controls.get(first) ?? 0),
  )
}

/** The window of a laptop, in px. */
const LAPTOP_WINDOW = { width: 1280, height: 720 }

/** The window of a phone, in px. */
const PHONE_WINDOW = { width: 390, height: 844 }

// A mouse in a laptop's window
test.describe('with a mouse in a laptop window', () => {
  test.use({ viewport: LAPTOP_WINDOW })
  // Two tests for each part of the specimens, the reads on arrival and in the stage and the walk in turn, so that the
  // parts run side by side and none runs near its time
  for (const part of pagesDealtOut(
    heaviestFirst(SPECIMEN_PAGES),
    PAGES_PER_TEST,
  )) {
    // protects=a press by a mouse leaves the pressed link or control, the window and the point of the press where they were, and a control that takes itself away hands the focus on; fails_when=a link scrolls the window, a button inserts a line above itself or sends the focus far, a removal slides another destructive control under the pointer, or a control that its press takes away leaves the focus on the page body, on arrival or in the stage; no_claim=a press by a key, a press with the page at its very top, and the walk in turn, which the test after it reads
    test(
      `no press by a mouse throws a link, a control or the window from under the pointer, or drops the focus to the page body, on a specimen's arrival or in its entry's stage, at 1280 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await readArrivalPresses(page, address, 'mouse')))
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )

    // protects=a press by a mouse on a specimen that the presses before it changed leaves the pressed control, the window and the point of the press where they were, and a control that takes itself away hands the focus on; fails_when=a button inserts a line above itself or sends the focus far, a removal slides another destructive control under the pointer, or a control that its press takes away leaves the focus on the page body, in turn; no_claim=a press by a key, a press with the page at its very top, and the presses on arrival and in the stage, which the test before it reads
    test(
      `no press by a mouse throws a control or the window from under the pointer, or drops the focus to the page body, when a specimen's controls are pressed in turn, at 1280 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await readInTurnPresses(page, address, 'mouse')))
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )
  }
})

// A finger in a phone's window: the touch screen gives the 44px targets and the phone's layout
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: PHONE_WINDOW, hasTouch: true, isMobile: true })
  // Two tests for each part of the specimens, the reads on arrival and in the stage and the walk in turn, so that the
  // parts run side by side and none runs near its time
  for (const part of pagesDealtOut(
    heaviestFirst(SPECIMEN_PAGES),
    PAGES_PER_TEST,
  )) {
    // protects=a tap by a finger leaves the pressed link or control, the window and the point of the press where they were, in the phone's layout, and a control that takes itself away hands the focus on; fails_when=a link scrolls the window, a button inserts a line above itself or sends the focus far, a removal slides another destructive control under the finger, or a control that its tap takes away leaves the focus on the page body, on arrival or in the stage; no_claim=a press by a key, a press with the page at its very top, and the walk in turn, which the test after it reads
    test(
      `no tap by a finger throws a link, a control or the window from under the finger, or drops the focus to the page body, on a specimen's arrival or in its entry's stage, at 390 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await readArrivalPresses(page, address, 'finger')))
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )

    // protects=a tap by a finger on a specimen that the taps before it changed leaves the pressed control, the window and the point of the press where they were, in the phone's layout, and a control that takes itself away hands the focus on; fails_when=a button inserts a line above itself or sends the focus far, a removal slides another destructive control under the finger, or a control that its tap takes away leaves the focus on the page body, in turn; no_claim=a press by a key, a press with the page at its very top, and the taps on arrival and in the stage, which the test before it reads
    test(
      `no tap by a finger throws a control or the window from under the finger, or drops the focus to the page body, when a specimen's controls are tapped in turn, at 390 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await readInTurnPresses(page, address, 'finger')))
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )
  }
})

// protects=the deal of the pages with the most controls one to a part (heaviestFirst), which counts each page's controls in
// its recorded tree; fails_when=the tree's form changes and every page counts nothing, so that two heavy pages share a part
// again (three parts took 132 to 162 s of their 200 s in WebKit, #1061); no_claim=the time of a part, which the tests'
// own times show
test('the press sweep counts over forty controls of the tea shelf in its recorded tree and deals it among the first pages, one to a part', () => {
  // Arrange
  const teaShelf = '/specimens/choice-overload--tea-shelf'

  // Act
  const controls = controlsInTreeOf(teaShelf)
  const heaviest = heaviestFirst(SPECIMEN_PAGES)
  const parts = pagesDealtOut(heaviest, PAGES_PER_TEST)

  // Assert
  // The tree lists 58 today: a floor, so that a control more or less in the specimen leaves the deal's proof alone
  expect(controls).toBeGreaterThan(40)
  // The shelf is a page of the build, so that its place below is a place in the deal and not the -1 of a page missing
  expect(heaviest).toContain(teaShelf)
  // A page among the first of the deal is the first page of its part, so no other page of those stands with it
  expect(heaviest.indexOf(teaShelf)).toBeLessThan(parts.length)
})

// The reads are tried here on pages that are wrong in one way each, so that a read that finds nothing can be told from a
// page that has nothing to find (as `specimen-fit.spec.ts` does for the fit)

/** A page of a tall document with `inner` in the middle, so that what is pressed can be brought to the middle of the window. */
function tallPageAround(inner: string, after = ''): string {
  return `<body style="margin: 0; font: 16px/22px sans-serif"><div style="height: 1400px"></div>${inner}<div style="height: 1400px"></div>${after}</body>`
}

/**
 * Presses the links or the controls of a page that a test builds, with a mouse in a laptop's window, in one state.
 *
 * @param page - The browser's page.
 * @param html - The page.
 * @param kind - The links or the controls.
 * @param state - The state the presses are made in; on arrival by default.
 * @returns The faults the read names.
 */
async function faultsOfBuiltPage(
  page: Page,
  html: string,
  kind: 'links' | 'controls',
  state: PressState = 'arrival',
): Promise<string[]> {
  await page.setViewportSize(LAPTOP_WINDOW)
  const open = async (): Promise<void> => {
    await page.setContent(html)
  }
  const arrival = await readPresses(
    pageSurface(page),
    open,
    kind,
    'mouse',
    'arrival',
    {
      kind: 'every',
    },
  )
  // On arrival the read is the one just made; in turn it walks the page afresh
  if (state === 'arrival') {
    return arrival.faults
  }
  const read = await readPresses(
    pageSurface(page),
    open,
    kind,
    'mouse',
    state,
    {
      kind: 'every',
    },
  )
  return read.faults
}

/**
 * Presses the links of a page that a test builds inside a frame of the stage's class, in the middle of a tall page
 * around it, with a mouse in a laptop's window: the surface of an entry's stage, on a page of the test's own.
 *
 * @param page - The browser's page.
 * @param inner - The specimen's page, in the frame.
 * @returns The faults the read names.
 */
async function faultsInAFrame(page: Page, inner: string): Promise<string[]> {
  await page.setViewportSize(LAPTOP_WINDOW)
  let frame: Frame | null = null
  const open = async (): Promise<void> => {
    await page.setContent(
      '<body style="margin: 0"><div style="height: 1400px"></div><iframe class="stage-frame" style="display: block; width: 800px; height: 500px; border: 0"></iframe><div style="height: 1400px"></div></body>',
    )
    const handle = await page.locator('iframe.stage-frame').elementHandle()
    frame = (await handle?.contentFrame()) ?? null
    await frame?.setContent(inner)
    await page.locator('iframe.stage-frame').evaluate((element) => {
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  }
  const surface = stageSurface(page, () => {
    // The frame is there once the page has been built
    if (frame === null) {
      throw new Error('The frame was read before the page was built.')
    }
    return frame
  })
  const read = await readPresses(surface, open, 'links', 'mouse', 'arrival', {
    kind: 'places',
  })
  return read.faults
}

// protects=the link read names a link that scrolls the window to a place far from it and leaves the focus on the body, passes a link that its page answers by itself, a link that says its scroll is the subject, and a link to a place that already stands under it, names a link under a box that says it (a mark on a box exempts nothing), and names a link in a frame whose jump scrolls the page around the frame (the entry's stage, #657); fails_when=the read presses nothing, counts the scroll of the window or of the page around a stage for nothing, or leaves a link out for a mark on a box above it; no_claim=how the specimen host answers a press (the host's own test holds that)
test(
  'the link read names a link that throws the window to a far place, one whose jump leaves the focus on the body and one whose jump in a frame scrolls the page around it, and passes a link its page answers itself, one that says its scroll is the subject, and one whose place is the link itself',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const far = '<p id="far">The place</p>'

    // Act
    const throwing = await faultsOfBuiltPage(
      page,
      tallPageAround('<a href="#far">Show the result</a>', far),
      'links',
    )
    const answered = await faultsOfBuiltPage(
      page,
      tallPageAround(
        '<a href="#far" onclick="event.preventDefault()">Show the result</a>',
        far,
      ),
      'links',
    )
    const saying = await faultsOfBuiltPage(
      page,
      tallPageAround(
        '<a href="#far" data-scrolls-by-design="the link takes the reader to the result">Show the result</a>',
        far,
      ),
      'links',
    )
    const underABox = await faultsOfBuiltPage(
      page,
      tallPageAround(
        '<div data-scrolls-by-design="the links take the reader to the result"><a href="#far">Show the result</a></div>',
        far,
      ),
      'links',
    )
    const onItself = await faultsOfBuiltPage(
      page,
      `<body style="margin: 0"><main id="top-of-it"><div style="height: 1400px"></div><a href="#top-of-it" onclick="event.preventDefault()">Open the app</a><div style="height: 1400px"></div></main></body>`,
      'links',
    )

    const framed = await faultsInAFrame(
      page,
      tallPageAround('<a href="#far">Show the result</a>', far),
    )

    // Assert
    expect(throwing).toEqual([
      'pressing a "Show the result" leads to a place of the page and leaves the focus on the page body',
      expect.stringMatching(
        /^a "Show the result" leads inside the page and rests -\d+px from where it stood \(the window scrolled \d+px\)$/u,
      ),
    ])
    expect(framed).toContainEqual(
      expect.stringMatching(
        /^pressing a "Show the result" scrolls the page around the specimen -?\d+px$/u,
      ),
    )
    expect(answered).toEqual([])
    expect(saying).toEqual([])
    // A mark on a box above a link exempts nothing: the link is pressed and named as the one without a mark
    expect(underABox).toEqual(throwing)
    expect(onItself).toEqual([])
  },
)

// protects=a link that a press never gives the focus, as Safari on a Mac gives a clicked link none, is not named for a focus on the page body that stood there before the click (#874: the docs layout's outline links), while the jump that throws the window is still named; fails_when=a link that never held the focus is named for dropping it, or its jump goes unnamed; no_claim=a link that takes the focus, whose fall the link read above names
test(
  'the link read passes a link that a press never gave the focus, whose jump leaves the focus on the body where it stood, and still names the jump that throws the window',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const far = '<p id="far">The place</p>'
    // A press down that is called off gives the link no focus, as Safari's click on a Mac gives it none
    const neverFocused = tallPageAround(
      '<a href="#far" onmousedown="event.preventDefault()">Show the result</a>',
      far,
    )

    // Act
    const faults = await faultsOfBuiltPage(page, neverFocused, 'links')

    // Assert
    expect(faults).toEqual([
      expect.stringMatching(
        /^a "Show the result" leads inside the page and rests -\d+px from where it stood \(the window scrolled \d+px\)$/u,
      ),
    ])
  },
)

// protects=the control read names a button that inserts a line above itself so that the point of the press leaves it, a button that sends the focus to a far field and scrolls the window, a button that a line above it moves 20px over a transition while the point stays inside it, and a check box that its tick lowers 1.5px, once the page rests (#657), and passes a button whose line has its room from the start; fails_when=a control that moved 23px (the dialog's Delete) passes, a move that a read at 100ms sees only part of passes, or a room that was reserved is named; no_claim=a move smaller than the 1px of a sub-pixel layout
test(
  'the control read names a button that a line inserted above it moves from under the pointer, a button that scrolls the window, and a button or a check box that rests even 1.5px from where it stood, and passes a button whose line has its room reserved',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const insertsAbove = tallPageAround(
      `<p id="note" style="margin: 0"></p><button type="button" onclick="document.getElementById('note').innerHTML = 'Saved to the shelf.<br>Nothing else changed.'" style="height: 40px">Save</button>`,
    )
    const reservesRoom = tallPageAround(
      `<p id="note" style="margin: 0; min-height: 44px"></p><button type="button" onclick="document.getElementById('note').innerHTML = 'Saved to the shelf.<br>Nothing else changed.'" style="height: 40px">Save</button>`,
    )
    const sendsFocusFar = `<body style="margin: 0"><div style="height: 1400px"></div><button type="button" onclick="document.getElementById('far').focus()" style="height: 40px">Next field</button><div style="height: 1400px"></div><input id="far" aria-label="Far field"></body>`
    const foldsAbove = tallPageAround(
      `<p id="read" style="margin: 0; height: 20px; overflow: hidden; transition: height 300ms linear">Room for Read</p><button type="button" onclick="document.getElementById('read').style.height = '0px'" style="height: 60px">Next block</button>`,
    )
    const sinks = tallPageAround(
      `<button type="button" onclick="this.style.marginTop = '1.5px'" style="height: 40px">Select Parcel 2041</button>`,
    )

    // Act
    const inserting = await faultsOfBuiltPage(page, insertsAbove, 'controls')
    const reserved = await faultsOfBuiltPage(page, reservesRoom, 'controls')
    const scrolling = await faultsOfBuiltPage(page, sendsFocusFar, 'controls')
    const folding = await faultsOfBuiltPage(page, foldsAbove, 'controls')
    const sinking = await faultsOfBuiltPage(page, sinks, 'controls')

    // Assert
    expect(inserting).toEqual([
      'button "Save" was pressed and rests 44px from where it stood (the window scrolled 0px)',
    ])
    expect(reserved).toEqual([])
    expect(scrolling).toEqual([
      expect.stringMatching(
        /^button "Next field" was pressed and rests -\d+px from where it stood \(the window scrolled \d+px\)$/u,
      ),
    ])
    expect(folding).toEqual([
      'button "Next block" was pressed and rests -20px from where it stood (the window scrolled 0px)',
    ])
    expect(sinking).toEqual([
      'button "Select Parcel 2041" was pressed and rests 2px from where it stood (the window scrolled 0px)',
    ])
  },
)

// protects=the first read of a press is taken 100ms after the press on the page's own clock, so that a test process that a loaded machine holds up still reads that moment (#874: on this Mac the confirm modal's Delete was read after its 200ms close had ended, and the read named the row's Delete it had covered); fails_when=a read made late reads the page as it stands then, or a destructive control that lies under the point at 100ms goes unnamed; no_claim=how late a page's own timers fire on a loaded machine
test(
  'the control read takes the first read 100ms after the press on the page clock, so that a test process held up names no Delete that a closing dialog covered then, and still names one that lay under the point',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const dialog = (closing: string): string =>
      `<body style="margin: 0; font: 16px/22px sans-serif"><h2 id="title" tabindex="-1">Files</h2><button type="button" style="position: fixed; top: 300px; left: 500px; width: 240px; height: 40px">Delete Launch checklist</button><div id="dialog" style="position: fixed; inset: 0; background: rgb(0 0 0 / 0.3)"><button type="button" onclick="${closing}" style="position: absolute; top: 300px; left: 500px; width: 240px; height: 40px">Delete</button></div></body>`
    // The dialog goes 250ms after its Delete, as a dialog's closing fade ends, and hands the focus to the page's heading
    const closesLate = dialog(
      "setTimeout(() => { document.getElementById('dialog').hidden = true; document.getElementById('title').focus({ preventScroll: true }) }, 250)",
    )
    const closesAtOnce = dialog(
      "document.getElementById('dialog').hidden = true; document.getElementById('title').focus({ preventScroll: true })",
    )
    // A test process that a loaded machine holds up: each of its waits lasts 300ms more than it asks for
    const heldUp = new Proxy(page, {
      get(target, property): unknown {
        // Only the wait is held up; everything else is the page's own
        if (property === 'waitForTimeout') {
          return async (timeoutMs: number): Promise<void> => {
            await target.waitForTimeout(timeoutMs + 300)
          }
        }
        const value: unknown = Reflect.get(target, property, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    await page.setViewportSize(LAPTOP_WINDOW)

    // Act
    const late = await readPresses(
      pageSurface(heldUp),
      async () => {
        await page.setContent(closesLate)
      },
      'controls',
      'mouse',
      'arrival',
      { kind: 'every' },
    )
    const atOnce = await readPresses(
      pageSurface(heldUp),
      async () => {
        await page.setContent(closesAtOnce)
      },
      'controls',
      'mouse',
      'arrival',
      { kind: 'every' },
    )

    // Assert
    expect(late.faults).toEqual([])
    expect(atOnce.faults).toEqual([
      'pressing button "Delete" leaves button "Delete Launch checklist" under the pointer',
    ])
  },
)

// protects=the read at rest waits for a button that its press faded out to be taken out of the page before it reads what lies under the pointer, so that a dialog taken out a moment after its closing transition ended is not named (#902: Base UI takes a closed dialog out in the frame that finishes its transitions, and on a loaded runner a read that came between their end and that frame found no animation and named the dialog's own "Keep project" 12px down), while a dialog that leaves its faded button moved under the pointer for good is still named; fails_when=the read takes a page whose animations have ended for one at rest while the faded button still takes the pointer, or a faded button that never goes passes; no_claim=how late a loaded machine's frames come
test(
  'the control read waits for a dialog that its press faded out to be taken out before it reads under the pointer, and still names a dialog whose faded button stays moved under the pointer',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const dialog = (leaving: string): string =>
      `<body style="margin: 0; font: 16px/22px sans-serif"><h2 id="title" tabindex="-1">Project settings</h2><div id="dialog" style="position: fixed; inset: 0; background: rgb(0 0 0 / 0.3)"><div id="card" style="position: absolute; top: 300px; left: 500px; transition: translate 200ms ease-out, opacity 200ms ease-out"><button type="button" onclick="${leaving}" style="width: 240px; height: 40px">Keep project</button></div></div></body>`
    const fadeOut =
      "document.getElementById('card').style.opacity = '0'; document.getElementById('card').style.translate = '0 12px'"
    // The card fades and moves 12px over 200ms, and the page takes the dialog out 150ms after the fade, as a frame of a loaded machine comes late
    const takenOutLate = dialog(
      `${fadeOut}; document.getElementById('card').addEventListener('transitionend', () => { setTimeout(() => { document.getElementById('dialog').remove(); document.getElementById('title').focus({ preventScroll: true }) }, 150) }, { once: true })`,
    )
    // The card fades and moves 24px, so that the point of the press lies on the card above its button, and the page takes it out as late
    const movedFarTakenOutLate = dialog(
      `${fadeOut.replace('0 12px', '0 24px')}; document.getElementById('card').addEventListener('transitionend', () => { setTimeout(() => { document.getElementById('dialog').remove(); document.getElementById('title').focus({ preventScroll: true }) }, 150) }, { once: true })`,
    ).replace(
      'position: absolute; top: 300px',
      'position: absolute; padding: 20px 0 0; top: 280px',
    )
    // The card fades and moves 12px, and its faded button stays under the pointer for good
    const leftFaded = dialog(fadeOut)

    // Act
    const late = await faultsOfBuiltPage(page, takenOutLate, 'controls')
    const movedFar = await faultsOfBuiltPage(
      page,
      movedFarTakenOutLate,
      'controls',
    )
    const left = await faultsOfBuiltPage(page, leftFaded, 'controls')

    // Assert
    expect(late).toEqual([])
    expect(movedFar).toEqual([])
    expect(left).toEqual([
      'pressing button "Keep project" takes it away and moves button "Keep project" under the pointer by 12px',
    ])
  },
)

// protects=the read at rest waits for a layer that its press slides away, marked by Base UI's `data-ending-style`, to be taken out of the page before it reads where the pressed control rests (#984: a drawer's Close read after its 150ms slide and before Base UI took the drawer out was named 360px to the side), while a layer that slides and stays is still named; fails_when=the read takes a page whose slide has ended for one at rest while the sliding part still carries its ending style, or a layer left slid out for good passes; no_claim=a layer that leaves with no ending style of Base UI's, which stays where it is drawn and is read so
test(
  'the control read waits for a drawer that its press slides away to be taken out before it reads where its Close rests, and still names a drawer that slides and stays',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const drawer = (leaving: string): string =>
      `<body style="margin: 0; font: 16px/22px sans-serif"><h2 id="title" tabindex="-1">Files</h2><div id="panel" style="position: fixed; top: 0; right: 0; width: 360px; height: 100%; background: rgb(40 40 40); transition: transform 150ms ease-in"><button type="button" onclick="${leaving}" style="position: absolute; top: 300px; left: 60px; width: 240px; height: 40px">Close</button></div></body>`
    const slideOut =
      "const panel = document.getElementById('panel'); panel.setAttribute('data-ending-style', ''); panel.style.transform = 'translateX(100%)'"
    // The drawer slides out over 150ms, and the page takes it out 150ms after the slide, as a frame of a loaded machine comes late
    const takenOutLate = drawer(
      `${slideOut}; panel.addEventListener('transitionend', () => { setTimeout(() => { panel.remove(); document.getElementById('title').focus({ preventScroll: true }) }, 150) }, { once: true })`,
    )
    // The drawer slides out and stays, its Close drawn off the window for good
    const leftSlid = drawer(slideOut)

    // Act
    const late = await faultsOfBuiltPage(page, takenOutLate, 'controls')
    const left = await faultsOfBuiltPage(page, leftSlid, 'controls')

    // Assert
    expect(late).toEqual([])
    expect(left).toEqual([
      'button "Close" was pressed and rests 360px to the side, off the pointer',
    ])
  },
)

// protects=the read of a focus that fell to the page body waits, inside the read at rest's bound, for the document to hand the focus on in a later task, as a static specimen's document does once the press's animations end (#984: the token field's Remove was named for a focus on the body that the document gave the next token a moment later), while a focus that does fall is still named; fails_when=a focus handed on a moment after the read is named as fallen, or a focus that nobody hands on passes; no_claim=a hand-over later than the read's 600ms
test(
  'the control read waits for a focus that the document hands on a moment after a removal, and still names a removal that leaves the focus on the page body',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const tokens = (removal: string): string =>
      tallPageAround(
        `<button type="button" id="next" style="height: 40px">Product</button><button type="button" onclick="${removal}" style="height: 40px">Remove design</button>`,
      )
    // The removal hides its own button, and the document gives the other token the focus 250ms later
    const handedOnLate = tokens(
      "this.hidden = true; setTimeout(() => { document.getElementById('next').focus({ preventScroll: true }) }, 250)",
    )
    // The removal hides its own button, and nobody hands the focus on
    const dropped = tokens('this.hidden = true')

    // Act
    const late = await faultsOfBuiltPage(page, handedOnLate, 'controls')
    const fallen = await faultsOfBuiltPage(page, dropped, 'controls')

    // Assert
    expect(late).toEqual([])
    expect(fallen).toEqual([
      'pressing button "Remove design" takes it away and leaves the focus on the page body',
    ])
  },
)

// protects=the control read names a removal that slides the next row's destructive control under the pointer, and passes a removal that leaves the row's room; and a walk in turn presses the Restore that the clearing of a list brings, and names it when the rows it brings back move it (#657, the pills' Restore 98px); fails_when=pressing Remove on a list that closes up passes, or a control that only a press shows is never pressed; no_claim=a list that removes by the keyboard (which hands the focus to the next row)
test(
  'the control read names a Remove whose row closes up so that the next Remove lies under the pointer, passes a Remove that leaves its row as an empty room, and in turn names the Restore that a cleared list brings and its rows move',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const rows = (removal: string): string =>
      tallPageAround(
        `<h2 id="shelf" tabindex="-1">Shelf</h2><ul style="margin: 0; padding: 0; list-style: none">${[
          'Orchard',
          'Lantern',
          'Meadow',
        ]
          .map(
            (name) =>
              `<li style="height: 44px; box-sizing: border-box"><button type="button" aria-label="Remove ${name}" onclick="${removal}" style="height: 40px">Remove ${name}</button></li>`,
          )
          .join('')}</ul>`,
      )
    // Each removal hands the focus to the list's heading, so that only the slide is read here
    const closesUp = rows(
      "this.closest('li').remove(); document.getElementById('shelf').focus({ preventScroll: true })",
    )
    const keepsRoom = rows(
      "const row = this.closest('li'); row.replaceChildren(); row.style.border = '1px dashed #888'; document.getElementById('shelf').focus({ preventScroll: true })",
    )

    const restores = tallPageAround(
      `<button type="button" onclick="document.getElementById('list').hidden = true; document.getElementById('restore').hidden = false" style="height: 40px">Clear the list</button><ul id="list" style="margin: 0; padding: 0; list-style: none"><li style="height: 44px">Orchard</li><li style="height: 44px">Lantern</li></ul><button type="button" id="restore" hidden onclick="document.getElementById('list').hidden = false" style="height: 40px">Restore</button>`,
    )

    // Act
    const closing = await faultsOfBuiltPage(page, closesUp, 'controls')
    const keeping = await faultsOfBuiltPage(page, keepsRoom, 'controls')
    const restoringOnArrival = await faultsOfBuiltPage(
      page,
      restores,
      'controls',
    )
    const restoringInTurn = await faultsOfBuiltPage(
      page,
      restores,
      'controls',
      'in-turn',
    )

    // Assert
    expect(closing).toEqual([
      'pressing button "Remove Orchard" leaves button "Remove Lantern" under the pointer',
      'pressing button "Remove Lantern" leaves button "Remove Meadow" under the pointer',
    ])
    expect(keeping).toEqual([])
    expect(restoringOnArrival).toEqual([])
    expect(restoringInTurn).toEqual([
      expect.stringMatching(
        /^button "Restore" was pressed and rests \d+px from where it stood \(the window scrolled 0px\)$/u,
      ),
    ])
  },
)

// protects=a press that lays a layer over the whole window (the backdrop of a modal menu) sends the controls after it to a fresh load, where each is pressed and judged (#850: the read checked each control under such a backdrop one by one, a quarter of a table's 100s in WebKit, and a part of five pages ran past its 200s); fails_when=a control under such a layer is never pressed, or the fault of its press on the fresh load goes unnamed; no_claim=a layer over part of the window, whose controls are still checked one by one
test(
  'the control read presses on a fresh load each control that a backdrop over the whole window lies over after a press, and names the one whose press moves it',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const backdropped = tallPageAround(
      `<button type="button" onclick="document.getElementById('backdrop').hidden = false" style="height: 40px">Open the menu</button><p id="note" style="margin: 0"></p><button type="button" onclick="document.getElementById('note').innerHTML = 'Saved to the shelf.<br>Nothing else changed.'" style="height: 40px">Save</button><button type="button" style="height: 40px">Keep</button>`,
      '<div id="backdrop" hidden style="position: fixed; inset: 0; background: rgb(0 0 0 / 0.3)"></div>',
    )

    // Act
    const faults = await faultsOfBuiltPage(page, backdropped, 'controls')

    // Assert
    expect(faults).toEqual([
      'button "Save" was pressed and rests 44px from where it stood (the window scrolled 0px)',
    ])
  },
)

// protects=a press that opens a specimen's overlay (`data-specimen-overlay`, the mark the stage's Escape reads) over the whole window, or one that holds the page behind it out of reach, has it put away by Escape, as a reader closes what is open, and the controls after it are pressed on the same load and judged (#868: a fresh load for each of the tabbed table's row menus, the rule editor's lists and the lightbox's viewer took half of a part's 200s in WebKit on CI); fails_when=a control after such an overlay waits for a fresh load, or its fault goes unnamed; no_claim=a layer with no such mark, which still sends the controls after it to a fresh load
test(
  'the control read puts away with Escape an overlay that a press opened over the whole window or over a page it holds out of reach, and presses the controls after it on the same load',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const overlaid = tallPageAround(
      `<button type="button" onclick="const menu = document.getElementById('menu'); menu.hidden = false; menu.setAttribute('data-open', ''); document.getElementById('rename').focus()" style="height: 40px">Open the menu</button><p id="note" style="margin: 0"></p><button type="button" onclick="document.getElementById('note').innerHTML = 'Saved to the shelf.<br>Nothing else changed.'" style="height: 40px">Save</button><button type="button" style="height: 40px">Keep</button>`,
      `<div id="menu" hidden data-specimen-overlay="" onkeydown="if (event.key === 'Escape') { this.hidden = true; this.removeAttribute('data-open') }" style="position: fixed; inset: 0; background: rgb(0 0 0 / 0.3)"><button type="button" id="rename">Rename</button></div>`,
    )
    // A dialog that holds the page behind it out of reach (`inert`), as a modal dialog does, and covers nothing
    const holdingOut = tallPageAround(
      `<main id="behind"><button type="button" onclick="const viewer = document.getElementById('viewer'); viewer.hidden = false; viewer.setAttribute('data-open', ''); document.getElementById('behind').inert = true; document.getElementById('next').focus()" style="height: 40px">Open the viewer</button><p id="note" style="margin: 0"></p><button type="button" onclick="document.getElementById('note').innerHTML = 'Saved to the shelf.<br>Nothing else changed.'" style="height: 40px">Save</button></main>`,
      `<div id="viewer" hidden data-specimen-overlay="" onkeydown="if (event.key === 'Escape') { this.hidden = true; this.removeAttribute('data-open'); document.getElementById('behind').inert = false }" style="position: fixed; top: 0; left: 0; width: 200px"><button type="button" id="next">Next image</button></div>`,
    )
    await page.setViewportSize(LAPTOP_WINDOW)
    let overlaidLoads = 0
    let holdingOutLoads = 0

    // Act
    const overlaidRead = await readPresses(
      pageSurface(page),
      async () => {
        overlaidLoads += 1
        await page.setContent(overlaid)
      },
      'controls',
      'mouse',
      'arrival',
      { kind: 'every' },
    )
    const holdingOutRead = await readPresses(
      pageSurface(page),
      async () => {
        holdingOutLoads += 1
        await page.setContent(holdingOut)
      },
      'controls',
      'mouse',
      'arrival',
      { kind: 'every' },
    )

    // Assert
    expect(overlaidRead.faults).toEqual([
      'button "Save" was pressed and rests 44px from where it stood (the window scrolled 0px)',
    ])
    expect(overlaidLoads).toBe(1)
    expect(holdingOutRead.faults).toEqual([
      'button "Save" was pressed and rests 44px from where it stood (the window scrolled 0px)',
    ])
    expect(holdingOutLoads).toBe(1)
  },
)

// protects=the control read names a control that its press takes away with the focus left on the page body, and passes one that hands the focus to the button that opened the thing; and it names a bar docked at the window's foot whose answer goes and writes a line above the page under it, which then moves under the pointer (#657, the cookie answer line 18px); fails_when=a Close that hides its notice and drops the focus passes, a Close that gives the focus back to its opener is named, or a page that moved under a bar that went passes; no_claim=the controls that only appear after a press, a control that never held the focus (Safari gives a pressed button none, #850), and where the focus goes when it does not fall (the specimen's own tests hold that)
test(
  'the control read names a Close that takes itself away and leaves the focus on the page body, and a docked answer that goes and moves the page under the pointer, and passes a Close that gives the focus back to the button that opened the notice, a Close that goes before its press could give it the focus and an answer whose line kept its room',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const notice = (closing: string): string =>
      tallPageAround(
        `<button type="button" id="opener" style="height: 44px">Show the notice</button><div id="notice"><p style="margin: 0">Saved to the shelf.</p><button type="button" onclick="${closing}" style="height: 44px">Close</button></div>`,
      )
    const dropping = notice("this.parentElement.style.visibility = 'hidden'")
    const handing = notice(
      "this.parentElement.style.visibility = 'hidden'; document.getElementById('opener').focus({ preventScroll: true })",
    )
    const goneFirst = tallPageAround(
      `<button type="button" id="opener" style="height: 44px">Show the notice</button><div id="notice"><p style="margin: 0">Saved to the shelf.</p><button type="button" onpointerdown="this.parentElement.style.visibility = 'hidden'" style="height: 44px">Close</button></div>`,
    )
    const docked = (answerRoom: string): string =>
      `<body style="margin: 0; font: 16px/22px sans-serif"><button type="button" id="settings" style="height: 44px">Cookie settings</button><p id="answer" style="margin: 0; ${answerRoom}"></p><div style="height: 3000px">The shop</div><div id="bar" style="position: fixed; right: 0; bottom: 0; left: 0; padding: 16px; background: #eee"><button type="button" onclick="document.getElementById('answer').textContent = 'Cookie answer: all cookies.'; document.getElementById('bar').hidden = true; document.getElementById('settings').focus({ preventScroll: true })" style="height: 44px">Accept all cookies</button></div></body>`

    // Act
    const dropped = await faultsOfBuiltPage(page, dropping, 'controls')
    const handed = await faultsOfBuiltPage(page, handing, 'controls')
    const neverHeld = await faultsOfBuiltPage(page, goneFirst, 'controls')
    const pushing = await faultsOfBuiltPage(page, docked(''), 'controls')
    const keepingRoom = await faultsOfBuiltPage(
      page,
      docked('min-height: 22px'),
      'controls',
    )

    // Assert
    expect(dropped).toEqual([
      'pressing button "Close" takes it away and leaves the focus on the page body',
    ])
    expect(handed).toEqual([])
    // A control that goes as the pointer comes down never holds the focus, as a button never does in Safari: the focus
    // stood on the page body before the press, and nothing fell (#850)
    expect(neverHeld).toEqual([])
    expect(pushing).toEqual([
      'pressing button "Accept all cookies" takes it away and moves div "The shop" under the pointer by 22px',
    ])
    expect(keepingRoom).toEqual([])
  },
)

// protects=a radio that a static specimen hides and its label draws (`.sp input.vh`) is pressed through that label, from the choices the page arrived with, and a chip whose press hides the items above it is named; and in turn a chip is pressed under the first choice of a group above it too (#578: Columns 1 and a Filter chip); fails_when=the read skips a label that draws a hidden radio (pr566-dr-101), judges a chip only on the choices of the chips pressed before it, walks a group only forward, or names a filter whose hidden items keep their cells; no_claim=a label that draws a control the page shows itself (the control is pressed)
test(
  'the control read presses a chip that a hidden radio draws on the choices the page arrived with, names one whose press hides the items above it, and passes one whose hidden items keep their cells; and names a chip that moves only under the first choice of a group above it',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const chips = (hiding: string): string =>
      tallPageAround(
        `<style>.vh { position: absolute; inset: 0; opacity: 0; pointer-events: none } label { position: relative; display: inline-block; height: 44px } li { height: 44px } body:has(#only-boats:checked) li.pier { ${hiding} } body:has(#short:checked) ul { height: 44px; overflow: hidden }</style><label><input class="vh" type="radio" name="size" checked> Tall</label><label><input class="vh" type="radio" name="size" id="short"> Short</label><ul style="margin: 0"><li class="boat">Boat</li><li class="pier">Pier</li><li class="pier">Pier</li></ul><label><input class="vh" type="radio" name="filter" checked> All</label><label><input class="vh" type="radio" name="filter" id="only-boats"> Boats</label>`,
      )
    const hidesAbove = chips('display: none')
    const keepsCells = chips('visibility: hidden')
    const chipStyle =
      '<style>html { scroll-padding: 64px } .vh { position: absolute; inset: 0; margin: 0; opacity: 0; pointer-events: none } label { position: relative; display: inline-block; height: 44px }</style>'
    const underFirstChoice = tallPageAround(
      `${chipStyle}<style>li { height: 44px } body:has(#one-column:checked):has(#few:checked) li.extra { display: none }</style><label><input class="vh" type="radio" name="columns" id="one-column"> One column</label><label><input class="vh" type="radio" name="columns" checked> Three columns</label><ul style="margin: 0"><li class="extra">Extra</li><li>Kept</li></ul><label><input class="vh" type="radio" name="filter" checked> All</label><label><input class="vh" type="radio" name="filter" id="few"> Few</label>`,
    )

    // Act
    const hiding = await faultsOfBuiltPage(page, hidesAbove, 'controls')
    const keeping = await faultsOfBuiltPage(page, keepsCells, 'controls')
    const firstChoiceOnArrival = await faultsOfBuiltPage(
      page,
      underFirstChoice,
      'controls',
    )
    const firstChoiceInTurn = await faultsOfBuiltPage(
      page,
      underFirstChoice,
      'controls',
      'in-turn',
    )

    // Assert
    expect(hiding).toEqual([
      'label "Boats" was pressed and rests -88px from where it stood (the window scrolled 0px)',
    ])
    expect(keeping).toEqual([])
    expect(firstChoiceOnArrival).toEqual([])
    expect(firstChoiceInTurn).toContainEqual(
      'label "Few" was pressed and rests -44px from where it stood (the window scrolled 0px)',
    )
  },
)

// protects=a button that a gate keeps off is pressed on once the fields of the gate hold what they ask for; fails_when=the read presses Delete with the fields empty and never sees the line that its press inserts; no_claim=a gate that asks for anything but words after "Type" and before "to"
test(
  'the control read types what a gate asks for before it presses the button the gate keeps off, so that the line the press inserts above the button is found',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const gated = tallPageAround(
      `<label for="gate">Type erase to confirm</label><input id="gate"><p id="note" style="margin: 0"></p><button type="button" aria-disabled="true" onclick="if (document.getElementById('gate').value === 'erase') { document.getElementById('note').innerHTML = 'Erasing.<br>Please wait.' }" style="height: 40px">Go on</button>`,
    )

    // Act
    const faults = await faultsOfBuiltPage(page, gated, 'controls')

    // Assert
    expect(faults).toEqual([
      'button "Go on" was pressed and rests 44px from where it stood (the window scrolled 0px)',
    ])
  },
)
