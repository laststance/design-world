/** Writes a text to the clipboard, or rejects when the clipboard refuses. */
export type ClipboardWriter = (text: string) => Promise<void>

/** What {@link createClipboardWriter} needs of the browser's clipboard: the one method it calls. */
interface ClipboardLike {
  /** The asynchronous Clipboard API's write, which rejects when permission is denied or the context is insecure. */
  readonly writeText: (text: string) => Promise<void>
}

/**
 * Makes the function a copy button calls to write to the clipboard.
 *
 * The specimen can pretend that the browser blocks the clipboard, so that a reader can see the failed state without
 * changing a permission; a pretended block rejects the way a real denial does (`NotAllowedError`). A browser with no
 * clipboard at all (an insecure context) rejects too.
 *
 * The specimen's page calls it again each time the "blocked" switch changes.
 *
 * @param options - `isBlocked`: whether to pretend the clipboard refuses; `clipboard`: the browser's clipboard, or
 * `undefined` where there is none.
 * @returns The writer.
 *
 * @example
 * ```ts
 * const write = createClipboardWriter({ isBlocked: false, clipboard: navigator.clipboard })
 * await write('garden-cli grow') // the clipboard now holds the command
 * ```
 */
export function createClipboardWriter(options: {
  readonly isBlocked: boolean
  readonly clipboard: ClipboardLike | undefined
}): ClipboardWriter {
  return async (text): Promise<void> => {
    // A pretended block refuses as a denied permission does
    if (options.isBlocked) {
      throw new DOMException('The clipboard is blocked.', 'NotAllowedError')
    }
    // No clipboard object: the page is not a secure context
    if (options.clipboard === undefined) {
      throw new DOMException('There is no clipboard.', 'NotSupportedError')
    }
    await options.clipboard.writeText(text)
  }
}

/**
 * Waits a number of milliseconds.
 *
 * @param milliseconds - How long.
 * @returns A promise that settles after that time.
 */
async function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

/**
 * Writes a text to the clipboard and holds the answer back until a minimum time has passed, so that the copying state
 * is seen for a beat instead of flashing when the clipboard answers at once.
 *
 * The copy button's hook calls it on each press.
 *
 * @param write - The writer of the clipboard.
 * @param text - What to copy.
 * @param minimumMs - The least time to take.
 * @returns `true` when the clipboard took the text, `false` when it refused. It never rejects.
 *
 * @example
 * ```ts
 * const didCopy = await copyWithMinimumTime(write, 'garden-cli grow', 400)
 * ```
 */
export async function copyWithMinimumTime(
  write: ClipboardWriter,
  text: string,
  minimumMs: number,
): Promise<boolean> {
  const [result] = await Promise.allSettled([
    // A writer that throws before it returns a promise is a refusal as well
    Promise.resolve().then(async () => write(text)),
    wait(minimumMs),
  ])
  return result.status === 'fulfilled'
}

/**
 * Selects the text of an element, so that the person can copy it by hand when the clipboard refused: the contents of a
 * field, or every character of a code element.
 *
 * The page calls it when a copy button reaches the failed phase.
 *
 * @param target - The field or the element that holds the text.
 *
 * @example
 * ```ts
 * selectText(codeElement)
 * window.getSelection()?.toString() // => 'garden-cli grow'
 * ```
 */
export function selectText(target: HTMLElement): void {
  // A field keeps its own selection
  if (target instanceof HTMLInputElement) {
    target.select()
    return
  }
  const selection = window.getSelection()
  // A window that cannot select has nothing to do
  if (selection === null) {
    return
  }
  const range = document.createRange()
  range.selectNodeContents(target)
  selection.removeAllRanges()
  selection.addRange(range)
}
