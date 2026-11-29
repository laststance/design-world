/** Characters that would end a Markdown link's text early. */
const LINK_TEXT_SPECIALS = /[[\]\\]/gu

/** Characters that would end a link destination written without angle brackets. */
const BARE_DESTINATION_BREAKERS = /[\s()<>]/u

/**
 * Writes a Markdown link whose text and address survive any characters they hold, for the Markdown copies of pages.
 *
 * The entry page's and the index pages' Markdown copies call it for every link they write.
 *
 * @param text - The link's words.
 * @param address - Where it leads: root-relative or absolute.
 * @returns `[text](address)`, with brackets in the text escaped and the address in angle brackets when it holds a
 * space, a parenthesis or an angle bracket.
 *
 * @example
 * ```ts
 * markdownLink('Modal', '/atlas/components/modal') // => '[Modal](/atlas/components/modal)'
 * markdownLink('A [b]', 'https://x.example/a(b)') // => '[A \\[b\\]](<https://x.example/a(b)>)'
 * ```
 */
export function markdownLink(text: string, address: string): string {
  const escapedText = text.replaceAll(LINK_TEXT_SPECIALS, '\\$&')
  // CommonMark takes any destination inside angle brackets
  const destination = BARE_DESTINATION_BREAKERS.test(address)
    ? `<${address.replaceAll('<', '%3C').replaceAll('>', '%3E')}>`
    : address
  return `[${escapedText}](${destination})`
}

/**
 * Writes text as a Markdown block quote, each of its lines quoted, so that a Prompt reads as one block to copy.
 *
 * The entry page's Markdown copy calls it for the entry's Prompt and each variant's.
 *
 * @param text - The text to quote.
 * @returns The text with `> ` before every line.
 *
 * @example
 * ```ts
 * markdownQuote('Open it.\nClose it.') // => '> Open it.\n> Close it.'
 * ```
 */
export function markdownQuote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}
