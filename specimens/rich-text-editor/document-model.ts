/** The id of one thing the toolbar can switch on at the caret. */
export type FormatId =
  'bold' | 'italic' | 'underline' | 'bulleted-list' | 'numbered-list'

/** One format of the toolbar: its words, the editing command that applies it and its shortcut letter. */
export interface Format {
  /** The format's id. */
  readonly id: FormatId
  /** The words of the button, which name it for assistive technology. */
  readonly label: string
  /** The editing command the browser runs for it. */
  readonly command: string
  /** The letter that, with Ctrl or Cmd, applies it; `null` for a format with no shortcut. */
  readonly shortcutLetter: 'b' | 'i' | 'u' | null
  /** Whether the format is a kind of list: a list command moves the text into new blocks, where Chromium loses the caret. */
  readonly isList: boolean
}

/** Which formats are on at the caret: the state of every button, as the page reads it from the browser. */
export type Marks = Readonly<Record<FormatId, boolean>>

/** What a child of the editing region is to the kept document. */
type Block =
  | { readonly kind: 'list'; readonly element: HTMLElement }
  | { readonly kind: 'line'; readonly element: HTMLElement }
  | { readonly kind: 'break' }
  | { readonly kind: 'loose' }

/** The formats of the toolbar, in the order it shows them: three marks of text, then two kinds of list. */
export const FORMATS: readonly Format[] = [
  {
    id: 'bold',
    label: 'Bold',
    command: 'bold',
    shortcutLetter: 'b',
    isList: false,
  },
  {
    id: 'italic',
    label: 'Italic',
    command: 'italic',
    shortcutLetter: 'i',
    isList: false,
  },
  {
    id: 'underline',
    label: 'Underline',
    command: 'underline',
    shortcutLetter: 'u',
    isList: false,
  },
  {
    id: 'bulleted-list',
    label: 'Bulleted list',
    command: 'insertUnorderedList',
    shortcutLetter: null,
    isList: true,
  },
  {
    id: 'numbered-list',
    label: 'Numbered list',
    command: 'insertOrderedList',
    shortcutLetter: null,
    isList: true,
  },
]

/** The marks of a caret in plain text: nothing is on. */
export const NO_MARKS: Marks = {
  bold: false,
  italic: false,
  underline: false,
  'bulleted-list': false,
  'numbered-list': false,
}

/** The block tags that hold a line of text, which the kept document writes as paragraphs. */
const LINE_TAGS = new Set(['P', 'DIV'])

/** The tags of a list, which the kept document keeps. */
const LIST_TAGS = new Set(['UL', 'OL'])

/** The two spaces a list item is indented by in the kept document. */
const ITEM_INDENT = '  '

/** The line break that every engine leaves at the end of a line, so that an empty line keeps its height. */
const TRAILING_BREAK = '<br>'

/**
 * Reads which formats are on, by asking the browser about each one.
 *
 * The editor calls it after every command and every move of the caret, with the browser's `queryCommandState` as the
 * question.
 *
 * @param isOn - Answers whether an editing command is on at the selection.
 * @returns The state of every button of the toolbar.
 *
 * @example
 * ```ts
 * marksFrom((command) => command === 'bold')['bold'] // => true
 * ```
 */
export function marksFrom(isOn: (command: string) => boolean): Marks {
  return {
    ...NO_MARKS,
    ...Object.fromEntries(
      FORMATS.map((format) => [format.id, isOn(format.command)]),
    ),
  }
}

/**
 * Tells whether two readings of the marks are the same, so that a move of the caret that changes nothing draws nothing.
 *
 * @param first - One reading.
 * @param second - The other.
 * @returns Whether every format has the same state in both.
 *
 * @example
 * ```ts
 * sameMarks(NO_MARKS, { ...NO_MARKS, bold: true }) // => false
 * ```
 */
export function sameMarks(first: Marks, second: Marks): boolean {
  return FORMATS.every((format) => first[format.id] === second[format.id])
}

/**
 * Finds the format that a key press is the shortcut of: Ctrl or Cmd with B, I or U, and no other key held. Shift or Alt
 * with the letter is another shortcut that the browser or the system owns.
 *
 * The editing region's key handler asks it on every key down, so that the three engines format alike and Firefox's own
 * Ctrl+U (view source) never wins over the editor's underline.
 *
 * @param press - The key press: its key, and which modifiers are held.
 * @returns The format, or `null` for a press that is not a shortcut of the editor.
 *
 * @example
 * ```ts
 * formatForShortcut({ key: 'b', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })?.label // => 'Bold'
 * ```
 */
export function formatForShortcut(press: {
  readonly key: string
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
}): Format | null {
  // Exactly one of Ctrl and Cmd is the command key of the system the reader is on
  const hasCommandKey = press.ctrlKey !== press.metaKey
  // Shift or Alt makes the press another shortcut, which the browser or the system owns
  if (!hasCommandKey || press.shiftKey || press.altKey) {
    return null
  }
  return (
    FORMATS.find(
      (format) => format.shortcutLetter === press.key.toLowerCase(),
    ) ?? null
  )
}

/**
 * Writes what the live region says after a format was switched: its name and whether it is on or off.
 *
 * @param format - The format that was switched.
 * @param isOn - Whether it is on now.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * sentenceForToggle(FORMATS[0], true) // => 'Bold is on.'
 * ```
 */
export function sentenceForToggle(format: Format, isOn: boolean): string {
  return `${format.label} is ${isOn ? 'on' : 'off'}.`
}

/**
 * Tells whether the editing region holds nothing a reader could see: no text and no list. A list with no item typed yet
 * still draws its bullet, so it counts as content.
 *
 * The editor asks it after every edit, to show or hide the placeholder.
 *
 * @param root - The editing region.
 * @returns Whether the placeholder should show.
 *
 * @example
 * ```ts
 * isDocumentEmpty(document.createElement('div')) // => true
 * ```
 */
export function isDocumentEmpty(root: Element): boolean {
  return (
    (root.textContent ?? '').trim() === '' &&
    root.querySelector('ul, ol') === null
  )
}

/**
 * Escapes the characters that HTML reads as markup, and turns the no-break space that an engine types for a space at
 * the end of a line into the plain space it stands for, so that the three engines keep the same text.
 *
 * @param text - Plain text.
 * @returns The text with `&`, `<` and `>` as entities and no no-break space.
 *
 * @example
 * ```ts
 * escapeText('a < b') // => 'a &lt; b'
 * ```
 */
function escapeText(text: string): string {
  return text
    .replace(/ /gu, ' ')
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
}

/**
 * Tells whether an element makes its text bold: a bold tag, or the same written as style by an engine that formats with
 * CSS.
 *
 * @param element - An inline element of the editing region.
 * @returns Whether its content is bold.
 *
 * @example
 * ```ts
 * isBold(document.createElement('b')) // => true
 * ```
 */
function isBold(element: HTMLElement): boolean {
  return (
    element.tagName === 'B' ||
    element.tagName === 'STRONG' ||
    /font-weight:\s*(?:bold|[6-9]00)/u.test(element.getAttribute('style') ?? '')
  )
}

/**
 * Tells whether an element makes its text italic: an italic tag, or the same written as style.
 *
 * @param element - An inline element of the editing region.
 * @returns Whether its content is italic.
 *
 * @example
 * ```ts
 * isItalic(document.createElement('em')) // => true
 * ```
 */
function isItalic(element: HTMLElement): boolean {
  return (
    element.tagName === 'I' ||
    element.tagName === 'EM' ||
    /font-style:\s*italic/u.test(element.getAttribute('style') ?? '')
  )
}

/**
 * Tells whether an element underlines its text: an underline tag, or the same written as style.
 *
 * @param element - An inline element of the editing region.
 * @returns Whether its content is underlined.
 *
 * @example
 * ```ts
 * isUnderlined(document.createElement('u')) // => true
 * ```
 */
function isUnderlined(element: HTMLElement): boolean {
  return (
    element.tagName === 'U' ||
    /text-decoration[^;]*underline/u.test(element.getAttribute('style') ?? '')
  )
}

/**
 * Names the marks of text that an element carries, as the tags of the kept document.
 *
 * @param element - An inline element of the editing region.
 * @returns The tags that wrap its content, outermost first.
 *
 * @example
 * ```ts
 * markTagsOf(document.createElement('b')) // => ['strong']
 * ```
 */
function markTagsOf(element: HTMLElement): string[] {
  return [
    ...(isBold(element) ? ['strong'] : []),
    ...(isItalic(element) ? ['em'] : []),
    ...(isUnderlined(element) ? ['u'] : []),
  ]
}

/**
 * Takes away the line break that ends a line: every engine leaves one in an empty line and at the end of a line, so that
 * the line keeps its height, and it is no part of what was written.
 *
 * @param markup - The kept markup of one line.
 * @returns The markup without a break at its end.
 *
 * @example
 * ```ts
 * trimTrailingBreak('Hello<br>') // => 'Hello'
 * ```
 */
function trimTrailingBreak(markup: string): string {
  return markup.endsWith(TRAILING_BREAK)
    ? markup.slice(0, -TRAILING_BREAK.length)
    : markup
}

/**
 * Writes the inline content of a node as the kept document holds it: text, line breaks and the three marks, and nothing
 * else. Every other element (a span, a font, a link a paste carried) is unwrapped to its text.
 *
 * @param node - A node of the editing region.
 * @returns The kept markup of the node's content.
 *
 * @example
 * ```ts
 * inlineOf(document.createTextNode('a < b')) // => 'a &lt; b'
 * ```
 */
function inlineOf(node: Node): string {
  // Text is the only thing a reader wrote
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeText(node.textContent ?? '')
  }
  // Anything that is not an element, a comment above all, is nothing
  if (!(node instanceof HTMLElement)) {
    return ''
  }
  // A line break stays; the one that ends a line is dropped by the line that holds it
  if (node.tagName === 'BR') {
    return TRAILING_BREAK
  }
  const inner = Array.from(node.childNodes).map(inlineOf).join('')
  return markTagsOf(node).reduceRight(
    (wrapped, tag) => `<${tag}>${wrapped}</${tag}>`,
    inner,
  )
}

/**
 * Writes the content of a block as one line of the kept document: its inline content without the break that ends it.
 *
 * @param block - A paragraph, a div or a list item.
 * @returns The kept markup of the line.
 *
 * @example
 * ```ts
 * lineOf(document.createElement('p')) // => ''
 * ```
 */
function lineOf(block: Element): string {
  return trimTrailingBreak(Array.from(block.childNodes).map(inlineOf).join(''))
}

/**
 * Writes a list as the kept document holds it: its tag, and one line for each item.
 *
 * @param list - A `ul` or an `ol`.
 * @returns The kept markup of the list.
 *
 * @example
 * ```ts
 * listOf(document.createElement('ul')) // => '<ul>\n</ul>'
 * ```
 */
function listOf(list: Element): string {
  const tag = list.tagName.toLowerCase()
  const items = Array.from(list.children).map(
    (item) => `${ITEM_INDENT}<li>${lineOf(item)}</li>`,
  )
  return [`<${tag}>`, ...items, `</${tag}>`].join('\n')
}

/**
 * Sorts a child of the editing region by what the kept document makes of it.
 *
 * @param node - A child of the editing region.
 * @returns A list or a line (a paragraph or a div) with its element, a line break, or a loose run: text or a mark that
 * stands beside the blocks.
 *
 * @example
 * ```ts
 * blockOf(document.createElement('ul')).kind // => 'list'
 * ```
 */
function blockOf(node: Node): Block {
  // Only an element can be a block
  if (!(node instanceof HTMLElement)) {
    return { kind: 'loose' }
  }
  // A list is a block of its own
  if (LIST_TAGS.has(node.tagName)) {
    return { kind: 'list', element: node }
  }
  // A paragraph or a div is one line of the document
  if (LINE_TAGS.has(node.tagName)) {
    return { kind: 'line', element: node }
  }
  return node.tagName === 'BR' ? { kind: 'break' } : { kind: 'loose' }
}

/**
 * Writes the editing region as the document it keeps: paragraphs and lists with bold, italic and underlined text, one
 * block to a line, whatever markup the engine made. Text typed straight into the region, a line made by a line break
 * and a line in a `div` all become paragraphs, so that the three engines keep the same document.
 *
 * The editor shows it under the region ("What the editor keeps") and calls it after every edit.
 *
 * @param root - The editing region.
 * @returns The kept document as markup, empty for an empty region.
 *
 * @example
 * ```ts
 * keptDocumentOf(region) // => '<p>Hello <strong>world</strong></p>'
 * ```
 */
export function keptDocumentOf(root: Element): string {
  const blocks: string[] = []
  let loose = ''
  // Loose text and marks that stand beside the blocks are gathered into a paragraph of their own
  const flushLoose = (): void => {
    // Nothing gathered is no paragraph
    if (loose !== '') {
      blocks.push(`<p>${loose}</p>`)
      loose = ''
    }
  }
  // Each child of the region is a block of its own or a loose run that joins the paragraph being gathered
  for (const child of Array.from(root.childNodes)) {
    const block = blockOf(child)
    // A loose run joins the one before it, so that text and marks typed straight into the region make one paragraph
    if (block.kind === 'loose') {
      loose += inlineOf(child)
      continue
    }
    flushLoose()
    // A list is written whole
    if (block.kind === 'list') {
      blocks.push(listOf(block.element))
    }
    // A line is written as a paragraph, and an empty line is no line of the document
    if (block.kind === 'line' && lineOf(block.element) !== '') {
      blocks.push(`<p>${lineOf(block.element)}</p>`)
    }
  }
  flushLoose()
  return blocks.join('\n')
}
