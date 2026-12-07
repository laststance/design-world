import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'

/**
 * A static specimen names its own classes (`.tile`, `.box`, `.fixed`), and its document carries Tailwind's utilities,
 * whose names are common words (`fixed`, `blur`, `ring`, `grid`, `block`). A class of the specimen that is also a
 * utility draws the utility's rule on the specimen's element: three specimens named a state `fixed` and drew
 * `position: fixed` (version 1, review of #128). This file opens every specimen page and takes each such rule off in
 * turn, so that a collision shows as what the rule changes.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/**
 * Lists the utility rules that change how an element of a static specimen is drawn.
 *
 * It runs in the page. A utility rule is a rule of a style sheet outside the specimen whose selector is one class; it
 * collides when the element that carries the class computes another value for a property of the rule with the rule
 * than without it. A rule the specimen's own style overrides for every property it sets changes nothing, and is no
 * collision (`.grid` beside `.sp .grid { display: grid }`).
 *
 * @returns One line for each collision: the selector, the property, the element, and the two values.
 *
 * @example
 * ```ts
 * await page.evaluate(utilitiesThatDraw) // => ['.fixed sets position on div.pic.fixed: static without it, fixed with it']
 * ```
 */
function utilitiesThatDraw(): string[] {
  const root = document.querySelector('.static-specimen')
  // A React specimen has no static markup to collide with
  if (root === null) {
    return []
  }
  const found: string[] = []
  /**
   * Reads the utilities of a rule: the parts of its selector list that are one class (`.ring, .ring-1`).
   *
   * @param rule - A rule of a style sheet.
   * @returns The class selectors, none when the rule is no style rule or names no utility.
   */
  const utilitiesOf = (rule: CSSRule): string[] =>
    rule instanceof CSSStyleRule
      ? rule.selectorText
          .split(',')
          .map((selector) => selector.trim())
          .filter((selector) => /^\.(?:[\w-]|\\.)+$/u.test(selector))
      : []
  /**
   * Reads the computed values of some properties on some elements.
   *
   * @param carriers - The elements.
   * @param properties - The property names.
   * @returns One reading for each element and property, element by element.
   */
  const readingOf = (
    carriers: readonly Element[],
    properties: readonly string[],
  ): { element: Element; name: string; value: string }[] =>
    carriers.flatMap((element) =>
      properties.map((name) => ({
        element,
        name,
        value: getComputedStyle(element).getPropertyValue(name),
      })),
    )
  /**
   * Lists what a style rule changes on the elements that carry its class: each element and property whose computed
   * value differs with the rule and without it.
   *
   * @param rule - A style rule.
   * @param utilities - The class selectors of the rule.
   * @returns One line for each collision.
   */
  const collisionsOf = (rule: CSSStyleRule, utilities: string[]): string[] => {
    const properties = [...rule.style].filter((name) => !name.startsWith('--'))
    const carriers = [...root.querySelectorAll(utilities.join(','))]
    // A rule that no element of the specimen carries draws nothing of it
    if (carriers.length === 0 || properties.length === 0) {
      return []
    }
    const withRule = readingOf(carriers, properties)
    const written = rule.style.cssText
    rule.style.cssText = ''
    const without = readingOf(carriers, properties)
    rule.style.cssText = written
    // Each element and property whose value the rule changes is a collision
    return withRule.flatMap((reading, at) => {
      const other = without[at]
      return other === undefined || other.value === reading.value
        ? []
        : [
            `${utilities.join(', ')} sets ${reading.name} on ${reading.element.localName}.${[...reading.element.classList].join('.')}: ${other.value} without it, ${reading.value} with it`,
          ]
    })
  }
  /**
   * Visits the style rules of a list of rules, inside the at-rules (`@media`, `@layer`, `@supports`) that hold them.
   *
   * @param rules - The rules of a style sheet or of a grouping rule.
   */
  const visit = (rules: CSSRuleList): void => {
    // Each rule is a style rule, a grouping rule that holds rules, or neither
    for (const rule of rules) {
      // A grouping rule (`@media`, `@layer`, `@supports`) holds the rules of its own
      if (rule instanceof CSSGroupingRule && !(rule instanceof CSSStyleRule)) {
        visit(rule.cssRules)
      } else if (rule instanceof CSSStyleRule) {
        const utilities = utilitiesOf(rule)
        // A rule with no utility in its selector draws nothing of the specimen
        if (utilities.length > 0) {
          found.push(...collisionsOf(rule, utilities))
        }
      }
    }
  }
  // Every style sheet but the specimen's own, which stands inside its root
  for (const sheet of document.styleSheets) {
    // A sheet of the page itself, which the specimen does not own
    if (sheet.ownerNode !== null && root.contains(sheet.ownerNode)) {
      continue
    }
    try {
      visit(sheet.cssRules)
    } catch {
      // A sheet of another origin cannot be read, and is none of the specimen's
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
    `no class of a static specimen is drawn by a utility of the page, so that a state named for a common word draws what the specimen says (${part.name})`,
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
          ...(await page.evaluate(utilitiesThatDraw)).map(
            (collision) => `${address}, ${collision}`,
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
  'the scan of utilities names a state class that is also a utility and changes the element, and passes a class that a rule of the specimen overrides and one that no element carries',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
      <style>
        .fixed { position: fixed; }
        .grid { display: grid; }
        .ring, .ring-1 { box-shadow: 0 0 0 2px red; }
      </style>
      <div class="static-specimen">
        <style>
          .sp .grid { display: grid; gap: 8px; }
        </style>
        <main class="sp">
          <div class="pic fixed">After</div>
          <div class="grid">Grid</div>
          <div class="ring">A wrapper named for a word Tailwind knows</div>
        </main>
      </div>
    `)

    // Act
    const found = await page.evaluate(utilitiesThatDraw)

    // Assert
    expect(found).toEqual([
      '.fixed sets position on div.pic.fixed: static without it, fixed with it',
      '.ring, .ring-1 sets box-shadow on div.ring: none without it, rgb(255, 0, 0) 0px 0px 0px 2px with it',
    ])
  },
)
