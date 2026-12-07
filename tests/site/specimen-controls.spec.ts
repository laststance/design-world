import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'

/**
 * The size and the shape of a specimen's controls (`DESIGN.md`, "Specimens: feedback, motion and states"). Each test
 * opens every specimen page of a part and reads what a browser says of its controls' boxes, so that a rule that only a
 * browser can measure holds for every specimen.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page: its load and its measures. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** What decides whether a control's icon and words are one cluster, and how much room the icon's side must give up. */
const INSET_LIMITS = {
  /** The room the icon's side has less than the words' side, in px: the method's rule of thumb is 2, and the browser rounds a box to the pixel. */
  leastDifferencePx: 1.5,
  /** The widest gap between an icon and its words, in px, at which the two are one cluster whose side the rule judges. */
  longestClusterGapPx: 16,
  /** The widest control, in px, that a button's padding lays out: a row that fills its column is laid out by its width. */
  widestControlPx: 400,
  /** The widest inset, in px, that is a padding: a control that holds its icon and words far from its edge is laid out by its width, not by its padding. */
  longestPaddingPx: 32,
} as const

/**
 * Lists the controls that hold one icon next to words and set the icon as far from the edge as the words are on the
 * other side. An icon is a mark and not text, so its side takes a little less room (`DESIGN.md`, "Specimens").
 *
 * It runs in the page. A control counts when it holds exactly one icon (an `svg` or an `img` of 40px or less) and
 * words, the two are 16px apart at most, both insets are 32px or less and the control is no wider than 400px: a row
 * that spreads its icon and its words across its width is laid out by that width, not by a padding. A word that is
 * positioned (a count badge) is no part of the cluster.
 *
 * @param limits - {@link INSET_LIMITS}, which the page cannot read from the test.
 * @returns One line for each control that has equal insets: its name, the inset on the icon's side and the inset on the
 * words' side.
 *
 * @example
 * ```ts
 * await page.evaluate(equalInsets, INSET_LIMITS) // => ['button.btn "Add task": the icon stands 17px from its edge and the words 17px']
 * ```
 */
function equalInsets(limits: typeof INSET_LIMITS): string[] {
  const pictures =
    '[inert], [aria-hidden="true"], .is-hover, .is-focus, .is-active, .is-pressed, .is-drag'
  /**
   * Says whether a control has insets to judge: it is drawn, is no picture, is not disabled and is no wider than a
   * padding lays out.
   *
   * @param control - The control.
   * @returns Whether the rule judges it.
   */
  const isJudged = (control: Element): boolean => {
    // A picture, a disabled control or one that is not drawn has no insets to judge
    if (
      control.closest(pictures) !== null ||
      control.matches(':disabled') ||
      !control.checkVisibility()
    ) {
      return false
    }
    // A row that fills its column is laid out by its width, not by a padding
    return control.getBoundingClientRect().width <= limits.widestControlPx
  }
  /**
   * Finds the one icon of a control: an `svg` or an `img` of 40px or less.
   *
   * @param control - The control.
   * @returns The icon, or undefined when the control holds none or several.
   */
  const lonelyIcon = (control: Element): Element | undefined => {
    const icons = [...control.querySelectorAll('svg, img')].filter((icon) => {
      const { width, height } = icon.getBoundingClientRect()
      return width > 0 && width <= 40 && height <= 40
    })
    // One icon beside words is the case; two icons, or none, are another layout
    return icons.length === 1 ? icons[0] : undefined
  }
  /**
   * Says whether a text node is a word of the cluster: not empty, not the icon's own, drawn, and not a positioned badge.
   *
   * @param node - The text node.
   * @param icon - The control's icon.
   * @returns Whether it is.
   */
  const isWord = (node: Node, icon: Element): boolean => {
    const holder = node.parentElement
    // Empty text and the icon's own text are no words
    if ((node.textContent ?? '').trim() === '' || icon.contains(node)) {
      return false
    }
    // A hidden word and a positioned badge are no words of the cluster
    return (
      holder !== null &&
      holder.checkVisibility() &&
      getComputedStyle(holder).position !== 'absolute'
    )
  }
  /**
   * Measures the box of all the words of a control.
   *
   * @param control - The control.
   * @param icon - The control's icon.
   * @returns The words' left and right edges, or undefined when the control has no words drawn.
   */
  const wordsOf = (
    control: Element,
    icon: Element,
  ): { left: number; right: number } | undefined => {
    let left = Number.POSITIVE_INFINITY
    let right = Number.NEGATIVE_INFINITY
    const range = document.createRange()
    const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT)
    // The box of all the words: each text node that is drawn and is no part of the icon
    for (
      let node = walker.nextNode();
      node !== null;
      node = walker.nextNode()
    ) {
      // Only a word of the cluster that draws more than a clipped pixel counts
      if (isWord(node, icon)) {
        range.selectNodeContents(node)
        const box = range.getBoundingClientRect()
        // A hidden word (clipped to a pixel) draws nothing
        if (box.width >= 2) {
          left = Math.min(left, box.left)
          right = Math.max(right, box.right)
        }
      }
    }
    // A control with no words is an icon button, which the rule leaves alone
    return Number.isFinite(left) ? { left, right } : undefined
  }
  /**
   * Reads the three distances of a control whose icon stands at one end of its words.
   *
   * @param control - The control.
   * @param icon - The control's icon.
   * @param words - The words' left and right edges.
   * @returns The gap between icon and words, the inset on the icon's side and the inset on the words' side; undefined
   * when the icon stands between the words or over them.
   */
  const distancesOf = (
    control: Element,
    icon: Element,
    words: { left: number; right: number },
  ): { gap: number; iconInset: number; wordsInset: number } | undefined => {
    const box = control.getBoundingClientRect()
    const iconBox = icon.getBoundingClientRect()
    const isIconFirst = iconBox.right <= words.left + 1
    const isIconLast = iconBox.left >= words.right - 1
    // An icon between words, or over them, is not a cluster at one end
    if (!isIconFirst && !isIconLast) {
      return undefined
    }
    return {
      gap: isIconFirst
        ? words.left - iconBox.right
        : iconBox.left - words.right,
      iconInset: isIconFirst
        ? iconBox.left - box.left
        : box.right - iconBox.right,
      wordsInset: isIconFirst ? box.right - words.right : words.left - box.left,
    }
  }
  /**
   * Says whether the two insets are paddings of one cluster and equal, so that the icon's side takes too much room.
   *
   * @param distances - The three distances.
   * @returns Whether the control is wrong.
   */
  const isEqual = (distances: {
    gap: number
    iconInset: number
    wordsInset: number
  }): boolean => {
    const { gap, iconInset, wordsInset } = distances
    // Both sides are a padding and the two are one cluster: the icon's side must take less
    return (
      gap <= limits.longestClusterGapPx &&
      iconInset >= 0 &&
      wordsInset >= 0 &&
      iconInset <= limits.longestPaddingPx &&
      wordsInset <= limits.longestPaddingPx &&
      wordsInset - iconInset < limits.leastDifferencePx
    )
  }
  /**
   * Names a control by its tag, its first classes and the start of its words.
   *
   * @param control - The control.
   * @returns The name.
   */
  const nameOf = (control: Element): string => {
    const classes =
      typeof control.className === 'string'
        ? control.className.trim().split(/\s+/u).slice(0, 3).join('.')
        : ''
    const words = (control.textContent ?? '')
      .replaceAll(/\s+/gu, ' ')
      .trim()
      .slice(0, 24)
    return `${control.localName}${classes === '' ? '' : `.${classes}`} "${words}"`
  }
  const found: string[] = []
  // Each control that a reader presses
  for (const control of document.querySelectorAll(
    'button, a[href], summary, [role="button"]',
  )) {
    const icon = isJudged(control) ? lonelyIcon(control) : undefined
    const words = icon === undefined ? undefined : wordsOf(control, icon)
    const distances =
      icon === undefined || words === undefined
        ? undefined
        : distancesOf(control, icon, words)
    // A control that is no cluster at one end, or whose sides differ, is right
    if (distances !== undefined && isEqual(distances)) {
      found.push(
        `${nameOf(control)}: the icon stands ${distances.iconInset.toFixed(1)}px from its edge and the words ${distances.wordsInset.toFixed(1)}px`,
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
    `a button that holds an icon beside its words has less room on the icon's side than on the words' side, in every specimen (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      await page.setViewportSize({ width: 1280, height: 800 })
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        found.push(
          ...(await page.evaluate(equalInsets, INSET_LIMITS)).map(
            (control) => `${address}, ${control}`,
          ),
        )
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
  'the scan of insets names an icon button whose two sides are equal, and passes one with 2px less on the icon, an icon after the words, a row spread across its width and an icon alone',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
    <style>
      body { margin: 24px; font: 16px sans-serif; }
      button { display: inline-flex; align-items: center; gap: 8px; margin: 8px; border: 0; background: #222; color: #eee; }
      svg { width: 16px; height: 16px; }
      #equal { padding: 0 16px; }
      #optical { padding: 0 16px 0 14px; }
      #after { padding: 0 14px 0 16px; }
      #after-equal { padding: 0 16px; }
      #spread { width: 400px; justify-content: space-between; padding: 0 16px; }
      #alone { padding: 0 14px; }
    </style>
    <button id="equal"><svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg>Equal</button>
    <button id="optical"><svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg>Optical</button>
    <button id="after">Words<svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg></button>
    <button id="after-equal">Words<svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg></button>
    <button id="spread"><svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg>Spread</button>
    <button id="alone" aria-label="Alone"><svg viewBox="0 0 16 16"><path d="M2 8h12"/></svg></button>
  `)

    // Act
    const found = await page.evaluate(equalInsets, INSET_LIMITS)

    // Assert
    expect(found).toEqual([
      'button "Equal": the icon stands 16.0px from its edge and the words 16.0px',
      'button "Words": the icon stands 16.0px from its edge and the words 16.0px',
    ])
  },
)
