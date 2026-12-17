import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

/**
 * The one-off faults of how single specimens behave, found by the version round 3 (`pr318-vl-101`, `pr318-dr-101`,
 * `pr318-wd-101`, `pr318-wd-102`, `pr318-mi-101`, `pr265-dr-101`, `pr265-mi-102`, `pr265-wd-105`, `pr251-wd-101`,
 * `pr251-wd-102`, `pr265-wd-103`, `pr265-mi-103`, `pr265-dr-102`, `pr306-wd-103`, `pr306-wd-101`, `pr279-wd-101`,
 * `pr279-wd-102`, `pr279-dr-101`, `pr279-wd-103`) held where a browser can measure them. Every motion is read from its own
 * timeline ({@link filmOfTransitionsWhile}), never from the frames a machine drew. `DESIGN.md`, "Specimens", holds the rules.
 */

/** The window of a phone. */
const PHONE = { width: 390, height: 844 } as const

/** The window of a laptop. */
const LAPTOP = { width: 1280, height: 800 } as const

/**
 * Opens a specimen page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Names the button that lies under a point of the window, if one does.
 *
 * @param page - The page.
 * @param point - The point, in CSS px.
 * @returns The button's accessible name, or `null` where no button lies under the point.
 */
async function buttonUnder(
  page: Page,
  point: { readonly x: number; readonly y: number },
): Promise<string | null> {
  return page.evaluate(
    ({ x, y }) =>
      document
        .elementFromPoint(x, y)
        ?.closest('button')
        ?.getAttribute('aria-label') ?? null,
    point,
  )
}

/**
 * Finds the middle of a control, where a press lands.
 *
 * @param control - The control.
 * @returns The point, in CSS px.
 * @throws When the control has no box: it is not on the page, which a test that presses it cannot go on from.
 */
async function middleOf(
  control: Locator,
): Promise<{ readonly x: number; readonly y: number }> {
  const box = await control.boundingBox()
  // A control with no box is a fault of the page
  if (box === null) {
    throw new Error('The control has no box.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Presses at a point the way the reader's hand does: a tap with a finger, a click with a mouse.
 *
 * @param page - The page.
 * @param point - The point, in CSS px.
 * @param isTouch - Whether the reader's hand is a finger.
 */
async function pressAt(
  page: Page,
  point: { readonly x: number; readonly y: number },
  isTouch: boolean,
): Promise<void> {
  // A finger taps and a mouse clicks
  if (isTouch) {
    await page.touchscreen.tap(point.x, point.y)
  } else {
    await page.mouse.click(point.x, point.y)
  }
}

/**
 * Reads where the States key starts, from the page's first heading, so that a scroll of the page does not count as a move.
 *
 * @param page - The page.
 * @returns The distance in px, rounded.
 */
async function keyTopOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const heading = document.querySelector('h1')
    const key = document.querySelector('#states-heading')
    // A page with no heading or no key is a fault of the page
    if (heading === null || key === null) {
      throw new Error('The page has no heading or no States key.')
    }
    return Math.round(
      key.getBoundingClientRect().top - heading.getBoundingClientRect().top,
    )
  })
}

// pr318-wd-102, pr318-mi-101: the undo toast's list

test.describe('the undo toast, with a mouse on a laptop', () => {
  test.use({ viewport: LAPTOP, hasTouch: false, isMobile: false })

  // protects=a reader who presses Move to trash and presses the same place again trashes nothing more; fails_when=the row after the pressed one slides under the pointer, with the focus on it, and a second press trashes a workspace the reader never chose; no_claim=the keyboard's removal, which puts the focus on the next row
  test('a press on Move to trash leaves the next Move to trash where it was, so that no button lies under the pointer', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/toast--undo-with-links?state=closed')
    const orchard = page.getByRole('button', { name: 'Move to trash: Orchard' })
    const lantern = page.getByRole('button', { name: 'Move to trash: Lantern' })
    const point = await middleOf(orchard)
    const lanternBefore = await lantern.boundingBox()
    const keyBefore = await keyTopOf(page)

    // Act
    await pressAt(page, point, false)
    await expect(
      page.getByRole('button', { name: 'Put back: Orchard' }),
    ).toBeVisible()

    // Assert
    expect(await buttonUnder(page, point)).toBeNull()
    expect(await lantern.boundingBox()).toEqual(lanternBefore)
    expect(await keyTopOf(page)).toBe(keyBefore)
  })

  // protects=the toast comes and goes as a move of 200ms and not in one frame, and a toast that replaces another cross-fades with it; fails_when=Move to trash shows the toast at full opacity in its first frame, or Restore swaps the words in one frame; no_claim=reduced motion, which the next test reads
  test('the toast fades in when a workspace is moved to the trash and the old toast fades out under the one that replaces it', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    await openSpecimen(page, '/specimens/toast--undo-with-links?state=closed')
    await holdThePageClock(page)

    // Act
    // The press brings the toast out of its place for one frame, and the frame comes with the next turn of the clock
    const comingIn = await filmOfTransitionsWhile(
      page,
      '[data-kind]',
      async () => {
        await page
          .getByRole('button', { name: 'Move to trash: Orchard' })
          .click()
        await turnThePageClock(page, 16)
      },
      { isClockHeld: true },
    )
    await turnThePageClock(page, 300)
    const crossing = await filmOfTransitionsWhile(
      page,
      '[data-kind]',
      async () => {
        await page.getByRole('button', { name: 'Restore' }).click()
        await turnThePageClock(page, 16)
      },
      { isClockHeld: true },
    )
    const standsBeforeItsTime = await page.locator('[data-kind]').count()
    await turnThePageClock(page, 250)

    // Assert
    const opacitiesIn = comingIn.flatMap((picture) =>
      picture.map((look) => look.opacity),
    )
    expect(opacitiesIn[0]).toBeLessThan(0.1)
    expect(opacitiesIn.at(-1)).toBe(1)
    expect(opacitiesIn.some((opacity) => opacity > 0.3 && opacity < 0.7)).toBe(
      true,
    )
    // Two toasts stand in the same pictures while one goes and one comes, and the sum of their opacities is whole
    const crossed = crossing.filter((picture) => picture.length === 2)
    expect(crossed.length).toBeGreaterThanOrEqual(3)
    expect(
      crossed.every((picture) => {
        const sum = picture.reduce((total, look) => total + look.opacity, 0)
        return sum > 0.9 && sum < 1.1
      }),
    ).toBe(true)
    // The toast that went is taken away when its 200ms are over, and not before
    expect(standsBeforeItsTime).toBe(2)
    await expect(page.locator('[data-kind]')).toHaveCount(1)
  })

  // protects=a toast that is closed leaves as it came, and the page after it holds no toast; fails_when=Close message removes the toast in one frame; no_claim=the toast that ends by itself, which leaves the same way
  test('closing the toast fades it out and takes it off the page when its move is over', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    await openSpecimen(page, '/specimens/toast--undo-with-links')
    await holdThePageClock(page)

    // Act
    const leaving = await filmOfTransitionsWhile(
      page,
      '[data-kind]',
      async () => {
        await page.getByRole('button', { name: 'Close message' }).click()
      },
      { isClockHeld: true },
    )
    const standsBeforeItsTime = await page.locator('[data-kind]').count()
    await turnThePageClock(page, 250)

    // Assert
    const opacities = leaving.flatMap((picture) =>
      picture.map((look) => look.opacity),
    )
    expect(opacities[0]).toBe(1)
    expect(opacities.some((opacity) => opacity > 0.3 && opacity < 0.7)).toBe(
      true,
    )
    expect(standsBeforeItsTime).toBe(1)
    await expect(page.locator('[data-kind]')).toHaveCount(0)
  })
})

test.describe('the undo toast, for a reader who asked for less motion', () => {
  test.use({ viewport: LAPTOP, reducedMotion: 'reduce' })

  // protects=a reader who asked for less motion sees each toast at once; fails_when=a toast fades in or out under reduce; no_claim=the 200ms of the move with motion, which the tests above read
  test('a toast is in place the moment it comes and gone the moment it closes', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/toast--undo-with-links?state=closed')

    // Act
    const comingIn = await filmOfTransitionsWhile(
      page,
      '[data-kind]',
      async () => {
        await page
          .getByRole('button', { name: 'Move to trash: Orchard' })
          .click()
      },
    )
    const leaving = await filmOfTransitionsWhile(
      page,
      '[data-kind]',
      async () => {
        await page.getByRole('button', { name: 'Close message' }).click()
      },
    )

    // Assert
    expect(
      comingIn.flatMap((picture) => picture.map((look) => look.opacity)),
    ).toEqual([1])
    expect(leaving.at(-1)).toEqual([])
    expect(
      leaving.flatMap((picture) => picture.map((look) => look.opacity)),
    ).toEqual([1])
  })
})

test.describe('the undo toast, with a finger on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true })

  // protects=a finger that taps Move to trash and taps the same place again trashes nothing more; fails_when=the next row's button slides under the finger; no_claim=the keyboard
  test('a tap on Move to trash leaves the next Move to trash where it was, so that no button lies under the finger', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/toast--undo-with-links?state=closed')
    const orchard = page.getByRole('button', { name: 'Move to trash: Orchard' })
    const lantern = page.getByRole('button', { name: 'Move to trash: Lantern' })
    const point = await middleOf(orchard)
    const lanternBefore = await lantern.boundingBox()

    // Act
    await pressAt(page, point, true)
    await expect(
      page.getByRole('button', { name: 'Put back: Orchard' }),
    ).toBeVisible()

    // Assert
    expect(await buttonUnder(page, point)).toBeNull()
    expect(await lantern.boundingBox()).toEqual(lanternBefore)
  })
})

// pr318-vl-101: the promo card

for (const width of [342, 390, 768, 1280]) {
  // protects=the promo card stands in a slot of its own above the key and lies over no sample; fails_when=the card sticks to the window's foot and hides the words of the key's lowest samples; no_claim=the undo and outlined toasts, which set-g-specimens.spec.ts reads
  test(`the promo card lies over no sample of the key, and closing it moves the key by 0 px, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 800 })
    await openSpecimen(page, '/specimens/toast--promo-card-corner-close')
    const keyBefore = await keyTopOf(page)

    // Act
    const overlapped = await page.evaluate(() => {
      const card = document
        .querySelector('[data-kind="promo"]')
        ?.getBoundingClientRect()
      // A page with no card on arrival is a fault of the page
      if (card === undefined) {
        return ['no card on arrival']
      }
      return [
        ...document.querySelectorAll(
          'section[aria-labelledby="states-heading"] li',
        ),
      ].flatMap((item) => {
        const box = item.getBoundingClientRect()
        const isOver =
          card.left < box.right &&
          card.right > box.left &&
          card.top < box.bottom &&
          card.bottom > box.top
        return isOver ? [item.querySelector('h3')?.textContent ?? ''] : []
      })
    })
    await page.getByRole('button', { name: 'Close the offer' }).click()
    await expect(page.locator('[data-kind="promo"]')).toHaveCount(0)

    // Assert
    expect(overlapped).toEqual([])
    expect(await keyTopOf(page)).toBe(keyBefore)
  })
}

// pr318-dr-101, pr318-wd-101: the follow-up press sample

test('the key sample of a follow-up held down draws a deeper ground than the sample of a follow-up under the pointer', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(LAPTOP)
  await openSpecimen(page, '/specimens/toast--undo-with-links')

  // Act
  const grounds = await page.evaluate(() => {
    /**
     * Reads the background of the first follow-up of the sample of a state of the key.
     *
     * @param name - The state's name.
     * @returns The computed background colour of "Go to trash" in the sample.
     */
    const groundOf = (name: string): string => {
      const item = [
        ...document.querySelectorAll(
          'section[aria-labelledby="states-heading"] li',
        ),
      ].find((candidate) => candidate.querySelector('h3')?.textContent === name)
      const follow = [...(item?.querySelectorAll('span') ?? [])].find(
        (candidate) => candidate.textContent === 'Go to trash',
      )
      return follow === undefined
        ? ''
        : getComputedStyle(follow).backgroundColor
    }
    return {
      rest: groundOf('Shown after the move'),
      hover: groundOf('Follow-up hover'),
      press: groundOf('Follow-up press'),
    }
  })

  // Assert
  expect(grounds.rest).toBe('rgba(0, 0, 0, 0)')
  expect(grounds.hover).not.toBe(grounds.rest)
  expect(grounds.press).not.toBe(grounds.rest)
  expect(grounds.press).not.toBe(grounds.hover)
})

// pr218-mi-102 (the toast and the catalogue): a figure that changes in place keeps one width of digit

test('"Trash (n)" and "Page 1 of 5" are set in figures of one width', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(LAPTOP)
  await openSpecimen(page, '/specimens/toast--undo-with-links')
  const trashHeading = await page
    .locator('#trash-heading')
    .evaluate((heading) => getComputedStyle(heading).fontVariantNumeric)

  // Act
  await openSpecimen(page, '/specimens/card-grid--catalogue-with-category-rail')
  const pager = await page
    .getByText('Page 1 of 5', { exact: true })
    .first()
    .evaluate((text) => getComputedStyle(text).fontVariantNumeric)

  // Assert
  expect(trashHeading).toBe('tabular-nums')
  expect(pager).toBe('tabular-nums')
})

// pr265-wd-105, pr265-dr-101, pr265-mi-102: the virtual keyboard

for (const { name, size, isTouch } of [
  { name: 'a finger on a phone', size: PHONE, isTouch: true },
  { name: 'a mouse on a laptop', size: LAPTOP, isTouch: false },
]) {
  test.describe(`the virtual keyboard, with ${name}`, () => {
    test.use({ viewport: size, hasTouch: isTouch, isMobile: isTouch })

    // protects=a press on a field that is in view raises the keyboard under it and moves the field by 0 px; fails_when=the window scrolls to the keyboard and throws the field to the top edge, its label out of view; no_claim=a field that the keyboard would cover, which is scrolled out from behind it
    test('a press on the Email field raises the keyboard without moving the field', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, '/specimens/virtual-keyboard--contact-card')
      const email = page.getByRole('textbox', { name: 'Email' })
      await email.scrollIntoViewIfNeeded()
      const before = await email.boundingBox()
      const point = await middleOf(email)

      // Act
      await pressAt(page, point, isTouch)
      await expect(
        page.getByRole('button', { name: 'Hide keyboard' }),
      ).toBeVisible()

      // Assert
      expect(await email.boundingBox()).toEqual(before)
    })

    // protects=a field that the raised keyboard would lie over is brought above it; fails_when=the keyboard covers the field that is being typed in; no_claim=a field in view, which the test above holds still
    test('a press on the PIN code field brings it above the keyboard', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, '/specimens/virtual-keyboard--contact-card')
      const pin = page.getByRole('textbox', { name: 'PIN code' })
      await page.getByRole('textbox', { name: 'Phone' }).focus()
      await pin.scrollIntoViewIfNeeded()

      // Act
      await pin.focus()
      await expect(page.getByRole('group', { name: 'Keys' })).toBeVisible()

      // Assert
      await expect
        .poll(async () =>
          page.evaluate(() => {
            const field = document.querySelector('#pin')
            const keyboard = document.querySelector(
              'section[aria-label="On-screen keyboard"]',
            )
            return (
              (field?.getBoundingClientRect().bottom ?? 0) <=
              (keyboard?.getBoundingClientRect().top ?? 0)
            )
          }),
        )
        .toBe(true)
    })
  })
}

// Each window of a phone and of the stage's phone
for (const width of [342, 390]) {
  // protects=the two attribute chips under a field stand a gap apart when they wrap; fails_when=the second chip lies over the first; no_claim=the chips' words
  test(`the two attribute chips of a field never overlap, wrapped or not, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await openSpecimen(page, '/specimens/virtual-keyboard--contact-card')

    // Act
    const overlaps = await page.evaluate(() =>
      [...document.querySelectorAll('p[id$="-attributes"]')].flatMap((line) => {
        const [first, second] = [...line.querySelectorAll('code')].map((chip) =>
          chip.getBoundingClientRect(),
        )
        // A line that is not two chips is a fault of the page
        if (first === undefined || second === undefined) {
          return [line.id]
        }
        const isOver =
          first.left < second.right &&
          first.right > second.left &&
          first.top < second.bottom &&
          first.bottom > second.top
        return isOver ? [line.id] : []
      }),
    )

    // Assert
    expect(overlaps).toEqual([])
  })

  // protects=the "Smallest honest size" sample draws its size and says it on one line; fails_when=the label breaks inside the 32px box it draws; no_claim=the sentence under the keyboard
  test(`the "Smallest honest size" sample says "32 × 48 px" on one line beside its box at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await openSpecimen(page, '/specimens/virtual-keyboard--contact-card')

    // Act
    const sample = await page.evaluate(() => {
      const item = [
        ...document.querySelectorAll(
          'section[aria-labelledby="states-heading"] li',
        ),
      ].find(
        (candidate) =>
          candidate.querySelector('h3')?.textContent === 'Smallest honest size',
      )
      const label = [...(item?.querySelectorAll('span') ?? [])].find(
        (candidate) =>
          candidate.children.length === 0 &&
          candidate.textContent.includes('48'),
      )
      const range = document.createRange()
      range.selectNodeContents(label ?? document.body)
      return {
        text: label?.textContent ?? '',
        lines: new Set(
          [...range.getClientRects()].map((box) => Math.round(box.top)),
        ).size,
      }
    })

    // Assert
    expect(sample).toEqual({ text: '32 × 48 px', lines: 1 })
  })
}

// pr251-wd-101, pr251-wd-102: the scheduler

test.describe('the scheduler, with a finger on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true })

  // protects=Stop of the playing card is a target of 44px under a finger; fails_when=Stop is a strip of 22px; no_claim=Yes and No, which the touch read sees on arrival
  test('Stop, after Yes, is a button 44 px tall', async ({ page }) => {
    // Arrange
    await openSpecimen(page, '/specimens/scheduler--week-grid-with-suggestion')
    await page.getByRole('button', { name: 'Yes' }).tap()

    // Act
    const stop = await page.getByRole('button', { name: 'Stop' }).boundingBox()

    // Assert
    expect(stop?.height).toBeGreaterThanOrEqual(44)
  })
})

// Each window where the rail stands beside the board
for (const width of [1024, 1280]) {
  // protects=a button's label stands on one line wherever the page lays its buttons out; fails_when=Show the suggestion again breaks over two lines in the rail; no_claim=the other buttons of the page
  test(`"Show the suggestion again" stands on one line at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, '/specimens/scheduler--week-grid-with-suggestion')
    await page.getByRole('button', { name: 'Dismiss suggestion' }).click()

    // Act
    const lines = await page
      .getByRole('button', { name: 'Show the suggestion again' })
      .evaluate((button) => {
        const range = document.createRange()
        range.selectNodeContents(button.querySelector('span') ?? button)
        return new Set(
          [...range.getClientRects()].map((box) => Math.round(box.top)),
        ).size
      })

    // Assert
    expect(lines).toBe(1)
  })
}

// pr265-wd-103, pr265-mi-103: the copy button

test.describe('the copy button, with a finger on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true })

  // protects=a refused copy tells a phone how to copy by hand; fails_when=the line names Ctrl+C or Command+C on a screen that has no such keys; no_claim=the keyboard's sentence, which the unit test holds
  test('after a refused copy the line tells to touch and hold the text and names no key', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/copy-button--code-and-links')
    await page
      .getByRole('switch', { name: 'Pretend the browser blocks the clipboard' })
      .tap()

    // Act
    await page.getByRole('button', { name: 'Copy invite link' }).tap()

    // Assert
    await expect(page.getByText('Could not copy the invite link.')).toHaveText(
      'Could not copy the invite link. It is selected: touch and hold it, then choose Copy.',
    )
  })
})

test('the copy glyph is on the button at every picture of the swap, the old one fading as the new one comes', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(LAPTOP)
  await openSpecimen(page, '/specimens/copy-button--code-and-links')

  // Act
  const pictures = await filmOfTransitionsWhile(
    page,
    'button[aria-label="Copy install command"] > span > span',
    async () => {
      await page.getByRole('button', { name: 'Copy install command' }).click()
    },
  )

  // Assert
  const swapped = pictures.filter((picture) => picture.length === 4)
  expect(swapped.length).toBeGreaterThanOrEqual(5)
  expect(
    swapped.every(
      (picture) => picture.reduce((sum, look) => sum + look.opacity, 0) > 0.9,
    ),
  ).toBe(true)
})

// pr265-dr-102: the app shortcut

test('Shift and F10 on an icon open the shortcuts with the first shortcut focused', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(LAPTOP)
  await openSpecimen(page, '/specimens/app-shortcut--home-screen?state=closed')
  await page.getByRole('button', { name: /^Sorrelnib/ }).focus()

  // Act
  await page.keyboard.press('Shift+F10')

  // Assert
  await expect(page.getByRole('menuitem').first()).toBeFocused()
  await expect(page.getByRole('menuitem').first()).toContainText('New note')
})

// pr306-wd-103: the job log

for (const width of [390, 768, 1280]) {
  // protects=the job log opens on the lines the digest is about; fails_when=the log rests at its top and the failed count and the exit code lie below the box; no_claim=the lines above the digest, which the reader scrolls up to
  test(`the job log opens on its last line, with the failed count and the exit code in its box, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, '/specimens/code-block--job-log-with-digest')

    // Act
    const read = await page.evaluate(() => {
      const log = document.querySelector('.steps .log')
      const box = log?.getBoundingClientRect()
      /**
       * Tells whether a line of the log lies whole inside the box.
       *
       * @param id - The line's id.
       * @returns Whether the line is in view.
       */
      const isWhole = (id: string): boolean => {
        const line = document.getElementById(id)?.getBoundingClientRect()
        return (
          line !== undefined &&
          box !== undefined &&
          line.top >= box.top - 1 &&
          line.bottom <= box.bottom + 1
        )
      }
      return {
        lastLineEndsAt: Math.round(
          (document.getElementById('L3179')?.getBoundingClientRect().bottom ??
            0) - (box?.bottom ?? 0),
        ),
        failedCount: isWhole('L3171'),
        exitCode: isWhole('L3179'),
        notRun: isWhole('L3176'),
      }
    })

    // Assert
    expect(read.failedCount).toBe(true)
    expect(read.exitCode).toBe(true)
    expect(read.notRun).toBe(true)
    // The last line ends where the box's 4px of padding and its edge end
    expect(Math.abs(read.lastLineEndsAt)).toBeLessThanOrEqual(6)
  })
}

// pr279-wd-102: the catalogue

test('the catalogue grid is taller than its window at a laptop, so that it scrolls inside its own box', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(LAPTOP)
  await openSpecimen(page, '/specimens/card-grid--catalogue-with-category-rail')

  // Act
  const grid = await page
    .getByRole('region', { name: 'Connector results' })
    .evaluate((box) => ({ scroll: box.scrollHeight, client: box.clientHeight }))

  // Assert
  expect(grid.scroll).toBeGreaterThan(grid.client)
})

// pr279-wd-101, pr279-dr-101, pr279-wd-103: the resource list

for (const { name, size, isTouch } of [
  { name: 'a mouse on a laptop', size: LAPTOP, isTouch: false },
  { name: 'a finger on a phone', size: PHONE, isTouch: true },
]) {
  test.describe(`the resource list, with ${name}`, () => {
    test.use({ viewport: size, hasTouch: isTouch, isMobile: isTouch })

    // protects=Remove takes a row out without scrolling the window and without a Remove button under the pointer; fails_when=the focus goes to Undo and scrolls the page 365px, or the next row's Remove slides under the point; no_claim=Undo, which puts the row back
    test('a press on Remove scrolls nothing and leaves no Remove button under the pointer', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, '/specimens/list--resource-list-with-undo')
      const remove = page.getByRole('button', {
        name: /^Remove Notes on tide tables/u,
      })
      const point = await middleOf(remove)

      // Act
      await pressAt(page, point, isTouch)
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()

      // Assert
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      expect(await buttonUnder(page, point)).toBeNull()
    })
  })
}

// Each window the rule holds in
for (const width of [342, 390, 768, 1280]) {
  // protects=a sample of the list's key holds the title of a row on the line the live row holds it; fails_when=a title breaks over two lines in a column of 100px; no_claim=the live row, whose title is cut with an ellipsis by design
  test(`every title in the samples of the list's key stands on one line at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, '/specimens/list--resource-list-with-undo')

    // Act
    const broken = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'section[aria-labelledby="states-heading"] li > div[aria-hidden="true"] span',
        ),
      ].flatMap((text) => {
        // Only a text with no part inside it is a line of words
        if (text.children.length > 0 || text.textContent.trim() === '') {
          return []
        }
        const range = document.createRange()
        range.selectNodeContents(text)
        const lines = new Set(
          [...range.getClientRects()].map((box) => Math.round(box.top)),
        ).size
        return lines > 1
          ? [`${text.textContent.trim()} (${String(lines)})`]
          : []
      }),
    )

    // Assert
    expect(broken).toEqual([])
  })
}

// pr306-wd-101: the confirmation dialog

for (const { name, size, isTouch } of [
  { name: 'a mouse on a laptop', size: LAPTOP, isTouch: false },
  { name: 'a finger on a phone', size: PHONE, isTouch: true },
]) {
  test.describe(`the delete confirmation, with ${name}`, () => {
    test.use({ viewport: size, hasTouch: isTouch, isMobile: isTouch })

    // protects=the press on Delete starts the work and moves the button by 0px; fails_when=the waiting line comes in above the buttons, the centred card grows and Delete moves 23px under the pointer; no_claim=the failed state, which keeps the dialog open
    test('a press on Delete moves neither the button nor the card', async ({
      page,
    }) => {
      // Arrange
      // Deleting lasts a timer of 1200 ms, which the test holds from before the press: on the wall's clock a loaded
      // runner can finish the button's box read past 1200 ms and read the closing dialog (#1145)
      await page.clock.install()
      await openSpecimen(
        page,
        '/specimens/confirmation-dialog--name-and-phrase',
      )
      await page.getByLabel(/^Type ledger-notes/u).fill('ledger-notes')
      await page
        .getByLabel(/^Type delete my project/u)
        .fill('delete my project')
      await holdThePageClock(page)
      const dialog = page.getByRole('alertdialog')
      const del = page.getByRole('button', { name: 'Delete project' }).last()
      const cardBefore = await dialog.boundingBox()
      const before = await del.boundingBox()
      const point = await middleOf(del)

      // Act
      await pressAt(page, point, isTouch)
      await expect(
        page.getByRole('button', { name: /Deleting/u }),
      ).toBeVisible()

      // Assert
      expect(
        await page.getByRole('button', { name: /Deleting/u }).boundingBox(),
      ).toEqual(before)
      expect(await dialog.boundingBox()).toEqual(cardBefore)
    })
  })
}

// pr218-wd-101, pr218-dr-101 (the toast's and the cards' held copies): a held copy is a picture

for (const address of [
  '/specimens/toast--states',
  '/specimens/card-grid--clickable-cards',
]) {
  // protects=a copy of a hover or a press held on in a key is a picture, never a Tab stop; fails_when=a link, button or field inside a held copy takes the Tab key; no_claim=the held copy of the focus, which specimen-keyboard.spec.ts reads
  test(`${address} holds no control that takes the Tab key inside a copy held in hover or press`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(LAPTOP)
    await openSpecimen(page, address)

    // Act
    const stops = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.is-hover a, .is-hover button, .is-hover input, .is-press a, .is-press button, .is-pressed a, .is-pressed button, .is-hover, .is-press, .is-pressed',
        ),
      ].flatMap((element) => {
        const isControl = element.matches('a[href], button, input')
        const isHidden =
          element.closest('[inert], [aria-hidden="true"]') !== null
        return isControl && !isHidden ? [element.outerHTML.slice(0, 60)] : []
      }),
    )

    // Assert
    expect(stops).toEqual([])
  })
}

/**
 * Measures horizontal overflow of `.pic.log.mini` and whether each `.whole` path stays inside its inner right edge.
 *
 * @param page - The job log specimen page.
 * @returns The box overflow in px and each path's text and clipping amount in px.
 * @throws When `.pic.log.mini` is missing from the page.
 */
async function measureJobLogMini(page: Page): Promise<{
  readonly overflowPx: number
  readonly paths: readonly {
    readonly text: string
    readonly clippedPx: number
  }[]
}> {
  return page.evaluate(async () => {
    await document.fonts.ready
    const mini = document.querySelector('.pic.log.mini')
    // A missing key picture cannot be measured
    if (mini === null) {
      throw new Error('Missing .pic.log.mini on job log specimen.')
    }
    const borderRight = parseFloat(getComputedStyle(mini).borderRightWidth) || 0
    const innerRight = mini.getBoundingClientRect().right - borderRight
    const paths = [...mini.querySelectorAll('.whole')].map((span) => {
      const range = document.createRange()
      range.selectNodeContents(span)
      const textRight = range.getBoundingClientRect().right
      return {
        text: span.textContent?.trim() ?? '',
        clippedPx: Math.max(0, Math.ceil(textRight - innerRight)),
      }
    })
    return {
      overflowPx: mini.scrollWidth - mini.clientWidth,
      paths,
    }
  })
}

// Phone stage (342px) and phone (390px) with touch must hold both test paths whole inside .pic.log.mini (#1137, v1-vl-1300)
for (const width of [342, 390]) {
  // protects=.pic.log.mini never clips the trailing digit of checks/slots.spec.ts:22:3 or :41:3 on a phone (#1137, v1-vl-1300); fails_when=.pic.log.mini has scrollWidth > clientWidth or textRight > boxRight; no_claim=the live .steps .log above, which found-review-fc.spec.ts reads
  test(`the job log Line selected key picture fits both test paths without horizontal clipping at ${String(width)} px with touch (#1137)`, async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      hasTouch: true,
    })
    const page = await context.newPage()
    // Ensure context closes even if an assertion fails
    try {
      await openSpecimen(page, '/specimens/code-block--job-log-with-digest')

      // Act
      const measured = await measureJobLogMini(page)

      // Assert
      expect(measured.overflowPx).toBeLessThanOrEqual(0)
      expect(measured.paths).toEqual([
        { text: 'checks/slots.spec.ts:22:3', clippedPx: 0 },
        { text: 'checks/slots.spec.ts:41:3', clippedPx: 0 },
      ])
    } finally {
      await context.close()
    }
  })
}
