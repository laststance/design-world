import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

import { readPageOverflow } from '../../lib/page-overflow.ts'

import { builtAddresses, pagesDealtOut, withOpenStates } from './built-pages.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { touchScreenTest as test } from './touch-screen.ts'

// A browser is launched once for the file with a touch screen as its one pointer, as a tablet's is (`touch-screen.ts`); a
// phone is a mobile browser on top of that. A describe group cannot launch its own browser.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

/** The time a test that opens a part of the build's pages allows for each page: its load, its islands and its scan. */
const MS_PER_PAGE = 8_000

/**
 * The pages whose targets cost more than a part of ten pages can give them, each measured in parts of its own, each a
 * test of its own at a test's own 30 s (as `pointer-targets.spec.ts` cuts the Components index for a mouse). The A to Z
 * index's 1,725 targets took 17.0 s at 768 px in the iPhone project on the development machine, and the part of ten
 * pages that held it took up to 66 s of its 80 s on CI's iPhone; the Components index's 417 targets at 1024 px took
 * 13.6 s there, and its part up to 60 s of 80 s (#1061). Six parts keep each near a third of its time on CI.
 */
const PARTS_OF_PAGE: Readonly<Record<string, number>> = {
  '/atlas/a-z': 6,
  '/atlas/components': 6,
}

/** The specimens' pages: bare documents of a fake application, without the site's top bar. */
const SPECIMEN_PAGE = /^\/specimens\//u

/**
 * The screens that a finger is the reader's pointer on: a phone, which is a mobile browser, and two widths of a tablet
 * (an iPad's two portrait widths), whose one pointer is the screen.
 */
const SCREENS = [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
  { name: 'a tablet 1024 px wide', width: 1024, height: 1366, isPhone: false },
]

/**
 * Opens a page of the build and waits until it is whole: its islands run, and a specimen's page shows its specimen. A
 * scan made before that would pass on a page that is not there yet.
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  // An exhibition's pieces load once their islands have hydrated: a piece that is not there yet is no piece to scan
  await expect(
    page.locator('[data-exhibition-piece]:not(:has([data-piece]))'),
  ).toHaveCount(0)
  // A specimen's page says when its specimen runs
  if (SPECIMEN_PAGE.test(address)) {
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
  }
}

test('on a phone the top bar and the entry page offer targets that a finger presses over 44 by 44 px', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const controls = [
    page.getByRole('link', { name: 'Design World', exact: true }).first(),
    page.getByRole('button', { name: 'Menu' }),
    page.getByRole('button', { name: 'Search' }).first(),
    // The footer has a link of the same name, so the top bar's is asked for by its place
    page.getByRole('banner').getByRole('link', { name: 'GitHub', exact: true }),
    page.getByRole('button', { name: 'Copy page' }),
    page.getByRole('link', { name: 'Report a problem' }),
    page.getByRole('tab', { name: 'Push' }),
    page.getByRole('button', { name: 'Accessibility tree' }),
    page.getByRole('link', { name: 'Open in a new tab' }),
  ]

  // Act
  const areas = []
  // Each control is measured where a finger lands on it; one that no finger can press has no area
  for (const control of controls) {
    areas.push(await hitAreaOf(control))
  }

  // Assert
  expect(areas).toHaveLength(9)
  expect(areas.filter((area) => area === null || !area.isEnough)).toEqual([])
})

/**
 * Measures whether the open page is wider than its window and formats the failure line when it is.
 *
 * @param page - The browser's page, already loaded.
 * @param address - The address open on the page.
 * @returns The failure line naming the element that reaches furthest, or `null` when the page fits.
 */
async function overflowLineOf(
  page: Page,
  address: string,
): Promise<string | null> {
  const { overflowPx, furthest } = await page.evaluate(readPageOverflow)
  return overflowPx > 0
    ? `${address}: ${String(overflowPx)}px wider than the window, furthest ${String(furthest)}`
    : null
}

// Every page of the build, the specimens' pages too, at each screen that a finger is the pointer of, in parts of ten
// pages dealt out across the build (`pagesDealtOut`), each a test of its own so that the part that fails names itself,
// and each page of PARTS_OF_PAGE in parts of its targets. The pages come from the build's own files, so a page is under
// the rule from the build that first writes it: the index of each area, each entry, the decisions.
for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    // Each part of the build's pages, without the pages that are measured in parts of their own
    for (const part of pagesDealtOut(
      withOpenStates(builtAddresses('.html')).filter(
        (address) => PARTS_OF_PAGE[address] === undefined,
      ),
    )) {
      test(`on ${screen.name} every link and control of ${part.name} takes a press of a finger over 44 by 44 px${screen.isPhone ? '' : ' and no page is wider than its window'}`, async ({
        page,
      }) => {
        // Arrange
        // The test opens each page of its part once, so the time it has grows with the part
        test.setTimeout(MS_PER_PAGE * part.addresses.length)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        const smallTargets: string[] = []
        const widePages: string[] = []

        // Act
        // Each page: where a finger lands on every target, the stretched ::after of a row counted and what covers
        // a target taken away; on a tablet, also how far the page reaches past its window without a second page load
        for (const address of part.addresses) {
          await openWhole(page, address)
          const overflow = screen.isPhone
            ? null
            : await overflowLineOf(page, address)
          // A tablet page wider than its window records the element that reaches furthest
          if (overflow !== null) {
            widePages.push(overflow)
          }
          // The sweep asks only whether each target is enough, so a stretched row is not asked about cell by cell
          const areas = await measureHitAreas(page.locator('html'), {
            stopWhenEnough: true,
          })
          smallTargets.push(
            ...areas
              .filter((area) => !area.isEnough)
              .map(
                (area) =>
                  `${address} ${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
              ),
          )
        }

        // Assert
        expect(widePages).toEqual([])
        expect(smallTargets).toEqual([])
      })
    }

    // Each page whose targets are measured in parts of its own
    for (const [address, parts] of Object.entries(PARTS_OF_PAGE)) {
      // Each part of the page's targets, a test of its own
      for (let part = 1; part <= parts; part += 1) {
        test(`on ${screen.name} every link and control of part ${String(part)} of ${String(parts)} of ${address} takes a press of a finger over 44 by 44 px${screen.isPhone ? '' : ' and the page is no wider than its window'}`, async ({
          page,
        }) => {
          // Arrange
          // A page of the list that the build no longer writes would be measured as the page not found
          expect(builtAddresses('.html')).toContain(address)
          await page.emulateMedia({ reducedMotion: 'reduce' })
          await openWhole(page, address)

          // Act
          // On a tablet, also how far the page reaches past its window
          const overflow = screen.isPhone
            ? null
            : await overflowLineOf(page, address)
          const areas = await measureHitAreas(page.locator('html'), {
            stopWhenEnough: true,
            part: { index: part, count: parts },
          })
          const smallTargets = areas
            .filter((area) => !area.isEnough)
            .map(
              (area) =>
                `${address} ${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
            )

          // Assert
          // A part that measured no target would pass on nothing
          expect(areas.length).toBeGreaterThan(10)
          expect(overflow).toBeNull()
          expect(smallTargets).toEqual([])
        })
      }
    }
  })
}

test.describe('a tablet 768 px wide: overflow measure', () => {
  test.use({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: false,
  })

  test('a 768 px tablet window has a coarse pointer and names the furthest element of a page built wider than 768 px', async ({
    page,
  }) => {
    // Arrange
    await page.setContent(`
      <!doctype html>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <body style="margin: 0">
        <div class="wide-tablet" style="width: 900px">Too wide</div>
      </body>`)

    // Act
    const hasCoarsePointer = await page.evaluate(
      () => matchMedia('(any-pointer: coarse)').matches,
    )
    const result = await page.evaluate(readPageOverflow)

    // Assert
    expect(hasCoarsePointer).toBe(true)
    expect(result).toEqual({
      overflowPx: 132,
      furthest: 'div.wide-tablet "Too wide" right=900',
    })
  })
})

test.describe('the top bar on a tablet 768 px wide', () => {
  test.use({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: true,
  })

  // protects=a touch screen's top bar keeps the site's name and the GitHub pill, and its search field, which shows its
  // word at this width, has no key at its end, since a touch screen has no key; fails_when=the key hint (⌘K or Ctrl K) is
  // drawn under a coarse pointer, or the name or the pill is gone or loses its grey; no_claim=the key on a fine pointer
  // (header.spec.ts, a desktop's test)
  test('on a tablet the top bar holds the site\'s name, the search field with its word and no key at its end, and a dark grey "GitHub" pill', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    const header = page.locator('[data-blume-header]')
    const searchField = header.getByRole('button', { name: 'Search' })

    // Act
    const hasFinePointer = await page.evaluate(
      () => matchMedia('(pointer: fine)').matches,
    )
    const keyAtTheFieldsEnd = await searchField.evaluate(
      (field) => getComputedStyle(field, '::after').content,
    )
    const fieldsWord = await searchField.evaluate(
      (field) => getComputedStyle(field, '::before').content,
    )

    // Assert
    expect(hasFinePointer).toBe(false)
    expect(keyAtTheFieldsEnd).toBe('none')
    expect(fieldsWord).toBe('"Search or describe a UI"')
    await expect(
      header.getByRole('link', { name: 'Design World' }),
    ).toBeVisible()
    await expect(header.getByRole('link', { name: 'GitHub' })).toHaveCSS(
      'background-color',
      'rgb(46, 46, 46)',
    )
  })
})

test('on a phone the rows of the menu are targets that a finger presses over 44 by 44 px', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.locator('#blume-nav-drawer')
  await expect(
    menu.getByRole('link', { name: 'Drawer', exact: true }),
  ).toBeVisible()

  // Act
  // The test asks only whether each row is enough, as the sweep does: spread through cell by cell, the 214 rows took
  // 9.2 s, a CPU four times slower ran out of the test's 30 s, and the window round each row's middle gives the same
  // verdicts in 1.4 s (#622)
  const areas = await measureHitAreas(menu, { stopWhenEnough: true })

  // Assert
  // The menu lists the page tree, so it holds a row for each entry
  expect(areas.length).toBeGreaterThan(50)
  expect(
    areas.filter((area) => !area.isEnough).map((area) => area.target),
  ).toEqual([])
})

// The specimen starts at 420 px on a phone, high on the page: a window of 520 px is where its strip is low on the screen
// and most of the stage lies below the edge. The window is the context's own, as `page.setViewportSize` never returns in
// Firefox once the context is a mobile one (`isMobile`, which this file sets)
test.describe('in a phone window of 520 px', () => {
  test.use({ viewport: { width: 390, height: 520 } })

  test('on a phone a reader who leaves the specimen by its strip keeps their place: focus goes back to "Operate the specimen", though most of that button is below the screen\'s edge, and the page does not scroll', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/atlas/components/drawer')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-phase', 'ready')
    const operate = page.getByRole('button', { name: 'Operate the specimen' })
    await operate.tap()
    await expect(view).toHaveAttribute('data-entered', '')
    // The strip, at the view's top, low on the screen, and most of the stage
    // below the screen's edge, as a reader who scrolled the page up to the specimen's top sees it
    const before = await view.evaluate((element) => {
      // A whole pixel: WebKit scrolls to whole pixels only, and Chromium to a part of one
      scrollTo(
        0,
        Math.round(element.getBoundingClientRect().top + scrollY - 420),
      )
      const box = element.getBoundingClientRect()
      return {
        scrollY,
        stripTop: Math.round(box.top),
        isMostBelowTheEdge: box.bottom - innerHeight > box.height / 2,
      }
    })

    // Act
    await page.getByRole('button', { name: 'Leave the specimen' }).tap()
    await expect(operate).toBeFocused()
    const scrollAfter = await page.evaluate(() => scrollY)

    // Assert
    // Where the strip stood, whether more than half the stage was below the screen's edge, and how far the page scrolled
    expect([
      before.stripTop,
      before.isMostBelowTheEdge,
      scrollAfter - before.scrollY,
    ]).toEqual([420, true, 0])
    await expect(view).not.toHaveAttribute('data-entered')
  })
})

test('on a phone the buttons inside a specimen are targets that a finger presses over 44 by 44 px', async ({
  page,
}) => {
  // Arrange
  await page.goto('/specimens/modal--confirm')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Act
  const cancel = await hitAreaOf(page.getByRole('button', { name: 'Cancel' }))
  const confirm = await hitAreaOf(
    page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }),
  )

  // Assert
  expect([cancel?.isEnough, confirm?.isEnough]).toEqual([true, true])
})

// The scan that the tests above run on the build must itself fail on a target that is too small, and must not on one
// that is not: each page below is built to be wrong, or right, in one way.

test('on a phone the scan names a link 30 px high, a target that a finger presses over 200 by 30 px only', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <a href="#a" style="display: block; width: 200px; height: 30px">Thirty</a>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(
    areas.map((area) => [area.hit.width, area.hit.height, area.isEnough]),
  ).toEqual([[200, 30, false]])
})

test('on a phone the scan names a link 32 px wide and 44 px high: a target is 44 px wide as well as high', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <a href="#a" style="display: block; width: 32px; height: 44px">Atlas</a>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(
    areas.map((area) => [area.hit.width, area.hit.height, area.isEnough]),
  ).toEqual([[32, 44, false]])
})

test('on a phone the scan names a link inside a sentence: its words are a target as high as a line, whatever the sentence around it', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0; font: 16px/1.25 sans-serif">
      <p style="margin: 0; padding: 12px 0">Read the <a href="#a">drawer entry</a> before you build one.</p>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(areas.map((area) => area.isEnough)).toEqual([false])
})

test('on a phone the scan names a link of 44 px that a bar fixed over its lower part leaves 30 px of to press', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <a href="#a" style="display: block; width: 200px; height: 44px; margin-top: 100px">Covered</a>
      <div style="position: fixed; top: 130px; left: 0; right: 0; height: 200px; background: #444"></div>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  // The link's own box is 44 px high, so a test of the box alone would pass it
  expect(
    areas.map((area) => [
      area.box.height,
      area.hit.width,
      area.hit.height,
      area.isEnough,
    ]),
  ).toEqual([[44, 200, 30, false]])
})

test('on a phone the scan reads a scrolling row at rest: its last link is a target 80 px wide, though the step over the end of the row is still drawn when the scan brings the link to the middle', async ({
  page,
}) => {
  // Arrange
  // The row marks its end from its scroll event, as the stage's tab track does: a step stands over the right end while
  // more links lie beyond it, and goes once the row has come to its end
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      #frame { position: relative; width: 160px; }
      #row { display: flex; overflow-x: auto; scrollbar-width: none; }
      #row a { flex: none; box-sizing: border-box; width: 80px; height: 44px; }
      #step { position: absolute; top: 0; right: 0; width: 44px; height: 44px; background: #444; }
    </style>
    <body style="margin: 0">
      <div id="frame">
        <div id="row"><a href="#a">One</a><a href="#b">Two</a><a href="#c">Three</a><a href="#d">Four</a></div>
        <div id="step"></div>
      </div>
      <script>
        const row = document.getElementById('row')
        const step = document.getElementById('step')
        const mark = () => {
          const isMoreAfter = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
          step.style.visibility = isMoreAfter ? 'visible' : 'hidden'
        }
        row.addEventListener('scroll', mark)
        mark()
      </script>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  // The row's last link lies under the step for as long as the row has not marked that it is at its end
  expect(
    areas.map((area) => [area.target.split('"')[1], area.isEnough]),
  ).toEqual([
    ['One', true],
    ['Two', true],
    ['Three', true],
    ['Four', true],
  ])
  expect(areas.at(-1)?.hit.width).toBe(80)
})

test('on a phone the scan passes a row link whose box is 20 px high when its stretched ::after makes the whole row, 340 by 80 px, the target', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      li { position: relative; box-sizing: border-box; width: 340px; height: 80px; padding: 20px 12px; list-style: none; }
      a { display: block; height: 20px; }
      a::after { position: absolute; inset: 0; content: ''; }
    </style>
    <body style="margin: 0">
      <ul style="margin: 0; padding: 0"><li><a href="#a">Row</a></li></ul>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(
    areas.map((area) => [
      area.box.height,
      area.hit.width,
      area.hit.height,
      area.isEnough,
    ]),
  ).toEqual([[20, 340, 80, true]])
})

test('on a phone the sweep that asks each target about one window first gives the verdicts of the whole spreading, with fewer questions to the browser: links 30 px high and covered over their lower part and a 48 px button whose middle a 6 px element covers are not enough, a 44 px link, a 48 px button and a stretched row are', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { margin: 0; }
      .gap { margin-top: 20px; }
      li { position: relative; box-sizing: border-box; width: 340px; height: 80px; padding: 20px 12px; list-style: none; }
      li a { display: block; height: 20px; }
      li a::after { position: absolute; inset: 0; content: ''; }
      .covered { position: relative; width: 200px; height: 44px; }
      .covered a { display: block; height: 44px; }
      .cover { position: absolute; right: 0; bottom: 0; left: 0; height: 14px; background: #444; }
      .split { position: relative; width: 48px; height: 48px; }
      .split button { width: 48px; height: 48px; }
      .dot { position: absolute; top: 21px; left: 21px; width: 6px; height: 6px; background: #444; }
    </style>
    <body>
      <a class="gap" href="#a" style="display: block; width: 200px; height: 30px">Thirty</a>
      <a class="gap" href="#b" style="display: block; width: 32px; height: 44px">Atlas</a>
      <a class="gap" href="#c" style="display: block; width: 200px; height: 44px">Enough</a>
      <button class="gap" style="width: 48px; height: 48px">Go</button>
      <ul class="gap" style="margin-bottom: 0; padding: 0"><li><a href="#d">Row</a></li></ul>
      <div class="gap covered"><a href="#e">Covered</a><div class="cover"></div></div>
      <div class="gap split"><button>Split</button><span class="dot"></span></div>
    </body>`)
  await page.evaluate(() => {
    let calls = 0
    const original = document.elementFromPoint.bind(document)
    document.elementFromPoint = (x, y) => {
      calls += 1
      return original(x, y)
    }
    Reflect.set(window, 'takeCalls', () => {
      const taken = calls
      calls = 0
      return taken
    })
  })
  const takeCalls = async (): Promise<number> =>
    page.evaluate(() => {
      const take: unknown = Reflect.get(window, 'takeCalls')
      return typeof take === 'function' ? Number(take()) : -1
    })

  // Act
  const spreadThrough = await measureHitAreas(page.locator('html'))
  const callsOfSpreading = await takeCalls()
  const asked = await measureHitAreas(page.locator('html'), {
    stopWhenEnough: true,
  })
  const callsOfWindows = await takeCalls()

  // Assert
  expect(spreadThrough.map((area) => area.isEnough)).toEqual([
    false,
    false,
    true,
    true,
    true,
    false,
    false,
  ])
  expect(asked.map((area) => area.isEnough)).toEqual([
    false,
    false,
    true,
    true,
    true,
    false,
    false,
  ])
  expect(callsOfWindows).toBeLessThan(callsOfSpreading)
})

// A card: protects = the cut of a page's targets into parts, the one way both sweeps cut a page (PARTS_OF_PAGE here and in
// pointer-targets.spec.ts), which must leave no target out and name a small one wherever it stands; fails_when = a
// target lies in no part or in two, or a small target goes unnamed; no_claim = how the parts share the work, which the
// tests' times show.
test('on a phone a page measured in four parts of its targets names a link 30 px high among the rows of a long list and a button 30 px wide beside the list, and measures each of its 62 targets once', async ({
  page,
}) => {
  // Arrange
  const rows = Array.from(
    { length: 60 },
    (_, index) =>
      `<li><a href="#row-${String(index + 1)}" style="height: ${index === 39 ? 30 : 44}px">Row ${String(index + 1)}</a></li>`,
  ).join('')
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { margin: 0; }
      a, button { display: block; box-sizing: border-box; width: 200px; height: 44px; }
      ul { margin: 0; padding: 0; list-style: none; }
    </style>
    <body>
      <header><a href="#home">Home</a><button style="width: 30px">Go</button></header>
      <nav><ul>${rows}</ul></nav>
    </body>`)

  // Act
  const whole = await measureHitAreas(page.locator('html'), {
    stopWhenEnough: true,
  })
  const inParts = []
  // Each of the four parts, measured as a test of a page in parts measures it
  for (let part = 1; part <= 4; part += 1) {
    inParts.push(
      ...(await measureHitAreas(page.locator('html'), {
        stopWhenEnough: true,
        part: { index: part, count: 4 },
      })),
    )
  }

  // Assert
  expect(inParts).toHaveLength(62)
  expect(inParts.map((area) => area.target).sort()).toEqual(
    whole.map((area) => area.target).sort(),
  )
  expect(
    inParts
      .filter((area) => !area.isEnough)
      .map((area) => area.target)
      .sort(),
  ).toEqual(['a "Row 40"', 'button "Go"'])
})

test('on a phone the scan passes a round button of 44 by 44 px: the corners of its box are its press', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <button style="width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%">Go</button>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(
    areas.map((area) => [area.hit.width, area.hit.height, area.isEnough]),
  ).toEqual([[44, 44, true]])
})

test('on a phone the scan names a round button of 42 by 44 px and one of 44 by 42 px: the corners of a round box are a press, a box short of 44 px is not made 44', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <button style="display: block; width: 42px; height: 44px; padding: 0; border: 0; border-radius: 50%">Go</button>
      <button style="display: block; width: 44px; height: 42px; padding: 0; border: 0; border-radius: 12px">Go</button>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(
    areas.map((area) => [area.hit.width, area.hit.height, area.isEnough]),
  ).toEqual([
    [42, 44, false],
    [44, 42, false],
  ])
})

test('on a phone the scan measures a hidden checkbox by its label: a label 20 px high fails and one 44 px high passes', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <label style="display: block; height: 20px">
        <input type="checkbox" style="position: absolute; width: 1px; height: 1px; opacity: 0">Small
      </label>
      <label style="display: block; height: 44px">
        <input type="checkbox" style="position: absolute; width: 1px; height: 1px; opacity: 0">Big
      </label>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(areas.map((area) => [area.hit.height, area.isEnough])).toEqual([
    [20, false],
    [44, true],
  ])
})

test('on a phone the scan measures a pointer-none specimen input by each live label that draws it: a 30 px choice fails and a 44 px choice passes', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      .sp input.vh { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none; }
      .sp label { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 80px; }
    </style>
    <body style="margin: 0">
      <main class="sp">
        <label style="height: 30px"><input class="vh" type="radio" name="g" id="r1" checked>Small</label>
        <label style="height: 44px"><input class="vh" type="radio" name="g" id="r2">Large</label>
        <label for="r1" style="height: 44px">Also large</label>
      </main>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(areas.map((area) => [area.hit.height, area.isEnough])).toEqual([
    [30, false],
    [44, true],
    [44, true],
  ])
})

test('on a phone the scan leaves out what no finger presses: a picture of a small button, a link out of the screen, a link that takes no press and a disabled button', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <span aria-hidden="true" style="display: block; width: 20px; height: 20px; background: #444"></span>
      <a href="#a" style="position: absolute; top: 0; left: -999px; width: 100px; height: 44px">Skip</a>
      <a href="#a" style="display: block; width: 20px; height: 20px; pointer-events: none">Out of sight</a>
      <button disabled style="width: 20px; height: 20px">Off</button>
      <a href="#a" style="display: block; width: 44px; height: 44px">Real</a>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'))

  // Assert
  expect(areas.map((area) => [area.hit.width, area.hit.height])).toEqual([
    [44, 44],
  ])
})
