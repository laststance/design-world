import { countWords } from '../../../lib/count-words.ts'

/** How a copy ended: the text is on the clipboard, or the browser refused to put it there. */
export type CopyOutcome = 'copied' | 'refused'

/**
 * Writes what the copy control puts on the clipboard: the Prompt, a blank line, `Checks:` and one `- ` line per
 * check, as plain text an agent reads without any markup. Without checks it is the Prompt alone.
 *
 * The entry page's view calls it for each variant on the stage and for the entry itself.
 *
 * @param prompt - The Prompt.
 * @param checks - The entry's checks, which hold for every variant.
 * @returns The text to copy.
 *
 * @example
 * ```ts
 * promptCopyText('Open the details in a drawer.', ['Escape closes the drawer.'])
 * // => 'Open the details in a drawer.\n\nChecks:\n- Escape closes the drawer.'
 * ```
 */
export function promptCopyText(
  prompt: string,
  checks: readonly string[],
): string {
  // A Prompt with no checks is copied alone, without an empty "Checks:" heading
  if (checks.length === 0) {
    return prompt
  }
  return [prompt, '', 'Checks:', ...checks.map((check) => `- ${check}`)].join(
    '\n',
  )
}

/**
 * Writes the copy control's label, which says what it copies: the Prompt of the variant on the stage (or of the entry,
 * when no variant is shown) and how many checks come with it.
 *
 * The entry page's view calls it for each variant on the stage and for the entry itself.
 *
 * @param variantTitle - The title of the variant on the stage, or `null` when the entry shows no variant.
 * @param checkCount - How many checks the entry has.
 * @returns The label.
 *
 * @example
 * ```ts
 * promptCopyLabel('Overlay', 4) // => 'Copy prompt for Overlay + 4 checks'
 * promptCopyLabel(null, 1) // => 'Copy prompt + 1 check'
 * ```
 */
export function promptCopyLabel(
  variantTitle: string | null,
  checkCount: number,
): string {
  const checks = countWords(checkCount, 'check', 'checks')
  // An entry without a shown variant copies its own Prompt
  return variantTitle === null
    ? `Copy prompt + ${checks}`
    : `Copy prompt for ${variantTitle} + ${checks}`
}

/**
 * Puts text on the clipboard and reports whether the browser let it, so that the control can show "Copied" or hand
 * the text to the reader to copy by hand.
 *
 * The copy controls call it when they are pressed, with `navigator.clipboard`.
 *
 * @param text - The text to copy.
 * @param clipboard - The browser's clipboard, or `undefined` where the page has none (an insecure address).
 * @returns `copied` when the text is on the clipboard, `refused` when the browser has no clipboard for the page or
 * refused to write to it.
 *
 * @example
 * ```ts
 * await copyToClipboard('Open the details in a drawer.', navigator.clipboard) // => 'copied'
 * ```
 */
export async function copyToClipboard(
  text: string,
  clipboard: Pick<Clipboard, 'writeText'> | undefined,
): Promise<CopyOutcome> {
  // A page served without a secure context has no clipboard at all
  if (clipboard === undefined) {
    return 'refused'
  }
  return clipboard.writeText(text).then(
    (): CopyOutcome => 'copied',
    (): CopyOutcome => 'refused',
  )
}
