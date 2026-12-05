import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * The text of a specimen (`DESIGN.md`, "Specimens: feedback, motion and states"): how the document renders it, how
 * small it may be and how tall its lines are. Each test opens every specimen page of a part and reads what the browser
 * computes for its text, so that a rule that only a browser can measure holds for every specimen.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load and its measures. */
const MS_PER_PAGE = 30_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** The windows a specimen is read in: a phone's, a tablet's and a laptop's. */
const WIDTHS_PX = [390, 768, 1280] as const

/** What the page reads of its own text, and what each reading is held to. */
const TEXT_LIMITS = {
  /** The smallest text, in px: the label step of `DESIGN.md`, "nothing goes below 13px". */
  smallestPx: 13,
  /** How far under the limit a size may come before it counts: the browser rounds a size to a hundredth. */
  roundingPx: 0.01,
} as const

/**
 * Lists the text of the page that is drawn smaller than the smallest size. A text node counts when the element that
 * holds it is drawn and no `aria-hidden` ancestor makes it a picture: a drawing whose small words are the point (the
 * phone in a viewport specimen, a wireframe) is a picture, and no text to read. The size of a text in an SVG is the
 * size its user units come to on the screen.
 *
 * It runs in the page.
 *
 * @param limits - {@link TEXT_LIMITS}, which the page cannot read from the test.
 * @returns One line for each element that holds such text: the element, its size and its first words.
 *
 * @example
 * ```ts
 * await page.evaluate(textUnderTheLimit, TEXT_LIMITS) // => ['span.note 12px "Rest, horizontal"']
 * ```
 */
function textUnderTheLimit(limits: typeof TEXT_LIMITS): string[] {
  const found = new Map<string, string>()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  // Each text node of the page, in order
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    const words = (node.textContent ?? '').replaceAll(/\s+/gu, ' ').trim()
    // Empty text, a script or a style, an element that is not drawn, and a picture hold no text to read
    if (
      words === '' ||
      holder === null ||
      ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(holder.tagName) ||
      !holder.checkVisibility() ||
      holder.closest('[aria-hidden="true"]') !== null
    ) {
      continue
    }
    const box = holder.getBoundingClientRect()
    // A word clipped to nothing (a screen-reader-only text) is not drawn
    if (box.width < 2 || box.height < 2) {
      continue
    }
    let sizePx = Number.parseFloat(getComputedStyle(holder).fontSize)
    // The words of an SVG are drawn at their size in the drawing's units times the drawing's scale on the screen
    if (holder instanceof SVGGraphicsElement) {
      const matrix = holder.getScreenCTM()
      sizePx *= matrix === null ? 1 : Math.hypot(matrix.a, matrix.b)
    }
    // Only a size under the limit is a finding, and each element is named once
    if (sizePx < limits.smallestPx - limits.roundingPx) {
      const classes = [...holder.classList].slice(0, 3).join('.')
      found.set(
        `${holder.localName}${classes === '' ? '' : `.${classes}`} ${sizePx.toFixed(1)}px`,
        `"${words.slice(0, 24)}"`,
      )
    }
  }
  return [...found].map(([element, words]) => `${element} ${words}`)
}

/**
 * Lists the elements that hold text and have a line height of 0: their lines have no height, so that the text
 * collapses to slivers. An inline element in a line of text (a `code` whose baseline would lift the line) may have it.
 *
 * It runs in the page.
 *
 * @returns One line for each such element: the element and its first words.
 *
 * @example
 * ```ts
 * await page.evaluate(textWithNoLineHeight) // => ['span.chip "H1"']
 * ```
 */
function textWithNoLineHeight(): string[] {
  const found: string[] = []
  // Each element of the page that is drawn and holds words of its own
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element)
    const ownWords = [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join('')
      .trim()
    // An inline element sits in its parent's line, and has no line of its own to collapse
    if (
      ownWords === '' ||
      style.display === 'inline' ||
      style.lineHeight !== '0px' ||
      !element.checkVisibility()
    ) {
      continue
    }
    const classes = [...element.classList].slice(0, 3).join('.')
    found.push(
      `${element.localName}${classes === '' ? '' : `.${classes}`} "${ownWords.slice(0, 24)}"`,
    )
  }
  return found
}

/**
 * Lists the text that is set in monospace in a face that the page does not serve: a stack that names a monospace face
 * (`ui-monospace`, `SF Mono`, `Menlo`, `Consolas`, `monospace`) and whose first family is not Geist Mono. The machine's
 * own monospace has another width and height on each machine, so a box that the text sizes comes out differently.
 *
 * It runs in the page.
 *
 * @returns One line for each element that holds such text: the element, its stack and its first words.
 *
 * @example
 * ```ts
 * await page.evaluate(monospaceOfTheMachine) // => ['span.mono "ui-monospace, SF Mono" "Ctrl K"']
 * ```
 */
function monospaceOfTheMachine(): string[] {
  const found = new Map<string, string>()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  // Each text node of the page that is drawn
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    const words = (node.textContent ?? '').replaceAll(/\s+/gu, ' ').trim()
    // Empty text, a script or a style, and an element that is not drawn have no face
    if (
      words === '' ||
      holder === null ||
      ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(holder.tagName) ||
      !holder.checkVisibility()
    ) {
      continue
    }
    const stack = getComputedStyle(holder).fontFamily
    const [first = ''] = stack.split(',')
    // A monospace stack that does not start with the face the page serves
    if (
      /monospace|SF ?Mono|Menlo|Consolas|Courier/iu.test(stack) &&
      first.replaceAll(/["']/gu, '').trim() !== 'Geist Mono'
    ) {
      const classes = [...holder.classList].slice(0, 3).join('.')
      found.set(
        `${holder.localName}${classes === '' ? '' : `.${classes}`} ${stack.slice(0, 40)}`,
        `"${words.slice(0, 24)}"`,
      )
    }
  }
  return [...found].map(([element, words]) => `${element} ${words}`)
}

/**
 * Lists the characters of the page that the face it asks for lacks, so that the machine's own face draws them: a tick,
 * a cross, an arrow, a caret, a menu mark. A machine's fallback has another weight, size and baseline on each machine
 * (the Mac's and the runner's differ), so an icon is drawn, never a character that the served faces lack.
 *
 * It runs in the page. A face lacks a character when the character's width follows the font that stands after it in the
 * stack: the same text measured with a serif and with a monospace behind the face has two widths only then.
 *
 * @returns One line for each element and character: the element, the character and its code point.
 *
 * @example
 * ```ts
 * await page.evaluate(charactersTheFaceLacks) // => ['span.ic "✓" U+2713']
 * ```
 */
function charactersTheFaceLacks(): string[] {
  const canvas = document.createElement('canvas').getContext('2d')
  // A page that cannot measure has nothing to judge
  if (canvas === null) {
    return []
  }
  const found = new Set<string>()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  // Each text node of the page that is drawn
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    // Text that is not drawn, a script and a style have no characters to judge
    if (
      holder === null ||
      ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(holder.tagName) ||
      !holder.checkVisibility()
    ) {
      continue
    }
    const style = getComputedStyle(holder)
    const [first = ''] = style.fontFamily.split(',')
    // Each different character beyond the ASCII
    for (const character of new Set([...(node.textContent ?? '')])) {
      const code = character.codePointAt(0) ?? 0
      // ASCII, white space and the marks that no face draws (zero width) are no icons
      if (code < 0x80 || /[\s\u200b-\u200f\ufe0f]/u.test(character)) {
        continue
      }
      const measure = (fallback: string): number => {
        canvas.font = `${style.fontStyle} ${style.fontWeight} 40px ${first}, ${fallback}`
        return canvas.measureText(character).width
      }
      // Two fallbacks that differ in the width of the character: the face did not draw it
      if (Math.abs(measure('serif') - measure('monospace')) > 0.01) {
        const classes = [...holder.classList].slice(0, 3).join('.')
        found.add(
          `${holder.localName}${classes === '' ? '' : `.${classes}`} "${character}" U+${code.toString(16).toUpperCase()}`,
        )
      }
    }
  }
  return [...found]
}

/**
 * Reads how the document sets its type: the smoothing of the letters and how the lines of a heading and of a block
 * of words break. A specimen's document is no part of the site's frame, so it sets them itself.
 *
 * It runs in the page.
 *
 * @returns One line for each part of the type that is not set as the rule says.
 *
 * @example
 * ```ts
 * await page.evaluate(typeRendering) // => ['h2 breaks its lines by wrap, not balance']
 * ```
 */
function typeRendering(): string[] {
  const found: string[] = []
  const smoothing = getComputedStyle(document.body).getPropertyValue(
    '-webkit-font-smoothing',
  )
  // The letters are drawn in grey, as on the site
  if (smoothing !== 'antialiased') {
    found.push(`the letters are smoothed by ${smoothing || 'nothing'}`)
  }
  const wraps: readonly [string, string][] = [
    ['h1, h2, h3', 'balance'],
    ['p, li, dd, figcaption, blockquote, td', 'pretty'],
  ]
  // Each kind of element: the first one of the page that is drawn tells how the document breaks its lines
  for (const [selector, wanted] of wraps) {
    const element = [...document.body.querySelectorAll(selector)].find((each) =>
      each.checkVisibility(),
    )
    // A page with none of the kind has nothing to judge
    if (element === undefined) {
      continue
    }
    const wrap = getComputedStyle(element).getPropertyValue('text-wrap-style')
    // A heading is balanced, a block of words is set with pretty
    if (wrap !== wanted) {
      found.push(
        `${element.localName} breaks its lines by ${wrap}, not ${wanted}`,
      )
    }
  }
  return found
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 *
 * @example
 * ```ts
 * await openSpecimen(page, '/specimens/button--states')
 * ```
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `a specimen draws no text smaller than 13px outside a picture, sets no line to a height of 0 and renders its type as the document says (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        // Each window in turn
        for (const width of WIDTHS_PX) {
          await page.setViewportSize({ width, height: 800 })
          await page.waitForTimeout(80)
          const lines = [
            ...(await page.evaluate(textUnderTheLimit, TEXT_LIMITS)),
            ...(await page.evaluate(textWithNoLineHeight)),
            ...(await page.evaluate(monospaceOfTheMachine)),
            ...(await page.evaluate(charactersTheFaceLacks)),
            // The type is set by the document, the same at every width
            ...(width === WIDTHS_PX[0]
              ? await page.evaluate(typeRendering)
              : []),
          ]
          found.push(
            ...lines.map((line) => `${address} at ${String(width)}: ${line}`),
          )
        }
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

test(
  'the text scan names a 12px label, an SVG label drawn small, a block line of height 0 and a monospace stack of the machine, and passes 13px, a picture, an inline code of height 0, words that are not drawn and the served Geist Mono',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
      <style>
        body { font: 16px/1.5 sans-serif; }
        .small { font-size: 12px; }
        .ok { font-size: 13px; }
        .chip { display: block; line-height: 0; }
        code { line-height: 0; }
        .key { font-family: ui-monospace, 'SF Mono', Menlo, monospace; }
        .served { font-family: 'Geist Mono', ui-monospace, monospace; }
      </style>
      <p class="key">Ctrl K</p>
      <p class="served">Served</p>
      <p class="small">Twelve pixels</p>
      <p class="ok">Thirteen pixels</p>
      <div aria-hidden="true"><p class="small">A drawing of a phone</p></div>
      <svg viewBox="0 0 100 20" width="50" height="10"><text x="0" y="12" font-size="16">Scaled to 8px</text></svg>
      <span class="chip">H1</span>
      <p>The word <code>inline</code> keeps its line.</p>
      <p class="small" style="display: none">Not drawn</p>
    `)

    // Act
    const small = await page.evaluate(textUnderTheLimit, TEXT_LIMITS)
    const collapsed = await page.evaluate(textWithNoLineHeight)
    const machine = await page.evaluate(monospaceOfTheMachine)

    // Assert
    expect(small).toEqual([
      'p.small 12.0px "Twelve pixels"',
      'text 8.0px "Scaled to 8px"',
    ])
    expect(collapsed).toEqual(['span.chip "H1"'])
    expect(machine).toEqual([
      expect.stringMatching(
        /^p\.key ui-monospace, "SF Mono", Menlo, monospace "Ctrl K"$/u,
      ),
    ])
  },
)

test(
  'the character scan names a tick that the served face lacks, and passes a letter with an accent and a multiplication sign that it has',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.goto('/specimens/button--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
      { timeout: SPECIMEN_READY_MS },
    )
    await page.evaluate(() => {
      const probe = document.createElement('p')
      probe.className = 'probe'
      probe.textContent = '\u2713 \u00e9 \u00d7'
      document.querySelector('.static-specimen')?.append(probe)
    })

    // Act
    const found = await page.evaluate(charactersTheFaceLacks)

    // Assert
    expect(found).toEqual(['p.probe "\u2713" U+2713'])
  },
)
