import { Window } from 'happy-dom'
import ts from 'typescript'
import { z } from 'zod'

import { projectFiles } from '../tests/guards/code/git-files.ts'

/**
 * What a reader sees or hears of a specimen or of a variant, read from the files: the text of an `.html` specimen, the
 * strings and the text between tags of a `.ts` or `.tsx` one with its data files and `specimens/shared/`, the
 * `aria-label`, `alt`, `title` and `placeholder` of both, the words that a style sheet paints with `content`, and the
 * words of the variants' files. A code comment, the CSS of a style sheet and the list of class names of a JSX element
 * are no words a reader sees, so they are left out.
 *
 * The one reader of the words of a specimen: `real-names.test.ts` looks in them for the names of real products,
 * `specimen-spelling.test.ts` for American spellings (`DW3103` judges the pages and the variants' files, and a specimen
 * is neither), and `count-nouns-scan.ts` for a count that keeps a plural noun at one ({@link valuesBeforeWords}). A new
 * rule about a specimen's words reads them through this file, and never makes a second reader.
 */

/** The attributes whose value a reader sees or hears: a name, a label, a description or a hint. */
const SHOWN_ATTRIBUTES = new Set([
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
  'aria-placeholder',
  'alt',
  'title',
  'placeholder',
  'value',
  'label',
])

/** The elements whose text is code, which a reader never sees as words. */
const CODE_ELEMENTS = new Set(['style', 'script'])

/** Reads markup as a browser does, and runs none of it. */
const PARSING_WINDOW = new Window()

/** A string of a rule's `content` property, which a style sheet paints as text. */
const CSS_CONTENT = /content\s*:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/gu

/** A reference to an attribute in a style sheet (`attr(data-state)`), whose value a rule paints as text. */
const CSS_ATTR = /attr\(\s*([\w-]+)\s*\)/gu

/** A comment of a style sheet, which a template string of a module may hold. */
const CSS_COMMENT = /\/\*[\s\S]*?\*\//gu

/** How a read is narrowed: to the prose a reader reads as words, with no code. */
interface ShownOptions {
  /**
   * Leave out what is code or data and no sentence: the text of `code`, `kbd`, `samp`, `pre` and `var`, the `value` of
   * an input, and a string of a module that is no sentence (a list of class names, a CSS rule, a name of the code).
   */
  readonly isProse: boolean
  /**
   * Keep every non-code string and template piece in a module, even when it is too short to read as a full sentence
   * (such as `` `"${phrase}"` ``), while still skipping code elements, imports, class lists and non-shown JSX attributes.
   */
  readonly includeModuleFragments?: boolean
}

/** The elements whose text is code a reader sees, set in a face of its own: a name, a value or a line of code. */
const CODE_LIKE_ELEMENTS = new Set(['code', 'kbd', 'samp', 'pre', 'var'])

/** The attributes whose value a machine reads and a reader never sees as words: what a non-text control sends. */
const DATA_ATTRIBUTES = new Set(['value', 'defaultValue'])

/** Input types whose `value` is data sent to a machine rather than text a reader sees in the control. */
const NON_TEXT_INPUT_TYPES = new Set([
  'radio',
  'checkbox',
  'hidden',
  'range',
  'number',
  'color',
  'date',
  'time',
  'month',
  'week',
  'file',
  'image',
])

/** Object property names in specimen data whose string value is shown to a reader, even as one word or in lower case. */
const PROSE_PROPERTIES = new Set([
  'label',
  'title',
  'heading',
  'caption',
  'description',
  'message',
  'placeholder',
  'summary',
  'hint',
  'note',
  'badge',
  'text',
])

/** A CSS position value made of alignment keywords alone (`left center`, `left center, right center`), which is no prose. */
const CSS_POSITION_WORDS =
  /^(?:left|right|top|bottom|center),?(?:\s+(?:left|right|top|bottom|center),?)+$/u

/**
 * Tells whether an HTML element's `value` attribute is text a reader sees (a text-like `<input>`) rather than data a
 * control sends (`radio`, `checkbox`, `<option>`, etc.).
 *
 * @param element - The HTML element holding the attribute.
 * @returns Whether its `value` is shown prose.
 */
function isShownMarkupValue(element: {
  localName: string
  getAttribute(name: string): string | null
}): boolean {
  // Only an input shows its value directly as text
  if (element.localName !== 'input') {
    return false
  }
  const type = (element.getAttribute('type') ?? 'text').toLowerCase()
  return !NON_TEXT_INPUT_TYPES.has(type)
}

/**
 * Tells whether a JSX attribute is a `value` or `defaultValue` on a text-like `<input>` element.
 *
 * @param attribute - The JSX attribute node.
 * @returns Whether its string literal is shown prose.
 */
function isShownJsxInputValue(attribute: ts.JsxAttribute): boolean {
  const element = attribute.parent.parent
  // Only an <input> element shows its value directly as text
  if (
    !ts.isJsxOpeningLikeElement(element) ||
    element.tagName.getText() !== 'input'
  ) {
    return false
  }
  const typeAttr = element.attributes.properties.find(
    (prop): prop is ts.JsxAttribute =>
      ts.isJsxAttribute(prop) && prop.name.getText() === 'type',
  )
  const typeValue =
    typeAttr?.initializer !== undefined &&
    ts.isStringLiteral(typeAttr.initializer)
      ? typeAttr.initializer.text.toLowerCase()
      : 'text'
  return !NON_TEXT_INPUT_TYPES.has(typeValue)
}

/**
 * Lists what a reader sees or hears of a fragment of markup: its text (not the text of a `<style>` or a `<script>`),
 * the attributes of {@link SHOWN_ATTRIBUTES}, the strings that its style sheet paints with `content`, and the
 * attributes that a rule reads with `attr()`.
 *
 * @param markup - The text of a static specimen (`.html`).
 * @param options - How the read is narrowed.
 * @returns The shown strings, in the order of the document: the painted ones first.
 *
 * @example
 * ```ts
 * shownInMarkup('<button aria-label="Get it">Go</button>') // => ['Get it', 'Go']
 * ```
 */
function shownInMarkup(markup: string, options: ShownOptions): string[] {
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const css = [...document.querySelectorAll('style')]
    .map((style) => style.textContent)
    .join('\n')
  const paintedAttributes = new Set(
    [...css.matchAll(CSS_ATTR)].map((match) => match[1] ?? ''),
  )
  const painted = [...css.matchAll(CSS_CONTENT)].map((match) =>
    (match[1] ?? '').slice(1, -1),
  )
  // The value of each attribute that a reader sees or hears, or that a rule paints
  const attributes = [...document.querySelectorAll('*')]
    .filter((element) => !CODE_ELEMENTS.has(element.localName))
    .flatMap((element) =>
      [...element.attributes]
        .filter((attribute) => {
          // A rule that paints the attribute with `attr()` shows its value to the reader
          if (paintedAttributes.has(attribute.name)) {
            return true
          }
          // Otherwise only shown attributes are read
          if (!SHOWN_ATTRIBUTES.has(attribute.name)) {
            return false
          }
          // The prose read keeps `value` on text inputs and leaves out what other controls send
          return (
            !options.isProse ||
            !DATA_ATTRIBUTES.has(attribute.name) ||
            isShownMarkupValue(element)
          )
        })
        .map((attribute) => attribute.value ?? ''),
    )
  // The text of the document, but not what a style sheet or a script holds
  const texts: string[] = []
  const walker = document.createTreeWalker(
    document.documentElement,
    PARSING_WINDOW.NodeFilter.SHOW_TEXT,
  )
  // Each run of text, one after the other
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    // A run inside a style sheet or a script is code
    if (!CODE_ELEMENTS.has(node.parentElement?.localName ?? '')) {
      // The prose read also leaves out a run inside a piece of code a reader sees
      const isInCode =
        options.isProse &&
        (node.parentElement?.closest([...CODE_LIKE_ELEMENTS].join(',')) ??
          null) !== null
      // A run that is no code is kept
      if (!isInCode) {
        texts.push(node.textContent ?? '')
      }
    }
  }
  return [...painted, ...attributes, ...texts]
}

/** The JSX attributes whose value is a list of class names, which a reader never sees as words. */
const CLASS_ATTRIBUTES = new Set(['className', 'class'])

/**
 * Tells whether a node of a module is read by a machine and never seen as words: the module specifiers of an import or
 * an export, and the list of class names of a JSX element.
 *
 * @param node - A node of the code.
 * @returns Whether the node and what it holds are left out.
 */
function isForTheMachine(node: ts.Node): boolean {
  return (
    ts.isImportDeclaration(node) ||
    ts.isExportDeclaration(node) ||
    (ts.isJsxAttribute(node) && CLASS_ATTRIBUTES.has(node.name.getText()))
  )
}

/**
 * Gives the words of a node that holds some: a string, a piece of a template, or the text between JSX tags.
 *
 * @param node - A node of the code.
 * @returns The words, or `undefined` for any other node.
 */
function textOfNode(node: ts.Node): string | undefined {
  // A string literal, and a template with no substitution
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text
  }
  // A piece of a template with substitutions
  if (
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  ) {
    return node.text
  }
  return ts.isJsxText(node) ? node.text : undefined
}

/**
 * Tells whether a string of a module is a sentence or a label that a reader reads: either it begins with a capital,
 * holds a space and no brace (a semicolon is a sentence's mark too: "Left pushes it to the edge; Centre puts it in the
 * middle."), or it is a lower-case phrase of plain words (`'grayscale view'`) that is neither a class list nor a CSS
 * position value. A list of class names, a CSS rule, a path and a single word of the code are no prose.
 *
 * @param words - A string of a module.
 * @returns Whether it is prose.
 *
 * @example
 * ```ts
 * isProseString('The slow clock of the harbor') // => true
 * isProseString('grayscale view') // => true
 * isProseString('flex items-center gap-2') // => false
 * ```
 */
function isProseString(words: string): boolean {
  const trimmed = words.trim()
  // A capitalised sentence or label with at least two words
  if (/^[A-Z][^{}]*\s[^{}]*$/u.test(trimmed) && !trimmed.includes('=>')) {
    return true
  }
  // A lower-case multi-word phrase of plain words (no Tailwind class tokens or CSS positions)
  return (
    /^[a-z][a-z'’,]*(?:\s+[a-z][a-z'’,]*)+$/u.test(trimmed) &&
    !CSS_POSITION_WORDS.test(trimmed)
  )
}

/**
 * Tells whether a node of a module lies inside a piece of code a reader sees: the element is a `code`, a `kbd`, a
 * `samp`, a `pre` or a `var`.
 *
 * @param node - A node of the code.
 * @returns Whether an element of that kind holds the node.
 */
function isInsideCodeElement(node: ts.Node): boolean {
  // Up the tree to the first element that is a piece of code
  for (let parent = node.parent; parent !== undefined; parent = parent.parent) {
    // An element of that kind holds the node
    if (
      ts.isJsxElement(parent) &&
      CODE_LIKE_ELEMENTS.has(parent.openingElement.tagName.getText())
    ) {
      return true
    }
  }
  return false
}

/**
 * Tells whether the prose read takes the words of a node: the text between tags (outside a piece of code), the value of
 * a JSX attribute that a reader sees or hears, and a string of the code that is a sentence or a label (or any non-code
 * string/template piece when `includeModuleFragments` is set).
 *
 * @param node - A node that holds words.
 * @param words - Its words.
 * @param includeModuleFragments - Whether to keep short strings and interpolated template pieces outside code elements.
 * @returns Whether the prose read keeps them.
 */
function isProseNode(
  node: ts.Node,
  words: string,
  includeModuleFragments: boolean,
): boolean {
  // The text between tags is what a reader reads, unless it is a piece of code
  if (ts.isJsxText(node)) {
    return !isInsideCodeElement(node)
  }
  // The value of a JSX attribute stands for a reader only when it is one of the shown attributes (or a text input value)
  if (ts.isJsxAttribute(node.parent)) {
    const name = node.parent.name.getText()
    // A text input's `value` or `defaultValue` is shown to the reader
    if (DATA_ATTRIBUTES.has(name)) {
      return isShownJsxInputValue(node.parent)
    }
    return SHOWN_ATTRIBUTES.has(name)
  }
  // A prose property in a list of data (`{ value: 'centre', label: 'Centre' }`) is read even as one word or lower case
  if (
    ts.isPropertyAssignment(node.parent) &&
    PROSE_PROPERTIES.has(node.parent.name.getText())
  ) {
    return !isInsideCodeElement(node)
  }
  return (
    !isInsideCodeElement(node) &&
    (includeModuleFragments || isProseString(words))
  )
}

/**
 * Lists the strings of a module that a reader may see or hear: the string literals, the pieces of a template and the
 * text between JSX tags, without the module specifiers of an import or an export, the class names of a JSX element and
 * the comments of the CSS that a template may hold. A comment of the code is no node of it, so it is left out.
 *
 * @param file - The file's path, which tells a `.tsx` module from a `.ts` one.
 * @param text - The file's text.
 * @param options - How the read is narrowed.
 * @returns The strings, in the order of the code.
 *
 * @example
 * ```ts
 * shownInModule('x.tsx', "// Safari\nexport const a = <b aria-label='Get it'>Go</b>") // => ['Get it', 'Go']
 * ```
 */
function shownInModule(
  file: string,
  text: string,
  options: ShownOptions,
): string[] {
  const code = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const shown: string[] = []
  /**
   * Collects the strings of a node and of what it holds.
   *
   * @param node - A node of the code.
   */
  const visit = (node: ts.Node): void => {
    // What the style sheet or the loader reads holds no word a reader sees
    if (isForTheMachine(node)) {
      return
    }
    const words = textOfNode(node)
    // A string, a piece of a template or a run of JSX text, which the prose read keeps only where a reader reads it
    if (
      words !== undefined &&
      (!options.isProse ||
        isProseNode(node, words, options.includeModuleFragments === true))
    ) {
      shown.push(words.replaceAll(CSS_COMMENT, ' '))
    }
    ts.forEachChild(node, visit)
  }
  visit(code)
  return shown
}

/** What a variant's file says in words: the title, the line that says why it is kept and the credit. */
const VARIANT_WORDS = z.object({
  title: z.string(),
  keptBecause: z.string(),
  credit: z.string(),
})

/**
 * Lists the words of a variant's file that a reader sees: its title, the line that says why it is kept and its credit.
 *
 * @param text - The file's JSON.
 * @returns The three strings.
 * @throws When the file is no variant's: it lacks one of the three.
 *
 * @example
 * ```ts
 * shownInVariant('{"title":"A","keptBecause":"B","credit":"C","id":"x"}') // => ['A', 'B', 'C']
 * ```
 */
function shownInVariant(text: string): string[] {
  const { title, keptBecause, credit } = VARIANT_WORDS.parse(JSON.parse(text))
  return [title, keptBecause, credit]
}

/**
 * Lists what a reader sees or hears of a file of a specimen or of a variant.
 *
 * @param file - The file's path from the project's root: `.html`, `.ts`, `.tsx` or a variant's `.json`.
 * @param text - The file's text.
 * @param options - How the read is narrowed; every string a reader may see or hear, when none is given.
 * @returns The shown strings.
 *
 * @example
 * ```ts
 * shownIn('specimens/x/a.html', '<p>Go <code>color</code></p>', { isProse: true }) // => ['Go ']
 * ```
 */
export function shownIn(
  file: string,
  text: string,
  options: ShownOptions = { isProse: false },
): string[] {
  // A fragment of markup
  if (file.endsWith('.html')) {
    return shownInMarkup(text, options)
  }
  // A variant's data
  if (file.endsWith('.json')) {
    return shownInVariant(text)
  }
  return shownInModule(file, text, options)
}

/** A file of a specimen's markup or code, or of a variant's data. */
const SHOWN_FILE =
  /^(?:specimens\/[^/]+\/.+\.(?:html|tsx?)|variants\/[^/]+\/[^/]+\.json)$/u

/** A file that is a test, or a declaration of types, which no reader sees. */
const NOT_SHOWN = /(?:\.test\.tsx?|\.d\.ts)$/u

/**
 * Lists the files whose words a reader sees: every specimen's markup and code (not a test, not a declaration of types,
 * and none of the files at the top of `specimens/`, which are the machinery that runs a specimen) and every variant's
 * file.
 *
 * @returns The files' paths from the project's root, sorted.
 *
 * @example
 * ```ts
 * shownFiles() // => ['specimens/accent-color/states.html', …, 'variants/zoom/zoom--states.json']
 * ```
 */
export function shownFiles(): string[] {
  return projectFiles().filter(
    (file) => SHOWN_FILE.test(file) && !NOT_SHOWN.test(file),
  )
}

/**
 * A place where a specimen writes a value straight before words, so that a reader reads the two as one phrase ("3
 * items"): the value's code, the words after it, and the values that a condition above the place compares with 1.
 */
export interface ValueBeforeWords {
  /** The line of the file where the value stands, from 1. */
  readonly line: number
  /** The value's code as written (`post.replies`); for a style sheet, the counter that writes it (`counter(shown)`). */
  readonly value: string
  /**
   * The words straight after the value, as written, up to the first mark that is no space: `['replies']` in `{replies}
   * replies · …`, `['more', 'items', 'loaded']` in `${added} more items loaded.`.
   */
  readonly words: readonly string[]
  /**
   * The code of each value that a condition above the place rules out being one where the place runs (`total` in the
   * false branch of `total === 1 ? … : …`): the condition of a branch the place stands in, the left side of an `&&` or
   * `||` whose right side holds it, or the condition of an `if` before it whose branch returns or throws.
   */
  readonly ruledOutAsOne: readonly string[]
}

/**
 * The words at the start of a text, each after a space on the same line: what a reader reads after a value. A line break
 * in a template is the end of the words.
 */
const WORDS_AT_START = /^(?:[^\S\r\n]+[A-Za-z]+(?:['’-][A-Za-z]+)*)+/u

/**
 * Gives the words at the start of a text, when a space on the same line parts the text from what stands before it.
 *
 * @param text - The text after a value.
 * @returns The words, as written; none when the text starts with a mark, with no space or on a new line.
 */
function wordsAtStart(text: string): string[] {
  return (WORDS_AT_START.exec(text)?.[0] ?? '').split(/\s+/u).filter(Boolean)
}

/**
 * A counter that a style sheet writes as digits (no counter style, or `decimal`), and the run of strings straight after
 * it (`counter(shown) ' items'`, `counter(shown, decimal) ' ' 'items'`).
 */
const COUNTER_BEFORE_STRING =
  /counter\(\s*([\w-]+)\s*(?:,\s*decimal\s*)?\)((?:\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'))+)/gu

/** One string of a run of CSS strings, its words inside its quotes. */
const CSS_STRING = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/gu

/** Each ordering turned round, for a comparison whose number stands on the left (`1 < count` is `count > 1`). */
const TURNED_ROUND = new Map<ts.SyntaxKind, ts.SyntaxKind>([
  [ts.SyntaxKind.LessThanToken, ts.SyntaxKind.GreaterThanToken],
  [ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanEqualsToken],
  [ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.LessThanToken],
  [ts.SyntaxKind.GreaterThanEqualsToken, ts.SyntaxKind.LessThanEqualsToken],
])

/**
 * The comparisons of a count with a number that part one from many, read as "count <operator> number", each with whether
 * it holds when the count is one: equal or not to 1, over 1 or 1 at most, under 2 or 2 at least. Where such a comparison
 * takes the other value, the count is no one (`count === 1` false, `count > 1` true, `count < 2` false). "At least 1" and
 * "under 1" leave one with many, so they are not here.
 */
const HOLDS_AT_ONE = new Map<string, boolean>([
  [`${String(ts.SyntaxKind.EqualsEqualsEqualsToken)} 1`, true],
  [`${String(ts.SyntaxKind.EqualsEqualsToken)} 1`, true],
  [`${String(ts.SyntaxKind.ExclamationEqualsEqualsToken)} 1`, false],
  [`${String(ts.SyntaxKind.ExclamationEqualsToken)} 1`, false],
  [`${String(ts.SyntaxKind.GreaterThanToken)} 1`, false],
  [`${String(ts.SyntaxKind.LessThanEqualsToken)} 1`, true],
  [`${String(ts.SyntaxKind.LessThanToken)} 2`, true],
  [`${String(ts.SyntaxKind.GreaterThanEqualsToken)} 2`, false],
])

/**
 * Reads a comparison of a value with a number that parts one from many (`HOLDS_AT_ONE`), the number on either side.
 *
 * @param node - An expression of a condition.
 * @returns The value's code and whether the comparison holds when the value is one; none for any other expression.
 */
function comparisonWithOne(
  node: ts.Expression,
): { readonly value: string; readonly holdsAtOne: boolean } | undefined {
  // Only a comparison of two values can part one from many
  if (!ts.isBinaryExpression(node)) {
    return undefined
  }
  const isNumberRight = ts.isNumericLiteral(node.right)
  const number = isNumberRight ? node.right : node.left
  const kind = node.operatorToken.kind
  const asCountFirst = isNumberRight ? kind : (TURNED_ROUND.get(kind) ?? kind)
  const holdsAtOne = ts.isNumericLiteral(number)
    ? HOLDS_AT_ONE.get(`${String(asCountFirst)} ${number.text}`)
    : undefined
  return holdsAtOne === undefined
    ? undefined
    : { value: (isNumberRight ? node.left : node.right).getText(), holdsAtOne }
}

/**
 * Lists the values that a condition rules out being one where the code it guards runs: a comparison that parts one from
 * many, where it takes the value it does not take at one; both sides of an `||` where it is false and of an `&&` where it
 * is true; and a `!`, turned round. `count === 1 ? '1 item' : \`${count} items\`` rules out one in its false branch
 * alone, so a plural in its true branch is still read.
 *
 * @param condition - The condition.
 * @param runsWhen - Whether the guarded code runs where the condition is true (`true`) or false (`false`).
 * @returns The code of each value that cannot be one there.
 */
function valuesRuledOutAsOne(
  condition: ts.Expression,
  runsWhen: boolean,
): string[] {
  const inner = ts.isParenthesizedExpression(condition)
    ? condition.expression
    : condition
  // A `!` turns its condition round
  if (
    ts.isPrefixUnaryExpression(inner) &&
    inner.operator === ts.SyntaxKind.ExclamationToken
  ) {
    return valuesRuledOutAsOne(inner.operand, !runsWhen)
  }
  // Both sides of an `||` are false where it is false, and both sides of an `&&` true where it is true
  if (ts.isBinaryExpression(inner) && joinsWhereBothHold(inner, runsWhen)) {
    return [
      ...valuesRuledOutAsOne(inner.left, runsWhen),
      ...valuesRuledOutAsOne(inner.right, runsWhen),
    ]
  }
  const comparison = comparisonWithOne(inner)
  return comparison !== undefined && comparison.holdsAtOne !== runsWhen
    ? [comparison.value]
    : []
}

/**
 * Tells whether a join of two conditions holds each of them where the guarded code runs: an `||` that is false, or an
 * `&&` that is true.
 *
 * @param join - A binary expression of a condition.
 * @param runsWhen - Whether the guarded code runs where the join is true.
 * @returns Whether both sides take that same value there.
 */
function joinsWhereBothHold(
  join: ts.BinaryExpression,
  runsWhen: boolean,
): boolean {
  const kind = join.operatorToken.kind
  return runsWhen
    ? kind === ts.SyntaxKind.AmpersandAmpersandToken
    : kind === ts.SyntaxKind.BarBarToken
}

/**
 * Tells whether a branch of an `if` leaves what holds it: a `return` or a `throw`, alone or at the end of its block.
 *
 * @param branch - The branch.
 * @returns Whether the statements after the `if` run only when its condition is false.
 */
function leavesEarly(branch: ts.Statement): boolean {
  const last = ts.isBlock(branch) ? branch.statements.at(-1) : branch
  return (
    last !== undefined &&
    (ts.isReturnStatement(last) || ts.isThrowStatement(last))
  )
}

/**
 * Lists the values that the conditions above a place rule out being one: the condition of each `a ? b : c` and `if`
 * whose branch holds the place, read for that branch; the left side of each `&&` (true) or `||` (false) whose right
 * side holds it; and the condition of each `if` before it in a list of statements whose branch returns or throws, read
 * false (`if (days === 1) { return … }`).
 *
 * @param place - The node of the value.
 * @returns The code of each value that cannot be one where the place runs.
 */
function guardsAbove(place: ts.Node): string[] {
  const ruledOut: string[] = []
  // Up the tree, each step from a node to the node that holds it
  for (
    let child: ts.Node = place, parent = place.parent;
    parent !== undefined;
    child = parent, parent = parent.parent
  ) {
    ruledOut.push(...guardsOfStep(child, parent))
  }
  return ruledOut
}

/**
 * Lists the values that one node rules out being one for a node it holds, by the kind of the holder.
 *
 * @param child - The node that holds the place, or the place itself.
 * @param parent - The node that holds it.
 * @returns The code of each value that cannot be one where the child runs.
 */
function guardsOfStep(child: ts.Node, parent: ts.Node): string[] {
  // A branch of `a ? b : c` runs where its condition is true or false
  if (ts.isConditionalExpression(parent) && child !== parent.condition) {
    return valuesRuledOutAsOne(parent.condition, child === parent.whenTrue)
  }
  // A branch of an `if` runs where its condition is true or false
  if (ts.isIfStatement(parent) && child !== parent.expression) {
    return valuesRuledOutAsOne(
      parent.expression,
      child === parent.thenStatement,
    )
  }
  // The right side of `a && b` runs where `a` is true, of `a || b` where it is false
  if (ts.isBinaryExpression(parent) && child === parent.right) {
    return logicalGuardOf(parent)
  }
  // A statement after an `if` that returns or throws runs only where that `if`'s condition is false
  return ts.isBlock(parent) ||
    ts.isSourceFile(parent) ||
    ts.isCaseOrDefaultClause(parent)
    ? earlyExitsBefore(child, parent.statements)
    : []
}

/**
 * Lists the values that the left side of an `&&` or an `||` rules out being one for its right side.
 *
 * @param join - The binary expression whose right side holds the place.
 * @returns The code of each value that cannot be one there; none for another operator.
 */
function logicalGuardOf(join: ts.BinaryExpression): string[] {
  const kind = join.operatorToken.kind
  // Only `&&` and `||` run their right side as their left side allows
  if (
    kind !== ts.SyntaxKind.AmpersandAmpersandToken &&
    kind !== ts.SyntaxKind.BarBarToken
  ) {
    return []
  }
  return valuesRuledOutAsOne(
    join.left,
    kind === ts.SyntaxKind.AmpersandAmpersandToken,
  )
}

/**
 * Lists the values that the `if` statements before a statement rule out being one when their branch returns or throws.
 *
 * @param child - The statement that holds the place.
 * @param statements - The list of statements it stands in.
 * @returns The code of each value that cannot be one where the statement runs.
 */
function earlyExitsBefore(
  child: ts.Node,
  statements: ts.NodeArray<ts.Statement>,
): string[] {
  const index = statements.findIndex((statement) => statement === child)
  return statements
    .slice(0, Math.max(index, 0))
    .flatMap((statement) =>
      ts.isIfStatement(statement) && leavesEarly(statement.thenStatement)
        ? valuesRuledOutAsOne(statement.expression, false)
        : [],
    )
}

/**
 * Gives the text that a reader reads straight after a JSX expression: the runs of text and the strings in braces
 * (`{' '}`) that follow it among its element's children, up to the next element or value. JSX drops the white space
 * that holds a line break at the edge of a run and joins the lines inside it with one space, so a run that starts on a
 * new line starts at its first letter, and a run that goes on to a new line goes on after a space.
 *
 * @param expression - A JSX expression among an element's children.
 * @returns The text after it; empty when an element or another value follows it.
 */
function jsxTextAfter(expression: ts.JsxExpression): string {
  const holder = expression.parent
  // Only an element's children are read as text; an attribute's value is not
  if (!ts.isJsxElement(holder) && !ts.isJsxFragment(holder)) {
    return ''
  }
  const children = holder.children
  let text = ''
  // Each child after the expression, while it is text
  for (const child of children.slice(children.indexOf(expression) + 1)) {
    // A run of text, from its first letter when it starts on a new line, its lines joined by a space
    if (ts.isJsxText(child)) {
      text += child.text
        .replace(/^[^\S\n]*\n\s*/u, '')
        .replaceAll(/\s*\n\s*/gu, ' ')
      continue
    }
    // A comment in braces draws nothing, and the text after it follows the value
    if (ts.isJsxExpression(child) && child.expression === undefined) {
      continue
    }
    // A string in braces is text too
    if (
      ts.isJsxExpression(child) &&
      child.expression !== undefined &&
      ts.isStringLiteralLike(child.expression)
    ) {
      text += child.expression.text
      continue
    }
    break
  }
  return text
}

/**
 * Lists the places of a module where a value stands straight before words: each piece of a template after a
 * substitution (`${count} items`), and each JSX expression among an element's children that text follows
 * (`{count} items`). A string in braces is text, not a value, and the module specifiers and the class names that
 * {@link isForTheMachine} names are left out.
 *
 * @param file - The file's path, which tells a `.tsx` module from a `.ts` one.
 * @param text - The file's text.
 * @returns The places, in the order of the code.
 */
function valuesBeforeWordsInModule(
  file: string,
  text: string,
): ValueBeforeWords[] {
  const code = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const places: ValueBeforeWords[] = []
  /**
   * Keeps a place when a word follows the value.
   *
   * @param value - The node of the value.
   * @param after - The text that follows it.
   */
  const keep = (value: ts.Node, after: string): void => {
    const words = wordsAtStart(after)
    // A value glued to what follows, or followed by no word, writes no phrase
    if (words.length > 0) {
      places.push({
        line: code.getLineAndCharacterOfPosition(value.getStart()).line + 1,
        value: value.getText(),
        words,
        ruledOutAsOne: guardsAbove(value),
      })
    }
  }
  /**
   * Collects the places of a node and of what it holds.
   *
   * @param node - A node of the code.
   */
  const visit = (node: ts.Node): void => {
    // What the style sheet or the loader reads holds no word a reader sees
    if (isForTheMachine(node)) {
      return
    }
    // A substitution of a template, and the piece of text after it
    if (ts.isTemplateSpan(node)) {
      keep(node.expression, node.literal.text)
    }
    // A value among an element's children, and the text that follows it
    if (
      ts.isJsxExpression(node) &&
      node.expression !== undefined &&
      !ts.isStringLiteralLike(node.expression)
    ) {
      keep(node.expression, jsxTextAfter(node))
    }
    ts.forEachChild(node, visit)
  }
  visit(code)
  return places
}

/**
 * Lists the places of a static specimen where its style sheet writes a counter straight before words
 * (`content: counter(shown) ' items'`). A counter written in a counter style (`counter(shown, sp-product-noun)`) writes
 * a word of its own, and is no place here.
 *
 * @param text - The text of a static specimen (`.html`).
 * @returns The places, in the order of the file.
 */
function valuesBeforeWordsInMarkup(text: string): ValueBeforeWords[] {
  return [...text.matchAll(COUNTER_BEFORE_STRING)].flatMap((found) => {
    const strings = [...(found[2] ?? '').matchAll(CSS_STRING)]
    const words = wordsAtStart(
      strings.map((string) => string[1] ?? string[2] ?? '').join(''),
    )
    // A counter followed by a mark or glued to its string writes no phrase
    if (words.length === 0) {
      return []
    }
    return [
      {
        line: text.slice(0, found.index).split('\n').length,
        value: `counter(${found[1] ?? ''})`,
        words,
        ruledOutAsOne: [],
      },
    ]
  })
}

/**
 * Lists the places of a specimen's file where a value stands straight before words, so that a rule can judge the word
 * a reader reads after a number: a substitution of a template or a value among JSX children in a module, and a counter
 * before a string in a static specimen's style sheet.
 *
 * Called by `count-nouns-scan.ts`, which holds that a count takes its noun in the singular at one (`DESIGN.md`,
 * "Specimens"), for each file of {@link shownFiles} whose text may hold a place.
 *
 * @param file - The file's path from the project's root: `.html`, `.ts` or `.tsx`.
 * @param text - The file's text.
 * @returns The places, in the order of the file: none when no value stands before a word.
 *
 * @example
 * ```ts
 * valuesBeforeWords('specimens/x/List.tsx', 'export const End = ({ total }: { total: number }) => <p>{total} items</p>')
 * // => [{ line: 1, value: 'total', words: ['items'], ruledOutAsOne: [] }]
 * valuesBeforeWords('specimens/x/list.html', "<style>.n::after { content: counter(shown) ' items'; }</style>")
 * // => [{ line: 1, value: 'counter(shown)', words: ['items'], ruledOutAsOne: [] }]
 * ```
 */
export function valuesBeforeWords(
  file: string,
  text: string,
): ValueBeforeWords[] {
  return file.endsWith('.html')
    ? valuesBeforeWordsInMarkup(text)
    : valuesBeforeWordsInModule(file, text)
}
