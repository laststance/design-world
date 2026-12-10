import type { FileChooser, Page } from '@playwright/test'

/**
 * Holds every file picker the page opens, from before the page loads to the end of the test, and hands them over in the
 * order they opened.
 *
 * Playwright holds a picker only once its hold is on, and it turns the hold on with a message it does not wait for, the
 * moment a listener of `filechooser` is added. A picker asked for in the same breath as the key that opens it
 * (`page.waitForEvent('filechooser')`, then Enter) lost that race one run in a hundred under load: Chromium opened its
 * own picker, which headless Chromium cancels at once (the input's `cancel` event), and no `filechooser` event came
 * (#622, #642). Asked for before the page loads, the hold is on many round trips before any key, and one listener for
 * the whole test keeps it on between two pickers, where a second `waitForEvent` would turn it off and on again.
 *
 * The specs whose tests open a file picker call it first thing (`editing-specimens.spec.ts`, `file-upload.spec.ts`).
 *
 * @param page - The page, before it has loaded the specimen.
 * @returns A function that gives the next picker the page opened, waiting for it if none has opened yet.
 *
 * @example
 * ```ts
 * const nextPicker = holdFilePickers(page)
 * await page.goto('/specimens/image-well--profile-picture')
 * await page.keyboard.press('Enter')
 * await (await nextPicker()).setFiles(file)
 * ```
 */
export function holdFilePickers(page: Page): () => Promise<FileChooser> {
  const opened: FileChooser[] = []
  const waiting: ((picker: FileChooser) => void)[] = []
  page.on('filechooser', (picker) => {
    const handOver = waiting.shift()
    // A test already waiting takes the picker at once; else it is kept for the next ask
    if (handOver === undefined) {
      opened.push(picker)
    } else {
      handOver(picker)
    }
  })
  return async () =>
    opened.shift() ??
    new Promise<FileChooser>((resolve) => {
      waiting.push(resolve)
    })
}
