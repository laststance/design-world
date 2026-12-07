import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path/posix'

import { Window } from 'happy-dom'
import { expect, test } from 'vitest'

import { VARIANT } from '../lib/schemas.ts'
import type { VariantData } from '../lib/schemas.ts'
import { mayHold } from '../text-words.ts'

/**
 * Where a specimen says in its own markup that the cause is its subject: a page about the machine's own serif face names
 * the face it shows, a page about the `ch` unit prints one. The value is the reason, in words (20 characters or more),
 * and a rule keeps no list of such specimens in a test (`DESIGN.md`, "Specimens: feedback, motion and states").
 */
const FACE_IS_THE_SUBJECT = /data-machine-face="[^"]{20,}"/u
const LENGTH_IS_THE_SUBJECT = /data-machine-length="[^"]{20,}"/u

/**
 * The kind of a cause that {@link machineMeasuresIn} found: what stands before the first colon, so that the many
 * fields with no width of a file (each named after its markup) are one kind.
 *
 * @param cause - A cause as {@link machineMeasuresIn} words it.
 * @returns The kind.
 *
 * @example
 * ```ts
 * causeKindOf('a <select> with no width: <select class="sel" name="ds-writing-3">') // => 'a <select> with no width'
 * ```
 */
function causeKindOf(cause: string): string {
  return cause.split(': ')[0] ?? cause
}

/** What a file left to another pull request is listed for. */
interface LeftFile {
  /** Why another pull request has the file. */
  readonly reason: string
  /** The kinds of cause the file is listed for ({@link causeKindOf}): no other cause of the file is left out. */
  readonly causes: readonly string[]
}

/**
 * The files that still show a cause because another pull request changes them for a finding of its own, with the
 * reason and the kinds of cause each is listed for. A still is recorded on one machine and compared on another
 * (`DESIGN.md`, "Specimens"), and every other specimen has lost its cause or says in its markup that the cause is its
 * subject. Only the listed kind of cause is left out: another cause that shows in a listed file fails the test below like
 * the cause of a file that is not listed, and an entry has to still show each cause it names (a file that lost one fails
 * the test after it until the entry says so), so that the list only ever shrinks and names what a file really still has.
 */
const LEFT_TO_ANOTHER_PULL_REQUEST: Readonly<Record<string, LeftFile>> = {
  'specimens/blame-view/file.html': {
    reason:
      'the review of the found designs of sets G and H1 changes this file for the hover and press of its commit links',
    causes: ['a length in ch or ex, or the prose measure'],
  },
  'specimens/chartjunk/erase-test.html': {
    reason:
      'the review of the found designs of sets G and H1 changes this file for the hover of its check boxes',
    causes: ['Geist Mono at 15px, whose descent the runner rounds down'],
  },
  'specimens/settings/disclosure.html': {
    reason:
      'the review of the found designs of sets G and H1 changes the settings specimens',
    causes: ['a <select> with no width'],
  },
  'specimens/settings/list-and-detail.html': {
    reason:
      'the review of the found designs of sets G and H1 changes the settings specimens',
    causes: [
      'a character that the served faces lack',
      'a <select> with no width',
    ],
  },
  'specimens/settings/section-menu.html': {
    reason:
      'the review of the found designs of sets G and H1 changes the settings specimens',
    causes: ['a <select> with no width'],
  },
  'specimens/settings/sticky-headings.html': {
    reason:
      'the review of the found designs of sets G and H1 changes the settings specimens',
    causes: ['a <select> with no width'],
  },
  'specimens/settings/tabs.html': {
    reason:
      'the review of the found designs of sets G and H1 changes the settings specimens',
    causes: ['a <select> with no width'],
  },
  'specimens/applied-filters/FilterOption.tsx': {
    reason:
      'the review of the found designs of sets G and H1 changes the applied-filters variants',
    causes: ['a character that the served faces lack'],
  },
  'specimens/applied-filters/filter-states.tsx': {
    reason:
      'the review of the found designs of sets G and H1 changes the applied-filters variants',
    causes: ['a character that the served faces lack'],
  },
  'specimens/view-transition/PostcardViews.tsx': {
    reason:
      'the review of the found designs of sets G and H1 changes the view-transition gallery',
    causes: ['a character that the served faces lack'],
  },
  'specimens/confirmation-dialog/class-names.ts': {
    reason: 'the review of set F (the confirmation dialogs) changes this file',
    causes: [
      'font-mono with text-sm, 14px or 15px, whose descent the runner rounds down',
    ],
  },
  'specimens/express-checkout/WalletButton.tsx': {
    reason:
      'the review of the found designs of sets G and H1 changes the express-checkout wallet-first modal',
    causes: [
      'font-mono with text-sm, 14px or 15px, whose descent the runner rounds down',
    ],
  },
  'specimens/holy-grail-layout/docs-article.tsx': {
    reason:
      'the review of the found designs of sets G and H1 changes the holy-grail docs variant',
    causes: [
      'font-mono with text-sm, 14px or 15px, whose descent the runner rounds down',
    ],
  },
  'specimens/inspector/class-names.ts': {
    reason:
      'the review of the found designs of sets G and H1 changes the inspector variant',
    causes: [
      'font-mono with text-sm, 14px or 15px, whose descent the runner rounds down',
    ],
  },
}

/** The faces the specimen document serves, which a family list may start with. */
const SERVED_FACE = /^(?:Albert Sans|Geist Mono)$/u

/**
 * A family that stands for the machine's own monospace face, whatever the machine calls it: the generic `monospace`
 * and `ui-monospace`, and the names that the platforms' stacks start with (macOS, Windows, Linux, Android). Its letters
 * are as wide as the machine makes them, so a still of it differs from one machine to the next; the page serves Geist
 * Mono for code (`SpecimenDocument.astro`).
 */
const MACHINE_MONOSPACE =
  /^(?:ui-monospace|monospace|sf ?mono(?:-regular)?|menlo|monaco|consolas|cascadia (?:code|mono)|source code pro|liberation mono|dejavu sans mono|courier(?: new)?)$/iu

/** What a family list may start with besides a served face: a value that is taken from the page. */
const INHERITED_FAMILY = /^(?:inherit|initial|unset|var\(.*)$/u

/**
 * The characters that the served faces lack, which a machine draws in its own face at its own width: written as
 * themselves, or as the CSS escape in a `content` (`content: '\2713'`; the `quotes` of a page about quotation marks are its
 * subject), which hides the character from a search for it and takes the space after it as its own end (the tick of the choice card read "✓Archive": the visual scan of
 * production, finding `v1-scan-P01-9`).
 */
const MISSING_CHARACTERS =
  /[←→↑↓▾›‹✓]|content\s*:[^;}]*\\(?:2190|2191|2192|2193|25be|203a|2039|2713)(?![0-9a-f])/iu

/** A length in `ch` or `ex`, which comes to a different thousandth on each machine, or Tailwind's 65ch measure. */
const MACHINE_LENGTH =
  /(?<![\w.#-])\d*\.?\d+(?:ch|ex)(?![\w-])|max-w-prose|(?<![\w-])prose(?![\w-])/u

/** A `text-rendering` that is not the page's own (`geometricPrecision`) or taken from it. */
const OWN_TEXT_RENDERING =
  /text-rendering:\s*(?!geometricPrecision\b|inherit\b)[a-z]+/iu

/**
 * Geist Mono's descent in em: the `hhea` descender of the served face, 295 units of 1000. On the Linux runner Blink rounds a
 * face's ascent and descent to whole pixels and, where the descent rounds down, borrows a pixel from the ascent (a
 * `FontMetrics` hack of subpixel text positioning), so that every line of that size stands a pixel higher than on the
 * Mac that recorded the still: 4.13px of descent at 14px, 4px after the rounding. Albert Sans (0.25 em) lifts at 13, 17
 * and 21px, which one line of a label does not show; a page of mono text, such as a transcript, shows it as 6% of its
 * pixels.
 */
const MONO_DESCENT_EM = 0.295

/** A rule of a style sheet: what stands between its braces. */
const RULE_BODY = /\{([^{}]*)\}/gu

/** A length of the text in a rule that names Geist Mono: a size in `px` or `rem`. */
const FONT_SIZE_DECLARATION = /font-size:\s*(\d*\.?\d+)(px|rem)/iu

/** A quoted piece of text on one line: where a class list stands in code. */
const QUOTED_TEXT = /["'`]([^"'`\n]*)["'`]/gu

/** A Tailwind class that sets a text size where Geist Mono's descent rounds down (14px and 15px), with any variant before it. */
const LIFTED_SIZE_CLASS =
  /^(?:[\w-]+:)*text-(?:sm|\[(?:14px|15px|0\.875rem|0\.9375rem)\])$/u

/**
 * The words that a fragment of markup with a font family holds: `font`, then `family`, with nothing but characters that
 * are no letters (a hyphen, an escape) or a named character reference between them, or a numeric character reference
 * (`&#`) anywhere. The parser reads a `style` attribute with its references decoded, so `font&#x2d;family` and
 * `f&#111;nt-family` are `font-family` there, and a reference can spell any letter of the word. A fragment whose text
 * holds none declares no family, so the parser does not read it: under coverage the parser took the larger part of the
 * first test of the file, which was 1.9 s in CI.
 */
const FONT_FAMILY_WORDS = /font(?:[^a-z]|&[a-z]+;)*family|&#/iu

/** A `font-family` declaration in a style sheet or in a class written as `[font-family:…]`. */
const FONT_FAMILY_DECLARATION = /font-family:\s*([^;}\]\n]+)/giu

/** A `fontFamily` of a style object (`style={{ fontFamily: 'ui-monospace, monospace' }}`) in a script specimen. */
const FONT_FAMILY_PROPERTY = /fontFamily:\s*(["'`])([^"'`]+)\1/gu

/** The kinds of `<input>` that have no width of their own to set: a box or a button is drawn at its own size. */
const SIZED_BY_THE_BROWSER = new Set([
  'checkbox',
  'radio',
  'hidden',
  'range',
  'color',
  'file',
  'image',
  'button',
  'submit',
  'reset',
])

/** What {@link cssSetsWidth} reads of a field: the names a rule can call it by. */
interface FieldInMarkup {
  readonly classList: Iterable<string>
  readonly id: string
  readonly localName: string
}

/** What a field is written with in markup: the only files whose text the parser has to read for a field with no width. */
const FIELD_ELEMENTS = /<(?:input|select)[\s>]/u

/** Reads markup as a browser does, and runs none of it. */
const PARSING_WINDOW = new Window()

/**
 * Tells whether a style sheet gives an element a width: a rule whose selector ends in one of the element's classes, its
 * id or its tag, and whose declarations hold `width` (not `min-width` or `max-width`).
 *
 * @param css - The text of the specimen's `<style>` elements.
 * @param element - The field.
 * @returns Whether a rule sets its width.
 */
function cssSetsWidth(css: string, element: FieldInMarkup): boolean {
  const names = [
    ...Array.from(element.classList, (name) => `.${name}`),
    ...(element.id === '' ? [] : [`#${element.id}`]),
    element.localName,
  ]
  // Each rule of the sheet: its selectors and what it declares
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)) {
    const [, selectors = '', declarations = ''] = rule
    const hasWidth = /(?<![\w-])width\s*:/u.test(declarations)
    // A rule that sets no width settles nothing
    if (!hasWidth) {
      continue
    }
    // A selector of the rule that ends in a name of the element
    const endsInName = selectors
      .split(',')
      .map(
        (selector) =>
          selector
            .trim()
            .split(/[\s>+~]+/u)
            .at(-1) ?? '',
      )
      .some((last) => names.some((name) => last.includes(name)))
    // One rule that sets the width is enough
    if (endsInName) {
      return true
    }
  }
  return false
}

/**
 * Finds the fields of a fragment of markup that have no width: an `<input>` that is drawn as a box of letters, and a
 * `<select>`. A field with no width is as wide as twenty of its letters, which each machine measures its own way.
 *
 * @param markup - The text of a static specimen (`.html`).
 * @returns One line for each field, naming it.
 */
function fieldsWithoutWidthIn(markup: string): string[] {
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const css = [...document.querySelectorAll('style')]
    .map((style) => style.textContent)
    .join('\n')
  return [...document.querySelectorAll('input, select')]
    .filter(
      (field) =>
        field.localName === 'select' ||
        !SIZED_BY_THE_BROWSER.has(field.getAttribute('type') ?? 'text'),
    )
    .filter(
      (field) =>
        !/(?<![\w-])width\s*:/u.test(field.getAttribute('style') ?? '') &&
        !cssSetsWidth(css, field),
    )
    .map(
      (field) =>
        `a <${field.localName}> with no width: ${field.outerHTML.slice(0, 60)}`,
    )
}

/** What a file's text shows that is a cause in itself, with the words for it. */
const CAUSES_OF_THE_TEXT: readonly {
  readonly pattern: RegExp
  readonly words: string
  /** What a file says in its markup when the cause is its subject; none for a cause that is never a subject. */
  readonly isSubject?: RegExp
}[] = [
  {
    pattern: MISSING_CHARACTERS,
    words: 'a character that the served faces lack',
  },
  {
    pattern: MACHINE_LENGTH,
    words: 'a length in ch or ex, or the prose measure',
    isSubject: LENGTH_IS_THE_SUBJECT,
  },
  { pattern: OWN_TEXT_RENDERING, words: 'a text-rendering of its own' },
]

/**
 * Reads the first family of each font family a file's text declares: in a style sheet, in a class written as
 * `[font-family:…]` and in a style object (`fontFamily: '…'`).
 *
 * @param text - The file's text, or the CSS of a fragment of markup.
 * @returns The first family of each declaration, without quotes and with a class's underscores read as spaces.
 */
function firstFamiliesIn(text: string): string[] {
  const declared = [...text.matchAll(FONT_FAMILY_DECLARATION)].map(
    (declaration) => declaration[1] ?? '',
  )
  const written = [...text.matchAll(FONT_FAMILY_PROPERTY)].map(
    (property) => property[2] ?? '',
  )
  return [...declared, ...written].map(
    (list) =>
      // A class writes a space as an underscore (`[font-family:Geist_Mono,monospace]`), and a family may be quoted
      list
        .split(',')[0]
        ?.replaceAll('_', ' ')
        .replaceAll(/["'`]/gu, '')
        .trim() ?? '',
  )
}

/**
 * Lists the font families of a file's text that start with a face the page does not serve: it is drawn in the machine's
 * own face.
 *
 * @param text - The file's text.
 * @returns One line for each declaration, none for a file whose families all start with a served face.
 */
function unservedFamiliesIn(text: string): string[] {
  return firstFamiliesIn(text)
    .filter(
      (first) => !SERVED_FACE.test(first) && !INHERITED_FAMILY.test(first),
    )
    .map((first) => `a font family that starts with ${first}`)
}

/**
 * Reads the CSS a fragment of markup carries: its `<style>` elements and its `style` attributes. A sentence that quotes
 * a declaration (`<code>font-family: ui-monospace, monospace</code>`, which a typeface specimen shows as text) is no
 * declaration and is left out.
 *
 * @param markup - The text of a static specimen (`.html`).
 * @returns The CSS, one rule or declaration list to a line.
 */
function cssOfMarkup(markup: string): string {
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  return [
    ...[...document.querySelectorAll('style')].map(
      (style) => style.textContent,
    ),
    ...[...document.querySelectorAll('[style]')].map(
      (element) => `{${element.getAttribute('style') ?? ''}}`,
    ),
  ].join('\n')
}

/**
 * Lists the declarations of a specimen's file that set the machine's own monospace face first: `ui-monospace`,
 * `monospace`, `SF Mono`, `Menlo`, `Consolas` and the like. The check holds every specimen, whatever day it was added:
 * the pictures of one that stands in a machine face differ from one machine to the next, and the page serves Geist Mono.
 *
 * What a class sets is no declaration of the file: Tailwind's `font-mono` takes the face from `--blume-font-mono`,
 * which the document sets to Geist Mono (the last test of this file holds that).
 *
 * @param fileName - The file's name, whose ending says whether it is markup (`.html`) or code.
 * @param text - The file's text.
 * @returns One line for each declaration, none for a file that sets no machine monospace face first.
 *
 * @example
 * ```ts
 * machineMonospaceIn('x.html', '<style>.a { font-family: ui-monospace, monospace; }</style>') // => ['a machine monospace face first: ui-monospace']
 * ```
 */
function machineMonospaceIn(fileName: string, text: string): string[] {
  // A fragment of markup that writes no font family declares none
  if (fileName.endsWith('.html') && !FONT_FAMILY_WORDS.test(text)) {
    return []
  }
  const css = fileName.endsWith('.html') ? cssOfMarkup(text) : text
  return firstFamiliesIn(css)
    .filter((first) => MACHINE_MONOSPACE.test(first))
    .map((first) => `a machine monospace face first: ${first}`)
}

/**
 * Lists the rules that set Geist Mono at a size where the Linux runner lifts its lines a pixel: the face's descent comes
 * to a whole pixel with a fraction under a half (it rounds down), as at 14px and 15px. 12px, 13px and 16px round up and
 * agree on both machines.
 *
 * @param text - The file's text.
 * @returns One line for each rule that names Geist Mono and sets such a size, none for a file that has none.
 *
 * @example
 * ```ts
 * liftedMonoSizesIn(".a { font-family: 'Geist Mono', monospace; font-size: 0.875rem; }") // => ['Geist Mono at 14px, whose descent the runner rounds down']
 * ```
 */
function liftedMonoSizesIn(text: string): string[] {
  return [...text.matchAll(RULE_BODY)].flatMap(([, body = '']) => {
    const size = FONT_SIZE_DECLARATION.exec(body)
    // A rule that does not name the face, or sets no size, says nothing of its lines
    if (size === null || !/Geist Mono/iu.test(body)) {
      return []
    }
    const pixels = Number(size[1]) * (size[2]?.toLowerCase() === 'rem' ? 16 : 1)
    const descent = pixels * MONO_DESCENT_EM
    // A descent that rounds down (to the nearest whole pixel, a half going up) is the one that lifts the lines
    return Math.round(descent) < descent
      ? [
          `Geist Mono at ${String(pixels)}px, whose descent the runner rounds down`,
        ]
      : []
  })
}

/**
 * Lists the class lists that set Geist Mono (`font-mono`) at a size where the Linux runner lifts its lines a pixel: Tailwind's
 * `text-sm` (14px) and the 14px and 15px written out. A class list is a quoted piece of text on one line.
 *
 * @param text - The file's text.
 * @returns One line for each class list that has `font-mono` and such a size, none for a file that has none.
 *
 * @example
 * ```ts
 * liftedMonoClassesIn('const X = "rounded font-mono text-sm leading-5"') // => ['font-mono with text-sm, 14px or 15px, whose descent the runner rounds down']
 * ```
 */
function liftedMonoClassesIn(text: string): string[] {
  return [...text.matchAll(QUOTED_TEXT)].flatMap(([, classes = '']) => {
    const names = classes.split(/\s+/u)
    // A list that is not Geist Mono, or sets no lifted size, says nothing of its lines
    return names.includes('font-mono') &&
      names.some((name) => LIFTED_SIZE_CLASS.test(name))
      ? [
          'font-mono with text-sm, 14px or 15px, whose descent the runner rounds down',
        ]
      : []
  })
}

/**
 * Lists the causes that the text of a specimen's file shows.
 *
 * @param fileName - The file's name, whose ending says whether it is markup (`.html`) or code.
 * @param text - The file's text.
 * @returns One line for each cause found, none for a file that shows none.
 *
 * @example
 * ```ts
 * machineMeasuresIn('x.html', '<p style="max-width: 60ch">Hi</p>') // => ['a length in ch or ex, or the prose measure']
 * ```
 */
function machineMeasuresIn(fileName: string, text: string): string[] {
  return [
    // A page about a machine's own faces says so in its markup
    ...(FACE_IS_THE_SUBJECT.test(text) ? [] : unservedFamiliesIn(text)),
    ...liftedMonoSizesIn(text),
    ...liftedMonoClassesIn(text),
    ...CAUSES_OF_THE_TEXT.filter(
      ({ pattern, isSubject }) =>
        pattern.test(text) && !(isSubject?.test(text) ?? false),
    ).map(({ words }) => words),
    // Markup says its fields' widths in its own style sheet; only a file that holds a field is parsed
    ...(fileName.endsWith('.html') && mayHold(text, FIELD_ELEMENTS)
      ? fieldsWithoutWidthIn(text)
      : []),
  ]
}

/** A test beside a specimen's code: it is no part of the specimen. */
const TEST_FILE = /\.test\.tsx?$/u

/** The text of each file that a test has read, so that the two tests of the file read each file once. */
const textsRead = new Map<string, string>()

/**
 * Reads the text of a file, once.
 *
 * @param path - The file's path from the project's root.
 * @returns The file's text.
 */
function textOf(path: string): string {
  const known = textsRead.get(path)
  // A file that an earlier read took is not read again
  if (known !== undefined) {
    return known
  }
  const text = readFileSync(path, 'utf8')
  textsRead.set(path, text)
  return text
}

/**
 * Reads the files that make a variant's specimen: the file the variant names, and for a script specimen the files
 * beside it in its folder (its class names and its parts), which are where its fields and its faces are written.
 *
 * @param specimen - The variant's `specimen` key, such as `drawer/Push.tsx`.
 * @returns The files, each with its path and its text.
 */
function filesOfSpecimen(
  specimen: string,
): { readonly path: string; readonly text: string }[] {
  const path = `specimens/${specimen}`
  // A fragment of markup is the one file
  if (specimen.endsWith('.html')) {
    return existsSync(path) ? [{ path, text: textOf(path) }] : []
  }
  const folder = dirname(path)
  return readdirSync(folder, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        /\.(?:ts|tsx)$/u.test(entry.name) &&
        !TEST_FILE.test(entry.name),
    )
    .map((entry) => join(folder, entry.name))
    .map((file) => ({ path: file, text: textOf(file) }))
}

/**
 * Collects the files of some specimens, each once: the specimens of one folder share its files, and a file that is
 * read and scanned for each of them is read and scanned that many times.
 *
 * @param specimens - The `specimen` keys of the variants.
 * @returns The files, each with its path and its text, in the order they are first met.
 */
function distinctFilesOf(
  specimens: readonly string[],
): { readonly path: string; readonly text: string }[] {
  const files = new Map<string, string>()
  // Each specimen adds the files it is made of, and a file met before is the same file
  for (const specimen of new Set(specimens)) {
    // Each file of the specimen is kept under its path, so that a file two specimens share is one entry
    for (const file of filesOfSpecimen(specimen)) {
      files.set(file.path, file.text)
    }
  }
  return [...files].map(([path, text]) => ({ path, text }))
}

/** The variants of the catalog as their files write them, read and checked once for the tests of the file. */
let variantsOnDisk: VariantData[] | undefined

/**
 * Reads every variant file of the project and checks it with its schema, once: a variant file that is wrong in any
 * key fails here, as it did before the files were read once for all tests.
 *
 * @returns Each variant, as the schema reads it.
 * @throws When a variant file does not fit the schema.
 */
function variantsRead(): VariantData[] {
  variantsOnDisk ??= readdirSync('variants', {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((path) => path.endsWith('.json'))
    .map((path) =>
      VARIANT.parse(JSON.parse(readFileSync(join('variants', path), 'utf8'))),
    )
  return variantsOnDisk
}

/**
 * Lists the specimen of every variant of the catalog, whatever day it was added.
 *
 * @returns The `specimen` key of each, such as `drawer/Push.tsx`, sorted.
 */
function allSpecimens(): string[] {
  return variantsRead()
    .map((variant) => variant.specimen)
    .toSorted()
}

/**
 * Reads every specimen's files for the causes of a box that differs between machines, once for the tests below.
 *
 * @returns The causes of each file that shows any, by the file's path.
 */
function causesOfEverySpecimen(): Map<string, string[]> {
  const causesByFile = new Map<string, string[]>()
  // Each file of every specimen once: the file a variant names, and for a script specimen the files beside it
  for (const file of distinctFilesOf(allSpecimens())) {
    const causes = machineMeasuresIn(file.path, file.text)
    // A file with a cause is listed once, though several variants share it
    if (causes.length > 0) {
      causesByFile.set(file.path, causes)
    }
  }
  return causesByFile
}

test('has no specimen of any date that declares the machine monospace face first (ui-monospace, monospace, SF Mono, Menlo, Consolas): its text would be drawn at a width that differs from one machine to the next', () => {
  // Arrange
  const specimens = allSpecimens()

  // Act
  const causes = distinctFilesOf(specimens).flatMap((file) =>
    machineMonospaceIn(file.path, file.text).map(
      (cause) => `${file.path}: ${cause}`,
    ),
  )

  // Assert
  expect(causes).toEqual([])
})

test('has no specimen that shows a cause of a box that differs between machines (a field with no width, a ch length, a machine face, a character the faces lack, a text-rendering of its own, a mono size that the runner lifts in a style sheet or in a class list), unless its markup says the cause is its subject or another pull request has the file', () => {
  // Arrange
  const causesByFile = causesOfEverySpecimen()

  // Act
  const causes = [...causesByFile].flatMap(([path, found]) =>
    found
      // Only the kinds of cause a file is listed for are left out of it
      .filter(
        (cause) =>
          !LEFT_TO_ANOTHER_PULL_REQUEST[path]?.causes.includes(
            causeKindOf(cause),
          ),
      )
      .map((cause) => `${path}: ${cause}`),
  )

  // Assert
  expect(causes).toEqual([])
})

test('names only the causes that a listed file still shows, so that the list of files left to another pull request only shrinks and says what each file really has', () => {
  // Arrange
  const causesByFile = causesOfEverySpecimen()

  // Act
  const causesGone = Object.entries(LEFT_TO_ANOTHER_PULL_REQUEST).flatMap(
    ([path, listed]) => {
      const shown = (causesByFile.get(path) ?? []).map(causeKindOf)
      // Each kind of cause the entry names has to show in the file
      return listed.causes
        .filter((kind) => !shown.includes(kind))
        .map((kind) => `${path}: ${kind}`)
    },
  )

  // Assert
  expect(causesGone).toEqual([])
})

test('finds an input with no width in a fragment, and not one that its style sheet or its attribute sets', () => {
  // Arrange
  const bare = '<input type="text" class="name" />'
  const byClass =
    '<input type="text" class="name" /><style>.sp .name { width: 12rem; }</style>'
  const byId =
    '<select id="size"></select><style>#size { width: 8rem; }</style>'
  const byStyle = '<input type="email" style="width: 10rem" />'
  const byMinWidthOnly =
    '<input type="text" class="name" /><style>.name { min-width: 12rem; }</style>'
  const aBox = '<input type="checkbox" /><input type="radio" />'

  // Act
  const found = {
    bare: fieldsWithoutWidthIn(bare).length,
    byClass: fieldsWithoutWidthIn(byClass).length,
    byId: fieldsWithoutWidthIn(byId).length,
    byStyle: fieldsWithoutWidthIn(byStyle).length,
    byMinWidthOnly: fieldsWithoutWidthIn(byMinWidthOnly).length,
    aBox: fieldsWithoutWidthIn(aBox).length,
  }

  // Assert
  expect(found).toEqual({
    bare: 1,
    byClass: 0,
    byId: 0,
    byStyle: 0,
    byMinWidthOnly: 1,
    aBox: 0,
  })
})

test('finds a font family that starts with a face the page does not serve, and not one that starts with a served face or takes the page', () => {
  // Arrange
  const machineFace = '.a { font-family: Impact, sans-serif; }'
  const machineMono = '.a { font-family: ui-monospace, "SF Mono", monospace; }'
  const served = ".a { font-family: 'Geist Mono', ui-monospace, monospace; }"
  const servedSans = '.a { font-family: "Albert Sans", sans-serif; }'
  const taken =
    '.a { font-family: inherit; } .b { font-family: var(--font-mono); }'

  // Act
  const found = {
    machineFace: machineMeasuresIn('x.html', machineFace),
    machineMono: machineMeasuresIn('x.html', machineMono),
    served: machineMeasuresIn('x.html', served),
    servedSans: machineMeasuresIn('x.html', servedSans),
    taken: machineMeasuresIn('x.html', taken),
  }

  // Assert
  expect(found).toEqual({
    machineFace: ['a font family that starts with Impact'],
    machineMono: ['a font family that starts with ui-monospace'],
    served: [],
    servedSans: [],
    taken: [],
  })
})

test('finds a ch length, the prose measure, a character the faces lack, written as itself or as a CSS escape, and a text-rendering of its own, and none in plain text of pixels', () => {
  // Arrange
  const ch = '<p style="max-width: 60ch">Hi</p>'
  const prose = '<p class="max-w-prose">Hi</p>'
  const arrow = '<span>Next →</span>'
  const tickEscape = ".a::before { content: '\\2713 ' / ''; }"
  const triangleEscape = ".a::before { content: '\\25BE'; }"
  const otherEscape = ".a::before { content: '\\2022'; }"
  const rendering = '.a { text-rendering: optimizeLegibility; }'
  const plain =
    '<p style="max-width: 572px; text-rendering: geometricPrecision">Hi</p>'

  // Act
  const found = {
    ch: machineMeasuresIn('x.tsx', ch),
    prose: machineMeasuresIn('x.tsx', prose),
    arrow: machineMeasuresIn('x.tsx', arrow),
    tickEscape: machineMeasuresIn('x.tsx', tickEscape),
    triangleEscape: machineMeasuresIn('x.tsx', triangleEscape),
    otherEscape: machineMeasuresIn('x.tsx', otherEscape),
    rendering: machineMeasuresIn('x.tsx', rendering),
    plain: machineMeasuresIn('x.tsx', plain),
  }

  // Assert
  expect(found).toEqual({
    ch: ['a length in ch or ex, or the prose measure'],
    prose: ['a length in ch or ex, or the prose measure'],
    arrow: ['a character that the served faces lack'],
    tickEscape: ['a character that the served faces lack'],
    triangleEscape: ['a character that the served faces lack'],
    otherEscape: [],
    rendering: ['a text-rendering of its own'],
    plain: [],
  })
})

test('finds Geist Mono set at a size where the runner lifts its lines a pixel (14px and 15px), and not at 12px, 13px or 16px, nor a rule that sets no size or another face', () => {
  // Arrange
  const mono14 =
    ".tr { font-family: 'Geist Mono', monospace; font-size: 14px; }"
  const mono14Rem =
    ".tr { font-size: 0.875rem; font-family: 'Geist Mono', ui-monospace, monospace; }"
  const mono15 = ".tr { font-family: 'Geist Mono'; font-size: 15px; }"
  const mono13 =
    ".tr { font-family: 'Geist Mono', monospace; font-size: 0.8125rem; }"
  const mono12 =
    ".tr { font-family: 'Geist Mono', monospace; font-size: 12px; }"
  const mono16 =
    ".tr { font-family: 'Geist Mono', monospace; font-size: 1rem; }"
  const noSize = ".tr { font-family: 'Geist Mono', monospace; }"
  const sans14 =
    ".tr { font-family: 'Albert Sans', sans-serif; font-size: 14px; }"

  // Act
  const found = {
    mono14: liftedMonoSizesIn(mono14),
    mono14Rem: liftedMonoSizesIn(mono14Rem),
    mono15: liftedMonoSizesIn(mono15),
    mono13: liftedMonoSizesIn(mono13),
    mono12: liftedMonoSizesIn(mono12),
    mono16: liftedMonoSizesIn(mono16),
    noSize: liftedMonoSizesIn(noSize),
    sans14: liftedMonoSizesIn(sans14),
  }

  // Assert
  expect(found).toEqual({
    mono14: ['Geist Mono at 14px, whose descent the runner rounds down'],
    mono14Rem: ['Geist Mono at 14px, whose descent the runner rounds down'],
    mono15: ['Geist Mono at 15px, whose descent the runner rounds down'],
    mono13: [],
    mono12: [],
    mono16: [],
    noSize: [],
    sans14: [],
  })
})

test('finds a class list that sets font-mono at text-sm, 14px or 15px, and not one at text-xs, 13px or 16px, nor a list with another face', () => {
  // Arrange
  const sm = 'const A = "rounded bg-white/10 font-mono text-sm leading-5"'
  const smInVariant = "const A = 'font-mono sm:text-sm'"
  const fourteen = 'const A = `font-mono text-[14px] leading-4`'
  const fifteen = 'const A = "text-[15px] font-mono"'
  const thirteen = 'const A = "font-mono text-[13px] leading-4"'
  const extraSmall = 'const A = "font-mono text-xs leading-4"'
  const sixteen = 'const A = "font-mono text-base"'
  const sans = 'const A = "font-sans text-sm leading-5"'
  const monoNoSize = 'const A = "font-mono leading-4"'

  // Act
  const found = {
    sm: liftedMonoClassesIn(sm).length,
    smInVariant: liftedMonoClassesIn(smInVariant).length,
    fourteen: liftedMonoClassesIn(fourteen).length,
    fifteen: liftedMonoClassesIn(fifteen).length,
    thirteen: liftedMonoClassesIn(thirteen).length,
    extraSmall: liftedMonoClassesIn(extraSmall).length,
    sixteen: liftedMonoClassesIn(sixteen).length,
    sans: liftedMonoClassesIn(sans).length,
    monoNoSize: liftedMonoClassesIn(monoNoSize).length,
  }

  // Assert
  expect(found).toEqual({
    sm: 1,
    smInVariant: 1,
    fourteen: 1,
    fifteen: 1,
    thirteen: 0,
    extraSmall: 0,
    sixteen: 0,
    sans: 0,
    monoNoSize: 0,
  })
})

test('lets a page that is about a machine face or about the ch unit say so in its markup, and not one that gives no reason or only a short one', () => {
  // Arrange
  const aboutFaces =
    '<main data-machine-face="the page is about the machine own serif face"></main><style>.a { font-family: Georgia, serif; }</style>'
  const aboutLengths =
    '<main data-machine-length="the page is about the measure of a reading column"><p style="max-width: 65ch">Hi</p></main>'
  const noReason =
    '<main data-machine-face=""></main><style>.a { font-family: Georgia, serif; }</style>'
  const shortReason =
    '<main data-machine-length="subject"><p style="max-width: 65ch">Hi</p></main>'

  // Act
  const found = {
    aboutFaces: machineMeasuresIn('x.html', aboutFaces),
    aboutLengths: machineMeasuresIn('x.html', aboutLengths),
    noReason: machineMeasuresIn('x.html', noReason),
    shortReason: machineMeasuresIn('x.html', shortReason),
  }

  // Assert
  expect(found).toEqual({
    aboutFaces: [],
    aboutLengths: [],
    noReason: ['a font family that starts with Georgia'],
    shortReason: ['a length in ch or ex, or the prose measure'],
  })
})

test('keeps the rules of the specimen document that give every control the page text-rendering and every specimen the served mono and sans faces, for what a variable, a reset and a Tailwind utility read', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const keeps = {
    controlsTakeThePageRendering:
      /:where\(button, input, select, textarea[^)]*\)\s*\{\s*text-rendering:\s*inherit;/u.test(
        document,
      ),
    pageRendering: /text-rendering:\s*geometricPrecision;/u.test(document),
    monoOnTheBody:
      /body\.specimen-body\s*\{[^}]*--font-mono:\s*'Geist Mono'[^}]*--default-mono-font-family:\s*var\(--font-mono\);/u.test(
        document,
      ),
    // Tailwind's `font-mono` reads `--blume-font-mono`, which Blume gives the machine's stack on `:root`
    monoForTheUtility:
      /body\.specimen-body\s*\{[^}]*--blume-font-mono:\s*var\(--font-mono\);/u.test(
        document,
      ),
    // And `font-sans` reads `--blume-font-body`
    sansForTheUtility:
      /body\.specimen-body\s*\{[^}]*--blume-font-body:\s*'Albert Sans'/u.test(
        document,
      ),
  }

  // Assert
  expect(keeps).toEqual({
    controlsTakeThePageRendering: true,
    pageRendering: true,
    monoOnTheBody: true,
    monoForTheUtility: true,
    sansForTheUtility: true,
  })
})

test('finds a declaration that starts with the machine monospace face in a style sheet, a style attribute, a class and a style object, and none that starts with Geist Mono, names a sans face or only quotes the declaration in a sentence', () => {
  // Arrange
  const sheet =
    '<style>.a { font-family: ui-monospace, "SF Mono", monospace; }</style>'
  const attribute = '<p style="font-family: Menlo, monospace">Hi</p>'
  const generic =
    '<style>.a { font: 13px/1.5 monospace; font-family: monospace; }</style>'
  const aClass = '<p class="[font-family:Consolas,monospace]">Hi</p>'
  const styleObject =
    '<p style={{ fontFamily: "Courier New, monospace" }}>Hi</p>'
  const served =
    "<style>.a { font-family: 'Geist Mono', ui-monospace, monospace; }</style>"
  const sans = '<style>.a { font-family: system-ui, sans-serif; }</style>'
  const quoted =
    '<p>Write <code>font-family: ui-monospace, monospace</code>.</p>'
  const writtenWithAReference =
    '<p style="font&#45;family: Menlo, monospace">Hi</p>'
  const writtenWithAHexadecimalReference =
    '<p style="font&#x2d;family: Menlo, monospace">Hi</p>'
  const writtenWithAReferenceForALetter =
    '<p style="f&#111;nt-family: Menlo, monospace">Hi</p>'
  const writtenWithAnUpperCaseReference =
    '<p STYLE="FONT&#X2D;FAMILY: Menlo, monospace">Hi</p>'
  const writtenWithAReferenceAndNoSemicolon =
    '<p style="font&#45family: Menlo, monospace">Hi</p>'
  const writesNoFamily = '<p style="color: red">Menlo, monospace</p>'

  // Act
  const found = {
    sheet: machineMonospaceIn('x.html', sheet),
    attribute: machineMonospaceIn('x.html', attribute),
    generic: machineMonospaceIn('x.html', generic),
    aClass: machineMonospaceIn('x.tsx', aClass),
    styleObject: machineMonospaceIn('x.tsx', styleObject),
    served: machineMonospaceIn('x.html', served),
    sans: machineMonospaceIn('x.html', sans),
    quoted: machineMonospaceIn('x.html', quoted),
    writtenWithAReference: machineMonospaceIn('x.html', writtenWithAReference),
    writtenWithAHexadecimalReference: machineMonospaceIn(
      'x.html',
      writtenWithAHexadecimalReference,
    ),
    writtenWithAReferenceForALetter: machineMonospaceIn(
      'x.html',
      writtenWithAReferenceForALetter,
    ),
    writtenWithAnUpperCaseReference: machineMonospaceIn(
      'x.html',
      writtenWithAnUpperCaseReference,
    ),
    writtenWithAReferenceAndNoSemicolon: machineMonospaceIn(
      'x.html',
      writtenWithAReferenceAndNoSemicolon,
    ),
    writesNoFamily: machineMonospaceIn('x.html', writesNoFamily),
  }

  // Assert
  expect(found).toEqual({
    sheet: ['a machine monospace face first: ui-monospace'],
    attribute: ['a machine monospace face first: Menlo'],
    generic: ['a machine monospace face first: monospace'],
    aClass: ['a machine monospace face first: Consolas'],
    styleObject: ['a machine monospace face first: Courier New'],
    served: [],
    sans: [],
    quoted: [],
    writtenWithAReference: ['a machine monospace face first: Menlo'],
    writtenWithAHexadecimalReference: ['a machine monospace face first: Menlo'],
    writtenWithAReferenceForALetter: ['a machine monospace face first: Menlo'],
    writtenWithAnUpperCaseReference: ['a machine monospace face first: Menlo'],
    writtenWithAReferenceAndNoSemicolon: [
      'a machine monospace face first: Menlo',
    ],
    writesNoFamily: [],
  })
})
