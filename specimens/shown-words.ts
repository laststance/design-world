import { Window } from 'happy-dom'
import ts from 'typescript'
import { z } from 'zod'

import { projectFiles } from '../git-files.ts'

/**
 * What a reader sees or hears of a specimen or of a variant, read from the files: the text of an `.html` specimen, the
 * strings and the text between tags of a `.ts` or `.tsx` one with its data files and `specimens/shared/`, the
 * `aria-label`, `alt`, `title` and `placeholder` of both, the words that a style sheet paints with `content`, and the
 * words of the variants' files. A code comment, the CSS of a style sheet and the list of class names of a JSX element
 * are no words a reader sees, so they are left out.
 *
 * The one reader of the words of a specimen: `real-names.test.ts` looks in them for the names of real products, and
 * `specimen-spelling.test.ts` for American spellings (`DW3103` judges the pages and the variants' files, and a specimen
 * is neither). A new rule about a specimen's words reads them through this file, and never makes a second reader.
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
