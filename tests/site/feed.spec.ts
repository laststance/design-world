import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The feed's specimen, which tells the reader to Tab to an article and press Page Down: the third round of visual reviews
 * (2026-12-12, #885) found that path broken in Firefox. Tab stopped on the box the feed scrolls in, Page Down after a
 * press moved the focus with no ring and no bar, and the fourth article rested under the box's foot fade.
 */

const VARIANT = '/specimens/feed--articles'

/** The stage's window at 1280 px, where the reviews read the feed. */
const STAGE_WINDOW = { width: 1024, height: 768 }

/** What a reader sees of an article, read in the page. */
interface ArticleSight {
  /** The article's `aria-posinset`. */
  readonly position: string | null
  /** Whether the focus is on it. */
  readonly isFocused: boolean
  /** Whether it draws its ring. */
  readonly hasRing: boolean
  /** Whether its left edge takes another colour than its top: the bar. */
  readonly hasBar: boolean
  /** The page's y of the foot of its ring. */
  readonly ringFoot: number
}

/** Where the box's foot fade lies, read in the page. */
interface FadeSight {
  /** The page's y of the fade's top while it sticks to the box's foot. */
  readonly top: number
  /** Whether the box is scrolled to its end, where the fade stands under the last article instead. */
  readonly isAtEnd: boolean
}

/**
 * Picks one of two words.
 *
 * @param isSo - Which word holds.
 * @param yes - The word when it holds.
 * @param no - The word when it does not.
 * @returns The word.
 */
function wordFor(isSo: boolean, yes: string, no: string): string {
  return isSo ? yes : no
}

/**
 * Tells how the ring of an article stands to the box's foot fade.
 *
 * @param article - What the page drew of the article.
 * @param fade - Where the fade lies.
 * @returns `clear of the fade`, or by how many px the ring lies under it.
 */
function besideTheFade(article: ArticleSight, fade: FadeSight): string {
  const under = Math.round(article.ringFoot - fade.top)
  return wordFor(
    fade.isAtEnd || under <= 0,
    'clear of the fade',
    `under the fade by ${String(under)} px`,
  )
}

/**
 * Reads what a reader sees of the focused article once its transitions have ended: whether it is the one the focus is on,
 * whether it shows its ring and its bar, and whether its ring stands clear of the foot fade of the box it scrolls in.
 *
 * @param article - The article that should hold the focus.
 * @param box - The box the feed scrolls in, whose `::after` is the foot fade.
 * @returns A line such as `article 2, focused, ringed, barred, clear of the fade`.
 */
async function readFocusedArticle(
  article: Locator,
  box: Locator,
): Promise<string> {
  // The bar comes in by a transition of its colour: the read waits for the article's own transitions to end
  await article.evaluate(async (element) => {
    await Promise.all(
      element.getAnimations().map(async (animation) => animation.finished),
    )
  })
  const sight = await article.evaluate((element): ArticleSight => {
    const style = getComputedStyle(element)
    return {
      position: element.getAttribute('aria-posinset'),
      isFocused: element === document.activeElement,
      hasRing: style.outlineStyle !== 'none',
      hasBar: style.borderLeftColor !== style.borderTopColor,
      ringFoot:
        element.getBoundingClientRect().bottom +
        Number.parseFloat(style.outlineOffset) +
        Number.parseFloat(style.outlineWidth),
    }
  })
  const fade = await box.evaluate((element): FadeSight => ({
    top:
      element.getBoundingClientRect().bottom -
      element.clientTop -
      Number.parseFloat(getComputedStyle(element, '::after').height),
    isAtEnd:
      element.scrollTop + element.clientHeight >= element.scrollHeight - 1,
  }))
  return [
    `article ${String(sight.position)}`,
    wordFor(sight.isFocused, 'focused', 'not focused'),
    wordFor(sight.hasRing, 'ringed', 'no ring'),
    wordFor(sight.hasBar, 'barred', 'no bar'),
    besideTheFade(sight, fade),
  ].join(', ')
}

/**
 * Presses Page Down three times and Page Up once from the first article, and reads each article the focus lands on.
 *
 * @param page - The page, with the focus on the first article.
 * @returns The reading of each article, in the order the keys reached them.
 */
async function walkThroughArticles(page: Page): Promise<string[]> {
  const articles = page.getByRole('article')
  const readings: string[] = []
  // Down to the fourth article, the last of the first load, and back up one
  for (const [key, index] of [
    ['PageDown', 1],
    ['PageDown', 2],
    ['PageDown', 3],
    ['PageUp', 2],
  ] as const) {
    await page.keyboard.press(key)
    await expect(articles.nth(index)).toBeFocused()
    readings.push(
      await readFocusedArticle(
        articles.nth(index),
        page.getByRole('feed').locator('xpath=..'),
      ),
    )
  }
  return readings
}

// protects=the Tab key from the control before the feed lands on its first article, as the specimen's words say, in every engine (#885, pr846-vl-102); fails_when=the box the feed scrolls in is a Tab stop of its own (Firefox makes one of a box that scrolls), so Tab rings the box and Page Down scrolls it; no_claim=Shift+Tab back out of the feed
test(
  'Tab from the check box before the feed lands on its first article, not on the box it scrolls in',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize(STAGE_WINDOW)
    await openSpecimen(page, VARIANT)
    await page
      .getByRole('checkbox', { name: 'Make the next load fail' })
      .focus()

    // Act
    await page.keyboard.press('Tab')

    // Assert
    await expect(page.getByRole('article').first()).toBeFocused()
  },
)

// The two ways a reader comes to the first article: a press on it, and the Tab key
for (const way of ['a press', 'a Tab'] as const) {
  // protects=Page Down and Page Up move the focus from article to article, each showing its ring and its bar and standing clear of the box's foot fade, whatever brought the focus to the first article (#885, pr846-vl-101, pr846-mi-101, pr846-mi-102, pr846-dr-101); fails_when=a plain focus() after a press leaves the article with no ring and no bar (Firefox), or the browser leaves the fourth article in part under the 32px fade; no_claim=the articles that Page Down on the last one loads
  test(
    `after ${way} on the first article, Page Down and Page Up move the focus through the articles, each ringed, barred and clear of the foot fade`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize(STAGE_WINDOW)
      await openSpecimen(page, VARIANT)
      const first = page.getByRole('article').first()
      // A press, or the Tab key from the check box before the feed
      if (way === 'a press') {
        await first.click()
      } else {
        await page
          .getByRole('checkbox', { name: 'Make the next load fail' })
          .focus()
        await page.keyboard.press('Tab')
      }
      await expect(first).toBeFocused()

      // Act
      const readings = await walkThroughArticles(page)

      // Assert
      expect(readings).toEqual([
        'article 2, focused, ringed, barred, clear of the fade',
        'article 3, focused, ringed, barred, clear of the fade',
        'article 4, focused, ringed, barred, clear of the fade',
        'article 3, focused, ringed, barred, clear of the fade',
      ])
    },
  )
}
