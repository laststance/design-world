import type { Page } from '@playwright/test'

/**
 * The elements whose text is written as it is: code, a preformatted block, a key a reader presses and a sample of
 * output. A mark of quotation inside one is part of what it shows (`DESIGN.md`, "The site's words"), as `DW3102` leaves
 * code in a fence or between backticks as written.
 */
const CODE_ELEMENTS = 'code, pre, kbd, samp'

/**
 * Where a specimen's own text stands on a built page, which a specimen about quotation marks fills with the curly
 * ones on purpose:
 *
 * - `body.specimen-body` is the body of a specimen's page (`/specimens/<id>`, `SpecimenDocument.astro`): a bare
 *   document that runs the specimen alone, with nothing of the site's own words in its body.
 * - `[data-piece]` is the running piece of an exhibition (`ExhibitionPieceHost.tsx`), a specimen that runs in the
 *   article itself. The caption and the sentence around it are the site's words and stay under the rule.
 *
 * An entry's stage holds a specimen in neither: it shows the variant's still (an `img` whose `alt` is the site's
 * sentence) and frames the specimen's page in a document of its own, which a page's text does not include. The stage's
 * accessibility tree, which records the specimen's text, is a prop of the stage's island and no text a reader sees.
 */
const SPECIMEN_REGIONS = 'body.specimen-body, [data-piece]'

/**
 * What no text of a page is: the code of its scripts and styles, and what a browser keeps from the page until it is
 * asked for.
 */
const NOT_TEXT_ELEMENTS = 'script, style, template'

/** The attributes whose words a reader sees or hears: a tooltip, a name for assistive technology, a picture's text. */
const WORDS_ATTRIBUTES = ['title', 'aria-label', 'alt', 'placeholder']

/** How many characters of the words around a mark a finding quotes, on each side of it. */
const CONTEXT_CHARACTERS = 12

/** The four curly marks of quotation: U+2018, U+2019, U+201C and U+201D. */
const CURLY_MARK = /[‘’“”]/gu

/** One text of a page that holds words, with what it is: an attribute's name, or a line's number. */
interface Words {
  readonly kind: string
  readonly text: string
}

/**
 * Lists the curly marks of a text, each with the words around it.
 *
 * @param kind - What the text is, or where it stands: the first part of a finding.
 * @param text - The words to read; its runs of white space count as one space.
 * @returns One line for each curly mark (`text: "The reader’s page"`).
 */
function marksIn(kind: string, text: string): string[] {
  const words = text.replaceAll(/\s+/gu, ' ')
  return [...words.matchAll(CURLY_MARK)].map((mark) => {
    const first = Math.max(0, mark.index - CONTEXT_CHARACTERS)
    return `${kind}: "${words.slice(first, mark.index + CONTEXT_CHARACTERS + 1)}"`
  })
}

/**
 * Reads the text nodes of the page, in the browser: each one that stands outside the places that keep their text as it
 * is. The page's `<title>` is one of them.
 *
 * @param leftOut - The selector of the places that are left out.
 * @returns The text of each node, in the order of the page.
 */
function textsOutside(leftOut: string): string[] {
  const nodes = document.createTreeWalker(
    document.documentElement,
    NodeFilter.SHOW_TEXT,
  )
  const texts: string[] = []
  // Each text node, in the order of the page
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    // A text of code, of a specimen or of a script is not the site's words
    if (!node.parentElement?.closest(leftOut)) {
      texts.push(String(node.nodeValue))
    }
  }
  return texts
}

/**
 * Reads the attributes that carry words, in the browser: those of each element that stands outside the places that
 * keep their text as it is.
 *
 * @param options - The selector of the places that are left out, and the names of the attributes.
 * @returns Each attribute's value with its name, for each element that has the attribute.
 */
function attributesOutside(options: {
  readonly leftOut: string
  readonly names: readonly string[]
}): { kind: string; text: string }[] {
  return [...document.querySelectorAll('*')]
    .filter((element) => !element.closest(options.leftOut))
    .flatMap((element) =>
      options.names
        .filter((name) => element.hasAttribute(name))
        .map((name) => ({
          kind: `attribute ${name}`,
          text: String(element.getAttribute(name)),
        })),
    )
}

/**
 * Reads the `content` of the page's `<meta>` elements, in the browser: its description and the words of a social card,
 * which whoever shares the page reads.
 *
 * @returns The content of each `<meta>` element, in the order of the page.
 */
function metaContents(): string[] {
  return [...document.querySelectorAll('meta')].map(
    (element) => element.content,
  )
}

/**
 * Lists the curly marks of quotation (`‘ ’ “ ”`) in what a reader of the page sees and hears, so that the straight marks
 * of `DESIGN.md` ("The site's words") are held on the rendered page and not in its sources only: a Markdown renderer
 * that curls what its author wrote (smart punctuation) leaves every source straight and the page curly.
 *
 * It reads the text of the page and of its `<title>`, the attributes that carry words (`title`, `aria-label`, `alt`,
 * `placeholder`) and the `content` of its `<meta>` elements. It leaves out {@link CODE_ELEMENTS}, {@link SPECIMEN_REGIONS}
 * and the code and templates a page holds ({@link NOT_TEXT_ELEMENTS}), and nothing else.
 *
 * The rule of every page calls it for each page of the build, and the proof tests call it on pages built wrong.
 *
 * @param page - The page, loaded and whole: a text that an island writes once it hydrates is read after that.
 * @returns One line for each curly mark, as its kind and the words around it (`text: "The reader’s page"`): the page's
 * text first, then its attributes, then its `<meta>` elements, each in the order of the page; none when the page holds
 * only straight marks.
 *
 * @example
 * ```ts
 * await page.setContent('<p>The reader’s page</p>')
 * await curlyMarksOn(page) // => ['text: "The reader’s page"']
 * ```
 */
export async function curlyMarksOn(page: Page): Promise<string[]> {
  const leftOut = `${CODE_ELEMENTS}, ${SPECIMEN_REGIONS}, ${NOT_TEXT_ELEMENTS}`
  const texts = await page.evaluate(textsOutside, leftOut)
  const attributes = await page.evaluate(attributesOutside, {
    leftOut,
    names: WORDS_ATTRIBUTES,
  })
  const metas = await page.evaluate(metaContents)
  return [
    ...texts.flatMap((text) => marksIn('text', text)),
    ...attributes.flatMap(({ kind, text }) => marksIn(kind, text)),
    ...metas.flatMap((text) => marksIn('meta', text)),
  ]
}

/** A fence of a code block in Markdown: three backticks or tildes or more, after at most three spaces. */
const CODE_FENCE = /^ {0,3}(?<run>`{3,}|~{3,})/u

/** A code span in Markdown: a run of backticks to the next run of as many. */
const CODE_SPAN = /(`+)[\s\S]*?\1/gu

/**
 * Says which block of code is open after a fence.
 *
 * @param openFence - The run of characters of the fence that opened the block the line is in, or none.
 * @param run - The run of characters of the fence on the line.
 * @returns The fence of the block that is open after the line: the line's own when no block was open, none when it
 * closes the block (the same character, as long or longer), and the block's own fence otherwise.
 */
function fenceAfter(
  openFence: string | undefined,
  run: string,
): string | undefined {
  // With no block open, the fence opens one
  if (openFence === undefined) {
    return run
  }
  // In a block, a fence of the same character, as long or longer, closes it, and any other is a line of the code
  if (run[0] === openFence[0] && run.length >= openFence.length) {
    return undefined
  }
  return openFence
}

/**
 * Lists the lines of a Markdown copy that are text: not a fence, not inside a block of code, and less their code spans.
 *
 * @param markdown - The copy's text.
 * @returns Each such line's number (from 1) and its words.
 */
function linesOutsideCode(markdown: string): Words[] {
  const lines: Words[] = []
  // The fence that is open (its run of characters), or none
  let openFence: string | undefined
  // Each line of the copy, with its number
  for (const [index, line] of markdown.split('\n').entries()) {
    const run = CODE_FENCE.exec(line)?.groups?.run
    // A line that is a fence opens or closes a block of code, and is no text; a line outside a block is text
    if (run !== undefined) {
      openFence = fenceAfter(openFence, run)
    } else if (openFence === undefined) {
      lines.push({
        kind: String(index + 1),
        text: line.replaceAll(CODE_SPAN, ''),
      })
    }
  }
  return lines
}

/**
 * Lists the curly marks of quotation in a page's Markdown copy, outside its code fences and its code spans: the copy
 * is the page written for an agent, and holds the same straight marks as the page.
 *
 * The rule of the Markdown copies calls it for each copy of the build, and its proof test calls it on a text built
 * wrong.
 *
 * @param markdown - The copy's text.
 * @returns One line for each curly mark, as its line number and the words around it (`3: "The reader’s page."`); none
 * when the copy holds only straight marks outside code.
 *
 * @example
 * ```ts
 * curlyMarksOutsideCode('# Title\n\nThe reader’s page.') // => ['3: "The reader’s page."']
 * ```
 */
export function curlyMarksOutsideCode(markdown: string): string[] {
  return linesOutsideCode(markdown).flatMap(({ kind, text }) =>
    marksIn(kind, text),
  )
}
