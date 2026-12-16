import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/*
 * A static specimen draws many controls as the label of a check box or a radio hidden with `.vh`, and a hidden box takes
 * Space and no Enter in every engine: Enter on a toolbar's Bold, a combo button's More save options, an outline's
 * triangle or a settings row did nothing (#1063). The specimen host presses such a box on Enter as Space does
 * (`pressHiddenBoxesOnEnter`, `DESIGN.md`, "A static specimen that must answer a press with no script"). Each page
 * below holds one kind of control drawn that way; the first live one is pressed.
 */

/** One page and the kind of control drawn over its first live hidden box. */
interface HiddenBoxPage {
  /** The variant whose specimen page is opened. */
  readonly variant: string
  /** What the control draws. */
  readonly kind: string
  /** Whether the box is a radio, which Enter chooses, or a check box, which Enter ticks and unticks. */
  readonly box: 'checkbox' | 'radio'
}

/** The pages, one for each kind of control a hidden box draws. */
const PAGES: readonly HiddenBoxPage[] = [
  { variant: 'toolbar--states', kind: "a toolbar's toggle", box: 'checkbox' },
  {
    variant: 'combo-button--states',
    kind: "a combo button's menu button",
    box: 'checkbox',
  },
  {
    variant: 'outline-view--states',
    kind: "an outline's triangle",
    box: 'checkbox',
  },
  {
    variant: 'settings--list-and-detail',
    kind: 'a settings row',
    box: 'checkbox',
  },
  {
    variant: 'recurring-event--edit-switch',
    kind: 'a switch',
    box: 'checkbox',
  },
  {
    variant: 'product-tour--states',
    kind: "a tour's step button",
    box: 'radio',
  },
  { variant: 'carousel--states', kind: "a carousel's arrow", box: 'radio' },
]

/**
 * Marks the first live hidden box of a kind whose label the page shows, outside a roving row and a picture: for a
 * radio, the first that is not chosen yet.
 *
 * @param page - The specimen page.
 * @param box - The kind of box.
 * @returns The marked box.
 */
async function firstLiveHiddenBox(
  page: Page,
  box: HiddenBoxPage['box'],
): Promise<Locator> {
  await page.evaluate((type) => {
    const boxes = [
      ...document.querySelectorAll<HTMLInputElement>(
        `main input.vh[type="${type}"]`,
      ),
    ]
    const live = boxes.find(
      (input) =>
        input.closest('[inert], [data-roving]') === null &&
        input.labels?.[0]?.checkVisibility() === true &&
        !(type === 'radio' && input.checked),
    )
    live?.setAttribute('data-pressed-by-test', '')
  }, box)
  return page.locator('[data-pressed-by-test]')
}

// A laptop's window and a phone's
for (const width of [1280, 390]) {
  // Each kind of control a hidden box draws
  for (const { variant, kind, box } of PAGES) {
    test(`Enter on ${kind} drawn over a hidden ${box} presses it as Space does, the page and its address stay, and the focus stays in the specimen, at ${String(width)}px (${variant}, #1063)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, `/specimens/${variant}`)
      const control = await firstLiveHiddenBox(page, box)
      const before = await control.isChecked()
      const address = page.url()
      await control.focus()

      // Act
      await page.keyboard.press('Enter')

      // Assert
      await expect(control).toBeChecked({ checked: !before })
      // The box keeps the focus, or a control that takes its place does when the press takes it away
      await expect
        .poll(async () =>
          page.evaluate(() => document.activeElement?.closest('main') !== null),
        )
        .toBe(true)
      expect(page.url()).toBe(address)
    })
  }
}

// The outline's lists are grids, and a rule of the list outranked the one that hides a closed branch's children: the
// Workspace branch, whose children are a list, turned its triangle and kept every row below it (design review of #1063)
test("Enter on the Workspace branch's triangle closes the branch, so that its rows go, and a second Enter opens it again (outline-view--states)", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, '/specimens/outline-view--states')
  const outline = page.getByRole('radiogroup', { name: 'Workspace outline' })
  const triangle = outline.getByRole('checkbox', { name: 'Workspace branch' })
  const projects = outline.getByText('Projects', { exact: true })
  await triangle.focus()

  // Act
  await page.keyboard.press('Enter')
  const isProjectsShownWhenClosed = await projects.isVisible()
  await page.keyboard.press('Enter')

  // Assert
  expect(isProjectsShownWhenClosed).toBe(false)
  await expect(projects).toBeVisible()
  await expect(triangle).toBeChecked()
})
