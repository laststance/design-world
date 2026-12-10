import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Why this file exists. Playwright turns its hold of a file picker on with a message it does not wait for, the moment a
 * listener of `filechooser` is added, so a picker asked for in the same breath as the key that opens it
 * (`page.waitForEvent('filechooser')`, then Enter) loses that race one run in a hundred under load: Chromium opens its
 * own picker, headless Chromium cancels it at once, and the test waits for an event that never comes (#622, #642). A
 * test holds its pickers with {@link holdFilePickers} of `tests/site/file-pickers.ts`, from before the page loads, and
 * this file fails on a spec that asks Playwright for a picker any other way.
 */

/** The folder of the Playwright specs of the five projects. */
const SPEC_FOLDER = new URL('./tests/site/', import.meta.url)

/** The one module of the specs that may listen for a picker: it holds them from before the page loads. */
const HOLDING_MODULE = 'file-pickers.ts'

/** The name of Playwright's event of a file picker, in either kind of quote. */
const PICKER_EVENT = /['"`]filechooser['"`]/u

/**
 * Names each line of a spec's text that asks Playwright for a file picker itself.
 *
 * @param fileName - The spec's file name, for the line it reports.
 * @param text - The spec's text.
 * @returns `file:line` and the line, for each line that names the event.
 *
 * @example
 * ```ts
 * pickerAsks('a.spec.ts', "const chooser = page.waitForEvent('filechooser')") // => ["a.spec.ts:1 const chooser = page.waitForEvent('filechooser')"]
 * ```
 */
function pickerAsks(fileName: string, text: string): string[] {
  return text
    .split('\n')
    .flatMap((line, index) =>
      PICKER_EVENT.test(line)
        ? [`${fileName}:${String(index + 1)} ${line.trim()}`]
        : [],
    )
}

test('no spec asks Playwright for a file picker but through holdFilePickers, which holds it from before the page loads', () => {
  // Arrange
  const specFiles = readdirSync(SPEC_FOLDER).filter(
    (name) => name.endsWith('.ts') && name !== HOLDING_MODULE,
  )

  // Act
  const asks = specFiles.flatMap((name) =>
    pickerAsks(name, readFileSync(new URL(name, SPEC_FOLDER), 'utf8')),
  )

  // Assert
  // A scan that read no spec would pass on nothing
  expect(specFiles.length).toBeGreaterThan(100)
  expect(asks).toEqual([])
})

test('the scan names a spec that waits for the picker in the same breath as the key, with its line', () => {
  // Arrange
  const wrongSpec = [
    "test('opens the picker', async ({ page }) => {",
    "  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')])",
    '})',
  ].join('\n')

  // Act
  const asks = pickerAsks('wrong.spec.ts', wrongSpec)

  // Assert
  expect(asks).toEqual([
    "wrong.spec.ts:2 const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')])",
  ])
})

test('the scan passes a spec that holds its pickers through holdFilePickers before the page loads', () => {
  // Arrange
  const rightSpec = [
    "test('opens the picker', async ({ page }) => {",
    '  const nextPicker = holdFilePickers(page)',
    "  await page.goto('/specimens/file-upload--drop-and-paste')",
    "  await page.keyboard.press('Enter')",
    '  await (await nextPicker()).setFiles([])',
    '})',
  ].join('\n')

  // Act
  const asks = pickerAsks('right.spec.ts', rightSpec)

  // Assert
  expect(asks).toEqual([])
})
