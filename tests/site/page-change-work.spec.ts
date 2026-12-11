import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/**
 * The covers the page tree's design draws, each by one animation on the scroll of the box that holds the tree
 * (`components/tree-covers.ts`): one under the name of each open group, which sticks while the group's rows scroll under
 * it, and one over each row of the first level, which goes out at the box's own top edge. An open group of the first
 * level has both, its name's cover and its row's own.
 */
const COVERED = {
  openGroupNames: [
    '[data-blume-nav-tree] details[open] > summary.blume-nav-summary',
    '[data-menu-tree] details[open] > summary.blume-nav-summary',
  ].join(', '),
  firstLevelRows: [
    '[data-blume-nav-tree] > div > ul > li > a.blume-nav-link',
    '[data-blume-nav-tree] > div > ul > li > details > summary.blume-nav-summary',
    '[data-menu-tree] > ul > li > a.blume-nav-link',
    '[data-menu-tree] > ul > li > details > summary.blume-nav-summary',
  ].join(', '),
}

/**
 * The fault of #643, as `main` held it at d6d70d06 (`components/page-tree.css` of that commit): every row of the page
 * tree ran an animation on a view() timeline of the box that scrolls the tree, two hundred in each copy of the tree,
 * which made every change of page twice as costly.
 */
const AN_ANIMATION_ON_EVERY_ROW = `@keyframes tree-row-under-names { from, to { opacity: 0; pointer-events: none; } }
[data-blume-nav-tree] :is(a.blume-nav-link, summary.blume-nav-summary):not(:focus-visible) { animation-name: tree-row-under-names; animation-timeline: view(block 0 0); animation-range: exit var(--tree-row-room) exit 100%; }
[data-blume-nav-tree] details a.blume-nav-link:not(:focus-visible), [data-blume-nav-tree] details details > summary.blume-nav-summary:not(:focus-visible) { animation-timeline: view(block var(--tree-row) 0); }
[data-blume-nav-tree] details details a.blume-nav-link:not(:focus-visible) { animation-timeline: view(block calc(2 * var(--tree-row)) 0); }`

/**
 * Counts, once a change of page has ended, the animations that run in the page tree as it is drawn, and the covers its
 * design draws ({@link COVERED}, the drawn copy of the tree alone). A count of the page's own animations is the same on
 * every machine, where the main thread's time of the change in units of a parse of the page's markup read 70.2 to 164.8
 * on `main` at 2a219c43 across GitHub's runners, and 142.6 to 252.9 with the fault, at d6d70d06 (#752).
 *
 * Called by the two tests below, after {@link changeToModal}.
 *
 * @param page - The page, once the next page has arrived.
 * @returns The animations of the tree's rows and their covers, and the covers the tree draws.
 *
 * @example
 * ```ts
 * await treeAnimationsOf(page) // => { animations: 9, covers: 9 }
 * ```
 */
async function treeAnimationsOf(
  page: Page,
): Promise<{ animations: number; covers: number }> {
  return page.evaluate(({ openGroupNames, firstLevelRows }) => {
    // An animation of a cover runs on a row's ::after or ::before, whose target is the row itself
    const inTheTree = document
      .getAnimations()
      .filter(
        ({ effect }) =>
          effect instanceof KeyframeEffect &&
          Boolean(
            effect.target?.closest('[data-blume-nav-tree], [data-menu-tree]'),
          ),
      )
    const drawn = (rows: string): number =>
      [...document.querySelectorAll(rows)].filter((row) =>
        row.checkVisibility(),
      ).length
    return {
      animations: inTheTree.length,
      covers: drawn(openGroupNames) + drawn(firstLevelRows),
    }
  }, COVERED)
}

/**
 * Opens Drawer's entry at 1280 by 720 and waits until its stage is ready and its arrival has ended, so that the change
 * of page starts from a page at rest.
 *
 * @param page - The page.
 */
async function openDrawer(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await waitForArrivalToEnd(page)
}

/**
 * Changes the page from Drawer to Modal by a press on the link of Drawer's "Not the same as" rows, and waits until the
 * next page has arrived.
 *
 * @param page - The page, on Drawer's entry.
 */
async function changeToModal(page: Page): Promise<void> {
  await page.locator('.entry-near').getByRole('link', { name: 'Modal' }).click()
  await expect(page).toHaveURL('/atlas/components/modal')
  await waitForArrivalToEnd(page)
}

// protects=a change of page costs the main thread what it did before the page tree's rows ran an animation each (#643:
// two hundred scroll-driven animations in each copy of the tree made every change of page twice as costly, 590 against
// 389 ms at a sixth of the speed): the next page's tree runs one animation for each open group's name and each row of
// its first level at most, the covers of tree-covers.ts; fails_when=a row of the tree runs an animation of its own (the
// next test builds that page); no_claim=the time of the change, which GitHub's runners read 70.2 to 164.8 parses on
// one commit and 142.6 to 252.9 with the fault (#752), and how soon the next page takes a press, which motion.spec.ts
// reads
test(
  'a change of page leaves the page tree no more animations than one for each open group and each row of its first level',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await openDrawer(page)

    // Act
    await changeToModal(page)
    const { animations, covers } = await treeAnimationsOf(page)

    // Assert
    expect(covers).toBeGreaterThan(0)
    expect(animations).toBeLessThanOrEqual(covers)
  },
)

// protects=the count above finds #643's fault: on a page built wrong, every row of the tree running an animation on a
// view() timeline as `main` did at d6d70d06, the next page's tree runs more animations than the covers it draws;
// fails_when=the count no longer reads the rows' animations; no_claim=the real page, which the test above reads
test(
  'a page tree whose every row runs an animation, on a page built wrong, runs more animations after a change of page than the covers it draws',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    // Every page the browser loads, and the next page the router fetches, carries the fault in its head
    await page.route('**/*', async (route) => {
      const response = await route.fetch()
      // Only a page's markup carries the fault; a script, a style sheet or a picture goes as it came
      if (!(response.headers()['content-type'] ?? '').includes('text/html')) {
        await route.fulfill({ response })
        return
      }
      const markup = await response.text()
      await route.fulfill({
        response,
        body: markup.replace(
          '</head>',
          `<style>${AN_ANIMATION_ON_EVERY_ROW}</style></head>`,
        ),
      })
    })
    await openDrawer(page)

    // Act
    await changeToModal(page)
    const { animations, covers } = await treeAnimationsOf(page)

    // Assert
    expect(covers).toBeGreaterThan(0)
    expect(animations).toBeGreaterThan(covers)
  },
)
