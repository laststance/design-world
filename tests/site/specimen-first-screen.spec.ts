import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * A phone's first screen holds some of the specimen (`DESIGN.md`, "A phone's first screen holds some of the specimen";
 * the visual scan of production, finding `v1-scan-S02-7`, and issue #659). Choices that stand above a specimen's picture
 * pushed it out of the first screen: on `floating-action-button--app-screens` nine full-width rows put the Mail screen at
 * 843px of an 844px window, on `css-grid-layout--columns-and-gap` fifteen rows put the first tile at 863px, and on
 * `stack--dividers` nine bars put the stack at 915px on a phone and at 737px in the 342 by 576 stage, where the outline
 * view's tree stood at 586px and the Mail screen at 595px.
 *
 * The read opens every specimen page of the build on a 390 by 844 phone and in the stage's window (342 by 576, drawn as the
 * stage frames it, `?framed`), and holds two kinds of page to the rule: a page whose specimen marks its picture
 * (`data-specimen-picture`), and a page on which a set of choices stands above the first drawn part of its card. On such a
 * page the first screen shows {@link PICTURE_SHOWN_PX} of the picture, or the whole of a shorter one.
 */

// A phone is a window 390 px wide and 844 high with a touch screen
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

/** The two first screens of a phone: the page opened on its own, and the entry page's stage, which frames it unscaled. */
const WINDOWS = [
  { name: 'a 390 by 844 phone', width: 390, height: 844, query: '' },
  { name: 'the 342 by 576 stage', width: 342, height: 576, query: '?framed' },
] as const

/** How much of the picture the first screen shows at least: one row of a finger's 44px, or the whole of a shorter picture. */
const PICTURE_SHOWN_PX = 44

/** The time a test allows for one page in one window: its load, its island and the read. */
const MS_PER_LOAD = 6_000

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_ADDRESSES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** What the read finds in a first screen. */
interface FirstScreen {
  /** Whether the rule holds the page: it marks its picture, or a set of choices stands above a picture. */
  readonly isHeld: boolean
  /** The part of the picture that shows most in the first screen, or `null` when the page has none. */
  readonly picture: {
    /** The part's tag and first classes, to name it in a failure. */
    readonly name: string
    /** Its top edge from the top of the page. */
    readonly topPx: number
    /** How tall it is. */
    readonly heightPx: number
    /** How much of it the first screen shows. */
    readonly shownPx: number
  } | null
}

/**
 * Reads how much of a specimen's picture a first screen shows, and whether the rule holds the page.
 *
 * The picture is what the specimen marks `data-specimen-picture`; on a page with no mark it is any drawn part: an image,
 * a drawing, or a box 40 by 60px or more that draws a ground, an edge or a shadow, holds no choice and stands in no set of
 * choices, and that is no control or a control 88px tall or more that is pressed whole (a product's card, a picture's
 * tile), never a part inside a control. A set of choices is a live `fieldset` or `radiogroup` of two or more radios or check
 * boxes that holds no drawn part (a set that holds one is part of the picture). Choices stand above a picture when, in the
 * nearest drawn box that holds them, a set of choices comes before the first drawn part, and that set starts in the first
 * screen. It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @returns Whether the rule holds the page, and the part of its picture that shows most in the first screen.
 */
function readFirstScreen(): FirstScreen {
  // The least height of a control that is a part of the picture: two rows of a finger's 44px
  const PRESSED_WHOLE_PX = 88
  const choiceSelector =
    'input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]'
  const controlSelector =
    'label, button, input, select, textarea, a, legend, summary, [role="radio"], [role="checkbox"], [role="button"]'
  /**
   * Tells whether an element draws something of its own: a picture, a ground, an edge or a shadow.
   *
   * @param element - The element.
   * @returns Whether it draws.
   */
  function draws(element: Element): boolean {
    // An image or a drawing draws whatever its style
    if (element.matches('img, svg, canvas, video, picture')) {
      return true
    }
    const style = getComputedStyle(element)
    const hasGround =
      style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
      style.backgroundImage !== 'none'
    const hasEdge = ['top', 'right', 'bottom', 'left'].some(
      (side) =>
        Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
        style.getPropertyValue(`border-${side}-style`) !== 'none',
    )
    return hasGround || hasEdge || style.boxShadow !== 'none'
  }
  /**
   * Tells whether an element is a drawn part of a picture: shown, 40 by 60px or more, drawing, no control and holding no choice.
   *
   * @param element - The element.
   * @returns Whether it is a drawn part.
   */
  function isDrawnPart(element: Element): boolean {
    const control = element.closest(controlSelector)
    // A control, or anything inside one, is something to press and no picture, but a card or a tile that is pressed whole
    // (a product's link, a picture's button) is a part of the picture
    if (
      control !== null &&
      (control !== element ||
        control.getBoundingClientRect().height < PRESSED_WHOLE_PX)
    ) {
      return false
    }
    const box = element.getBoundingClientRect()
    return (
      box.height >= 40 &&
      box.width >= 60 &&
      element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      }) &&
      draws(element) &&
      element.querySelector(choiceSelector) === null
    )
  }
  const choiceSets = [
    ...document.querySelectorAll('fieldset, [role="radiogroup"]'),
  ].filter(
    (holder) =>
      holder.closest('[aria-hidden="true"], [inert]') === null &&
      holder.checkVisibility() &&
      holder.querySelectorAll(choiceSelector).length >= 2 &&
      ![...holder.querySelectorAll('*')].some(isDrawnPart),
  )
  /**
   * Finds the nearest drawn box that holds an element, or the body.
   *
   * @param element - The element.
   * @returns The box.
   */
  function cardOf(element: Element): Element {
    let holder = element.parentElement
    // Up the tree to the first box that draws
    while (holder !== null && holder !== document.body) {
      // The first box that draws holds the element as its card
      if (draws(holder)) {
        return holder
      }
      holder = holder.parentElement
    }
    return document.body
  }
  const inFirstScreen = choiceSets.filter(
    (choices) => choices.getBoundingClientRect().top < window.innerHeight,
  )
  const choicesStandAbovePicture = inFirstScreen.some((choices) => {
    const walker = document.createTreeWalker(
      cardOf(choices),
      NodeFilter.SHOW_ELEMENT,
    )
    let isPastTheChoices = false
    // The card's elements in order, up to its first drawn part
    for (
      let node = walker.nextNode();
      node !== null;
      node = walker.nextNode()
    ) {
      // The set of choices is passed on the way
      if (node === choices) {
        isPastTheChoices = true
        continue
      }
      const element = node instanceof Element ? node : null
      // The card's first drawn part, which stands in no set of choices and holds none, says whether the choices stand above it
      if (
        element !== null &&
        !choiceSets.some(
          (set) => set.contains(element) || element.contains(set),
        ) &&
        isDrawnPart(element)
      ) {
        return isPastTheChoices
      }
    }
    return false
  })
  const marked = [...document.querySelectorAll('[data-specimen-picture]')]
  const candidates =
    marked.length > 0
      ? marked
      : [...document.body.querySelectorAll('*')].filter(
          (element) =>
            isDrawnPart(element) &&
            !choiceSets.some((set) => set.contains(element)),
        )
  let picture: FirstScreen['picture'] = null
  // The part that shows most is the one the first screen holds
  for (const candidate of candidates) {
    const box = candidate.getBoundingClientRect()
    const shownPx = Math.max(
      0,
      Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0),
    )
    // A part that shows more than the one found so far takes its place
    if (picture === null || shownPx > picture.shownPx) {
      picture = {
        name: `${candidate.tagName.toLowerCase()}${[...candidate.classList]
          .slice(0, 3)
          .map((name) => `.${name}`)
          .join('')}`,
        topPx: Math.round(box.top + window.scrollY),
        heightPx: Math.round(box.height),
        shownPx: Math.round(shownPx),
      }
    }
  }
  return { isHeld: marked.length > 0 || choicesStandAbovePicture, picture }
}

/**
 * Says what is wrong with a first screen that the rule holds, or nothing.
 *
 * @param screen - What the read found.
 * @returns The fault in words, or `null` when the first screen shows enough of the picture or the rule does not hold the page.
 */
function faultOf(screen: FirstScreen): string | null {
  // A page that marks no picture and has no choices above one is not held
  if (!screen.isHeld) {
    return null
  }
  // A held page whose picture is gone shows none of it
  if (screen.picture === null) {
    return 'no part of the picture is drawn'
  }
  const { name, topPx, heightPx, shownPx } = screen.picture
  // Enough shows: a finger's row, or the whole of a shorter part
  if (shownPx >= Math.min(PICTURE_SHOWN_PX, heightPx)) {
    return null
  }
  return `${name} (${String(heightPx)}px tall) starts at ${String(topPx)}px and shows ${String(shownPx)}px`
}

/**
 * Opens a specimen's page and waits until its specimen runs and its faces have loaded.
 *
 * @param page - The browser's page.
 * @param address - The specimen page to open, with its query.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// Each part of ten pages gets a test of its own
for (const part of pagesInParts(SPECIMEN_ADDRESSES)) {
  test(`the specimens ${part.name} show some of their picture in the first screen of a phone and of the stage`, async ({
    page,
  }) => {
    // Arrange
    test.setTimeout(MS_PER_LOAD * WINDOWS.length * part.addresses.length)
    const found: string[] = []

    // Act
    // Each window in turn, every page of the part in it
    for (const { name, width, height, query } of WINDOWS) {
      await page.setViewportSize({ width, height })
      // Each page of the part, opened at its top
      for (const address of part.addresses) {
        await openSpecimen(page, `${address}${query}`)
        const fault = faultOf(await page.evaluate(readFirstScreen))
        // A first screen that shows too little of the picture is named with the part it read
        if (fault !== null) {
          found.push(`${address} in ${name}: ${fault}`)
        }
      }
    }

    // Assert
    expect(SPECIMEN_ADDRESSES.length).toBeGreaterThan(300)
    expect(found).toEqual([])
  })
}

// The read is tried on pages that are wrong in one way each, so that a read that finds nothing can be told from a page that
// has nothing to find
test('the read names a picture that sixteen choices push below the first screen and a marked picture below it, and passes choices over a picture in view, a set of choices that is the specimen and a page with no choices', async ({
  page,
}) => {
  // Arrange
  const choices = (count: number): string =>
    `<fieldset style="margin: 0; padding: 0; border: 0">${Array.from(
      { length: count },
      (_, index) =>
        `<label style="display: block; height: 44px; margin-bottom: 8px">Choice ${String(index + 1)}<input type="radio" name="c"></label>`,
    ).join('')}</fieldset>`
  const picture = '<div style="height: 120px; background: #345">A picture</div>'
  const card = (inside: string): string =>
    `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin: 0"><section style="border: 1px solid #888">${inside}</section></body>`
  const pages = {
    pushed: card(`${choices(16)}${picture}`),
    inView: card(`${choices(3)}${picture}`),
    markedBelow: card(
      `<div style="height: 900px"></div><div data-specimen-picture style="height: 60px"></div>`,
    ),
    onlyChoices: card(choices(20)),
    noChoices: card(`<p>Words</p>${picture}`),
  }
  const verdicts: Record<string, string | null> = {}

  // Act
  // Each page in turn, read as the specimens' pages are
  for (const [name, html] of Object.entries(pages)) {
    await page.setContent(html)
    verdicts[name] = faultOf(await page.evaluate(readFirstScreen))
  }

  // Assert
  expect(verdicts).toEqual({
    pushed: 'div (120px tall) starts at 833px and shows 11px',
    inView: null,
    markedBelow: 'div (60px tall) starts at 901px and shows 0px',
    onlyChoices: null,
    noChoices: null,
  })
})
