import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The specimens of #968 and #970 (version 1's round of the four reviews): a share a specimen's words name is the share it
 * paints, and a word captioned as having help behind it shows that help when pressed.
 */

/** The widths of window a specimen's words must hold at: a phone's stage, a phone, a tablet and a laptop. */
const WIDTHS: readonly number[] = [342, 390, 768, 1280]

/**
 * Opens a specimen on its own page in a window of the width given and waits until its document is ready.
 *
 * @param page - The page.
 * @param variant - The variant's id.
 * @param width - The window's width in px.
 */
async function openSpecimen(
  page: Page,
  variant: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the share of a drawing's area that is painted in the 60-30-10 specimen's accent, as a reader sees it: at points
 * 2px apart over the inside of its border, the ground of the first box under the point that draws one. A dark bar on an
 * amber body is no amber, and a box with no ground of its own shows the ground of the box it stands in.
 *
 * @param screen - The drawing of the small app screen.
 * @returns The share, from 0 to 100.
 */
function accentShareOf(screen: Element): number {
  const accent = 'rgb(255, 179, 71)'
  const groundAt = (x: number, y: number): string => {
    let box = screen.ownerDocument.elementFromPoint(x, y)
    // A box with no ground of its own shows the ground of the box it stands in
    while (
      box !== null &&
      getComputedStyle(box).backgroundColor === 'rgba(0, 0, 0, 0)'
    ) {
      box = box.parentElement
    }
    return box === null ? '' : getComputedStyle(box).backgroundColor
  }
  screen.scrollIntoView({ block: 'nearest' })
  const { left, top } = screen.getBoundingClientRect()
  const xs = Array.from(
    { length: Math.floor(screen.clientWidth / 2) },
    (_, index) => left + screen.clientLeft + 1 + index * 2,
  )
  const ys = Array.from(
    { length: Math.floor(screen.clientHeight / 2) },
    (_, index) => top + screen.clientTop + 1 + index * 2,
  )
  const grounds = ys.flatMap((y) => xs.map((x) => groundAt(x, y)))
  return (
    (100 * grounds.filter((ground) => ground === accent).length) /
    grounds.length
  )
}

// protects=each accent choice of the 60-30-10 specimen paints the share of the small screen its label names, so that a reader learns what ten percent and a loud share look like (v1-vl-301); fails_when=a label says half or about 10 over a drawing that paints three quarters or a fortieth of the screen; no_claim=the greyscale view, which only drains the same paint of its colour
test('each accent choice of the 60-30-10 specimen paints the share of the small screen its label names, within 3 points, at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const reads: string[] = []

  // Act
  // Each width of window
  for (const width of WIDTHS) {
    await openSpecimen(page, 'sixty-thirty-ten-rule--proportions', width)
    // Each place of the accent
    for (const radio of ['acc-rare', 'acc-loud']) {
      const chip = page.locator(`label:has(> #${radio})`)
      await chip.click()
      const label = (await chip.innerText()).replace(/\s+/gu, ' ').trim()
      const named = Number(/\d+/u.exec(label)?.[0] ?? Number.NaN)
      const painted = await page.locator('.ui').evaluate(accentShareOf)
      reads.push(
        `${String(width)} px, "${label}": ${Math.abs(painted - named) <= 3 ? 'paints the share it names' : `paints ${String(Math.round(painted))} percent`}`,
      )
    }
  }

  // Assert
  expect(reads).toEqual([
    '342 px, "Rare, about 10": paints the share it names',
    '342 px, "Loud, about 70": paints the share it names',
    '390 px, "Rare, about 10": paints the share it names',
    '390 px, "Loud, about 70": paints the share it names',
    '768 px, "Rare, about 10": paints the share it names',
    '768 px, "Loud, about 70": paints the share it names',
    '1280 px, "Rare, about 10": paints the share it names',
    '1280 px, "Loud, about 70": paints the share it names',
  ])
})

// One test for a phone's window and one for a laptop's
for (const width of [390, 1280]) {
  // protects=the dotted hint of the underline style specimen shows the help its caption says is behind it, to a press, a tap and the keyboard, and closes again (v1-vl-304); fails_when=the word is a button that opens nothing, or its help stays open after Escape or a press outside it; no_claim=where the help stands, which static-popovers.spec.ts measures for every static popover
  test(`at ${String(width)} px a press on the dotted "What is net 30?" shows its help, a press outside it closes it, and Enter, Escape and Space open, close and open it again`, async ({
    page,
  }) => {
    // Arrange
    // The help is read at rest: a closing popover stays drawn while it fades out
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'underline-style--states', width)
    const hint = page.getByRole('button', { name: 'What is net 30?' })
    const help = page.getByText(
      'Net 30: the bill is due 30 days after the invoice date.',
    )

    // Act
    await hint.click()
    const isShownByAPress = await help.isVisible()
    await page.getByRole('heading', { name: 'Underline style' }).click()
    const isClosedByAPressOutside = await help.isHidden()
    await hint.focus()
    await page.keyboard.press('Enter')
    const isShownByEnter = await help.isVisible()
    await page.keyboard.press('Escape')
    const isClosedByEscape = await help.isHidden()
    const isFocusOnTheWord = await hint.evaluate(
      (word) => word.ownerDocument.activeElement === word,
    )
    await page.keyboard.press('Space')
    const isShownBySpace = await help.isVisible()

    // Assert
    expect({
      isShownByAPress,
      isClosedByAPressOutside,
      isShownByEnter,
      isClosedByEscape,
      isFocusOnTheWord,
      isShownBySpace,
    }).toEqual({
      isShownByAPress: true,
      isClosedByAPressOutside: true,
      isShownByEnter: true,
      isClosedByEscape: true,
      isFocusOnTheWord: true,
      isShownBySpace: true,
    })
    await expect(help).toBeVisible()
  })
}
