import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path/posix'

import { Window } from 'happy-dom'
import { expect, test } from 'vitest'

import { VARIANT } from '../lib/schemas.ts'

/**
 * The first day of the variants whose specimens this test reads. A still is recorded on one machine and compared on
 * another (`DESIGN.md`, "Specimens"), and the causes below are the ones that a specimen's own text shows: each made a
 * box come out a pixel apart on the Linux runner (#142, #154, #158). A specimen added from this day on has none of
 * them; the specimens before it are left as they are, since most of them stand on the runner as they are.
 */
const CHECKED_FROM = '2026-12-07'

/** The faces the specimen document serves, which a family list may start with. */
const SERVED_FACE = /^(?:Albert Sans|Geist Mono)$/u

/** What a family list may start with besides a served face: a value that is taken from the page. */
const INHERITED_FAMILY = /^(?:inherit|initial|unset|var\(.*)$/u

/** The characters that the served faces lack, which a machine draws in its own face at its own width. */
const MISSING_CHARACTERS = /[←→↑↓▾›‹✓]/u

/** A length in `ch` or `ex`, which comes to a different thousandth on each machine, or Tailwind's 65ch measure. */
const MACHINE_LENGTH =
  /(?<![\w.#-])\d*\.?\d+(?:ch|ex)(?![\w-])|max-w-prose|(?<![\w-])prose(?![\w-])/u

/** A `text-rendering` that is not the page's own (`geometricPrecision`) or taken from it. */
const OWN_TEXT_RENDERING =
  /text-rendering:\s*(?!geometricPrecision\b|inherit\b)[a-z]+/iu

/** A `font-family` declaration in a style sheet or in a class written as `[font-family:…]`. */
const FONT_FAMILY_DECLARATION = /font-family:\s*([^;}\]\n]+)/giu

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
}[] = [
  {
    pattern: MISSING_CHARACTERS,
    words: 'a character that the served faces lack',
  },
  {
    pattern: MACHINE_LENGTH,
    words: 'a length in ch or ex, or the prose measure',
  },
  { pattern: OWN_TEXT_RENDERING, words: 'a text-rendering of its own' },
]

/**
 * Lists the font families of a file's text that start with a face the page does not serve: it is drawn in the machine's
 * own face.
 *
 * @param text - The file's text.
 * @returns One line for each declaration, none for a file whose families all start with a served face.
 */
function unservedFamiliesIn(text: string): string[] {
  return [...text.matchAll(FONT_FAMILY_DECLARATION)]
    .map(
      (declaration) =>
        // A class writes a space as an underscore (`[font-family:Geist_Mono,monospace]`), and a family may be quoted
        (declaration[1] ?? '')
          .split(',')[0]
          ?.replaceAll('_', ' ')
          .replaceAll(/["'`]/gu, '')
          .trim() ?? '',
    )
    .filter(
      (first) => !SERVED_FACE.test(first) && !INHERITED_FAMILY.test(first),
    )
    .map((first) => `a font family that starts with ${first}`)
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
    ...unservedFamiliesIn(text),
    ...CAUSES_OF_THE_TEXT.filter(({ pattern }) => pattern.test(text)).map(
      ({ words }) => words,
    ),
    // Markup says its fields' widths in its own style sheet
    ...(fileName.endsWith('.html') ? fieldsWithoutWidthIn(text) : []),
  ]
}

/** A test beside a specimen's code: it is no part of the specimen. */
const TEST_FILE = /\.test\.tsx?$/u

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
    return existsSync(path) ? [{ path, text: readFileSync(path, 'utf8') }] : []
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
    .map((file) => ({ path: file, text: readFileSync(file, 'utf8') }))
}

/**
 * Lists the specimen of every variant that this test reads: the variants added on or after {@link CHECKED_FROM}.
 *
 * @returns The `specimen` key of each, such as `drawer/Push.tsx`.
 */
function specimensToCheck(): string[] {
  return readdirSync('variants', { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.json'))
    .map((path) =>
      VARIANT.parse(JSON.parse(readFileSync(join('variants', path), 'utf8'))),
    )
    .filter((variant) => (variant.added ?? '') >= CHECKED_FROM)
    .map((variant) => variant.specimen)
    .toSorted()
}

test('has no specimen added from 7 December on that shows a cause of a box that differs between machines: a field with no width, a ch length, a machine face, a character the faces lack, a text-rendering of its own', () => {
  // Arrange
  const specimens = specimensToCheck()

  // Act
  const causes = [...new Set(specimens)].flatMap((specimen) =>
    filesOfSpecimen(specimen).flatMap((file) =>
      machineMeasuresIn(file.path, file.text).map(
        (cause) => `${file.path}: ${cause}`,
      ),
    ),
  )

  // Assert
  expect(causes).toEqual([])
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

test('finds a ch length, the prose measure, a character the faces lack and a text-rendering of its own, and none in plain text of pixels', () => {
  // Arrange
  const ch = '<p style="max-width: 60ch">Hi</p>'
  const prose = '<p class="max-w-prose">Hi</p>'
  const arrow = '<span>Next →</span>'
  const rendering = '.a { text-rendering: optimizeLegibility; }'
  const plain =
    '<p style="max-width: 572px; text-rendering: geometricPrecision">Hi</p>'

  // Act
  const found = {
    ch: machineMeasuresIn('x.tsx', ch),
    prose: machineMeasuresIn('x.tsx', prose),
    arrow: machineMeasuresIn('x.tsx', arrow),
    rendering: machineMeasuresIn('x.tsx', rendering),
    plain: machineMeasuresIn('x.tsx', plain),
  }

  // Assert
  expect(found).toEqual({
    ch: ['a length in ch or ex, or the prose measure'],
    prose: ['a length in ch or ex, or the prose measure'],
    arrow: ['a character that the served faces lack'],
    rendering: ['a text-rendering of its own'],
    plain: [],
  })
})

test('keeps the rules of the specimen document that give every control the page text-rendering and every specimen the served mono face', () => {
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
  }

  // Assert
  expect(keeps).toEqual({
    controlsTakeThePageRendering: true,
    pageRendering: true,
    monoOnTheBody: true,
  })
})
