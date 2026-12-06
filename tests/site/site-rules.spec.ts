import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { builtAddresses, pagesInParts } from './built-pages.ts'
import { PAGE_TREE_SELECTOR, walksPageTree } from './page-tree.ts'
import { waitForScrollToSettle } from './scroll-settled.ts'
import { pressTab } from './tab-key.ts'

/**
 * The rules that stand on every page, whatever the step of the plan that added the page: each test here takes its
 * pages from the review build's own files, so a page is under them from the build that first writes it.
 *
 * No trace is kept for these tests. Each one walks pages and reports the list of faults it found, which a trace of
 * thousands of steps does not explain better, and the walk of the focus mark presses Tab at every stop of every page (664
 * times on the Variants index): the trace records each press and each read of the page, which WebKit on the Linux runner
 * pays for on the page's own thread. The walk of the Variants index took 59 s there with the trace (56 ms for a press and
 * 32 ms for the read after it) and 22 s without it (30 ms and 3 ms; run 47599530809).
 */
test.use({ viewport: { width: 1280, height: 720 }, trace: 'off' })

/** The time a test that opens a part of the build's pages allows for each page: its load, its islands and its checks. */
const MS_PER_PAGE = 5_000

/** How long the axe rule waits for the animations of a page to end before it names the ones that have not. */
const ANIMATION_END_MS = 2_000

/** The time one Tab stop of the focus test allows: the key, the browser's round trip and the read of the ring. */
const MS_PER_TAB_STOP = 40

/** The specimens' pages: bare documents of a fake application, without the site's top bar, type and focus mark. */
const SPECIMEN_PAGE = /^\/specimens\//u

/** Every page of the build, the specimens' pages too. A rule of every page reads them in parts, one test for each. */
const PAGES = builtAddresses('.html')

/** The site's own pages: every page of the build but the specimens' pages. */
const SITE_PAGES = PAGES.filter((address) => !SPECIMEN_PAGE.test(address))

/** The address of an entry's page: `/atlas/<area>/<entry>`. */
const ENTRY_PAGE = /^\/atlas\/[^/]+\/[^/]+$/u

/**
 * The most Tab stops a page of the site has: the page tree lists every entry (one link each), and the largest index
 * adds a row for each, with a hundred more for the top bar, the page's own links and the footer. It grows with the
 * entries, so the time a test has for each page grows with them.
 */
const TAB_STOPS_PER_PAGE =
  SITE_PAGES.filter((address) => ENTRY_PAGE.test(address)).length + 150

/** The time a test that asks for every file of a kind allows for each file: the request and the read of its text. */
const MS_PER_FILE = 1_000

/**
 * Opens a page of the review build and waits until it is whole: its islands run, and a specimen's page shows its
 * specimen. A rule read before that would pass on a page that is not there yet.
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

/**
 * Lists the elements of the page that are a label of the words asked for: an element whose whole text is those
 * words, with a colon or without, or that gives itself those words as its name.
 *
 * Words inside a sentence are no label: a page may say them.
 *
 * @param page - The page, loaded.
 * @param words - The label's words, as a regular expression's source, matched whatever the case of their letters.
 * @returns Each such element, as its tag and its text.
 */
async function labelsOn(page: Page, words: string): Promise<string[]> {
  return page.evaluate((labelWords) => {
    const label = new RegExp(`^(?:${labelWords}):?$`, 'iu')
    const found: string[] = []
    // Each element of the body is tried, since a label can be any element
    for (const element of document.body.querySelectorAll(
      '*:not(script, style, template)',
    )) {
      const names = [
        element.textContent,
        element.getAttribute('aria-label'),
        element.getAttribute('title'),
        element.getAttribute('placeholder'),
        element.getAttribute('alt'),
      ]
      // The element's text or one of the names it gives itself is the label
      if (names.some((name) => name !== null && label.test(name.trim()))) {
        found.push(`<${element.localName}> ${element.textContent.trim()}`)
      }
    }
    return found
  }, words)
}

/**
 * Lists the lines of a Markdown copy that are a label of the words asked for: a line that is those words alone, as
 * a heading, in bold or in a list too, or that begins with them and a colon. A list item of the copy's front matter is
 * left out: the entry's other names and search keywords are listed there, and a keyword is a word of a description
 * (a description may say "say"), no label.
 *
 * @param markdown - The copy's text.
 * @param words - The label's words, as a regular expression's source, matched whatever the case of their letters.
 * @returns Each such line.
 */
function labelLinesOf(markdown: string, words: string): string[] {
  const label = new RegExp(
    String.raw`^\s*(?:(?:[-*+]|\d+\.|>)\s+)*(?:#{1,6}\s+)?(?:\*\*|__)?(?:${words})(?:\*\*|__)?\s*(?::|$)`,
    'iu',
  )
  const lines = markdown.split('\n')
  // The front matter ends at its second rule; a copy that has none starts with its body
  const frontMatterEnd = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  return lines.filter((line, index) => {
    // A list item of the front matter is a name or a search keyword (a word of a description), never a label
    if (index <= frontMatterEnd && /^\s*-\s/u.test(line)) {
      return false
    }
    return label.test(line)
  })
}

/**
 * Takes the focus from the stop it is on in the page tree to the last stop of the tree, so that the next Tab is the first
 * stop after the tree: a rule that goes through every Tab stop of a page uses it on the pages where it does not walk
 * the tree (the page tree is the same list on every page, and the first page of each part walks it).
 *
 * Called by the focus mark rule after each stop, with the answer of its look at the stop.
 *
 * @param page - The page, with the focus on one of its Tab stops.
 * @param isInPageTree - Whether that stop lies in the page tree.
 * @param isTreeWalked - Whether the rule walks the tree on this page, stop by stop.
 * @returns How many stops of the tree the focus passed over: none when the stop is outside the tree or the tree is walked.
 */
async function skipPageTree(
  page: Page,
  isInPageTree: boolean,
  isTreeWalked: boolean,
): Promise<number> {
  // A stop outside the tree, or a tree that is walked, has nothing to pass over
  if (!isInPageTree || isTreeWalked) {
    return 0
  }
  return page.evaluate((treeSelector) => {
    const tree = document.querySelector(treeSelector)
    const treeStops = [
      ...(tree?.querySelectorAll(
        'a[href], button, input, select, textarea, summary, [tabindex]',
      ) ?? []),
    ].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        element.tabIndex >= 0 &&
        element.checkVisibility(),
    )
    // The stops that lie after the one the focus is on
    const stopsAfter = treeStops.slice(
      treeStops.findIndex((element) => element === document.activeElement) + 1,
    )
    stopsAfter.at(-1)?.focus()
    return stopsAfter.length
  }, PAGE_TREE_SELECTOR)
}

/**
 * Lists the controls of the page with the name each bears: its text and the names it gives itself (its label for
 * assistive technology, its title, the words a field shows while it is empty).
 *
 * @param page - The page, loaded.
 * @param controls - The selector of the controls to list.
 * @returns Each control's name, on one line.
 */
async function controlNamesOn(page: Page, controls: string): Promise<string[]> {
  return page.locator(controls).evaluateAll((elements) =>
    elements.map((element) =>
      [
        element.textContent,
        element.getAttribute('aria-label'),
        element.getAttribute('title'),
        element.getAttribute('placeholder'),
      ]
        .filter((name) => name !== null)
        .join(' ')
        .replaceAll(/\s+/gu, ' ')
        .trim(),
    ),
  )
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`no page bears the label or the heading "Say" (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []

    // Act
    // Each page: an element that is the word alone
    for (const address of part.addresses) {
      await openWhole(page, address)
      const labels = await labelsOn(page, 'say')
      found.push(...labels.map((label) => `${address}: ${label}`))
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/atlas/components/drawer',
        '/specimens/drawer--overlay',
      ]),
    )
    expect(found).toEqual([])
  })
}

test('no Markdown copy bears the label or the heading "Say", and no variant file has a key of that name', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  const variantFiles = builtAddresses('.json').filter((address) =>
    address.startsWith('/variants/'),
  )
  // The test asks for every copy and every variant file, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * (copies.length + variantFiles.length))
  const found: string[] = []

  // Act
  // Each Markdown copy: a line that is the word alone, or that begins with it and a colon
  for (const address of copies) {
    const copy = await request.get(address)
    const lines = labelLinesOf(await copy.text(), 'say')
    found.push(...lines.map((line) => `${address}: ${line}`))
  }
  // Each variant file: a key of that name, however deep
  for (const address of variantFiles) {
    const file = await request.get(address)
    // A quoted name followed by a colon is a key; the same word in a sentence is not
    if (/"say"\s*:/iu.test(await file.text())) {
      found.push(`${address}: a key "say"`)
    }
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining(['/index.md', '/atlas/components/drawer.md']),
  )
  expect(variantFiles).toEqual(
    expect.arrayContaining(['/variants/drawer--overlay.json']),
  )
  expect(found).toEqual([])
})

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`no page bears the label or the heading "Prompt": the site says what a thing is used for (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []

    // Act
    // Each page: an element that is the word alone, or a control named after it ("Copy prompt")
    for (const address of part.addresses) {
      await openWhole(page, address)
      const labels = await labelsOn(page, 'prompts?')
      found.push(...labels.map((label) => `${address}: ${label}`))
      const controls = await controlNamesOn(page, 'a, button, summary')
      found.push(
        ...controls
          .filter((name) => /prompt/iu.test(name))
          .map((name) => `${address}: a control named "${name}"`),
      )
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/atlas/components/drawer',
        '/specimens/drawer--overlay',
      ]),
    )
    expect(found).toEqual([])
  })
}

test('no Markdown copy bears the label or the heading "Prompt", and no variant file has a key of that name', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  const variantFiles = builtAddresses('.json').filter((address) =>
    address.startsWith('/variants/'),
  )
  // The test asks for every copy and every variant file, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * (copies.length + variantFiles.length))
  const found: string[] = []

  // Act
  // Each Markdown copy: a line that is the word alone, or that begins with it and a colon
  for (const address of copies) {
    const copy = await request.get(address)
    const lines = labelLinesOf(await copy.text(), 'prompts?')
    found.push(...lines.map((line) => `${address}: ${line}`))
  }
  // Each variant file: a key of that name, however deep
  for (const address of variantFiles) {
    const file = await request.get(address)
    // A quoted name followed by a colon is a key; the same word in a sentence is not
    if (/"prompt"\s*:/iu.test(await file.text())) {
      found.push(`${address}: a key "prompt"`)
    }
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining(['/index.md', '/atlas/components/drawer.md']),
  )
  expect(variantFiles).toEqual(
    expect.arrayContaining(['/variants/drawer--overlay.json']),
  )
  expect(found).toEqual([])
})

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`no page uses "For your agent" as a label (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []

    // Act
    // Each page: an element that is those words alone
    for (const address of part.addresses) {
      await openWhole(page, address)
      const labels = await labelsOn(page, 'for your agents?')
      found.push(...labels.map((label) => `${address}: ${label}`))
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining(['/', '/atlas/components/drawer']),
    )
    expect(found).toEqual([])
  })
}

test('no Markdown copy uses "For your agent" as a label', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  // The test asks for every copy, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * copies.length)
  const found: string[] = []

  // Act
  // Each Markdown copy: a line that is those words alone, or that begins with them and a colon
  for (const address of copies) {
    const copy = await request.get(address)
    const lines = labelLinesOf(await copy.text(), 'for your agents?')
    found.push(...lines.map((line) => `${address}: ${line}`))
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining(['/index.md', '/atlas/components/drawer.md']),
  )
  expect(found).toEqual([])
})

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`no page has an "Ask the atlas" control: the search field of the top bar is the one place to ask (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []
    const pagesWithoutSearch: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      const names = await controlNamesOn(
        page,
        'a, button, input, textarea, select, summary, form, [role]',
      )
      found.push(
        ...names
          .filter((name) => /ask the atlas/iu.test(name))
          .map((name) => `${address}: ${name}`),
      )
      // A page of the site's own has the search field in its top bar
      const searchFields = await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .count()
      // A specimen's page has no top bar, so only the site's own pages are held to exactly one search field
      if (!SPECIMEN_PAGE.test(address) && searchFields !== 1) {
        pagesWithoutSearch.push(address)
      }
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining(['/', '/404', '/atlas/components/drawer']),
    )
    expect(found).toEqual([])
    expect(pagesWithoutSearch).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`no page of the site has an announcement banner: nothing stands above the top bar, and no other bar lies across the window (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    const found: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      const bars = await page.evaluate(() => {
        const topBar = document.querySelector('[data-blume-header]')
        // The top bar begins at the window's top edge: nothing is above it
        const topBarTop = topBar?.getBoundingClientRect().top
        const isKeptInWindow = (element: Element): boolean =>
          ['fixed', 'sticky'].includes(getComputedStyle(element).position)
        const isStripAcrossWindow = (element: Element): boolean => {
          const box = element.getBoundingClientRect()
          return (
            box.width >= window.innerWidth &&
            box.height > 0 &&
            box.height < window.innerHeight / 2
          )
        }
        const isShownOutsideTopBar = (element: Element): boolean =>
          element.checkVisibility() && topBar?.contains(element) !== true
        // Whatever else stays in the window from edge to edge while the page scrolls: a strip across the window that
        // shows and is no part of the top bar is a bar of its own
        const ownStrips = [...document.body.querySelectorAll('*')]
          .filter(isKeptInWindow)
          .filter(isStripAcrossWindow)
          .filter(isShownOutsideTopBar)
          .map(
            (element) => `<${element.localName} class="${element.className}">`,
          )
        return [
          // Blume's own banner, which its configuration can turn on
          ...(document.querySelector('[data-blume-banner]') === null
            ? []
            : ["Blume's banner"]),
          // A page with no top bar, or one that begins below the edge, has room for something above it
          ...(topBarTop === 0 ? [] : [`the top bar begins at ${topBarTop}`]),
          ...ownStrips,
        ]
      })
      found.push(...bars.map((bar) => `${address}: ${bar}`))
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining(['/', '/404', '/atlas/components/drawer']),
    )
    expect(found).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`no page offers "Suggest a source": an entry page offers "Report a problem", which a suggestion goes through (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []
    const entryPages: string[] = []
    const entryPagesWithoutReport: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      const names = await controlNamesOn(
        page,
        'a, button, input, textarea, select, summary, form, [role]',
      )
      found.push(
        ...names
          .filter((name) => /suggest(?:ing)? a source/iu.test(name))
          .map((name) => `${address}: ${name}`),
      )
      // An entry page has the one way a reader says something about it
      if ((await page.locator('[data-entry-page]').count()) > 0) {
        entryPages.push(address)
        const reportLinks = await page
          .getByRole('link', { name: 'Report a problem' })
          .count()
        // An entry page with no link to report a problem, or with more than one, does not give the one way
        if (reportLinks !== 1) {
          entryPagesWithoutReport.push(address)
        }
      }
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/atlas/components/drawer',
        '/atlas/components/modal',
      ]),
    )
    // The drawer's and the modal's pages are told as entry pages, in the part that opens them
    expect(entryPages).toEqual(
      expect.arrayContaining(
        ['/atlas/components/drawer', '/atlas/components/modal'].filter(
          (address) => part.addresses.includes(address),
        ),
      ),
    )
    expect(found).toEqual([])
    expect(entryPagesWithoutReport).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`every page keeps its dark scheme for a reader whose system asks for a light one, and no page of the site has a control that changes the theme (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part twice, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const changed: string[] = []
    const toggles: string[] = []
    const look = async (): Promise<string> =>
      page.evaluate(() => {
        const root = getComputedStyle(document.documentElement)
        const body = getComputedStyle(document.body)
        return `${root.colorScheme}, ${body.color} on ${body.backgroundColor}`
      })

    // Act
    for (const address of part.addresses) {
      await page.emulateMedia({ colorScheme: 'dark' })
      await openWhole(page, address)
      const underDark = await look()
      await page.emulateMedia({ colorScheme: 'light' })
      await openWhole(page, address)
      const underLight = await look()
      // The page says it is dark, and a light system changes neither its ground nor its text
      if (!underDark.startsWith('dark, ') || underLight !== underDark) {
        changed.push(
          `${address}: ${underDark} for a dark system, ${underLight} for a light one`,
        )
      }
      // A page of the site's own has no switch of its look (a specimen may show one as its subject)
      if (!SPECIMEN_PAGE.test(address)) {
        const names = await controlNamesOn(
          page,
          'button, select, input, [role="switch"], [role="radio"], [role="menuitemradio"]',
        )
        toggles.push(
          ...names
            .filter((name) =>
              /theme|appearance|colou?r scheme|(?:light|dark) mode/iu.test(
                name,
              ),
            )
            .map((name) => `${address}: ${name}`),
        )
      }
    }
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    const homeUnderLight = await look()

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas/components/drawer',
        '/specimens/drawer--overlay',
      ]),
    )
    expect(homeUnderLight).toBe('dark, rgb(255, 255, 255) on rgb(0, 0, 0)')
    expect(changed).toEqual([])
    expect(toggles).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`no page of the site asks for an account, a key or a sign-in (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    const asked: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      // A field for a password or a key
      const secretFields = await page
        .locator(
          'input[type="password"], input[autocomplete*="password"], input[autocomplete="username"], input[name*="key" i], input[name*="token" i]',
        )
        .count()
      // A page with such a field asks the reader for a password or a key, which the site never does
      if (secretFields > 0) {
        asked.push(`${address}: ${secretFields} fields for a password or a key`)
      }
      // A control that leads to an account
      const names = await controlNamesOn(
        page,
        'a, button, input, summary, form, [role="button"], [role="link"]',
      )
      asked.push(
        ...names
          .filter((name) =>
            /^(?:sign ?in|sign ?up|sign ?out|log ?in|log ?out|register|(?:create|my|your) account|account|get (?:an? )?api key|api keys?)$/iu.test(
              name,
            ),
          )
          .map((name) => `${address}: ${name}`),
      )
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining(['/', '/404', '/atlas/components/drawer']),
    )
    expect(asked).toEqual([])
  })
}

test('the files for agents answer a request that carries no account and no key', async ({
  request,
}) => {
  // Arrange
  const agentFiles = [...builtAddresses('.md'), ...builtAddresses('.json')]
  // The test asks for every file an agent reads, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * agentFiles.length)
  const refused: string[] = []

  // Act
  // Each file an agent reads, asked for with no cookie and no key, and following no redirect
  for (const address of agentFiles) {
    const answer = await request.get(address, { maxRedirects: 0 })
    // Anything but the file itself is a refusal: a redirect, an error, or a request for credentials
    if (
      answer.status() !== 200 ||
      answer.headers()['www-authenticate'] !== undefined
    ) {
      refused.push(`${address}: ${answer.status()}`)
    }
  }

  // Assert
  expect(agentFiles).toEqual(
    expect.arrayContaining([
      '/atlas/components/drawer.md',
      '/blume-search.json',
      '/variants/drawer--overlay.json',
    ]),
  )
  expect(refused).toEqual([])
})

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`no text on any page of the site is set smaller than the smallest label, 13 px (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    const found: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      const smallTexts = await page.evaluate(() => {
        const small: string[] = []
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        )
        // Every visible run of text, with the size it is set at
        while (walker.nextNode()) {
          const element = walker.currentNode.parentElement
          const text = walker.currentNode.textContent?.trim() ?? ''
          // Only text a reader can see has a size to judge: the walker also meets empty runs and hidden ones
          if (element && text !== '' && element.checkVisibility()) {
            const fontSizePx = Number.parseFloat(
              getComputedStyle(element).fontSize,
            )
            // A text under 13 px, the smallest label, is set smaller than the site allows
            if (fontSizePx < 13) {
              small.push(`${fontSizePx}px: ${text}`)
            }
          }
        }
        return small
      })
      found.push(...smallTexts.map((text) => `${address}: ${text}`))
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas',
        '/atlas/components',
        '/atlas/components/drawer',
        '/licence',
      ]),
    )
    expect(found).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`every sentence on a page of the site is set at 16 px or more, the code and the links inside it too (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    const found: string[] = []
    const sentencesRead: number[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      const reading = await page.evaluate(() => {
        // A sentence ends in a full stop, a question mark or an exclamation mark, and where more follows, the next
        // sentence begins with a capital letter. A label or a meta line does not end so, and neither does a name that
        // holds an abbreviation ("Rec. 2020"), whose full stop is followed by a number or a lower-case word
        const sentenceEnd = /[.!?…]["'”’)\]]*(?:\s+\p{Lu}|\s*$)/u
        const blockOf = (element: Element): Element => {
          let block = element
          // Code, a link or emphasis inside a sentence flows in the lines of the block around it
          while (
            block.parentElement &&
            ['inline', 'contents'].includes(getComputedStyle(block).display)
          ) {
            block = block.parentElement
          }
          return block
        }
        const visibleRuns = (): { element: Element; text: string }[] => {
          const runs: { element: Element; text: string }[] = []
          const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
          )
          // Every run of text of the page is looked at
          while (walker.nextNode()) {
            const element = walker.currentNode.parentElement
            const text = walker.currentNode.textContent?.trim() ?? ''
            // Empty and hidden runs are left out: a reader never reads them as part of a sentence
            if (element && text !== '' && element.checkVisibility()) {
              runs.push({ element, text })
            }
          }
          return runs
        }
        const lines = new Map<Element, { text: string; fontSizePx: number }[]>()
        // Every visible run of text is gathered under the block whose lines it flows in
        for (const { element, text } of visibleRuns()) {
          const block = blockOf(element)
          const fontSizePx = Number.parseFloat(
            getComputedStyle(element).fontSize,
          )
          lines.set(block, [...(lines.get(block) ?? []), { text, fontSizePx }])
        }
        // Each block is judged as a whole, since code, a link or emphasis cuts a sentence into several runs
        const blocks = [...lines.values()].map((runs) => ({
          runs,
          whole: runs.map(({ text }) => text).join(' '),
        }))
        // Text to read: three words or more that end as a sentence does
        const sentences = blocks.filter(
          ({ whole }) =>
            sentenceEnd.test(whole) && whole.split(/\s+/u).length >= 3,
        )
        const small = sentences.flatMap(({ runs, whole }) =>
          runs
            .filter(({ fontSizePx }) => fontSizePx < 16)
            .map(
              ({ text, fontSizePx }) =>
                `${fontSizePx}px: "${text}" in "${whole}"`,
            ),
        )
        return { small, sentences: sentences.length }
      })
      sentencesRead.push(reading.sentences)
      found.push(...reading.small.map((text) => `${address}: ${text}`))
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas',
        '/atlas/components',
        '/atlas/components/drawer',
        '/licence',
      ]),
    )
    expect(sentencesRead.filter((sentences) => sentences === 0)).toEqual([])
    expect(found).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`every page of the site lists the same page tree as the home page, but for the entries of the group the page is in: the same links in the same order, which is what lets the rules that walk the tree's controls walk it on one page of each part (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens the home page for the list to hold each page to, and then each page of its part
    test.setTimeout(MS_PER_PAGE * (part.addresses.length + 1))
    await openWhole(page, '/')
    // The links of the tree, in order, each with the group it stands in, and told apart by whether it is an entry of an
    // open group: every group of the tree is a disclosure, which holds the page on screen and so shows its entries, while
    // the own page of a group of the first level ("Overview of ...") stands in every page. The Atlas is open on the pages
    // of the Atlas alone: there its entries are the areas' own pages, each an "Overview of ..." of a group that stands in
    // the Atlas, and so an entry of the open Atlas and no page of a group of the first level. A group with no page of
    // its own (About) has all its links in home's tree, where it is closed
    const treeLinksOf = async (): Promise<
      {
        href: string
        group: string
        isOverview: boolean
        isEntryOfOpenGroup: boolean
      }[]
    > =>
      page.locator(`${PAGE_TREE_SELECTOR} a[href]`).evaluateAll((links) =>
        links.map((link) => {
          const group = link.closest('details')
          // The own page of a group of the first level: an "Overview of ..." whose group stands in no other group
          const isOverview =
            (link.getAttribute('aria-label') ?? '').startsWith(
              'Overview of ',
            ) && group?.parentElement?.closest('details') === null
          return {
            href: link.getAttribute('href') ?? '',
            group: group?.querySelector('summary')?.textContent?.trim() ?? '',
            isOverview,
            isEntryOfOpenGroup:
              link.closest('details[open]') !== null && !isOverview,
          }
        }),
      )
    const homeTree = await treeLinksOf()
    const pagesWithAnotherTree: string[] = []
    const pagesOutsideTheAtlasWithItsAreas: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      const tree = await treeLinksOf()
      // The areas' own pages are the entries of the open Atlas: a page outside the Atlas has the Atlas shut
      if (
        !address.startsWith('/atlas') &&
        tree.some(({ href }) => href === '/atlas/components')
      ) {
        pagesOutsideTheAtlasWithItsAreas.push(address)
      }
      const openGroups = new Set(
        tree
          .filter(({ isEntryOfOpenGroup }) => isEntryOfOpenGroup)
          .map(({ group }) => group),
      )
      const linksOfPage = tree
        .filter(({ isEntryOfOpenGroup }) => !isEntryOfOpenGroup)
        .map(({ href }) => href)
      // Home's links, but the entries of the group the page is in, which home shows where that group is closed
      const linksOfHome = homeTree
        .filter(
          ({ group, isOverview, isEntryOfOpenGroup }) =>
            !isEntryOfOpenGroup && (isOverview || !openGroups.has(group)),
        )
        .map(({ href }) => href)
      // The links of a page's tree, in order, are the home page's
      if (linksOfPage.join(' ') !== linksOfHome.join(' ')) {
        pagesWithAnotherTree.push(address)
      }
    }

    // Assert
    // The Atlas's own page is in the home page's tree, and so is a page of the About group: both groups are closed there
    expect(homeTree.map(({ href }) => href)).toContain('/atlas')
    expect(homeTree.map(({ href }) => href)).toContain('/licence')
    // The Atlas is shut on the home page, so that none of the areas' own pages is in its tree
    expect(homeTree.map(({ href }) => href)).not.toContain('/atlas/components')
    expect(pagesOutsideTheAtlasWithItsAreas).toEqual([])
    expect(pagesWithAnotherTree).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`the focus mark is the double ring at every Tab stop of every page of the site, 2 px of black against the control and then 2 px of white, and nothing clips it (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part and presses Tab at each of its stops, so the time it has grows with the part
    // and with the stops of a page (the page tree lists every entry)
    test.setTimeout(
      part.addresses.length *
        (MS_PER_PAGE + TAB_STOPS_PER_PAGE * MS_PER_TAB_STOP),
    )
    // The ring is read as it stands: for this reader no colour eases in over a moment
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const found: string[] = []
    const stopsOfPages: number[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      let stops = 0
      // Tab by Tab through the page, until the focus leaves it
      for (;;) {
        await pressTab(page)
        const lookAtTheStop = async () =>
          page.evaluate((treeSelector) => {
            const control = document.activeElement
            // The focus has left the page
            if (control === null || control === document.body) {
              return null
            }
            const style = getComputedStyle(control)
            // Round the control, or inside it where the control fills its frame (the stage's own button)
            const isInside = style.outlineOffset === '-4px'
            const box = control.getBoundingClientRect()
            // A frame on the way up that cuts what reaches out of it must hold the whole ring
            const reachPx = isInside ? 0 : 4
            const ringProblems = (): string[] => {
              const whiteRing = `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`
              const blackRing = isInside
                ? 'rgb(0, 0, 0) 0px 0px 0px 2px inset'
                : 'rgb(0, 0, 0) 0px 0px 0px 2px'
              const firstShadow =
                style.boxShadow.split(/,(?![^(]*\))/u)[0] ?? ''
              return [
                // The outer ring is the outline: 2 px of solid white
                ...(whiteRing === '2px solid rgb(255, 255, 255)'
                  ? []
                  : [`the outer ring is ${whiteRing}`]),
                // The outer ring stands 2 px off the control, except inside a control that fills its frame
                ...(isInside || style.outlineOffset === '2px'
                  ? []
                  : [`the outer ring stands ${style.outlineOffset} off`]),
                // The inner ring is the first box shadow: 2 px of black against the control, inset where the ring is inside
                ...(firstShadow.includes(blackRing)
                  ? []
                  : [`the inner ring is ${style.boxShadow}`]),
              ]
            }
            // A frame cuts the ring along one axis when it cuts what overflows it there and the ring reaches past an edge
            const cutsAlong = (
              overflow: string,
              ringStart: number,
              ringEnd: number,
              frameStart: number,
              frameEnd: number,
            ): boolean =>
              overflow !== 'visible' &&
              (ringStart - reachPx < frameStart - 0.5 ||
                ringEnd + reachPx > frameEnd + 0.5)
            const clipsRing = (frame: Element): boolean => {
              const frameStyle = getComputedStyle(frame)
              const frameBox = frame.getBoundingClientRect()
              return (
                cutsAlong(
                  frameStyle.overflowX,
                  box.left,
                  box.right,
                  frameBox.left,
                  frameBox.right,
                ) ||
                cutsAlong(
                  frameStyle.overflowY,
                  box.top,
                  box.bottom,
                  frameBox.top,
                  frameBox.bottom,
                )
              )
            }
            const frames: Element[] = []
            // Each ancestor is a frame that may cut the ring where it reaches past the control
            for (
              let frame = control.parentElement;
              frame !== null;
              frame = frame.parentElement
            ) {
              frames.push(frame)
            }
            return {
              name: `<${control.localName}> ${control.textContent.trim() || control.getAttribute('aria-label')}`,
              isInPageTree: control.closest(treeSelector) !== null,
              problems: [
                ...ringProblems(),
                ...frames
                  .filter(clipsRing)
                  .map(
                    (frame) =>
                      `<${frame.localName} class="${frame.className}"> clips the ring`,
                  ),
              ],
            }
          }, PAGE_TREE_SELECTOR)
        const firstLook = await lookAtTheStop()
        const isProblemSeen =
          firstLook !== null && firstLook.problems.length > 0
        // WebKit on Linux eases the scroll to a focused control, which a loaded machine shows in the middle, with the
        // control against the edge of a scrolling area: a problem is judged again once the scroll has come to rest, and
        // only one that stays is a problem of the page
        if (isProblemSeen) {
          await waitForScrollToSettle(page)
        }
        const stop = isProblemSeen ? await lookAtTheStop() : firstLook
        // Focus that has left the page for the browser ends the walk through the page's Tab stops
        if (stop === null) {
          break
        }
        stops += 1
        found.push(
          ...stop.problems.map(
            (problem) => `${address}, ${stop.name}: ${problem}`,
          ),
        )
        // The page tree is the same list of links on every page (the rule of the same page tree holds each page to
        // that), so only the first page of the part is walked through it
        stops += await skipPageTree(
          page,
          stop.isInPageTree,
          walksPageTree(part.addresses, address),
        )
      }
      stopsOfPages.push(stops)
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas',
        '/atlas/components',
        '/atlas/components/drawer',
        '/licence',
      ]),
    )
    expect(stopsOfPages.filter((stops) => stops < 5)).toEqual([])
    expect(found).toEqual([])
  })
}

test('"you are here" in the sidebar and in the top bar is a white bar on a dark ground, 3:1 or more, with heavier type: never the colour alone', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })

  // Act
  await page.goto('/atlas/components/drawer')
  const marks = await page.evaluate(() => {
    const rowHere = document.querySelector(
      '[data-blume-nav-tree] a[aria-current="page"]',
    )
    const otherRow = document.querySelector(
      '[data-blume-nav-tree] a[href="/atlas/components/modal"]',
    )
    const sectionHere = document.querySelector(
      '.section-links.bar a[aria-current="true"]',
    )
    const topBar = document.querySelector('[data-blume-header]')
    // One of them missing would leave the test with nothing to read
    if (!rowHere || !otherRow || !sectionHere || !topBar) {
      return null
    }
    const rowBar = getComputedStyle(rowHere, '::before')
    const sectionBar = getComputedStyle(sectionHere, '::after')
    return {
      row: {
        // A bar with no content is not drawn, whatever its size and colour
        bar: `${rowBar.content} ${rowBar.width} wide, ${rowBar.backgroundColor}`,
        ground: getComputedStyle(rowHere).backgroundColor,
        weight: getComputedStyle(rowHere).fontWeight,
        weightOfAnotherRow: getComputedStyle(otherRow).fontWeight,
        barOfAnotherRow: getComputedStyle(otherRow, '::before').content,
      },
      section: {
        bar: `${sectionBar.content} ${sectionBar.height} high, ${sectionBar.backgroundColor}`,
        ground: getComputedStyle(topBar).backgroundColor,
        weight: getComputedStyle(sectionHere).fontWeight,
      },
    }
  })

  // Assert
  // White on #181818 is 17.9:1, and white on the top bar, black that lets 14% of the black page through, 21:1: both
  // far over the 3:1 a mark of state needs
  expect(marks).toEqual({
    row: {
      bar: '"" 2px wide, rgb(255, 255, 255)',
      ground: 'rgb(24, 24, 24)',
      weight: '600',
      weightOfAnotherRow: '400',
      barOfAnotherRow: 'none',
    },
    section: {
      bar: '"" 2px high, rgb(255, 255, 255)',
      ground: 'rgba(0, 0, 0, 0.86)',
      weight: '600',
    },
  })
})

test(
  '"selected" on the stage is a white line under the tab\'s name on its raised segment, 3:1 or more, and "pressed" a ring round the tool: never the colour alone',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0)

    // Act
    await page.getByRole('button', { name: 'Accessibility tree' }).click()
    // Each variant has a button of its own: those of the variants off the stage are `display: none`
    const groundUnderThePointer = await page
      .locator('.stage-tool[aria-pressed="true"]:visible')
      .evaluate((tool) => getComputedStyle(tool).backgroundColor)
    await page.mouse.move(0, 0)
    const marks = await page.evaluate(() => {
      const selectedTab = document.querySelector(
        '.stage-tab[aria-selected="true"]',
      )
      const otherTab = document.querySelector(
        '.stage-tab[aria-selected="false"]',
      )
      // The button of the variant on the stage: the others are `display: none`
      const pressedTool = [
        ...document.querySelectorAll('.stage-tool[aria-pressed="true"]'),
      ].find((tool) => tool.checkVisibility())
      const otherTool = document.querySelector('a.stage-tool')
      // One of them missing would leave the test with nothing to read
      if (!selectedTab || !otherTab || !pressedTool || !otherTool) {
        return null
      }
      const tab = getComputedStyle(selectedTab)
      return {
        selected: {
          line: `${tab.textDecorationLine}, ${tab.textDecorationColor}`,
          ground: getComputedStyle(selectedTab, '::before').backgroundColor,
          lineOfAnotherTab: getComputedStyle(otherTab).textDecorationLine,
        },
        pressed: {
          ring: getComputedStyle(pressedTool).boxShadow,
          ground: getComputedStyle(pressedTool).backgroundColor,
          ringOfAnotherTool: getComputedStyle(otherTool).boxShadow,
        },
      }
    })

    // Assert
    // White on #2e2e2e is 13.6:1, and the ring's #8c8c8c is 4.0:1 on #2e2e2e and 3.4:1 on the #3a3a3a the tool takes
    // under the pointer: each over the 3:1 a mark of state needs
    expect(groundUnderThePointer).toBe('rgb(58, 58, 58)')
    expect(marks).toEqual({
      selected: {
        line: 'underline, rgb(255, 255, 255)',
        ground: 'rgb(46, 46, 46)',
        lineOfAnotherTab: 'none',
      },
      pressed: {
        ring: 'rgb(140, 140, 140) 0px 0px 0px 1px inset',
        ground: 'rgb(46, 46, 46)',
        ringOfAnotherTool: 'none',
      },
    })
  },
)

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`every page of the review build has no accessibility violations that axe finds (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part and runs axe on it, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []

    // Act
    for (const address of part.addresses) {
      await openWhole(page, address)
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      const unsettled = await page.evaluate(async (waitMs) => {
        const waited = document
          .getAnimations()
          // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
          // transition on an element that is not shown, and the test ran out of time
          // A scroll-driven animation (a specimen's highlight that follows the scroll) finishes when the reader
          // scrolls to the end, so waiting for it would never end
          // nor does one that repeats for ever (the pulse of a loading state), which the page shows at every moment of its cycle
          .filter(
            (animation) =>
              animation.effect instanceof KeyframeEffect &&
              animation.effect.target?.checkVisibility() === true &&
              Number.isFinite(
                animation.effect.getComputedTiming().iterations,
              ) &&
              !(animation.timeline && 'source' in animation.timeline),
          )
        // An animation that has not ended after the wait would hold the test until its time ran out: it is named instead
        await Promise.race([
          Promise.allSettled(
            waited.map(async (animation) => animation.finished),
          ),
          new Promise((resolve) => {
            setTimeout(resolve, waitMs)
          }),
        ])
        return (
          waited
            // An animation that finished has ended, and so has one that was cancelled (`idle`): a bar that takes a new step
            // every 300 ms replaces the transition of the last step, and the replaced one is not an animation that never ends
            .filter(
              (animation) =>
                animation.playState === 'running' ||
                animation.playState === 'paused',
            )
            .map((animation) => {
              const timing = animation.effect?.getComputedTiming()
              return `${animation.playState} on <${animation.effect instanceof KeyframeEffect ? animation.effect.target?.localName : '?'} class="${animation.effect instanceof KeyframeEffect ? animation.effect.target?.className : ''}">, ${String(timing?.duration)} ms for ${String(timing?.iterations)} turns after ${String(timing?.delay)} ms`
            })
        )
      }, ANIMATION_END_MS)
      found.push(
        ...unsettled.map(
          (animation) => `${address}: an animation does not end: ${animation}`,
        ),
      )
      const results = await axeResultsOf(page)
      found.push(
        ...results.violations.map(
          (violation) =>
            `${address}: ${violation.id} (${violation.nodes.length} elements)`,
        ),
      )
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/404',
        '/atlas',
        '/atlas/components',
        '/atlas/components/drawer',
        '/atlas/components/modal',
        '/licence',
        '/specimens/drawer--overlay',
      ]),
    )
    expect(found).toEqual([])
  })
}
