import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The floating toolbar's folding pill, as the second look of version 1's round read it (#1022): the key's held pills are
 * pictures of the live pill, so each draws the tools the live pill draws (`v1-vl-801`, `v1-dr-803`), and in a phone's
 * stage of 342 px and a phone of 390 px every tool of the live pill lies whole where a finger reaches it, none under
 * another, before and after a tap on Bold (`v1-dr-800`).
 */

/** The folding pill's specimen page. */
const PILL_PAGE = '/specimens/floating-toolbar--folding-pill'

/** What the point at the centre of a tool of the live pill finds, and whether the tool's whole box shows. */
interface ToolUnderItsCentre {
  /** The tool's name, as a reader hears it. */
  readonly name: string
  /** Whether the point at the tool's centre finds the tool itself, and not a tool that lies over it. */
  readonly isOnTop: boolean
  /** Whether the tool's whole box stands inside the pill and clear of the tool after it. */
  readonly isWhole: boolean
}

/**
 * Opens the pill's page in a window of a width, waits for it to run and brings the live note into the window.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openPill(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(PILL_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.locator('.stage').evaluate((stage) => {
    stage.scrollIntoView({ block: 'nearest' })
  })
}

/**
 * Reads each tool of the live pill, the fold among them: whether the point at its centre finds that tool, and whether
 * its whole box stands inside the pill and clear of the tool after it (a tool cut 9px by its neighbour still has its
 * centre on top).
 *
 * @param page - The pill's page.
 * @returns Each tool's name and whether it lies on top at its centre.
 */
async function toolsUnderTheirCentres(
  page: Page,
): Promise<ToolUnderItsCentre[]> {
  return page.locator('.stage .ft .tool').evaluateAll((tools) =>
    tools.map((tool, index) => {
      const box = tool.getBoundingClientRect()
      const pill = tool.closest('.ft')?.getBoundingClientRect()
      const next = tools[index + 1]?.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return {
        name: tool.querySelector('.vh')?.textContent ?? '',
        isOnTop: hit !== null && tool.contains(hit),
        isWhole:
          pill !== undefined &&
          box.left >= pill.left - 0.5 &&
          box.right <= pill.right + 0.5 &&
          box.right <= (next?.left ?? Number.POSITIVE_INFINITY) + 0.5,
      }
    }),
  )
}

/**
 * Reads the icons of a pill's tools, the fold aside, as the paths they draw: two pills that draw the same tools give the
 * same list.
 *
 * @param pill - A pill, live or held.
 * @returns The path of each tool's icon, in order.
 */
function iconsOfPill(pill: Element): (string | null)[] {
  return [...pill.querySelectorAll('.tool:not(.fold) svg path')].map((path) =>
    path.getAttribute('d'),
  )
}

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  // A phone's stage and a phone
  for (const width of [342, 390]) {
    test(`every tool of the live pill lies whole, inside the pill, clear of the next and on top at its centre, before and after a tap on Bold, in a window ${String(width)} px wide (v1-dr-800)`, async ({
      page,
    }) => {
      // Arrange
      await openPill(page, width)
      const atRest = await toolsUnderTheirCentres(page)

      // Act
      await page.locator('.stage label.tool:has(#ft-bold)').tap()
      const afterBold = await toolsUnderTheirCentres(page)

      // Assert
      await expect(page.locator('#ft-bold')).toBeChecked()
      expect(
        atRest.filter(({ isOnTop, isWhole }) => !isOnTop || !isWhole),
      ).toEqual([])
      expect(
        afterBold.filter(({ isOnTop, isWhole }) => !isOnTop || !isWhole),
      ).toEqual([])
      expect(atRest.map(({ name }) => name)).toContain('Undo')
    })
  }
})

test('every held pill of the key draws the tools of the live pill, icon for icon, in a window 1280 px wide (v1-vl-801, v1-dr-803)', async ({
  page,
}) => {
  // Arrange
  await openPill(page, 1280)

  // Act
  const live = await page.locator('.stage .ft').evaluate(iconsOfPill)
  const held = await page
    .locator('.pic .ft:not(.is-folded)')
    .evaluateAll((pills) =>
      pills.map((pill) =>
        [...pill.querySelectorAll('.tool:not(.fold) svg path')].map((path) =>
          path.getAttribute('d'),
        ),
      ),
    )

  // Assert
  await expect(page.locator('.pic .ft:not(.is-folded)')).toHaveCount(6)
  expect(live.length).toBeGreaterThan(3)
  expect(held).toEqual(held.map(() => live))
})

test('the live note and the Disabled action card say that Undo stays disabled in this sample, and Undo takes no press before or after Bold changes the note, at 1280 px (#1040)', async ({
  page,
}) => {
  // Arrange
  await openPill(page, 1280)
  const undo = page.locator('.stage .ft').getByRole('button', { name: 'Undo' })
  const liveNote = page.locator('.cell.wide .note').first()
  const disabledCard = page
    .locator('.cell')
    .filter({ has: page.getByRole('heading', { name: 'Disabled action' }) })
    .locator('.note')
  await expect(undo).toBeDisabled()

  // Act
  await page.locator('.stage label.tool:has(#ft-bold)').click()

  // Assert
  await expect(page.locator('#ft-bold')).toBeChecked()
  await expect(undo).toBeDisabled()
  await expect(liveNote).toContainText('Undo stays disabled')
  await expect(liveNote).not.toContainText('until there is something to undo')
  await expect(disabledCard).toContainText('stays disabled')
})
