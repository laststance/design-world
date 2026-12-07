import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'

/**
 * The parts that every React specimen shares: the key of named states and the row of choices
 * (`DESIGN.md`, "Specimens: feedback, motion and states", "State key"). A rule of a shared part holds on every page that
 * draws it, so the key is read on every specimen page, in parts of ten pages, at the windows a reader has: 342 (a phone's
 * stage), 390, 768 and 1280.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page: its load, four widths and its measures. */
const MS_PER_PAGE = 12_000

/** The windows a specimen is read at, in CSS px: a phone's stage, a phone, a tablet and a laptop. */
const WIDTHS_PX = [342, 390, 768, 1280] as const

/** What the measure of a key judges by: the column the list gives at the least (18rem) and the empty room a state may show. */
const KEY_LIMITS = {
  /** The width the key's list gives a column at the least, in px, unless the list itself is narrower. */
  columnPx: 288,
  /** The room under a state's words that a stretched card must not show, in px (`DESIGN.md`, "State key"). */
  emptyRoomPx: 80,
  /** How far a sample may reach past its state, in px: a badge on a card's corner overhangs by 8, into the 16px between columns. */
  overhangPx: 8,
} as const

/** What the page measured of one state of a key: the boxes of its parts and the look of its box. */
interface KeyState {
  /** The state's name, the text of its `h3`. */
  readonly name: string
  /** The width and the bottom edge of the state's own box. */
  readonly item: { readonly width: number; readonly bottom: number }
  /** The width, the bottom edge and the overhang (how far its content reaches past it) of the sample. */
  readonly sample: {
    readonly width: number
    readonly bottom: number
    readonly overhang: number
  }
  /** The top edge, the width and the bottom edge of the words. */
  readonly words: {
    readonly top: number
    readonly width: number
    readonly bottom: number
  }
  /** Whether the state is drawn as a card: a radius, a fill, or a border under it. */
  readonly isCard: boolean
}

/**
 * Reads every state of every key on the page: a key is a `section` named by `#states-heading` whose list holds one `li`
 * for each state, the sample first and the words second.
 *
 * It runs in the page, so it takes no closure: Playwright sends its source. It only measures; {@link faultsOfState}
 * judges.
 *
 * @returns One measurement for each state; none for a page with no key.
 *
 * @example
 * ```ts
 * await page.evaluate(readKeyStates) // => [{ name: 'Stepper', item: { width: 390, bottom: 912 }, … }]
 * ```
 */
function readKeyStates(): KeyState[] {
  const items = [
    ...document.querySelectorAll(
      'section[aria-labelledby="states-heading"] > ul > li',
    ),
  ]
  return items.flatMap((item) => {
    const sample = item.children[0]
    const words = item.children[1]
    // A state without its two parts is not the shared key's
    if (sample === undefined || words === undefined) {
      return []
    }
    const itemBox = item.getBoundingClientRect()
    const sampleBox = sample.getBoundingClientRect()
    const wordsBox = words.getBoundingClientRect()
    const style = getComputedStyle(item)
    return [
      {
        name: item.querySelector('h3')?.textContent ?? 'a state',
        item: { width: itemBox.width, bottom: itemBox.bottom },
        sample: {
          width: sampleBox.width,
          bottom: sampleBox.bottom,
          overhang: sample.scrollWidth - sample.clientWidth,
        },
        words: {
          top: wordsBox.top,
          width: wordsBox.width,
          bottom: wordsBox.bottom,
        },
        isCard:
          style.borderTopLeftRadius !== '0px' ||
          style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
          style.borderBottomWidth !== '0px',
      },
    ]
  })
}

/**
 * Reads every key of the page by its heading, whatever drew it: a key is the section whose `h2` says "States", and a
 * state of it is a `li` of its list (a `dl` item of words only is a state too, with no sample to find). It names each
 * state that has no sample: no `aria-hidden` box in it, or one that draws nothing (no width or no height).
 *
 * It runs in the page, so it takes no closure: Playwright sends its source.
 *
 * @returns The name of each state that has no drawn sample, in the page's order; none for a page with no key or a key
 * that holds a sample in every state.
 *
 * @example
 * ```ts
 * await page.evaluate(readStatesWithoutSample) // => ['Day on', 'Day off']
 * ```
 */
function readStatesWithoutSample(): string[] {
  const headings = [...document.querySelectorAll('h2')].filter(
    (heading) => heading.textContent.trim() === 'States',
  )
  return headings.flatMap((heading) => {
    const section = heading.closest('section') ?? heading.parentElement
    const states = [...(section?.querySelectorAll('ul > li, dl > div') ?? [])]
    return states
      .filter(
        (state) =>
          ![...state.querySelectorAll('[aria-hidden="true"]')].some((box) => {
            const { width, height } = box.getBoundingClientRect()
            return width > 0 && height > 0
          }),
      )
      .map(
        (state) =>
          state.querySelector('h3, dt')?.textContent.trim() ?? 'a state',
      )
  })
}

/** How many lines the text of a sample may take more than the same text takes in the live part of the page: none. */
const MOST_EXTRA_LINES = 0

/**
 * The shortest and the longest text the read compares, in characters: a date, a name, a label and a title (5 to 32). A
 * sentence takes the lines its column gives it, so it is no fault that a sample's narrower column breaks it more
 * often; a name that stands on one line in the page has no reason to break in a column of 288px or more.
 */
const COMPARED_LENGTH = { least: 5, most: 32 } as const

/** One text that a key's sample draws and the live part draws too, with the lines it takes at each place. */
interface SharedText {
  /** The text, with its white space folded. */
  readonly text: string
  /** The most lines it takes in a sample of a key. */
  readonly sampleLines: number
  /** The most lines it takes in the live part of the page (outside every key). */
  readonly liveLines: number
}

/**
 * Finds the texts that a key's sample shares with the live part and counts the lines of each at the window the page has
 * now. A text is the words of one element that holds words of its own; the sample is an `aria-hidden` box inside a key
 * (the section whose `h2` says "States"), and the live part is every other element that a reader sees. The same words that
 * take two lines in the key and one in the page show a sample that is not the thing it names (the review of round 3:
 * "Mar 5" over "Mar" and "5"; "Notes on tide tables" over two lines at 1280px).
 *
 * It runs in the page, so it takes no closure: Playwright sends its source, and the lengths come in as its argument.
 *
 * @param length - The shortest and the longest text to compare, in characters ({@link COMPARED_LENGTH}).
 * @returns One entry for each text found in both places.
 *
 * @example
 * ```ts
 * await page.evaluate(readSharedTexts, COMPARED_LENGTH) // => [{ text: 'Mar 5', sampleLines: 2, liveLines: 1 }]
 * ```
 */
function readSharedTexts(length: {
  readonly least: number
  readonly most: number
}): SharedText[] {
  const keySections = [...document.querySelectorAll('h2')]
    .filter((heading) => heading.textContent.trim() === 'States')
    .map((heading) => heading.closest('section') ?? heading.parentElement)
  /**
   * Gives the words of one element that are its own, not those of an element inside it, with the white space folded.
   *
   * @param element - An element.
   * @returns Its own words.
   */
  const ownTextOf = (element: Element): string =>
    [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join(' ')
      .replaceAll(/\s+/gu, ' ')
      .trim()
  /**
   * Gives the vertical middle of each box that a run of words is drawn in, one for each line.
   *
   * @param node - A text node.
   * @returns The middles of its boxes; a box of no width is a break and gives none.
   */
  const centresOf = (node: ChildNode): number[] => {
    const range = document.createRange()
    range.selectNodeContents(node)
    return [...range.getClientRects()]
      .filter((box) => box.width > 0)
      .map((box) => box.top + box.height / 2)
  }
  /**
   * Counts the rows of a set of middles: a new row starts where a middle lies lower than half a line under the last.
   *
   * @param centres - The middles, in any order.
   * @returns The number of rows.
   */
  const rowCountOf = (centres: readonly number[]): number =>
    centres
      .toSorted((first, second) => first - second)
      .reduce<number[]>((rows, centre) => {
        const last = rows.at(-1)
        // The first box starts a row, and so does one that lies lower than the last row
        return last === undefined || centre - last > 6
          ? [...rows, centre]
          : rows
      }, []).length
  /**
   * Counts the lines that the words of one element take.
   *
   * @param element - An element that holds words of its own.
   * @returns The number of lines.
   */
  const linesOf = (element: Element): number =>
    rowCountOf(
      [...element.childNodes]
        .filter(
          (node) =>
            node.nodeType === Node.TEXT_NODE &&
            (node.textContent ?? '').trim() !== '',
        )
        .flatMap(centresOf),
    )
  /**
   * Says whether an element's words are a text to compare: not a mark, not a sentence and not hidden from a reader.
   *
   * @param element - An element.
   * @param text - Its own words.
   * @returns Whether they are.
   */
  const isComparable = (element: Element, text: string): boolean =>
    text.length >= length.least &&
    text.length <= length.most &&
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  /**
   * Says where an element stands: in a key's sample, in a key's own words, in another picture, or in the live part.
   *
   * @param element - An element.
   * @returns `sample` for the first, `live` for the last and `other` for the two between.
   */
  const placeOf = (element: Element): 'sample' | 'live' | 'other' => {
    const isInKey = keySections.some(
      (section) => section?.contains(element) === true,
    )
    const isInPicture = element.closest('[aria-hidden="true"]') !== null
    // A picture of a key is a sample; the live part is what a reader reads outside every key and every picture
    if (isInKey && isInPicture) {
      return 'sample'
    }
    return isInKey || isInPicture ? 'other' : 'live'
  }
  const lines = {
    sample: new Map<string, number>(),
    live: new Map<string, number>(),
  }
  // Each element that holds words of its own, once
  for (const element of document.querySelectorAll('body *')) {
    const text = ownTextOf(element)
    const place = isComparable(element, text) ? placeOf(element) : 'other'
    // Only a sample's words and the live part's are kept: the most lines each text takes where it stands
    if (place !== 'other') {
      lines[place].set(
        text,
        Math.max(lines[place].get(text) ?? 0, linesOf(element)),
      )
    }
  }
  return [...lines.sample].flatMap(([text, sampleLines]) => {
    const liveLines = lines.live.get(text)
    return liveLines === undefined ? [] : [{ text, sampleLines, liveLines }]
  })
}

/**
 * Names the texts that take more lines in a key's sample than in the live part, as one line each.
 *
 * @param texts - What the page measured: {@link readSharedTexts}.
 * @returns One line for each text that breaks more in the sample than where the page draws it.
 *
 * @example
 * ```ts
 * extraLinesOf([{ text: 'Mar 5', sampleLines: 2, liveLines: 1 }]) // => ['"Mar 5" takes 2 lines in a sample and 1 in the page']
 * ```
 */
function extraLinesOf(texts: readonly SharedText[]): string[] {
  return texts
    .filter(
      ({ sampleLines, liveLines }) =>
        sampleLines > liveLines + MOST_EXTRA_LINES,
    )
    .map(
      ({ text, sampleLines, liveLines }) =>
        `"${text}" takes ${String(sampleLines)} lines in a sample and ${String(liveLines)} in the page`,
    )
}

/**
 * Judges one state of a key: a sample beside its words (not over them), a sample squeezed under its column, words
 * narrower than a column, a sample that spills out of its state, a state drawn as a card, and a state with more than 80 px
 * of empty room under its words.
 *
 * @param state - What the page measured of the state.
 * @param limits - {@link KEY_LIMITS}.
 * @returns One line for each fault, naming the state; none for a state that is right.
 *
 * @example
 * ```ts
 * faultsOfState(stepperBesideItsWords, KEY_LIMITS) // => ['Stepper: the sample stands beside its words']
 * ```
 */
function faultsOfState(state: KeyState, limits: typeof KEY_LIMITS): string[] {
  const checks: readonly (readonly [isFault: boolean, what: string])[] = [
    [
      state.words.top < state.sample.bottom - 0.5,
      'the sample stands beside its words',
    ],
    [
      state.sample.width < state.item.width - 1,
      `the sample is ${String(Math.round(state.sample.width))}px in a column of ${String(Math.round(state.item.width))}px`,
    ],
    [
      state.words.width < Math.min(state.item.width, limits.columnPx) - 1,
      `the words are ${String(Math.round(state.words.width))}px wide`,
    ],
    [
      state.sample.overhang > limits.overhangPx + 1,
      'the sample is wider than its state',
    ],
    [state.isCard, 'the state is drawn as a card'],
    [
      state.item.bottom - state.words.bottom > limits.emptyRoomPx,
      `${String(Math.round(state.item.bottom - state.words.bottom))}px of empty room under the words`,
    ],
  ]
  return checks
    .filter(([isFault]) => isFault)
    .map(([, what]) => `${state.name}: ${what}`)
}

/**
 * Lists what every key on the page gets wrong, as it lies at the window the page has now.
 *
 * @param page - The specimen's page.
 * @returns One line for each fault; none for a page that is right or has no key.
 */
async function keyFaultsOf(page: Page): Promise<string[]> {
  const states = await page.evaluate(readKeyStates)
  return states.flatMap((state) => faultsOfState(state, KEY_LIMITS))
}

/**
 * Opens a specimen's page and waits until its specimen runs. A measure made before that would read a page that is not
 * there yet.
 *
 * @param page - The browser's page.
 * @param address - The specimen page to open.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// The key of every page that has one, at each window, in parts of ten pages so that the part that fails names itself
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `the States key of the specimens ${part.name} puts each sample over its words, in a column of 18rem or more, with no card round it`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(MS_PER_PAGE * part.addresses.length)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const faults: string[] = []

      // Act
      // Each page, each width: the key as it lies at that window
      for (const address of part.addresses) {
        await page.setViewportSize({ width: WIDTHS_PX[3], height: 800 })
        await openWhole(page, address)
        // The key is read again at each window, with no reload: the page lays itself out again
        for (const width of WIDTHS_PX) {
          await page.setViewportSize({ width, height: 800 })
          faults.push(
            ...(await keyFaultsOf(page)).map(
              (fault) => `${address} at ${String(width)}: ${fault}`,
            ),
          )
        }
      }

      // Assert
      expect(faults).toEqual([])
    },
  )
}

test(
  'the key of the period navigator is found by the measure: its states stand in columns of 18rem or more at 1280',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openWhole(page, '/specimens/applied-filters--period-navigator')

    // Act
    const stateCount = await page
      .locator('section[aria-labelledby="states-heading"] > ul > li')
      .count()
    const faults = await keyFaultsOf(page)

    // Assert
    expect(stateCount).toBe(7)
    expect(faults).toEqual([])
  },
)

test(
  'a key drawn the old way (a card with its sample beside its words in 152px) is found by the measure',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.setContent(`
    <section aria-labelledby="states-heading">
      <h2 id="states-heading">States</h2>
      <ul style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;list-style:none;padding:0">
        <li style="display:grid;grid-template-columns:9.5rem 1fr;gap:8px;border:1px solid #555;border-radius:8px;padding:12px;align-items:start;background:#222">
          <div aria-hidden="true"><button>Previous</button><button>Next</button></div>
          <div><h3>Stepper</h3><p>Two arrows step the week before or after the one named between them.</p></div>
        </li>
        <li style="display:grid;grid-template-columns:9.5rem 1fr;gap:8px;border:1px solid #555;border-radius:8px;padding:12px;background:#222">
          <div aria-hidden="true">x</div>
          <div><h3>Long</h3><p>${'A long sentence of words that makes the card tall. '.repeat(12)}</p></div>
        </li>
      </ul>
    </section>`)

    // Act
    const faults = await keyFaultsOf(page)

    // Assert
    expect(faults.join('\n')).toContain(
      'Stepper: the sample stands beside its words',
    )
    expect(faults.join('\n')).toContain('Stepper: the state is drawn as a card')
    expect(faults.join('\n')).toContain('Stepper: the words are')
  },
)

// Every state of every key holds a drawn sample, in parts of ten pages so that the part that fails names itself
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `every state of the States key of the specimens ${part.name} holds a sample that is drawn, never words alone`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(MS_PER_PAGE * part.addresses.length)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: WIDTHS_PX[3], height: 800 })
      const faults: string[] = []

      // Act
      for (const address of part.addresses) {
        await openWhole(page, address)
        const stateNames = await page.evaluate(readStatesWithoutSample)
        faults.push(
          ...stateNames.map((name) => `${address}: "${name}" has no sample`),
        )
      }

      // Assert
      expect(faults).toEqual([])
    },
  )
}

// The words of a sample take no more lines than the same words in the live part, at each window
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `the words of a sample of the States key of the specimens ${part.name} break no more than the same words in the page`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(MS_PER_PAGE * part.addresses.length)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const faults: string[] = []

      // Act
      for (const address of part.addresses) {
        await page.setViewportSize({ width: WIDTHS_PX[3], height: 800 })
        await openWhole(page, address)
        // The words are counted again at each window, with no reload: the page lays itself out again
        for (const width of WIDTHS_PX) {
          await page.setViewportSize({ width, height: 800 })
          const texts = await page.evaluate(readSharedTexts, COMPARED_LENGTH)
          faults.push(
            ...extraLinesOf(texts).map(
              (fault) => `${address} at ${String(width)}: ${fault}`,
            ),
          )
        }
      }

      // Assert
      expect(faults).toEqual([])
    },
  )
}

test(
  'a key of words alone and a sample that breaks a date over two lines where the page keeps it on one are found by the reads',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`
    <main>
      <p>Due on Mar 5 by the team</p>
      <section>
        <h2>States</h2>
        <ul style="list-style:none;padding:0;width:120px">
          <li><div aria-hidden="true"><span style="display:block;width:40px">Due on Mar 5 by the team</span></div><h3>Rest</h3><p>A row.</p></li>
        </ul>
        <dl><div><dt>Words only</dt><dd>No picture here.</dd></div></dl>
      </section>
    </main>`)

    // Act
    const withoutSample = await page.evaluate(readStatesWithoutSample)
    const texts = await page.evaluate(readSharedTexts, COMPARED_LENGTH)

    // Assert
    expect(withoutSample).toEqual(['Words only'])
    // The count of lines of the narrow sample is the machine's own (its face), so the line says "more than one" and the page "1"
    expect(extraLinesOf(texts)).toEqual([
      expect.stringMatching(
        /^"Due on Mar 5 by the team" takes [2-9] lines in a sample and 1 in the page$/u,
      ),
    ])
  },
)

/**
 * The pages whose shared choice switch (the track of the row of choices) wrapped its last choice inside a fully round capsule: a
 * 358 by 102 px oval at 390 (the review of #133, `K1`).
 */
const SWITCH_PAGES = [
  '/specimens/action-button--phone',
  '/specimens/view-transition--gallery',
]

// Each page, each window: the track of the choices is a rounded box of 27 px corners, never an oval
for (const address of SWITCH_PAGES) {
  // Each window the page is shown at
  for (const width of WIDTHS_PX) {
    test(
      `the choice switch of ${address} keeps 27px corners at ${String(width)} px, so that a second row of choices makes a rounded box and never an oval`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height: 844 })
        await openWhole(page, address)

        // Act
        const track = await page
          .locator('[role="radiogroup"]')
          .first()
          .evaluate((element) => {
            const box = element.getBoundingClientRect()
            const style = getComputedStyle(element)
            return {
              radius: style.borderTopLeftRadius,
              height: Math.round(box.height),
            }
          })

        // Assert
        expect(track.radius).toBe('27px')
        // A track of one row is 54px tall and a capsule; a wrapped one is taller and its corners stay 27px
        expect(track.height).toBeGreaterThanOrEqual(54)
      },
    )
  }
}
