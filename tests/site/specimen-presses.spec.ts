import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { openSpecimen } from './specimen-feedback.ts'
import { readPresses } from './specimen-presses.ts'
import type { PressMode } from './specimen-presses.ts'

/**
 * A press leaves the page where it is, throws nothing from under the pointer, and leaves the focus on a control
 * (`DESIGN.md`, "Specimens", the rules "A link that leads inside a specimen does not scroll the page", "A press moves
 * nothing under the pointer" and "Focus never falls to the page body"). Each test
 * opens every specimen page of a part and presses every shown link to a place of the page and every shown button,
 * summary and field (a hidden check box or radio through the chip that draws it, each choice on the choices the page
 * arrived with: the review of #566 found a Filter chip that moved 72px, `pr566-dr-101`), brought to the middle of the
 * window first: by a mouse in a laptop's window and by a finger in a phone's. A link may move 40px; a control that stays may move 8px, or up to 40px while the point of the press still
 * lies inside it, and the window may scroll 40px; no other control that takes something away (remove, delete, trash,
 * discard, clear, erase, archive) may lie under the point 100ms later; and a link or a control that its press takes
 * away (closed, removed, hidden, made `inert`) leaves the focus on another control, never on the page body. The reviews
 * of #242, #264, #265, #279, #306 and #318 found the faults page by page (`pr242-vl-104`, `pr265-wd-104`, `pr306-wd-102`,
 * `pr279-wd-101`, `pr318-wd-102`, `pr306-wd-101`, `pr265-wd-105`), and the review of #562 and #563 the focus that fell
 * (`pr562-dr-101`, `pr563-dr-106`, `pr563-dr-104`; issue #574); this reads every page for them.
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page: its load and its presses (a page of forty controls takes 20s). */
const MS_PER_PAGE = 40_000

/** The window of a laptop, in px. */
const LAPTOP_WINDOW = { width: 1280, height: 720 }

/** The window of a phone, in px. */
const PHONE_WINDOW = { width: 390, height: 844 }

/**
 * Presses the links and then the controls of one specimen page, each pass on a fresh load.
 *
 * @param page - The browser's page, in the window and with the touch screen the mode needs.
 * @param address - The specimen's page, from the build's own files.
 * @param mode - A mouse or a finger.
 * @returns One line for each fault, with the address and the device, none for a page whose presses move nothing.
 */
async function pressFaultsOfPage(
  page: Page,
  address: string,
  mode: PressMode,
): Promise<string[]> {
  const faults: string[] = []
  // The links on one load of the page, and the controls on another: a press of one kind leaves the other as it found it
  for (const kind of ['links', 'controls'] as const) {
    const read = await readPresses(
      page,
      async () => {
        await openSpecimen(page, address)
      },
      kind,
      mode,
    )
    faults.push(...read.faults.map((fault) => `${address} (${mode}): ${fault}`))
  }
  return faults
}

// A mouse in a laptop's window
test.describe('with a mouse in a laptop window', () => {
  test.use({ viewport: LAPTOP_WINDOW })
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    // protects=a press by a mouse leaves the pressed link or control, the window and the point of the press where they were, and a control that takes itself away hands the focus on; fails_when=a link scrolls the window, a button inserts a line above itself or sends the focus far, a removal slides another destructive control under the pointer, or a control that its press takes away leaves the focus on the page body; no_claim=the controls that only appear after a press (menu items, a dialog's buttons)
    test(
      `no press by a mouse throws a link, a control or the window from under the pointer, or drops the focus to the page body, at 1280 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await pressFaultsOfPage(page, address, 'mouse')))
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
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    // protects=a tap by a finger leaves the pressed link or control, the window and the point of the press where they were, in the phone's layout, and a control that takes itself away hands the focus on; fails_when=a link scrolls the window, a button inserts a line above itself or sends the focus far, a removal slides another destructive control under the finger, or a control that its tap takes away leaves the focus on the page body; no_claim=the controls that only appear after a press (menu items, a dialog's buttons)
    test(
      `no tap by a finger throws a link, a control or the window from under the finger, or drops the focus to the page body, at 390 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          found.push(...(await pressFaultsOfPage(page, address, 'finger')))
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

// The reads are tried here on pages that are wrong in one way each, so that a read that finds nothing can be told from a
// page that has nothing to find (as `specimen-fit.spec.ts` does for the fit)

/** A page of a tall document with `inner` in the middle, so that what is pressed can be brought to the middle of the window. */
function tallPageAround(inner: string, after = ''): string {
  return `<body style="margin: 0; font: 16px/22px sans-serif"><div style="height: 1400px"></div>${inner}<div style="height: 1400px"></div>${after}</body>`
}

/**
 * Presses the links or the controls of a page that a test builds, with a mouse in a laptop's window.
 *
 * @param page - The browser's page.
 * @param html - The page.
 * @param kind - The links or the controls.
 * @returns The faults the read names.
 */
async function faultsOfBuiltPage(
  page: Page,
  html: string,
  kind: 'links' | 'controls',
): Promise<string[]> {
  await page.setViewportSize(LAPTOP_WINDOW)
  const read = await readPresses(
    page,
    async () => {
      await page.setContent(html)
    },
    kind,
    'mouse',
  )
  return read.faults
}

// protects=the link read names a link that scrolls the window to a place far from it, and passes a link that its page answers by itself, a link that says its scroll is the subject, and a link to a place that already stands under it, and names a link under a box that says it (a mark on a box exempts nothing); fails_when=the read presses nothing, or counts the scroll of the window for nothing, or leaves a link out for a mark on a box above it; no_claim=how the specimen host answers a press (the host's own test holds that)
test(
  'the link read names a link that throws the window to a far place, and passes a link its page answers itself, one that says its scroll is the subject, and one whose place is the link itself',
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

    // Assert
    expect(throwing).toEqual([
      expect.stringMatching(
        /^a "Show the result" leads inside the page and moves -?\d+px \(the window scrolled \d+px\)$/u,
      ),
    ])
    expect(answered).toEqual([])
    expect(saying).toEqual([])
    // A mark on a box above a link exempts nothing: the link is pressed and named as the one without a mark
    expect(underABox).toEqual(throwing)
    expect(onItself).toEqual([])
  },
)

// protects=the control read names a button that inserts a line above itself so that the point of the press leaves it, a button that sends the focus to a far field and scrolls the window, and passes a button whose line has its room from the start; fails_when=a control that moved 23px (the dialog's Delete) passes, or a room that was reserved is named; no_claim=how far a transition has run at 100ms
test(
  'the control read names a button that a line inserted above it moves from under the pointer and a button that scrolls the window, and passes a button whose line has its room reserved',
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

    // Act
    const inserting = await faultsOfBuiltPage(page, insertsAbove, 'controls')
    const reserved = await faultsOfBuiltPage(page, reservesRoom, 'controls')
    const scrolling = await faultsOfBuiltPage(page, sendsFocusFar, 'controls')

    // Assert
    expect(inserting).toEqual([
      expect.stringMatching(
        /^button "Save" was pressed and moves 44px \(the window scrolled 0px\)$/u,
      ),
    ])
    expect(reserved).toEqual([])
    expect(scrolling).toEqual([
      expect.stringMatching(
        /^button "Next field" was pressed and moves -?\d+px \(the window scrolled \d+px\)$/u,
      ),
    ])
  },
)

// protects=the control read names a removal that slides the next row's destructive control under the pointer, and passes a removal that leaves the row's room; fails_when=pressing Remove on a list that closes up passes; no_claim=a list that removes by the keyboard (which hands the focus to the next row)
test(
  'the control read names a Remove whose row closes up so that the next Remove lies under the pointer, and passes a Remove that leaves its row as an empty room',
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

    // Act
    const closing = await faultsOfBuiltPage(page, closesUp, 'controls')
    const keeping = await faultsOfBuiltPage(page, keepsRoom, 'controls')

    // Assert
    expect(closing).toEqual([
      'pressing button "Remove Orchard" leaves button "Remove Lantern" under the pointer',
      'pressing button "Remove Lantern" leaves button "Remove Meadow" under the pointer',
    ])
    expect(keeping).toEqual([])
  },
)

// protects=the control read names a control that its press takes away with the focus left on the page body, and passes one that hands the focus to the button that opened the thing; fails_when=a Close that hides its notice and drops the focus passes, or a Close that gives the focus back to its opener is named; no_claim=the controls that only appear after a press, and where the focus goes when it does not fall (the specimen's own tests hold that)
test(
  'the control read names a Close that takes itself away and leaves the focus on the page body, and passes a Close that gives the focus back to the button that opened the notice',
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

    // Act
    const dropped = await faultsOfBuiltPage(page, dropping, 'controls')
    const handed = await faultsOfBuiltPage(page, handing, 'controls')

    // Assert
    expect(dropped).toEqual([
      'pressing button "Close" takes it away and leaves the focus on the page body',
    ])
    expect(handed).toEqual([])
  },
)

// protects=a radio that a static specimen hides and its label draws (`.sp input.vh`) is pressed through that label, from the choices the page arrived with, and a chip whose press hides the items above it is named; fails_when=the read skips a label that draws a hidden radio (the CSS grid specimen's Filter chips moved 72px up unseen, pr566-dr-101), judges a chip on the choices of the chips pressed before it (a Short chip above that folds the list hid the move), or names a filter whose hidden items keep their cells; no_claim=a label that draws a control the page shows itself (the control is pressed)
test(
  'the control read presses a chip that a hidden radio draws on the choices the page arrived with, names one whose press hides the items above it, and passes one whose hidden items keep their cells',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const chips = (hiding: string): string =>
      tallPageAround(
        `<style>.vh { position: absolute; inset: 0; opacity: 0; pointer-events: none } label { position: relative; display: inline-block; height: 44px } li { height: 44px } body:has(#only-boats:checked) li.pier { ${hiding} } body:has(#short:checked) ul { height: 44px; overflow: hidden }</style><label><input class="vh" type="radio" name="size" checked> Tall</label><label><input class="vh" type="radio" name="size" id="short"> Short</label><ul style="margin: 0"><li class="boat">Boat</li><li class="pier">Pier</li><li class="pier">Pier</li></ul><label><input class="vh" type="radio" name="filter" checked> All</label><label><input class="vh" type="radio" name="filter" id="only-boats"> Boats</label>`,
      )
    const hidesAbove = chips('display: none')
    const keepsCells = chips('visibility: hidden')

    // Act
    const hiding = await faultsOfBuiltPage(page, hidesAbove, 'controls')
    const keeping = await faultsOfBuiltPage(page, keepsCells, 'controls')

    // Assert
    expect(hiding).toEqual([
      expect.stringMatching(
        /^label "Boats" was pressed and moves -88px \(the window scrolled 0px\)$/u,
      ),
    ])
    expect(keeping).toEqual([])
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
      expect.stringMatching(
        /^button "Go on" was pressed and moves 44px \(the window scrolled 0px\)$/u,
      ),
    ])
  },
)
