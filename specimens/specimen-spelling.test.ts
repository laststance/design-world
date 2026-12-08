import { readFileSync, readdirSync } from 'node:fs'

import { expect, test } from 'vitest'

import { BRITISH_OF, americanSpellingsIn } from '../lib/writing-rules.ts'
import { mayHold } from '../text-words.ts'

import { shownFiles, shownIn } from './shown-words.ts'

/**
 * The site's own sentences are British (`DESIGN.md`, "The site's words", `DW3103`), and the catalog judges the pages and
 * the variants' files. A specimen is neither, and its sentences and labels stood in American spelling in twenty files
 * ("The same two colors at three angles", "Fill color", "In grayscale", "Centered": the visual scan of production,
 * finding `v1-scan-P01-6`). This test reads what a reader sees of every specimen (`shown-words.ts`: the text of an
 * `.html` specimen, and the text between tags, the shown attributes and the sentences of a `.ts` or `.tsx` one, with no
 * code, no class list and no value an input sends) and fails on an American spelling in it, with the one rule of the
 * pages ({@link americanSpellingsIn}).
 *
 * What keeps its spelling, because it is a name and no sentence: a CSS name written with hyphens, code, a term between
 * double quotes (the rule of the pages), a token written with dots (`color.accent`), a text that is the name of an
 * entry of the Atlas (the heading "Color well" over the specimen of that entry), and the few names in
 * {@link ALLOWED_SPELLINGS}, each with its reason. A sentence that says one of these names in the middle of its words
 * quotes it, or sets it in `code`.
 */

/** A phrase that a specimen spells as its source or its own made-up world does, with the folder it stands in. */
interface AllowedSpelling {
  /** The folder of the specimens, from the project's root, whose files may hold the phrase. */
  readonly scope: string
  /** The phrase as the specimen writes it. */
  readonly phrase: string
  /** Why it is a name and no sentence. */
  readonly reason: string
}

/**
 * The names that a specimen keeps in American spelling. A proof fails on an allowance that no file of its scope
 * writes any more, so the list never holds a phrase that has gone.
 */
const ALLOWED_SPELLINGS: readonly AllowedSpelling[] = [
  {
    scope: 'specimens/categorical-palette/',
    phrase: 'CSS Color 4',
    reason:
      'The title of the W3C specification that sets the smallest difference two colours must have.',
  },
  {
    scope: 'specimens/color-gamut/',
    phrase: 'CSS Color 4',
    reason: 'The title of the W3C specification of the gamut map.',
  },
  {
    scope: 'specimens/confirmation-dialog/',
    phrase: 'Harbor',
    reason:
      'Harbor Notes is the name of the made-up project that the dialogs delete, transfer and clean, in every sentence and in the slug a reader types to confirm it.',
  },
  {
    scope: 'specimens/confirmation-dialog/',
    phrase: 'harbor',
    reason:
      'The first letters of the slug (`harbor-notes`) that a reader types to confirm the deletion, shown typed into a sample.',
  },
  {
    scope: 'specimens/flexbox-layout/',
    phrase: 'Center',
    reason:
      'The label of the option that sets the keyword `center` on the flex box: the option is named after the CSS value.',
  },
  {
    scope: 'specimens/text-alignment/',
    phrase: 'center',
    reason:
      'The label of the option that sets `text-align: center`: the option is named after the CSS value.',
  },
]

/** A token written with dots, as a design token's path is (`color.accent`, `lw.sys.color.primary`): a name of the code. */
const DOTTED_TOKEN = /(?<![\p{L}\p{N}_])[\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_-]+)+/gu

/** The folder that holds one folder of variants for each entry of the Atlas, named by the entry's id. */
const VARIANTS_FOLDER = 'variants'

/**
 * Lists the names of the Atlas's entries as a heading over a specimen writes them: an entry's id with its hyphens read
 * as spaces (`hex-color-code` is "hex color code"), in lower case.
 *
 * @returns The names, in lower case.
 *
 * @example
 * ```ts
 * entryNames() // => ['accent color', 'hex color code', …]
 * ```
 */
function entryNames(): Set<string> {
  return new Set(
    readdirSync(VARIANTS_FOLDER).map((entryId) => entryId.replaceAll('-', ' ')),
  )
}

/**
 * Takes out of a shown string the words that {@link ALLOWED_SPELLINGS} allows in a file.
 *
 * @param file - The file's path.
 * @param shown - A string a reader sees.
 * @returns The string without the allowed phrases of the file.
 */
function withoutAllowedSpellings(file: string, shown: string): string {
  return ALLOWED_SPELLINGS.filter(({ scope }) => file.startsWith(scope)).reduce(
    (rest, { phrase }) => rest.replaceAll(phrase, ' '),
    shown,
  )
}

/**
 * Finds the American spellings in the words that a file of a specimen shows.
 *
 * @param file - The file's path from the project's root: `.html`, `.ts` or `.tsx`.
 * @param text - The file's text.
 * @param names - The names of the Atlas's entries, in lower case ({@link entryNames}).
 * @returns One line for each spelling, naming the file, the word to write and the words around it. None for a file that
 *   shows none, and none for a file whose text holds no word of the rule (it is not parsed).
 *
 * @example
 * ```ts
 * americanSpellingsOfSpecimen('specimens/x/a.html', '<p>The same two colors.</p>', new Set())
 * // => ['specimens/x/a.html: "colors" is "colours" in "The same two colors."']
 * ```
 */
function americanSpellingsOfSpecimen(
  file: string,
  text: string,
  names: ReadonlySet<string>,
): string[] {
  // A text that holds no American word is never parsed
  if (
    !mayHold(wordsThatMayHoldASpelling(file, text), AMERICAN_SPELLINGS_ANYWHERE)
  ) {
    return []
  }
  return shownIn(file, text, { isProse: true }).flatMap((raw) => {
    const words = withoutAllowedSpellings(file, raw.replaceAll(/\s+/gu, ' '))
      .replaceAll(DOTTED_TOKEN, ' ')
      .replaceAll(/\s+/gu, ' ')
      .trim()
    // A text that is the name of an entry is a name, and keeps the spelling of its source
    if (names.has(words.toLowerCase())) {
      return []
    }
    return americanSpellingsIn(words).map(
      ({ word, british }) =>
        `${file}: "${word}" is "${british}" in "${words.slice(0, 80)}"`,
    )
  })
}

/**
 * Every American spelling of the rule's own table, as a whole word that no hyphen joins to another (`accent-color` and
 * `items-center` are names of the code): a file whose text holds none of them shows none, so it is never parsed (the
 * parser is the cost of the test, several times higher under coverage, and a test of the unit suite may not take over 2 s
 * in CI). The words are sound because the rule finds a spelling only as a whole word of the table.
 */
const AMERICAN_SPELLINGS_ANYWHERE = new RegExp(
  `(?<![\\p{L}\\p{N}_-])(?:${[...BRITISH_OF.keys()].join('|')})(?![\\p{L}\\p{N}_-])`,
  'iu',
)

/** A style sheet of a fragment of markup, whose words are its `content` strings and whose property names are code. */
const STYLE_BLOCK = /<style[\s\S]*?<\/style>/gu

/** A `content` declaration of a style sheet with a string, which a rule paints as words. */
const PAINTED_STRING = /content\s*:\s*(?:"[^"]*"|'[^']*')/gu

/**
 * Takes the code out of a file's text before the cheap look for a spelling: a style sheet keeps only the strings it paints
 * with `content`, since its property names (`color`, `center`) are no words a reader reads.
 *
 * @param file - The file's path.
 * @param text - The file's text.
 * @returns The text that can hold a spelling a reader sees.
 *
 * @example
 * ```ts
 * wordsThatMayHoldASpelling('x.html', '<p>Go</p><style>.a { color: red; content: "Colour" }</style>')
 * // => '<p>Go</p>content: "Colour"'
 * ```
 */
function wordsThatMayHoldASpelling(file: string, text: string): string {
  // Only markup holds a style sheet that is no words
  if (!file.endsWith('.html')) {
    return text
  }
  return text.replaceAll(STYLE_BLOCK, (block) =>
    (block.match(PAINTED_STRING) ?? []).join(' '),
  )
}

test('writes every sentence and label of a specimen in British spelling, so that a specimen reads as the pages that hold it', () => {
  // Arrange
  const files = shownFiles().filter((file) => !file.endsWith('.json'))
  const names = entryNames()

  // Act
  const found = files.flatMap((file) =>
    americanSpellingsOfSpecimen(file, readFileSync(file, 'utf8'), names),
  )

  // Assert
  expect(files.length).toBeGreaterThan(900)
  expect(found).toEqual([])
})

test('finds an American spelling in the text, the attributes and the painted words of a fragment of markup, and not in code, a quoted term, a CSS name or a token', () => {
  // Arrange
  const markup =
    '<p>The same two colors at three angles.</p><button aria-label="Fill color">Go</button><style>.a::before { content: "Centered" }</style>' +
    '<p>Set <code>color</code> and <kbd>gray</kbd>, say "color" as the source does, use accent-color, and read lw.sys.color.primary.</p>' +
    '<input type="radio" value="center">'

  // Act
  const found = americanSpellingsOfSpecimen(
    'specimens/x/a.html',
    markup,
    new Set(),
  )

  // Assert
  expect(found).toEqual([
    'specimens/x/a.html: "Centered" is "Centred" in "Centered"',
    'specimens/x/a.html: "color" is "colour" in "Fill color"',
    'specimens/x/a.html: "colors" is "colours" in "The same two colors at three angles."',
  ])
})

test('finds an American spelling in the text between tags, the shown attributes and a sentence of a module, and not in a class list, a CSS rule or a single word of the code', () => {
  // Arrange
  const module = [
    "const SENTENCE = 'The slow clock of the harbor'",
    "const CLASSES = 'flex items-center justify-center text-center'",
    "const RULE = '.a { color: red; align-items: center }'",
    "const WORD = 'center'",
    "export const view = <p aria-label='Neighbor list' className='color'>Gray <code>color</code> value</p>",
  ].join('\n')

  // Act
  const found = americanSpellingsOfSpecimen(
    'specimens/x/a.tsx',
    module,
    new Set(),
  )

  // Assert
  expect(found).toEqual([
    'specimens/x/a.tsx: "harbor" is "harbour" in "The slow clock of the harbor"',
    'specimens/x/a.tsx: "Neighbor" is "Neighbour" in "Neighbor list"',
    'specimens/x/a.tsx: "Gray" is "Grey" in "Gray"',
  ])
})

test('finds an American spelling in a sentence that holds a semicolon and in the one-word label of a choice of a data list, and not in the value that the choice sends', () => {
  // Arrange
  // The image well's position choices stood in American spelling: its label was one word of a data list, and its
  // sentence held a semicolon, which the read had taken for the mark of a CSS rule (the visual scan of production, `v1-scan-S03-11`)
  const module = [
    "const POSITIONS = [{ value: 'center', label: 'Center' }, { value: 'left', label: 'Left' }]",
    "const SENTENCE = 'Left pushes it to the edge; Center puts it in the middle.'",
    "const RULE = '.a { color: red; align-items: center }'",
  ].join('\n')

  // Act
  const found = americanSpellingsOfSpecimen(
    'specimens/x/a.tsx',
    module,
    new Set(),
  )

  // Assert
  expect(found).toEqual([
    'specimens/x/a.tsx: "Center" is "Centre" in "Center"',
    'specimens/x/a.tsx: "Center" is "Centre" in "Left pushes it to the edge; Center puts it in the middle."',
  ])
})

test('finds an American spelling in a lower-case phrase, a one-word data title, a text input value and a CSS attr() attribute, and not in a radio value or CSS position', () => {
  // Arrange
  const markup =
    '<input value="Seed catalog"><input type="radio" value="center">' +
    '<span data-note="Centered"></span><style>span::after { content: attr(data-note) }</style>'
  const module = [
    "const NOTE = 'grayscale view'",
    "const ITEM = { title: 'Colored', pos: 'left center' }",
    'export const view = <><input defaultValue="Seed catalog" /><input type="radio" value="center" /></>',
  ].join('\n')

  // Act
  const fromMarkup = americanSpellingsOfSpecimen(
    'specimens/x/a.html',
    markup,
    new Set(),
  )
  const fromModule = americanSpellingsOfSpecimen(
    'specimens/x/a.tsx',
    module,
    new Set(),
  )

  // Assert
  expect(fromMarkup).toEqual([
    'specimens/x/a.html: "catalog" is "catalogue" in "Seed catalog"',
    'specimens/x/a.html: "Centered" is "Centred" in "Centered"',
  ])
  expect(fromModule).toEqual([
    'specimens/x/a.tsx: "grayscale" is "greyscale" in "grayscale view"',
    'specimens/x/a.tsx: "Colored" is "Coloured" in "Colored"',
    'specimens/x/a.tsx: "catalog" is "catalogue" in "Seed catalog"',
  ])
})

test('leaves a heading that is the name of an entry of the Atlas and a name that is allowed, and finds the same word in a sentence', () => {
  // Arrange
  const names = entryNames()
  const heading = '<h1>Color well</h1>'
  const sentence = '<p>A small control painted with the color it holds.</p>'
  const allowed = '<p>CSS Color 4 sets it.</p>'

  // Act
  const ofHeading = americanSpellingsOfSpecimen(
    'specimens/color-well/a.html',
    heading,
    names,
  )
  const ofSentence = americanSpellingsOfSpecimen(
    'specimens/color-well/a.html',
    sentence,
    names,
  )
  const ofAllowed = americanSpellingsOfSpecimen(
    'specimens/color-gamut/a.html',
    allowed,
    names,
  )
  const ofAllowedElsewhere = americanSpellingsOfSpecimen(
    'specimens/color-well/a.html',
    allowed,
    names,
  )

  // Assert
  expect(ofHeading).toEqual([])
  expect(ofSentence).toEqual([
    'specimens/color-well/a.html: "color" is "colour" in "A small control painted with the color it holds."',
  ])
  expect(ofAllowed).toEqual([])
  expect(ofAllowedElsewhere).toEqual([
    'specimens/color-well/a.html: "Color" is "Colour" in "CSS Color 4 sets it."',
  ])
})

test('keeps every allowance of a spelling, each still written in a file of its scope', () => {
  // Arrange
  const files = shownFiles().filter((file) => !file.endsWith('.json'))

  // Act
  const unused = ALLOWED_SPELLINGS.filter(
    ({ scope, phrase }) =>
      !files
        .filter((file) => file.startsWith(scope))
        .some((file) =>
          shownIn(file, readFileSync(file, 'utf8'), { isProse: true }).some(
            (shown) => shown.replaceAll(/\s+/gu, ' ').includes(phrase),
          ),
        ),
  ).map(({ scope, phrase }) => `${scope}: ${phrase}`)

  // Assert
  expect(unused).toEqual([])
})
