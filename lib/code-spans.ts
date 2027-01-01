/** A run of a sentence: plain words, or a name that stands in code. */
interface CodeSpan {
  /** The characters of the run, without the backticks that fenced it. */
  readonly text: string
  /** Whether the run was between backticks, which a page draws as code. */
  readonly isCode: boolean
}

/** A run of rendered site prose: plain words with unbroken figures, or a code name with attached punctuation. */
interface ProseRun {
  /** The characters of the run, without surrounding backticks when `isCode` is true. */
  readonly text: string
  /** Whether the run renders as inline `<code>`. */
  readonly isCode: boolean
  /** Punctuation immediately after a code name, kept inside `.code-punct` so it never starts a new line alone. */
  readonly punctuation?: string
  /** A quotation mark right before a code name, kept inside `.code-punct` so that no line ends on it alone. */
  readonly opening?: string
}

/**
 * Hyphenated CSS property, keyword and media-feature names that appear in the site's prose and should stay whole in
 * `<code>` rather than breaking at a hyphen across lines.
 */
export const CSS_HYPHENATED_NAMES: readonly string[] = [
  'align-content',
  'align-items',
  'align-self',
  'animation-composition',
  'animation-delay',
  'animation-duration',
  'animation-timeline',
  'aspect-ratio',
  'backdrop-filter',
  'backface-visibility',
  'background-blend-mode',
  'border-radius',
  'box-shadow',
  'box-sizing',
  'break-after',
  'break-all',
  'break-before',
  'break-inside',
  'break-word',
  'caret-color',
  'clip-path',
  'color-gamut',
  'color-scheme',
  'column-count',
  'column-gap',
  'conic-gradient',
  'ease-in-out',
  'ease-in',
  'ease-out',
  'flex-basis',
  'flex-direction',
  'flex-grow',
  'flex-shrink',
  'flex-wrap',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'forced-colors',
  'grid-template-areas',
  'grid-template-columns',
  'grid-template-rows',
  'grid-template',
  'justify-content',
  'justify-items',
  'justify-self',
  'letter-spacing',
  'line-clamp',
  'line-height',
  'linear-gradient',
  'margin-inline',
  'mask-image',
  'max-height',
  'max-width',
  'min-height',
  'min-width',
  'mix-blend-mode',
  'object-fit',
  'object-position',
  'overflow-wrap',
  'overscroll-behavior',
  'padding-block',
  'padding-inline',
  'padding-top',
  'place-content',
  'place-items',
  'place-self',
  'pointer-events',
  'position-area',
  'prefers-color-scheme',
  'prefers-contrast',
  'prefers-reduced-motion',
  'radial-gradient',
  'row-gap',
  'scroll-margin',
  'scroll-padding',
  'scroll-snap-type',
  'scroll-snap',
  'scrollbar-gutter',
  'space-around',
  'space-between',
  'space-evenly',
  'text-align',
  'text-box-edge',
  'text-box-trim',
  'text-box',
  'text-decoration-style',
  'text-indent',
  'text-overflow',
  'text-transform',
  'text-wrap',
  'touch-action',
  'unicode-bidi',
  'user-scalable',
  'user-select',
  'white-space',
  'will-change',
  'word-break',
  'word-spacing',
  'word-wrap',
  'z-index',
]

/** A name between backticks on one line, the form `lib/writing-rules.ts` calls a code span. */
const CODE_SPAN = /`([^`\n]+)`/gu

/** Box-sizing value keywords kept whole in entry and variant prose without requiring backticks in system summaries. */
const ENTRY_CSS_KEYWORDS: readonly string[] = ['border-box', 'content-box']

/** Longest CSS names first so `ease-in-out` matches ahead of `ease-in` and `text-box-trim` ahead of `text-box`. */
const CSS_ALTERNATION = [...CSS_HYPHENATED_NAMES, ...ENTRY_CSS_KEYWORDS]
  .toSorted((first, second) => second.length - first.length)
  .join('|')

/**
 * Finds either a URL (left plain), an explicit backtick code span, an ARIA attribute (with optional quoted value), a
 * hyphenated CSS function call, or a known hyphenated CSS name in rendered site prose.
 */
const PROSE_CODE_TOKEN = new RegExp(
  [
    String.raw`(?<url>https?:\/\/\S+)`,
    String.raw`\x60(?<backtick>[^\x60\n]+)\x60`,
    String.raw`(?<![\w/.#-])(?<plain>(?:aria-(?!apg(?![\w-]))[a-z-]+(?:="[^"]*")?|[a-z]+(?:-[a-z0-9]+)+\([^)]*\)|(?:${CSS_ALTERNATION})(?![\w-])))`,
  ].join('|'),
  'gu',
)

/** Punctuation that immediately follows an inline code name and must never wrap onto the next line alone: a closing quotation mark too. */
const TRAILING_PUNCTUATION = /^[,.;:)!?"”]+/u

/** A quotation mark that opens right before an inline code name, which must never end a line alone (nsw-dr-1). */
const OPENING_QUOTE = /["“]$/u

/** A number followed by an ordinary space and a unit or ratio tail (`44 px`, `200 ms`, `4.5 to 1`, `100 percent`). */
const SITE_FIGURE_WITH_UNIT =
  /(\d+(?:[.,]\d+)?) (px|em|rem|ms|s|deg|percent|pt|fr|vh|vw|ch|Hz|fps|dp|sp|to 1)(?![\w-])/gu

/** Non-breaking space keeping a number attached to its unit across line breaks. */
const NBSP = '\u00a0'

/**
 * Matches compiled `@astrojs/markdown-satteri` inline code JSX calls immediately followed by a sibling string literal
 * starting with punctuation.
 */
const MDX_JSX_CODE_PUNCT =
  /(?<codeCall>_jsx\(_components\.code,\s*\{\s*children:\s*"(?:\\.|[^"\\])*"\s*\}\)),\s*"(?<punct>[,.;:)!?]+)(?<rest>(?:\\.|[^"\\])*)"/gu

/** Matches static `set:html` inline `<code>` elements followed directly by punctuation (skipping `<pre><code>`). */
const MDX_HTML_CODE_PUNCT =
  /(?<!<pre[^>]*>)<code>(?<inner>[^<]+)<\/code>(?<punct>[,.;:)!?]+)/gu

/**
 * Cuts a sentence that a content file writes in plain text (a source's "Look for" line, an exhibition piece's "Try"
 * sentence) into its plain runs and its names in code, so that a page can draw each name as code. A name with a hyphen
 * (`ease-in-out`, `cubic-bezier()`) written as plain words breaks at its hyphen at the end of a line, and a name in code
 * is one unit that moves to the next line whole ("Type" in `DESIGN.md`).
 *
 * `ExhibitionPiece.astro` calls it for the words of a row; the Markdown copies keep the backticks as they are, which
 * Markdown reads as code.
 *
 * @param sentence - The sentence as the content file writes it, with a name in code between backticks.
 * @returns The runs of the sentence in order, none empty; a sentence with no backtick is one plain run, an empty one has none.
 *
 * @example
 * ```ts
 * codeSpansOf('Choose `ease-in` first')
 * // => [{ text: 'Choose ', isCode: false }, { text: 'ease-in', isCode: true }, { text: ' first', isCode: false }]
 * ```
 */
export function codeSpansOf(sentence: string): readonly CodeSpan[] {
  const spans: CodeSpan[] = []
  let plainFrom = 0
  // Each name in code, with the plain words before it
  for (const found of sentence.matchAll(CODE_SPAN)) {
    const plain = sentence.slice(plainFrom, found.index)
    // Words stand before the name only where there are some
    if (plain !== '') {
      spans.push({ text: plain, isCode: false })
    }
    spans.push({ text: found[1] ?? '', isCode: true })
    plainFrom = found.index + found[0].length
  }
  const rest = sentence.slice(plainFrom)
  // The words after the last name
  if (rest !== '') {
    spans.push({ text: rest, isCode: false })
  }
  return spans
}

/**
 * Joins figures to their units with no-break spaces in rendered site prose (`44 by 44 px` -> `44 by 44\u00a0px`,
 * `4.5 to 1` -> `4.5\u00a0to\u00a01`) without altering the underlying content files read by search.
 *
 * {@link proseRunsOf} calls it on every plain-text run of entry, variant and decision prose.
 *
 * @param text - A plain-text segment of site prose.
 * @returns The text with no-break spaces binding every number to its unit.
 *
 * @example
 * ```ts
 * holdSiteFigures('a target of 44 by 44 px and 4.5 to 1 contrast')
 * // => 'a target of 44 by 44\u00a0px and 4.5\u00a0to\u00a01 contrast'
 * ```
 */
export function holdSiteFigures(text: string): string {
  return text.replaceAll(
    SITE_FIGURE_WITH_UNIT,
    (_match, value: string, unit: string) =>
      `${value}${NBSP}${unit.replaceAll(' ', NBSP)}`,
  )
}

/**
 * Splits a sentence of entry, variant or decision prose into plain runs (with unbroken figure+unit spaces) and inline
 * code runs (from backticks, ARIA attributes, CSS functions and known hyphenated CSS names), keeping any immediately
 * following punctuation, and a quotation mark right before, attached to its code run so that neither stands on a line
 * of its own (a quoted heading that is a name: "the heading "`offset-path`"", nsw-dr-1).
 *
 * `ProseRuns.astro` and `SidePanel.tsx` call it at render time so entry and variant source files stay untouched for
 * search indexing.
 *
 * @param sentence - A prose sentence from an entry, variant or decision.
 * @returns Ordered runs ready to render as text, `<code>`, or `<span class="code-punct"><code>…</code>,</span>`.
 *
 * @example
 * ```ts
 * proseRunsOf('Set justify-content, with a 44 px target.')
 * // => [
 * //   { text: 'Set ', isCode: false },
 * //   { text: 'justify-content', isCode: true, punctuation: ',' },
 * //   { text: ' with a 44\u00a0px target.', isCode: false },
 * // ]
 * ```
 */
export function proseRunsOf(sentence: string): readonly ProseRun[] {
  const runs: ProseRun[] = []
  let cursor = 0
  // Walk each explicit backtick span or recognised CSS/ARIA code token; a URL stays inside the plain text
  for (const found of sentence.matchAll(PROSE_CODE_TOKEN)) {
    const codeText = found.groups?.backtick ?? found.groups?.plain
    // A URL, or an unexpected empty capture, is no name in code
    if (found.groups?.url !== undefined || codeText === undefined) {
      continue
    }
    const step = codeRunAt(sentence, cursor, found.index, codeText, found[0])
    runs.push(...step.runs)
    cursor = step.cursor
  }
  const rest = sentence.slice(cursor)
  // Emit any trailing plain prose after the last code token
  if (rest !== '') {
    runs.push({ text: holdSiteFigures(rest), isCode: false })
  }
  return runs
}

/**
 * Makes the runs of one name in code of a sentence: the plain words before it, and the code run with the quotation mark
 * right before it and the punctuation right after it, which `.code-punct` keeps on its line ({@link proseRunsOf}).
 *
 * @param sentence - The whole sentence.
 * @param cursor - Where the words before the name start.
 * @param tokenStart - Where the name, with its backticks, starts.
 * @param codeText - The name, without its backticks.
 * @param token - The name as the sentence writes it, with its backticks.
 * @returns The runs, and where the sentence goes on after them.
 */
function codeRunAt(
  sentence: string,
  cursor: number,
  tokenStart: number,
  codeText: string,
  token: string,
): { readonly runs: readonly ProseRun[]; readonly cursor: number } {
  const tokenEnd = tokenStart + token.length
  const before = sentence.slice(cursor, tokenStart)
  const opening = OPENING_QUOTE.exec(before)?.[0]
  const words = before.slice(0, before.length - (opening?.length ?? 0))
  const punctuation = TRAILING_PUNCTUATION.exec(sentence.slice(tokenEnd))?.[0]
  const code: ProseRun = {
    text: codeText,
    isCode: true,
    ...(punctuation === undefined ? {} : { punctuation }),
    ...(opening === undefined ? {} : { opening }),
  }
  return {
    // Plain words stand before the name only where there are some, their figures held to their units
    runs:
      words === ''
        ? [code]
        : [{ text: holdSiteFigures(words), isCode: false }, code],
    cursor: tokenEnd + (punctuation?.length ?? 0),
  }
}

/**
 * A word joined by hyphens, with the colon or the at sign of a CSS name right before it (`prefers-reduced-motion`,
 * `:focus-visible`): the word that the tests of a line read whole.
 */
export const WORD_JOINED_BY_HYPHENS = /(?::{1,2}|@)?[a-z0-9]+(?:-[a-z0-9]+)+/iu

/**
 * The run of characters between two spaces that holds a word joined by hyphens, with every mark that touches it (the
 * colon of `:focus-visible`, the `=` of `width=device-width`, the full stop or the comma after it): what a definition
 * keeps whole on its line, as one box. Blume's lede splits an entry's definition by the same pattern, which
 * `scripts/patches/blume-patch.test.ts` holds to this one.
 */
export const WHOLE_WORD = /\S*[a-z0-9]+(?:-[a-z0-9]+)+\S*/iu

/** {@link WHOLE_WORD} in a group of its own, so that a split keeps each such run as a part. */
const WHOLE_WORD_KEPT = new RegExp(`(${WHOLE_WORD.source})`, WHOLE_WORD.flags)

/** A run of a definition: words, or one run of {@link WHOLE_WORD} that a line keeps whole. */
interface WholeWordRun {
  readonly text: string
  readonly isWhole: boolean
}

/**
 * Cuts a definition into its words and its runs that hold a word joined by hyphens with the marks that touch it
 * ({@link WHOLE_WORD}), so that a list of entries can keep each of the second whole on its line: a phone broke "prefers-"
 * over "reduced-motion" on `/atlas/motion` at 342px (#1106). The runs join to the definition, so the text of the page is
 * unchanged.
 *
 * `LinkRows.astro` calls it for each row's note and `ExhibitionPage.astro` for the definition of each entry an exhibition
 * touches; each draws a whole run in `<span class="whole-word">`, which its style keeps on one line. Blume's lede does the
 * same for the definition under an entry's title (#1103).
 *
 * @param definition - A definition, as the catalog gives it.
 * @returns The runs in order: words, and each run that holds a word joined by hyphens alone.
 *
 * @example
 * ```ts
 * wholeWordRunsOf('The tag sets width=device-width, as a phone needs.')
 * // => [{ text: 'The tag sets ', isWhole: false }, { text: 'width=device-width,', isWhole: true },
 * //     { text: ' as a phone needs.', isWhole: false }]
 * ```
 */
export function wholeWordRunsOf(definition: string): readonly WholeWordRun[] {
  return (
    definition
      .split(WHOLE_WORD_KEPT)
      // A split by a group gives the words at the even places and the runs it keeps at the odd ones
      .map((text, index) => ({ text, isWhole: index % 2 === 1 }))
      // A run of no words (a definition that starts or ends with a whole word) draws nothing
      .filter((run) => run.text !== '')
  )
}

/** A piece of a source's title, and whether a line may break right before it: `<wbr>` in {@link EntrySources}. */
interface NamePiece {
  readonly text: string
  readonly mayBreakBefore: boolean
}

/** A title that is one name of code: no space, and a bracket, a colon, a dot or a comma in it. */
const ONE_NAME_OF_CODE = /^(?=\S*[([{:.,])\S+$/u

/**
 * The place after the marks of a name of code that follow a letter, a digit or a closing bracket and come before a
 * letter or a digit: where the name may break. A leading mark (`:picture-in-picture`, `::backdrop`) holds to the word
 * after it.
 */
const AFTER_A_MARK = /(?<=[\p{L}\p{N})\]}][([{:.,]+)(?=[\p{L}\p{N}])/u

/**
 * Cuts a source's title that is one long name of code (`ornament(visibility:attachmentAnchor:contentAlignment:ornament:)`,
 * `Element.scrollIntoView()`) after each of its marks, so that a page can offer a break there: a name wider than its
 * line breaks after a colon, a bracket or a dot, and never inside a word ("conte" over "ntAlignment" at 390px, #1089). A
 * title of words, or a word with no mark of code, is one piece. The pieces join to the title, so a copy of it is the name.
 *
 * `EntrySources.astro` calls it for the title of each row of Read and See, and puts a `<wbr>` before each piece that
 * says a line may break there.
 *
 * @param title - A source's title, as the content file writes it.
 * @returns The pieces in order, each ending in its mark, and whether a line may break right before it (every piece but
 * the first); the title alone when it is no name of code.
 *
 * @example
 * ```ts
 * namePiecesOf('Element.scrollIntoView()')
 * // => [{ text: 'Element.', mayBreakBefore: false }, { text: 'scrollIntoView()', mayBreakBefore: true }]
 * namePiecesOf('Hanging punctuation') // => [{ text: 'Hanging punctuation', mayBreakBefore: false }]
 * ```
 */
export function namePiecesOf(title: string): readonly NamePiece[] {
  const pieces = ONE_NAME_OF_CODE.test(title)
    ? title.split(AFTER_A_MARK)
    : [title]
  // A line may break before every piece but the first, right after a mark of the name
  return pieces.map((text, index) => ({ text, mayBreakBefore: index > 0 }))
}

/**
 * Wraps compiled MDX inline `<code>` elements together with any immediately following punctuation inside
 * `<span class="code-punct">` so `display: inline-block` code spans on `/agents`, `/changelog` and other MDX pages
 * never part from `,`, `.`, `:`, `;`, `)`, `!` or `?` at line wraps.
 *
 * The Vite transform plugin `design-world-mdx-code-punctuation` in `blume.config.ts` calls it on compiled `.mdx`
 * modules right after `@mdx-js/rolldown`.
 *
 * @param compiled - The JS source produced by `@astrojs/markdown-satteri` for an `.mdx` file.
 * @returns The transformed JS source, or the original string when no inline code precedes punctuation.
 *
 * @example
 * ```ts
 * bindCodePunctuationInMdx('_jsx(_components.code, { children: "/agents" }), ", then"')
 * // => '_jsxs("span", { class: "code-punct", children: [_jsx(_components.code, { children: "/agents" }), ","] }), " then"'
 * ```
 */
export function bindCodePunctuationInMdx(compiled: string): string {
  // Fast exit when the compiled module contains no inline code nodes at all
  if (!compiled.includes('_components.code') && !compiled.includes('</code>')) {
    return compiled
  }
  let transformed = compiled.replaceAll(
    MDX_JSX_CODE_PUNCT,
    (_match, codeCall: string, punct: string, rest: string) => {
      const wrapped = `_jsxs("span", { class: "code-punct", children: [${codeCall}, ${JSON.stringify(punct)}] })`
      return rest === '' ? wrapped : `${wrapped}, "${rest}"`
    },
  )
  // Also handle Astro's static `set:html` MDX output when optimize mode is enabled
  if (transformed.includes('</code>')) {
    transformed = transformed.replaceAll(
      MDX_HTML_CODE_PUNCT,
      '<span class="code-punct"><code>$<inner></code>$<punct></span>',
    )
  }
  // Ensure `_jsxs` is imported if the rewrite introduced `_jsxs(` into a module that only imported `_jsx`
  if (
    transformed !== compiled &&
    transformed.includes('_jsxs(') &&
    !transformed.includes('jsxs as _jsxs')
  ) {
    transformed = transformed.replace(
      'jsx as _jsx',
      'jsx as _jsx, jsxs as _jsxs',
    )
  }
  return transformed
}
