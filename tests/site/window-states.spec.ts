import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The window's states page shows pictures of a window's states, not windows that act (#939, `v1-dr-107`): its red,
 * yellow and green dots showed a glyph under the pointer, took the focus and a press and did nothing, so a reader who
 * tried one was left pressing a control that answered none of it, and a drag of a title bar selected its words.
 * `DESIGN.md`, "Specimens", holds a held copy of a state as a picture, which takes no focus and no press.
 */

/** The window of a laptop, where the reviewer pressed the dots. */
const LAPTOP = { width: 1280, height: 800 } as const

test(
  "the window's states page draws its windows' dots as a picture that holds no control, a press on a dot finds none, and a drag over a title bar selects no words (#939)",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize(LAPTOP)
    await page.goto('/specimens/window--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const dotCentre = await page
      .locator('.win .zoom')
      .first()
      .evaluate((dot) => {
        const box = dot.getBoundingClientRect()
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      })
    // A drag from the title's first letter to the far end of its bar, past the badge
    const drag = await page
      .locator('.win .tb')
      .first()
      .evaluate((bar) => {
        const box = bar.getBoundingClientRect()
        const title = bar.querySelector('.title')?.getBoundingClientRect()
        return {
          fromX: (title?.left ?? box.left) + 1,
          toX: box.right - 4,
          y: box.top + box.height / 2,
        }
      })

    // Act
    const controlsInWindows = await page
      .locator('.win')
      .locator('button, a[href], input, select, textarea, [tabindex]')
      .count()
    const controlUnderDot = await page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest('button, a[href], input, select, textarea, [tabindex]')
          ?.localName ?? null,
      dotCentre,
    )
    await page.mouse.click(dotCentre.x, dotCentre.y)
    await page.mouse.move(drag.fromX, drag.y)
    await page.mouse.down()
    await page.mouse.move(drag.toX, drag.y, { steps: 8 })
    await page.mouse.up()
    const selected = await page.evaluate(
      () => window.getSelection()?.toString() ?? '',
    )

    // Assert
    expect(controlsInWindows).toBe(0)
    expect(controlUnderDot).toBeNull()
    expect(selected).toBe('')
  },
)

/** Where a drag from a title bar ends: over its own window's rows, over the window beside it, and below the window. */
type DragEnd = 'its rows' | 'another window' | 'below it'

/**
 * Makes a drag with the mouse from one point to another and reads the page's selected words while the button is still
 * down and once it is up.
 *
 * @param page - The specimen page.
 * @param from - Where the button goes down.
 * @param to - Where the pointer goes before the button comes up.
 * @returns The selected words during the drag and after it, joined.
 */
async function wordsSelectedByDrag(
  page: Page,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
): Promise<string> {
  const selected = async (): Promise<string> =>
    page.evaluate(() => window.getSelection()?.toString() ?? '')
  await page.evaluate(() => window.getSelection()?.removeAllRanges())
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  const during = await selected()
  await page.mouse.up()
  return `${during}${await selected()}`
}

// A laptop's window and a phone's width, each with a mouse
for (const width of [1280, 390]) {
  // protects=the windows of the states page are pictures that no drag lights up (#1012, `v1-vl-650`: in WebKit a drag from a title bar down into its rows selected "Invoice 1041 Paid Invoice 1042", and one that ended below the window selected on into the next card), while the page's notes stay words a reader can select; fails_when=a drag from any shown title bar selects words in any engine; no_claim=a drag that starts on a window's rows
  test(
    `at ${String(width)} px a drag from any window's title bar to its rows, to the window beside it or below it selects no words, and a note's words still select`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/specimens/window--states')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const windows = page.locator('.win')
      const selections: string[] = []

      // Act
      // Each window whose title bar the page draws
      for (let index = 0; index < (await windows.count()); index += 1) {
        const bar = windows.nth(index).locator('.tb')
        // A title bar drawn at no size (the full-screen window's, until the pointer reaches the top edge) takes no drag
        if (!(await bar.isVisible())) {
          continue
        }
        await bar.evaluate((element) => {
          element.scrollIntoView({ block: 'center' })
        })
        const barBox = await bar.boundingBox()
        const windowBox = await windows.nth(index).boundingBox()
        // The centre of the nearest other window that the window shows, where the drag over another window ends
        const besideCentre = await windows.evaluateAll((all, own) => {
          const centres = all
            .filter((_, place) => place !== own)
            .map((other) => {
              const box = other.getBoundingClientRect()
              return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
            })
            .filter((centre) => centre.y > 0 && centre.y < window.innerHeight)
          const ownY = all[own]?.getBoundingClientRect().y ?? 0
          return (
            centres.sort(
              (one, two) => Math.abs(one.y - ownY) - Math.abs(two.y - ownY),
            )[0] ?? null
          )
        }, index)
        // A window the page draws has its boxes
        if (barBox === null || windowBox === null) {
          continue
        }
        const from = {
          x: barBox.x + barBox.width / 2,
          y: barBox.y + barBox.height / 2,
        }
        const ends: Partial<Record<DragEnd, { x: number; y: number }>> = {
          'its rows': { x: from.x, y: windowBox.y + windowBox.height - 12 },
          'below it': { x: from.x, y: windowBox.y + windowBox.height + 80 },
        }
        // A drag over another window ends on one the window shows beside it
        if (besideCentre !== null) {
          ends['another window'] = besideCentre
        }
        // Each end of a drag from the title bar
        for (const [end, to] of Object.entries(ends)) {
          const words = await wordsSelectedByDrag(page, from, to)
          // A drag that selects words is named with them
          if (words !== '') {
            selections.push(`window ${String(index)} to ${end}: ${words}`)
          }
        }
      }
      const note = page.locator('.note').first()
      await note.evaluate((element) => {
        element.scrollIntoView({ block: 'center' })
      })
      const noteBox = await note.boundingBox()
      const noteWords =
        noteBox === null
          ? ''
          : await wordsSelectedByDrag(
              page,
              { x: noteBox.x + 2, y: noteBox.y + noteBox.height / 2 },
              {
                x: noteBox.x + noteBox.width - 2,
                y: noteBox.y + noteBox.height / 2,
              },
            )

      // Assert
      expect(selections).toEqual([])
      expect(noteWords).not.toBe('')
    },
  )
}
