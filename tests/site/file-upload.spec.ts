import { expect, test } from '@playwright/test'
import type { JSHandle, Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { holdFilePickers } from './file-pickers.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the file upload specimen, which the tests open on its own. */
const UPLOAD_PAGE = '/specimens/file-upload--drop-and-paste'

/** A file the form takes, as `setInputFiles` and a file chooser describe it. */
interface SampleFile {
  readonly name: string
  readonly mimeType: string
  readonly buffer: Buffer
}

/**
 * Makes a sample file of a given size.
 *
 * @param name - The file's name.
 * @param mimeType - The file's MIME type.
 * @param size - The file's size in bytes.
 * @returns The file.
 */
function sampleFile(name: string, mimeType: string, size = 2048): SampleFile {
  return { name, mimeType, buffer: Buffer.alloc(size, 'a') }
}

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openUpload(page: Page): Promise<void> {
  await page.goto(UPLOAD_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Chooses files in the real file input, the way a picker hands them over.
 *
 * @param page - The page.
 * @param files - The files.
 */
async function choose(page: Page, files: SampleFile[]): Promise<void> {
  await page.getByLabel('Choose files').setInputFiles(files)
}

/**
 * Builds a data carrier in the page that holds the given files, for a synthetic drop or paste. The files are made in the
 * page, since a browser lets a page build a `DataTransfer` and put `File`s in it.
 *
 * @param page - The page.
 * @param files - The name, type and size of each file.
 * @returns A handle to the page's `DataTransfer`.
 */
async function carrierWith(
  page: Page,
  files: { name: string; type: string; size: number }[],
): Promise<JSHandle<DataTransfer>> {
  return page.evaluateHandle((specs) => {
    const data = new DataTransfer()
    specs.forEach((spec) => {
      data.items.add(
        new File([new Uint8Array(spec.size)], spec.name, { type: spec.type }),
      )
    })
    return data
  }, files)
}

/**
 * Drops files on the zone as a browser does for files dragged from the desktop: dragenter, dragover, then drop.
 *
 * @param page - The page.
 * @param files - The name, type and size of each file.
 */
async function dropOnZone(
  page: Page,
  files: { name: string; type: string; size: number }[],
): Promise<void> {
  const dataTransfer = await carrierWith(page, files)
  const zone = page.locator('[data-drop-zone]')
  await zone.dispatchEvent('dragenter', { dataTransfer })
  await zone.dispatchEvent('dragover', { dataTransfer })
  await zone.dispatchEvent('drop', { dataTransfer })
}

/**
 * Pastes files into the page with a synthetic paste event on the focused element (the body when nothing has focus).
 *
 * @param page - The page.
 * @param files - The name, type and size of each file; none pastes text only.
 * @returns Whether the page cancelled the event, which it does for a paste of files.
 */
async function pasteFiles(
  page: Page,
  files: { name: string; type: string; size: number }[],
): Promise<boolean> {
  return page.evaluate((specs) => {
    const data = new DataTransfer()
    specs.forEach((spec) => {
      data.items.add(
        new File([new Uint8Array(spec.size)], spec.name, { type: spec.type }),
      )
    })
    // A paste of text only carries a string and no file
    if (specs.length === 0) {
      data.setData('text/plain', 'some words')
    }
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: data,
    })
    // Firefox's constructor copies no file of the data it is given (its event holds none), so the event answers with
    // the data of the test, as the browser's own paste does with the files on the clipboard
    Object.defineProperty(event, 'clipboardData', { value: data })
    ;(document.activeElement ?? document.body).dispatchEvent(event)
    return event.defaultPrevented
  }, files)
}

/**
 * Reads the file name of each row of the list, top to bottom.
 *
 * @param page - The page.
 * @returns The names.
 */
async function rowNames(page: Page): Promise<string[]> {
  return page
    .locator('[data-file-id]')
    .evaluateAll((rows) =>
      rows.map((row) => row.querySelector('p span')?.textContent ?? ''),
    )
}

/**
 * Reads the paint of an element: the computed look the state key and the real thing must share.
 *
 * @param locator - The element.
 * @returns The computed colours, border, outline and shadow.
 */
async function paintOf(locator: Locator): Promise<Record<string, string>> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      borderColor: style.borderTopColor,
      borderStyle: style.borderTopStyle,
      color: style.color,
      filter: style.filter,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineStyle === 'none' ? '0px' : style.outlineWidth,
      outlineColor: style.outlineColor,
      shadow: style.boxShadow,
    }
  })
}

test('choosing files in the real file input lists each with its name, size and type, and the live region says which were chosen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  const input = page.getByLabel('Choose files')

  // Act
  await choose(page, [
    sampleFile('meeting-notes.txt', 'text/plain', 4300),
    sampleFile('wireframe.png', 'image/png', 184320),
  ])

  // Assert
  await expect(input).toHaveAttribute('type', 'file')
  await expect(input).toHaveAttribute('multiple', '')
  expect(await rowNames(page)).toEqual(['meeting-notes.txt', 'wireframe.png'])
  await expect(page.getByRole('status')).toHaveText(
    'Chose meeting-notes.txt and wireframe.png. Uploading.',
  )
  await expect(page.locator('[data-file-id]').first()).toContainText(
    '4.2 KB · Text file · Chosen',
  )
  await expect(page.locator('[data-file-id]').last()).toContainText(
    '180 KB · PNG image · Chosen',
  )
  await expect(page.locator('[data-upload-phase]')).toHaveText('Uploading')
  await expect(page.getByText('2 of 5 files')).toBeVisible()
})

test('files dragged over the zone light it up and name the state, and files dropped on it are listed as dropped', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  const zone = page.locator('[data-drop-zone]')
  const dataTransfer = await carrierWith(page, [
    { name: 'report.pdf', type: 'application/pdf', size: 52000 },
    { name: 'budget.csv', type: 'text/csv', size: 900 },
  ])

  // Act
  await zone.dispatchEvent('dragenter', { dataTransfer })
  await zone.dispatchEvent('dragover', { dataTransfer })

  // Assert
  await expect(zone).toHaveAttribute('data-drag-over', '')
  await expect(page.locator('[data-upload-phase]')).toHaveText('Drag over')
  await expect(page.locator('#zone-title')).toHaveText(
    'Release to add the files',
  )

  // Act
  await zone.dispatchEvent('drop', { dataTransfer })

  // Assert
  await expect(zone).not.toHaveAttribute('data-drag-over', '')
  expect(await rowNames(page)).toEqual(['report.pdf', 'budget.csv'])
  await expect(page.getByRole('status')).toHaveText(
    'Dropped report.pdf and budget.csv. Uploading.',
  )
  await expect(page.locator('[data-file-id]').first()).toContainText(
    '50.8 KB · PDF document · Dropped',
  )
})

test('a drag that leaves the zone puts it back, and a drag of text lights nothing up', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  const zone = page.locator('[data-drop-zone]')
  const files = await carrierWith(page, [
    { name: 'report.pdf', type: 'application/pdf', size: 52000 },
  ])
  const text = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.setData('text/plain', 'some words')
    return data
  })

  // Act
  await zone.dispatchEvent('dragenter', { dataTransfer: files })
  await expect(zone).toHaveAttribute('data-drag-over', '')
  await zone.dispatchEvent('dragleave', { dataTransfer: files })
  await zone.dispatchEvent('dragenter', { dataTransfer: text })

  // Assert
  await expect(zone).not.toHaveAttribute('data-drag-over', '')
  await expect(page.locator('[data-upload-phase]')).toHaveText('Empty')
})

test('a file dropped beside the zone does not open in the page, and the pointer says nothing is taken there', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  const dataTransfer = await carrierWith(page, [
    { name: 'report.pdf', type: 'application/pdf', size: 52000 },
  ])

  // Act
  const result = await page.evaluate((data) => {
    const over = new DragEvent('dragover', {
      bubbles: true,
      cancelable: true,
      dataTransfer: data,
    })
    document.querySelector('h1')?.dispatchEvent(over)
    const drop = new DragEvent('drop', {
      bubbles: true,
      cancelable: true,
      dataTransfer: data,
    })
    document.querySelector('h1')?.dispatchEvent(drop)
    return {
      overCancelled: over.defaultPrevented,
      effect: data.dropEffect,
      dropCancelled: drop.defaultPrevented,
    }
  }, dataTransfer)

  // Assert
  expect(result).toEqual({
    overCancelled: true,
    effect: 'none',
    dropCancelled: true,
  })
  expect(await rowNames(page)).toEqual([])
})

test('pasting an image adds it as a pasted file and says so, and the page keeps the browser from pasting it twice', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)

  // Act
  const wasCancelled = await pasteFiles(page, [
    { name: 'screenshot.png', type: 'image/png', size: 90000 },
  ])

  // Assert
  expect(wasCancelled).toBe(true)
  expect(await rowNames(page)).toEqual(['screenshot.png'])
  await expect(page.getByRole('status')).toHaveText(
    'Pasted screenshot.png. Uploading.',
  )
  await expect(page.locator('[data-file-id]')).toContainText(
    '87.9 KB · PNG image · Pasted',
  )
})

test('a paste works while a control has focus too, and a paste of text says that nothing was added and is left to the browser', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await page.getByLabel('Choose files').focus()

  // Act
  const textWasCancelled = await pasteFiles(page, [])
  const textStatus = await page.getByRole('status').textContent()
  await pasteFiles(page, [
    { name: 'first.png', type: 'image/png', size: 1000 },
    { name: 'second.png', type: 'image/png', size: 1000 },
  ])

  // Assert
  expect(textWasCancelled).toBe(false)
  expect(textStatus).toBe(
    'Nothing was added. The clipboard holds no file or image.',
  )
  expect(await rowNames(page)).toEqual(['first.png', 'second.png'])
  await expect(page.getByRole('status')).toHaveText(
    'Pasted first.png and second.png. Uploading.',
  )
})

test('Control or Command and V with an image on the system clipboard adds it, through the browser’s own paste', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 4
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((made) => {
        // A canvas that made no picture is a mistake of the test
        if (made === null) {
          reject(new Error('The canvas made no picture.'))
          return
        }
        resolve(made)
      }, 'image/png')
    })
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  })

  // Act
  await page.keyboard.press('ControlOrMeta+V')

  // Assert
  await expect(page.locator('[data-file-id]')).toHaveCount(1)
  await expect(page.locator('[data-file-id]')).toContainText(
    'PNG image · Pasted',
  )
  await expect(page.getByRole('status')).toContainText('Pasted')
})

test('a keyboard alone reaches the file input first and opens the picker with Enter', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  const nextPicker = holdFilePickers(page)
  await openUpload(page)
  const input = page.getByLabel('Choose files')

  // Act
  await pressTabToControl(page)
  const inputHadFocus = await input.evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.press('Enter')
  const chooser = await nextPicker()
  await chooser.setFiles([sampleFile('a.png', 'image/png')])

  // Assert
  expect(inputHadFocus).toBe(true)
  await expect(page.getByRole('status')).toHaveText('Chose a.png. Uploading.')
})

// One picker for each test, held from before the page loads (`holdFilePickers`). Playwright turns its hold of a picker on
// with a message it does not wait for: a picker asked for in the same breath as the key, or a second one after the first
// (which turned the hold off and on again), let the key reach the browser first now and then, and the browser's own
// picker, cancelled at once, was no picker to the test, with the input focused and enabled (#622, #642)
test('a keyboard alone opens the picker of the focused file input with Space', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  const nextPicker = holdFilePickers(page)
  await openUpload(page)
  await pressTabToControl(page)

  // Act
  await page.keyboard.press('Space')
  const chooser = await nextPicker()
  await chooser.setFiles([sampleFile('b.png', 'image/png')])

  // Assert
  await expect(page.getByRole('status')).toHaveText('Chose b.png. Uploading.')
})

test('a keyboard alone goes from the file input to the Remove of the first file, and Enter removes that file and moves the focus to the next Remove', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.clock.install()
  await openUpload(page)
  // The page's timers stand still from here, so that neither upload, which takes a second and three quarters, ends while
  // a loaded machine presses the keys: the live region would then say that b.png uploaded, in place of what Remove says
  await page.clock.pauseAt(Date.now() + 1_000)
  await choose(page, [
    sampleFile('a.png', 'image/png'),
    sampleFile('b.png', 'image/png'),
  ])
  await page.getByLabel('Choose files').focus()

  // Act
  await pressTab(page)
  await page.keyboard.press('Enter')

  // Assert
  expect(await rowNames(page)).toEqual(['b.png'])
  await expect(page.getByRole('status')).toHaveText(
    'Removed a.png. Its upload stopped.',
  )
  await expect(page.getByRole('button', { name: 'Remove b.png' })).toBeFocused()
})

test('after the last file is removed with the keyboard focus is back on the file input, and the status says the list is empty', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await choose(page, [sampleFile('a.png', 'image/png')])
  const remove = page.getByRole('button', { name: 'Remove a.png' })
  await remove.focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByLabel('Choose files')).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(
    'Removed a.png. Its upload stopped. The list is empty.',
  )
  await expect(page.locator('[data-upload-phase]')).toHaveText('Empty')
  await expect(page.locator('[data-empty-list]')).toBeVisible()
})

test('the focused file input shows a white outline on its button, which the pinned sample of focus shows too', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const label = page.locator('label', { hasText: 'Choose files' })

  // Act
  const before = await paintOf(label)
  await pressTabToControl(page)
  const after = await paintOf(label)

  // Assert
  expect(before.outlineWidth).toBe('0px')
  expect(after.outlineWidth).toBe('2px')
  expect(after.outlineColor).toBe('rgb(255, 255, 255)')
  expect(await paintOf(page.locator('[data-sample="focus"]'))).toEqual(after)
})

// One test for each width: the box is read where the browser has scrolled the focus to
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
]) {
  test(`at ${String(width)} px the invisible file input fills the Choose files button, so that the browser scrolls to the button and a magnifier follows it`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openUpload(page)
    const input = page.getByLabel('Choose files')
    const button = page.locator('label', { hasText: 'Choose files' })

    // Act
    await pressTabToControl(page)
    const inputBox = await input.boundingBox()
    const buttonBox = await button.boundingBox()
    const opacity = await input.evaluate(
      (element) => getComputedStyle(element).opacity,
    )

    // Assert
    await expect(input).toBeFocused()
    expect(inputBox).not.toBeNull()
    expect(inputBox).toEqual(buttonBox)
    expect(opacity).toBe('0')
  })
}

test('a file over the size limit and a file of another type are refused with the reason in words, and stay in the list as error rows that Remove takes out', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)

  // Act
  await choose(page, [
    sampleFile('floor-plan.png', 'image/png', 3 * 1024 * 1024),
    sampleFile('archive.zip', 'application/zip', 100),
    sampleFile('notes.txt', 'text/plain', 300),
  ])

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Chose notes.txt. Uploading. Refused floor-plan.png. It is 3 MB, over the 2 MB limit. Refused archive.zip. It is not an image, a PDF or a text file.',
  )
  const rows = page.locator('[data-file-id]')
  await expect(rows.nth(0)).toHaveAttribute('data-status', 'error')
  await expect(rows.nth(0)).toContainText(
    'Error: It is 3 MB, over the 2 MB limit.',
  )
  await expect(rows.nth(1)).toContainText(
    'Error: It is not an image, a PDF or a text file.',
  )
  await expect(rows.nth(0).getByRole('progressbar')).toHaveCount(0)
  await expect(page.getByText('1 of 5 files')).toBeVisible()

  // Act
  await page.getByRole('button', { name: 'Remove floor-plan.png' }).click()

  // Assert
  expect(await rowNames(page)).toEqual(['archive.zip', 'notes.txt'])
  await expect(page.getByRole('status')).toHaveText('Removed floor-plan.png.')
})

test('a taken file shows a progress bar named after it that fills to 100 percent, then says Done and that it uploaded', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)

  // Act
  await choose(page, [sampleFile('meeting-notes.txt', 'text/plain', 4300)])
  const bar = page.getByRole('progressbar', {
    name: 'Upload of meeting-notes.txt',
  })

  // Assert
  await expect(bar).toBeVisible()
  await expect(page.locator('[data-file-id]')).toContainText('Uploading')
  await expect(bar).toHaveAttribute('aria-valuenow', '100')
  await expect(page.locator('[data-file-id]')).toHaveAttribute(
    'data-status',
    'done',
  )
  await expect(page.locator('[data-file-id] [data-status-line]')).toHaveText(
    'Done',
  )
  await expect(page.getByRole('status')).toHaveText(
    'meeting-notes.txt uploaded.',
  )
  await expect(page.locator('[data-upload-phase]')).toHaveText('Rest')
})

test('removing a file that is still uploading stops it: it never finishes and the status says its upload stopped', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await choose(page, [sampleFile('a.png', 'image/png')])

  // Act
  await page.getByRole('button', { name: 'Remove a.png' }).click()
  await page.waitForTimeout(2200)

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Removed a.png. Its upload stopped. The list is empty.',
  )
  expect(await rowNames(page)).toEqual([])
})

test('five taken files disable the zone and its input, a drop is turned away in words, and removing one enables it again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  const input = page.getByLabel('Choose files')

  // Act
  await choose(page, [
    sampleFile('a.png', 'image/png'),
    sampleFile('b.png', 'image/png'),
    sampleFile('c.png', 'image/png'),
    sampleFile('d.png', 'image/png'),
    sampleFile('e.png', 'image/png'),
  ])

  // Assert
  await expect(input).toBeDisabled()
  await expect(page.locator('[data-upload-phase]')).toHaveText('Disabled')
  await expect(page.locator('#zone-title')).toHaveText('The list is full')
  await expect(page.getByText('5 of 5 files, the list is full')).toBeVisible()

  // Act
  await dropOnZone(page, [{ name: 'f.png', type: 'image/png', size: 100 }])
  await pasteFiles(page, [{ name: 'g.png', type: 'image/png', size: 100 }])

  // Assert
  expect(await rowNames(page)).toEqual([
    'a.png',
    'b.png',
    'c.png',
    'd.png',
    'e.png',
  ])
  await expect(page.getByRole('status')).toHaveText(
    'The list holds 5 files. Remove one before you add more.',
  )

  // Act
  await page.getByRole('button', { name: 'Remove c.png' }).click()

  // Assert
  await expect(input).toBeEnabled()
  await expect(page.getByRole('status')).toHaveText(
    'Removed c.png. Its upload stopped. You can add files again.',
  )
})

test('the page loads the script of its own specimen and of no other specimen', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only the page's scripts say which specimens it loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openUpload(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen|Columns)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(
    scripts.some((path) => /\/DropAndPaste\.[\w-]+\.js$/u.test(path)),
  ).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the page names all eleven states under it, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
    'Empty',
    'Drag over',
    'Uploading',
    'Done',
    'Error',
    'Just added',
  ])
  await expect(page.getByRole('heading', { name: 'Drag over' })).toBeVisible()
})

test(
  'the pinned sample of hover looks like the real button under the mouse pointer',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openUpload(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const label = page.locator('label', { hasText: 'Choose files' })

    // Act
    await page.mouse.move(0, 0)
    await label.hover()
    const hover = await paintOf(label)

    // Assert
    expect(await paintOf(page.locator('[data-sample="hover"]'))).toEqual(hover)
  },
)

test('the pinned samples of rest and press look like the real button in the same state', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const label = page.locator('label', { hasText: 'Choose files' })
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)
  const box = await label.boundingBox()

  // Act
  await page.mouse.move(0, 0)
  const rest = await paintOf(label)
  await page.mouse.move(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  )
  await page.mouse.down()
  const press = await paintOf(label)
  // The button is let go away from the label, so that no click follows and no picker opens
  await page.mouse.move(0, 0)
  await page.mouse.up()

  // Assert
  expect(await paintOf(sample('rest'))).toEqual(rest)
  expect(await paintOf(sample('press'))).toEqual(press)
  expect(press.filter).toBe('brightness(0.82)')
})

test('the pinned samples of uploading, done, error and just added look like the real rows in the same state, and no two states look alike', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)

  // Act
  await choose(page, [
    sampleFile('floor-plan.png', 'image/png', 3 * 1024 * 1024),
    sampleFile('wireframe.png', 'image/png'),
  ])
  await expect(page.locator('[data-file-id]').nth(1)).toHaveAttribute(
    'data-status',
    'done',
  )
  // A second add takes the New mark off the first two rows, so that they show only their status
  await choose(page, [sampleFile('budget.pdf', 'application/pdf')])
  const realUploading = await paintOf(page.locator('[data-file-id]').nth(2))
  const realError = await paintOf(page.locator('[data-file-id]').nth(0))
  const realErrorWord = await paintOf(
    page.locator('[data-file-id]').nth(0).locator('[data-status-line]'),
  )
  const realDone = await paintOf(page.locator('[data-file-id]').nth(1))
  await expect(page.locator('[data-file-id]').nth(2)).toHaveAttribute(
    'data-status',
    'done',
  )
  const realJustAdded = await paintOf(page.locator('[data-file-id]').nth(2))

  // Assert
  expect(await paintOf(sample('error'))).toEqual(realError)
  expect(await paintOf(sample('error').locator('[data-status-line]'))).toEqual(
    realErrorWord,
  )
  expect(await paintOf(sample('done'))).toEqual(realDone)
  expect(await paintOf(sample('just-added'))).toEqual(realJustAdded)
  // A row that was uploading when it was read also had the New mark, so its border and surface are what is compared
  const uploading = await paintOf(sample('uploading'))
  expect(uploading.borderColor).toBe(realUploading.borderColor)
  expect(uploading.background).toBe(realUploading.background)
  const looks = await Promise.all(
    ['uploading', 'done', 'error', 'just-added'].map(async (id) =>
      JSON.stringify(await paintOf(sample(id))),
    ),
  )
  expect(new Set(looks).size).toBe(4)
})

test('the pinned samples of drag over and disabled look like the real zone in the same state', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const zone = page.locator('[data-drop-zone]')
  const dataTransfer = await carrierWith(page, [
    { name: 'report.pdf', type: 'application/pdf', size: 52000 },
  ])

  // Act
  await zone.dispatchEvent('dragenter', { dataTransfer })
  const dragOver = await paintOf(zone)
  await zone.dispatchEvent('dragleave', { dataTransfer })
  await choose(page, [
    sampleFile('a.png', 'image/png'),
    sampleFile('b.png', 'image/png'),
    sampleFile('c.png', 'image/png'),
    sampleFile('d.png', 'image/png'),
    sampleFile('e.png', 'image/png'),
  ])
  const disabled = await paintOf(zone)
  const disabledButton = await paintOf(
    zone.locator('label', { hasText: 'Choose files' }),
  )

  // Assert
  expect(await paintOf(page.locator('[data-sample="drag-over"]'))).toEqual(
    dragOver,
  )
  expect(await paintOf(page.locator('[data-sample="disabled"]'))).toEqual(
    disabled,
  )
  expect(
    await paintOf(page.locator('[data-sample="disabled"] span[data-disabled]')),
  ).toEqual(disabledButton)
})

test('the zone, the rows and the bar change with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  await choose(page, [sampleFile('a.png', 'image/png')])
  const durationOf = async (locator: Locator): Promise<string> =>
    locator.evaluate((element) => getComputedStyle(element).transitionDuration)
  const zone = page.locator('[data-drop-zone]')
  const row = page.locator('[data-file-id]')
  const fill = page.getByRole('progressbar').locator('div').last()

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = [
    await durationOf(zone),
    await durationOf(row),
    await durationOf(fill),
  ]
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = [
    await durationOf(zone),
    await durationOf(row),
    await durationOf(fill),
  ]

  // Assert
  expect(withMotion).toEqual(['0.15s', '0.15s', '0.3s'])
  expect(withReducedMotion).toEqual(['0s', '0s', '0s'])
})

// One test for each width the specimen has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways and the zone, the rows and the states all stay inside the screen, with a long file name breaking inside its row`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openUpload(page)
    await choose(page, [
      sampleFile(
        'a-very-long-file-name-that-keeps-going-and-going-for-the-layout-check.png',
        'image/png',
      ),
      sampleFile('floor-plan.png', 'image/png', 3 * 1024 * 1024),
    ])

    // Act
    const layout = await page.evaluate(() => {
      const inside = (selector: string): boolean[] =>
        Array.from(document.querySelectorAll(selector), (element) => {
          const box = element.getBoundingClientRect()
          return box.left >= 0 && box.right <= innerWidth
        })
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        zoneInside: inside('[data-drop-zone]'),
        rowsInside: inside('[data-file-id]'),
        samplesInside: inside('[data-sample]'),
        removeButtons: Array.from(
          document.querySelectorAll('[data-remove-for]'),
          (button) => button.getBoundingClientRect().height,
        ),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.zoneInside).toEqual([true])
    expect(layout.rowsInside).toEqual([true, true])
    expect(layout.samplesInside.every(Boolean)).toBe(true)
    expect(Math.min(...layout.removeButtons)).toBeGreaterThanOrEqual(36)
  })
}

test('the page has no accessibility violations that axe finds, empty and with rows that are uploading, refused and new', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)

  // Act
  const empty = await axeResultsOf(page)
  await choose(page, [
    sampleFile('floor-plan.png', 'image/png', 3 * 1024 * 1024),
    sampleFile('wireframe.png', 'image/png'),
  ])
  const withRows = await axeResultsOf(page)

  // Assert
  expect(empty.violations).toEqual([])
  expect(withRows.violations).toEqual([])
})

test('the page has no accessibility violations that axe finds while files are dragged over the zone, and with a full list', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openUpload(page)
  const dataTransfer = await carrierWith(page, [
    { name: 'report.pdf', type: 'application/pdf', size: 52000 },
  ])
  await page
    .locator('[data-drop-zone]')
    .dispatchEvent('dragenter', { dataTransfer })
  await expect(page.locator('[data-upload-phase]')).toHaveText('Drag over')

  // Act
  const dragging = await axeResultsOf(page)
  await page
    .locator('[data-drop-zone]')
    .dispatchEvent('dragleave', { dataTransfer })
  await choose(page, [
    sampleFile('a.png', 'image/png'),
    sampleFile('b.png', 'image/png'),
    sampleFile('c.png', 'image/png'),
    sampleFile('d.png', 'image/png'),
    sampleFile('e.png', 'image/png'),
  ])
  const full = await axeResultsOf(page)

  // Assert
  expect(dragging.violations).toEqual([])
  expect(full.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on Choose files opens the picker, and the button and every Remove are targets at least 44 px tall', async ({
    page,
  }) => {
    // Arrange
    const nextPicker = holdFilePickers(page)
    await openUpload(page)
    const label = page.locator('label', { hasText: 'Choose files' })

    // Act
    await label.tap()
    const chooser = await nextPicker()
    await chooser.setFiles([
      sampleFile('a.png', 'image/png'),
      sampleFile('b.png', 'image/png'),
    ])
    await expect(page.locator('[data-file-id]')).toHaveCount(2)
    const heights = await page.evaluate(() => ({
      choose: document.querySelector('label[for]')?.getBoundingClientRect()
        .height,
      removes: Array.from(
        document.querySelectorAll('[data-remove-for]'),
        (button) => button.getBoundingClientRect().height,
      ),
    }))

    // Assert
    expect(heights.choose).toBeGreaterThanOrEqual(44)
    expect(Math.min(...heights.removes)).toBeGreaterThanOrEqual(44)
  })

  test('a tap on Remove takes a row out and says so', async ({ page }) => {
    // Arrange
    await openUpload(page)
    await choose(page, [
      sampleFile('a.png', 'image/png'),
      sampleFile('b.png', 'image/png'),
    ])

    // Act
    await page.getByRole('button', { name: 'Remove a.png' }).tap()

    // Assert
    expect(await rowNames(page)).toEqual(['b.png'])
    await expect(page.getByRole('status')).toHaveText(
      'Removed a.png. Its upload stopped.',
    )
  })
})

// One test for each screen the touch rule walks: a phone, a tablet and a small laptop
for (const { width, height, isPhone } of [
  { width: 390, height: 844, isPhone: true },
  { width: 768, height: 1024, isPhone: false },
  { width: 1024, height: 768, isPhone: false },
]) {
  test.describe(`at ${String(width)} px with a touch screen`, () => {
    test.use({ hasTouch: true, isMobile: isPhone, viewport: { width, height } })

    test('the Choose files button and the Remove button of an uploading, a finished and a refused file each have a hit area of 44 by 44 px or more', async ({
      page,
    }) => {
      // Arrange
      await openUpload(page)
      await choose(page, [
        sampleFile('wireframe.png', 'image/png'),
        sampleFile('floor-plan.png', 'image/png', 3 * 1024 * 1024),
      ])
      await expect(page.locator('[data-file-id]')).toHaveCount(2)
      await expect(page.locator('[data-file-id]').first()).toHaveAttribute(
        'data-status',
        'done',
      )
      await choose(page, [sampleFile('budget.pdf', 'application/pdf')])
      await expect(page.locator('[data-file-id]')).toHaveCount(3)

      // Act
      // The invisible file input takes no press itself, so the scan measures its live Choose files label in its place
      const chooseArea = await hitAreaOf(
        page.locator('label', { hasText: 'Choose files' }),
      )
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      expect(chooseArea?.hit.width).toBeGreaterThanOrEqual(44)
      expect(chooseArea?.hit.height).toBeGreaterThanOrEqual(44)
      expect(chooseArea?.isEnough).toBe(true)
      expect(areas.map((area) => area.target)).toEqual([
        'label.inline-flex.h-10.any-pointer-coarse:h-12 "Choose files"',
        'button.relative.inline-flex.h-10 "Remove wireframe.png"',
        'button.relative.inline-flex.h-10 "Remove floor-plan.png"',
        'button.relative.inline-flex.h-10 "Remove budget.pdf"',
        // The page opened on its own ends with the link to its entry (#492)
        'a.specimen-entry-link "← File upload"',
      ])
      expect(
        areas.map((area) => [area.hit.width >= 44, area.hit.height >= 44]),
      ).toEqual([
        [true, true],
        [true, true],
        [true, true],
        [true, true],
        [true, true],
      ])
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
    })
  })
}
