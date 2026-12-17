import { expect, test } from '@playwright/test'

import { pageHasAnswered } from './page-clock.ts'
import { pressTab } from './tab-key.ts'
import { touchEventSwipe } from './touch-gesture.ts'

test('a specimen page stays out of search, and names no canonical address beside its noindex', async ({
  page,
}) => {
  // Arrange
  const specimenPath = '/specimens/drawer--overlay'

  // Act
  await page.goto(specimenPath)

  // Assert
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex',
  )
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page).toHaveTitle('Drawer, Overlay variant - Design World')
})

test('every specimen page loads one style sheet, the same file for every variant, so that a browser keeps it once', async ({
  page,
}) => {
  // Arrange
  const specimenPaths = [
    '/specimens/drawer--overlay',
    '/specimens/drawer--push',
    '/specimens/drawer--inline',
    '/specimens/modal--confirm',
  ]
  const sheetsOfEachPage: string[][] = []

  // Act
  // Each variant's page in turn: the style sheets its document links
  for (const specimenPath of specimenPaths) {
    await page.goto(specimenPath)
    sheetsOfEachPage.push(
      await page
        .locator('link[rel="stylesheet"]')
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute('href') ?? ''),
        ),
    )
  }

  // Assert
  expect(sheetsOfEachPage.map((sheets) => sheets.length)).toEqual([1, 1, 1, 1])
  expect(new Set(sheetsOfEachPage.flat()).size).toBe(1)
})

test("a specimen page is bare: its own document with Blume's styles and none of the site's frame", async ({
  page,
}) => {
  // Arrange
  const specimenPath = '/specimens/drawer--push'

  // Act
  await page.goto(specimenPath)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Assert
  await expect(page.locator('[data-blume-header]')).toHaveCount(0)
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(10, 10, 10)',
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'Files' }),
  ).toHaveCSS('font-size', '20px')
})

test('Overlay dims the page behind its drawer and makes it inert, and Escape closes it with focus back on the row', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--overlay?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const row = page.getByRole('button', { name: 'Budget sheet' })

  // Act
  await row.click()
  const drawer = page.getByRole('dialog', { name: 'Budget sheet' })
  await expect(drawer).toBeVisible()
  const pageBehindIsInert = await page
    .locator('main')
    .evaluate((main) => main.closest('[inert]') !== null)
  await page.keyboard.press('Escape')

  // Assert
  expect(pageBehindIsInert).toBe(true)
  await expect(drawer).toBeHidden()
  await expect(row).toBeFocused()
})

test('Overlay closes on a click outside its drawer and on its close button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--overlay')
  const drawer = page.getByRole('dialog', { name: 'Release notes' })
  await expect(drawer).toBeVisible()

  // Act
  await page.mouse.click(120, 300)
  await expect(drawer).toBeHidden()
  await page.getByRole('button', { name: 'Team handbook' }).click()
  await page
    .getByRole('dialog', { name: 'Team handbook' })
    .getByRole('button', { name: 'Close' })
    .click()

  // Assert
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Team handbook' }),
  ).toBeFocused()
})

test('Push narrows the list instead of covering it, and the list stays usable while it is open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--push?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const listWidthBefore = (await page.locator('main').boundingBox())?.width ?? 0

  // Act
  await page.getByRole('button', { name: 'Release notes' }).click()
  await expect(
    page.getByRole('dialog', { name: 'Release notes' }),
  ).toBeVisible()
  await expect
    .poll(async () => (await page.locator('main').boundingBox())?.width ?? 0)
    .toBeLessThan(listWidthBefore - 300)
  await page.getByRole('button', { name: 'Budget sheet' }).click()

  // Assert
  await expect(page.getByRole('dialog', { name: 'Budget sheet' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Budget sheet' })).toBeFocused()
})

test('Inline opens the details in place in the layout, and its close button returns focus to the row', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--inline?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const row = page.getByRole('button', { name: 'Design review' })

  // Act
  await row.click()
  const panel = page.getByRole('region', { name: 'Design review' })
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: 'Close' }).click()

  // Assert
  await expect(page.getByRole('region', { name: 'Details' })).toBeVisible()
  await expect(row).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Inline closes on Escape, returning focus to the row that opened it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--inline')
  await expect(
    page.getByRole('region', { name: 'Release notes' }),
  ).toBeVisible()
  await page
    .getByRole('region', { name: 'Release notes' })
    .getByRole('textbox', { name: 'Notes' })
    .focus()

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('region', { name: 'Details' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Release notes' }),
  ).toBeFocused()
})

test('Confirmation centres a modal dialog with a title, one sentence and two buttons, focus on the safe answer', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const deleteBudget = page.getByRole('button', { name: 'Delete Budget sheet' })

  // Act
  await deleteBudget.click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete Budget sheet?' })
  await expect(dialog).toBeVisible()
  const dialogBox = await dialog.boundingBox()

  // Assert
  await expect(
    dialog.getByText('It moves to the bin, where it stays for 30 days.'),
  ).toBeVisible()
  await expect(dialog.getByRole('button')).toHaveText(['Cancel', 'Delete'])
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  expect(Math.round((dialogBox?.x ?? 0) + (dialogBox?.width ?? 0) / 2)).toBe(
    512,
  )
})

test('Confirmation keeps Tab inside the dialog, going round its answers, and Escape closes it with focus back on its "Delete"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const deleteBudget = page.getByRole('button', { name: 'Delete Budget sheet' })
  await deleteBudget.click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete Budget sheet?' })
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  // The dialog takes focus a frame after it opens, on the answer that deletes nothing
  await expect(cancel).toBeFocused()

  // Act
  await pressTab(page)
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeFocused()
  await pressTab(page)
  // Past the last answer focus comes round to the first one, a frame later
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(dialog).toBeHidden()
  await expect(deleteBudget).toBeFocused()
})

// protects=Confirmation's Delete does what its dialog says (#949, `v1-dr-101`, `v1-vl-101`): the file leaves the list, the
// count follows, a line says where the file went and Undo brings it back, while the next row's Delete stays under the
// pointer and takes the focus; fails_when=the dialog closes with the list still holding six files, the rows close up
// under the pointer, or the focus falls to the page; no_claim=the keyboard, which the next test reads
test('Confirmation’s Delete moves the file to the bin: it leaves the list, the count says 5 files, a line offers Undo, and the next row’s Delete stays where it stood with the focus', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const deleteNext = page.getByRole('button', { name: 'Delete Design review' })
  const nextBefore = await deleteNext.boundingBox()
  await page.getByRole('button', { name: 'Delete Budget sheet' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete Budget sheet?' })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()

  // Act
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(dialog).toBeHidden()
  const nextAfter = await deleteNext.boundingBox()

  // Assert
  await expect(
    page.getByRole('button', { name: 'Delete Budget sheet' }),
  ).toHaveCount(0)
  await expect(page.getByText('5 files', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Budget sheet moved to the bin.', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(deleteNext).toBeFocused()
  expect(nextAfter?.y).toBe(nextBefore?.y)
})

// protects=Undo brings the file back to its own place and the count to six, and Cancel changes nothing (#949);
// fails_when=Undo leaves the file out or puts it at the list's end, or Cancel deletes; no_claim=the rooms a press holds
test('Confirmation’s Undo brings the file back to its place and the count to 6 files, and Cancel deletes nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const rowDeletes = page.getByRole('button', { name: /^Delete / })
  await page.getByRole('button', { name: 'Delete Quarterly plan' }).click()
  const quarterly = page.getByRole('alertdialog', {
    name: 'Delete Quarterly plan?',
  })
  await quarterly.getByRole('button', { name: 'Cancel' }).click()
  await expect(quarterly).toBeHidden()
  const namesAfterCancel = await rowDeletes.evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute('aria-label')),
  )
  await page.getByRole('button', { name: 'Delete Team handbook' }).click()
  await page
    .getByRole('alertdialog', { name: 'Delete Team handbook?' })
    .getByRole('button', { name: 'Delete' })
    .click()
  await expect(page.getByText('5 files', { exact: true })).toBeVisible()

  // Act
  await page.getByRole('button', { name: 'Undo' }).click()

  // Assert
  expect(namesAfterCancel).toEqual([
    'Delete Quarterly plan',
    'Delete Release notes',
    'Delete Team handbook',
    'Delete Budget sheet',
    'Delete Design review',
    'Delete Launch checklist',
  ])
  await expect(page.getByText('6 files', { exact: true })).toBeVisible()
  await expect(rowDeletes).toHaveText(Array.from({ length: 6 }, () => 'Delete'))
  expect(
    await rowDeletes.evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label')),
    ),
  ).toEqual(namesAfterCancel)
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Delete Team handbook' }),
  ).toBeFocused()
})

// protects=a reader with the keyboard who deletes the last file of the list lands on a control that is still there, the
// row above's Delete, and Enter on it opens that row's dialog (#949); fails_when=the focus goes back to the Delete of a
// row that has left the page; no_claim=a pointer's press, which the tests above read
test('Confirmation’s Delete pressed with the keyboard on the last file takes the file out and gives the focus to the Delete of the row above', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.getByRole('button', { name: 'Delete Launch checklist' }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('alertdialog', {
    name: 'Delete Launch checklist?',
  })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await pressTab(page)
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeFocused()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(dialog).toBeHidden()
  await expect(
    page.getByRole('button', { name: 'Delete Launch checklist' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Delete Design review' }),
  ).toBeFocused()
  await expect(page.getByText('5 files', { exact: true })).toBeVisible()
})

// Both let the reader go from file to file with the details open
for (const specimen of ['drawer--push', 'drawer--inline']) {
  test(`${specimen}: a note stays with the file it was written on when the reader chooses another file`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(`/specimens/${specimen}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const notes = page.getByRole('textbox', { name: 'Notes' })
    await notes.fill('Ship it on Friday.')

    // Act
    await page.getByRole('button', { name: 'Budget sheet' }).click()
    await expect(
      page.getByRole('heading', { name: 'Budget sheet' }),
    ).toBeVisible()
    const noteOnTheOtherFile = await notes.inputValue()
    await page.getByRole('button', { name: 'Release notes' }).click()
    await expect(
      page.getByRole('heading', { name: 'Release notes' }),
    ).toBeVisible()
    const noteOnItsOwnFile = await notes.inputValue()

    // Assert
    expect([noteOnTheOtherFile, noteOnItsOwnFile]).toEqual([
      '',
      'Ship it on Friday.',
    ])
  })
}

test('Overlay: a note is still on its file when the reader closes the drawer and opens the file again', async ({
  page,
}) => {
  // Arrange
  await page.goto('/specimens/drawer--overlay')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.getByRole('textbox', { name: 'Notes' }).fill('Ship it on Friday.')
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Act
  await page.getByRole('button', { name: 'Release notes' }).click()

  // Assert
  await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveValue(
    'Ship it on Friday.',
  )
})

test('a specimen whose code does not arrive says so on its page, instead of leaving it empty', async ({
  page,
}) => {
  // Arrange
  await page.route('**/_astro/Overlay*.js', async (route) => route.abort())

  // Act
  await page.goto('/specimens/drawer--overlay')

  // Assert
  const alert = page.getByRole('alert')
  await expect(alert).toContainText(
    'This specimen could not load. Reload the page to fetch the latest version.',
  )
  await expect(alert.getByRole('button', { name: 'Reload page' })).toBeVisible()
})

test('Inline stays open on an Escape that only puts away what an input method is composing in its notes', async ({
  page,
}) => {
  // Arrange
  await page.goto('/specimens/drawer--inline')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const panel = page.getByRole('region', { name: 'Release notes' })
  await expect(panel).toBeVisible()

  // Act
  await page.getByRole('textbox', { name: 'Notes' }).evaluate((field) => {
    field.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        isComposing: true,
        bubbles: true,
      }),
    )
  })

  // Assert
  await expect(panel).toBeVisible()
})

test.describe('Overlay on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 576 } })

  test('closes on a swipe to the right, with focus back on its row, and stays open on a drag up or down', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/specimens/drawer--overlay')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const drawer = page.getByRole('dialog', { name: 'Release notes' })
    const box = await drawer.boundingBox()
    const start = { x: (box?.x ?? 0) + 40, y: (box?.y ?? 0) + 200 }

    // Act
    await touchEventSwipe(page, start, { x: 0, y: 180 }, { steps: 10 })
    await page.waitForTimeout(400)
    const isOpenAfterDragDown = await drawer.isVisible()
    await touchEventSwipe(page, start, { x: 260, y: 0 }, { steps: 10 })

    // Assert
    expect(isOpenAfterDragDown).toBe(true)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Release notes' }),
    ).toBeFocused()
  })
})

// The drawers that stand in the layout: nothing holds the keyboard in them
for (const specimen of ['drawer--push', 'drawer--inline']) {
  test(`${specimen}: Tab goes through the list into the open panel and out of it, and Shift+Tab the same way back`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(`/specimens/${specimen}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const stops: string[] = []
    const noteStop = async (): Promise<void> => {
      stops.push(
        await page.evaluate(() => {
          const stop = document.activeElement
          return stop === null || stop === document.body
            ? 'left'
            : `${stop.tagName.toLowerCase()} ${stop.textContent}`.trim()
        }),
      )
    }

    // Act
    for (let press = 0; press < 9; press += 1) {
      await pressTab(page)
      await noteStop()
    }
    // Out of the panel, Tab reaches the link to the entry under the specimen (#492); Shift+Tab from it goes back through
    // the panel into the list, the way Tab went
    for (let press = 0; press < 3; press += 1) {
      await pressTab(page, 'back')
      await noteStop()
    }

    // Assert
    expect(stops).toEqual([
      'button Quarterly plan',
      'button Release notes',
      'button Team handbook',
      'button Budget sheet',
      'button Design review',
      'button Launch checklist',
      'button Close',
      'textarea',
      'a ← Drawer',
      'textarea',
      'button Close',
      'button Launch checklist',
    ])
  })
}

test('Push takes focus when it opens, leaves it in the list when another row is chosen, and is out of reach once closed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--push?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const close = page.getByRole('button', { name: 'Close' })
  const otherRow = page.getByRole('button', { name: 'Team handbook' })

  // Act
  await page.getByRole('button', { name: 'Budget sheet' }).press('Enter')
  await expect(close).toBeFocused()
  await otherRow.press('Enter')
  await expect(
    page.getByRole('dialog', { name: 'Team handbook' }),
  ).toBeVisible()
  await expect(otherRow).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(close).toBeHidden()
  await expect(otherRow).toBeFocused()
  await page.getByRole('button', { name: 'Launch checklist' }).focus()
  await pressTab(page)
  // Past the list the focus leaves the specimen for the link to its entry (#492), and none of the closed drawer takes it
  await expect(page.locator('.specimen-entry-link')).toBeFocused()
})

test("Push's drawer gives way in its own time when it closes, its content in view until it is narrow, and takes none of the list's room once it has", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--push')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const drawer = page.locator('[data-specimen-overlay]')
  await expect(drawer).toHaveCSS('width', '360px')
  // What moves is written down as it starts, and how the drawer looks at every frame until it is closed: on a slow
  // machine it is over before it could be looked at from here
  await drawer.evaluate((element) => {
    const looks: string[] = []
    Reflect.set(window, 'moves', [])
    Reflect.set(window, 'looks', looks)
    element.addEventListener('transitionrun', (event) => {
      // Only a transition's event names the property that moves
      if (event instanceof TransitionEvent) {
        Reflect.get(window, 'moves').push(event.propertyName)
      }
    })
    const look = (): void => {
      const style = getComputedStyle(element)
      const widthPx = Number.parseFloat(style.width)
      // Only the frames between open and closed tell whether the content is still drawn
      if (widthPx > 0 && widthPx < 360) {
        looks.push(style.visibility)
      }
      // The drawer is looked at on every frame until it has closed, and not after
      if (widthPx > 0) {
        requestAnimationFrame(look)
      }
    }
    requestAnimationFrame(look)
  })

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect
    .poll(async () => page.evaluate(() => Reflect.get(window, 'moves')))
    .toContain('width')
  await expect(drawer).toHaveCSS('width', '0px')
  await expect(drawer).toBeHidden()
  const looks = await page.evaluate((): string[] =>
    Reflect.get(window, 'looks'),
  )
  expect([...new Set(looks)]).toEqual(['visible'])
})

test("under the list, Push's drawer takes no room while it is closed, and in a short window all of it can be reached", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('/specimens/drawer--push?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const roomOfTheList = await page
    .locator('main')
    .evaluate((list) => list.getBoundingClientRect().height)

  // Act
  await page.getByRole('button', { name: 'Budget sheet' }).press('Enter')
  const notes = page.getByRole('textbox', { name: 'Notes' })
  await notes.focus()

  // Assert
  expect(roomOfTheList).toBe(320)
  await expect(notes).toBeInViewport({ ratio: 0.5 })
})

test('Push and Inline stay open on the Escape that Safari reports after the input method has put its text away', async ({
  page,
}) => {
  // Arrange
  const open: boolean[] = []

  // Act
  for (const specimen of ['drawer--push', 'drawer--inline']) {
    await page.goto(`/specimens/${specimen}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    await page.getByRole('textbox', { name: 'Notes' }).evaluate((field) => {
      field.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          keyCode: 229,
          isComposing: false,
          bubbles: true,
        }),
      )
    })
    // The read waits for the page's answer to the Escape it dispatched: whether the drawer stays open (#1081)
    await pageHasAnswered(page)
    open.push(
      await page.getByRole('heading', { name: 'Release notes' }).isVisible(),
    )
  }

  // Assert
  expect(open).toEqual([true, true])
})

test.describe('a specimen page without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test("says that scripts are off and that its specimen runs only as a script, and shows the variant's picture, instead of an empty page or words that wait for a script", async ({
    page,
  }) => {
    // Arrange
    const specimenPath = '/specimens/drawer--push'

    // Act
    await page.goto(specimenPath)

    // Assert
    // Playwright's text search skips what stands in a noscript, which a page without scripts shows as it is
    const wordsWithoutScripts = page.locator('.specimen-waiting noscript p')
    await expect(wordsWithoutScripts).toBeVisible()
    await expect(wordsWithoutScripts).toHaveText(
      'Scripts are off in this browser, so this page shows a still of the specimen: the specimen itself runs only as a script.',
    )
    await expect(
      page.getByRole('img', {
        name: 'Drawer, the Push variant, in its open state',
      }),
    ).toBeVisible()
    await expect(
      page.getByText(
        'This specimen runs as a script, which is still on its way',
      ),
    ).toBeHidden()
  })
})

test('a specimen page whose host does not arrive says so after a while, and not before', async ({
  page,
}) => {
  // Arrange
  // The page itself looks at its words two seconds after it began to load, by its own clock: however long the test
  // takes to ask, the look is well before the four seconds
  await page.addInitScript(() => {
    setTimeout(() => {
      Reflect.set(
        window,
        'isWordsShownAtTwoSeconds',
        [...document.querySelectorAll('.specimen-waiting')].some(
          (waiting) =>
            waiting.textContent.includes('This specimen runs as a script') &&
            getComputedStyle(waiting).visibility === 'visible',
        ),
      )
    }, 2000 - performance.now())
  })
  await page.route('**/_astro/SpecimenHost*', async (route) => route.abort())
  const words = page.getByText('This specimen runs as a script')

  // Act
  await page.goto('/specimens/drawer--push')
  const isShownAtTwoSeconds = await (
    await page.waitForFunction((): { isShown: unknown } | null =>
      Reflect.get(window, 'isWordsShownAtTwoSeconds') === undefined
        ? null
        : { isShown: Reflect.get(window, 'isWordsShownAtTwoSeconds') },
    )
  ).jsonValue()

  // Assert
  expect(isShownAtTwoSeconds).toEqual({ isShown: false })
  await expect(words).toBeVisible({ timeout: 8000 })
})

test('a specimen page whose host comes but whose specimen does not says so after a while, and not before', async ({
  page,
}) => {
  // Arrange
  // The page itself looks at its words two seconds after it began to load, by its own clock: however long the test
  // takes to ask, the look is well before the four seconds. Whether the host is there by then is up to the machine
  // (the route's words stand until it is, the host's after it), so the look asks only whether words show
  await page.addInitScript(() => {
    setTimeout(() => {
      Reflect.set(
        window,
        'isWordsShownAtTwoSeconds',
        [...document.querySelectorAll('.specimen-waiting')].some(
          (waiting) =>
            waiting.textContent.includes('This specimen runs as a script') &&
            getComputedStyle(waiting).visibility === 'visible',
        ),
      )
    }, 2000 - performance.now())
  })
  // The specimen's own script is asked for and never answered, as on a stalled network
  await page.route('**/_astro/Push.*', () => undefined)
  const words = page.getByText('This specimen runs as a script')

  // Act
  // The host is there once it asks for the specimen's script, whenever a busy machine brings it
  const specimenAsked = page.waitForRequest('**/_astro/Push.*', {
    timeout: 15_000,
  })
  await page.goto('/specimens/drawer--push')
  const isShownAtTwoSeconds = await (
    await page.waitForFunction((): { isShown: unknown } | null =>
      Reflect.get(window, 'isWordsShownAtTwoSeconds') === undefined
        ? null
        : { isShown: Reflect.get(window, 'isWordsShownAtTwoSeconds') },
    )
  ).jsonValue()
  await specimenAsked

  // Assert
  expect(isShownAtTwoSeconds).toEqual({ isShown: false })
  await expect(words).toBeVisible({ timeout: 8000 })
  // The words that show are the host's: the route's, which stood in for the host, are gone
  await expect(page.locator('.specimen-waiting-words')).toHaveCount(0)
})

test('the words of a specimen page that has waited stay when its host comes late and its specimen still does not come', async ({
  page,
}) => {
  // Arrange
  // The host comes after the words have shown; the specimen's own script never comes
  await page.route('**/_astro/SpecimenHost*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5000))
    await route.continue()
  })
  await page.route('**/_astro/Push.*', () => undefined)
  const words = page.getByText('This specimen runs as a script')

  // Act
  const specimenAsked = page.waitForRequest('**/_astro/Push.*', {
    timeout: 15_000,
  })
  await page.goto('/specimens/drawer--push')
  await expect(words).toBeVisible({ timeout: 8000 })
  // The host has taken the route's place and asks for the specimen
  await specimenAsked

  // Assert
  await expect(words).toBeVisible({ timeout: 500 })
})

test('the words of a specimen page that has waited do not go away for a single frame when its host comes late and takes their place', async ({
  page,
}) => {
  // Arrange
  // Every frame notes whether the waiting words show, from the page's first frame on
  await page.addInitScript(() => {
    const looks: string[] = []
    Reflect.set(window, 'waitingWordLooks', looks)
    const look = (): void => {
      const isShown = [...document.querySelectorAll('.specimen-waiting')].some(
        (words) =>
          words.textContent.includes('This specimen runs as a script') &&
          getComputedStyle(words).visibility === 'visible',
      )
      looks.push(isShown ? 'shown' : 'hidden')
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  // The host comes after the words have shown; the specimen's own script never comes
  await page.route('**/_astro/SpecimenHost*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5000))
    await route.continue()
  })
  await page.route('**/_astro/Push.*', () => undefined)

  // Act
  const specimenAsked = page.waitForRequest('**/_astro/Push.*', {
    timeout: 15_000,
  })
  await page.goto('/specimens/drawer--push')
  // The host has taken the route's place and asks for the specimen
  await specimenAsked
  // Some frames of the host's own words
  await page.evaluate(
    async () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      }),
  )
  const looks = await page.evaluate((): string[] =>
    Reflect.get(window, 'waitingWordLooks'),
  )

  // Assert
  expect(looks.slice(looks.indexOf('shown')).includes('hidden')).toBe(false)
})

test('a specimen that runs leaves nothing of what stood in for it, and its page has loaded no picture', async ({
  page,
}) => {
  // Arrange
  const pictures: string[] = []
  page.on('request', (request) => {
    // Only a request for a picture is noted: the page asks for scripts and styles too
    if (request.resourceType() === 'image') {
      pictures.push(request.url())
    }
  })

  // Act
  await page.goto('/specimens/drawer--push')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Assert
  await expect(page.locator('.specimen-waiting')).toHaveCount(0)
  expect(pictures.filter((address) => address.includes('/stills/'))).toEqual([])
})
