import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { z } from 'zod'

/** One definition of webref's CSS data: a name, and the grammar of its value where the spec gives one. */
const CSS_DEFINITION = z.object({
  name: z.string(),
  syntax: z.string().optional(),
})

/**
 * The part of webref's `css.json` (`@webref/css`, every CSS feature of every spec, scraped by the W3C's webref) that
 * holds CSS's names: the properties, the at-rules with their descriptors (`@media`'s descriptors are the media
 * features), and the types and functions a value's grammar names.
 */
const CSS_DEFINITIONS = z.object({
  properties: z.array(CSS_DEFINITION),
  atrules: z.array(
    CSS_DEFINITION.extend({ descriptors: z.array(CSS_DEFINITION) }),
  ),
  types: z.array(CSS_DEFINITION),
  functions: z.array(CSS_DEFINITION),
  selectors: z.array(CSS_DEFINITION),
})

/** The definitions {@link cssNamesOf} reads the names from. */
type CssDefinitions = z.infer<typeof CSS_DEFINITIONS>

/** CSS's names that hold a hyphen, by how a sentence uses them. */
interface CssNames {
  /**
   * The properties, the descriptors of every at-rule and the media features (`view-transition-name`, `font-display`,
   * `prefers-reduced-motion`): words of CSS alone, so a sentence that writes one names CSS.
   */
  readonly names: ReadonlySet<string>
  /**
   * The keywords that a value of a property, a descriptor or a media feature takes (`keep-all`, `no-preference`), and
   * the names of the functions a value calls, written without their brackets (`cubic-bezier`). Some are English words
   * too (`full-width`, `right-to-left`, `sans-serif`, `cross-fade`): a sentence names CSS with one only where it speaks
   * of CSS ({@link cssNamesIn}).
   */
  readonly valueWords: ReadonlySet<string>
  /** The selectors and the at-rules, written with their sign (`:focus-visible`, `::file-selector-button`, `@font-face`). */
  readonly signedNames: ReadonlySet<string>
}

/** A keyword of a value's grammar: a word joined by hyphens outside a type's angle brackets, and no function's name. */
const GRAMMAR_KEYWORD = /(?<![\w'<-])[a-z][a-z0-9]*(?:-[a-z0-9]+)+(?![\w(-])/gu

/** A type or a function that a grammar names (`<display-legacy>`, `<cubic-bezier()>`), or a property's value (`<'grid-template-rows'>`). */
const GRAMMAR_REFERENCE = /<'?([a-z0-9-]+(?:\(\))?)'?(?:\s[^>]*)?>/gu

/** What a grammar holds that is no keyword: the text of a type's brackets, and a quoted character (`','`). */
const NOT_A_KEYWORD = /<[^>]*>|'[^']*'/gu

/** The brackets after a function's name in webref's data (`cubic-bezier()`). */
const FUNCTION_BRACKETS = /\(\)$/u

/** A selector or an at-rule with its sign that holds a hyphen, and no prefix of one browser (`:focus-visible`, `@font-face`). */
const SIGNED_NAME = /^(?::{1,2}|@)[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/u

/** A name of CSS that holds a hyphen, and no prefix of one browser (`-webkit-box`). */
const HYPHENATED_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/u

/**
 * Reads the keywords that the given grammars take, and those of every type, function or property value they name, and
 * so on down: the keywords of `word-break` (`break-all`, `keep-all`), and those `transition-timing-function` reaches
 * through `<easing-function>` (`ease-in-out`, `jump-start`).
 *
 * @param grammars - The grammars of the properties, the descriptors and the media features.
 * @param definitions - The definitions, whose types, functions and properties a grammar names.
 * @returns The keywords that hold a hyphen.
 */
function keywordsReachedFrom(
  grammars: readonly string[],
  definitions: CssDefinitions,
): Set<string> {
  const grammarsByName = new Map<string, string[]>()
  // Each type, function and property under the name a grammar calls it by
  for (const definition of [
    ...definitions.types,
    ...definitions.functions,
    ...definitions.properties,
  ]) {
    grammarsByName.set(definition.name, [
      ...(grammarsByName.get(definition.name) ?? []),
      definition.syntax ?? '',
    ])
  }
  const keywords = new Set<string>()
  const named = new Set<string>()
  const toRead = [...grammars]
  // Each grammar once, with those it names after it
  for (
    let grammar = toRead.pop();
    grammar !== undefined;
    grammar = toRead.pop()
  ) {
    // Each type, function or property value it names, read once
    for (const [, name = ''] of grammar.matchAll(GRAMMAR_REFERENCE)) {
      // A name already read adds nothing
      if (!named.has(name)) {
        named.add(name)
        toRead.push(...(grammarsByName.get(name) ?? []))
      }
    }
    // Each keyword of the grammar itself
    for (const [keyword] of grammar
      .replaceAll(NOT_A_KEYWORD, ' ')
      .matchAll(GRAMMAR_KEYWORD)) {
      keywords.add(keyword)
    }
  }
  return keywords
}

/**
 * Reads CSS's names that hold a hyphen from webref's definitions: the names of the properties, of every at-rule's
 * descriptors and of the media features, and the keywords their values take.
 *
 * It exists so that what says a word is a CSS name is a complete source, every spec's definitions, and no list kept by
 * hand as names are met (#1072). {@link readCssNames} calls it on the package's file, and the tests of the words of the
 * pages and the specimens read the names through that.
 *
 * @param definitions - Webref's `css.json`, as parsed JSON.
 * @returns The names, and the words of values.
 * @throws When the data lacks one of the five lists (properties, at-rules, types, functions, selectors), or a
 * definition lacks its name.
 *
 * @example
 * ```ts
 * cssNamesOf({ properties: [{ name: 'word-break', syntax: 'normal | keep-all' }], atrules: [], types: [], functions: [], selectors: [] })
 * // => { names: Set { 'word-break' }, valueWords: Set { 'keep-all' }, signedNames: Set {} }
 * ```
 */
export function cssNamesOf(definitions: unknown): CssNames {
  const parsed = CSS_DEFINITIONS.parse(definitions)
  const descriptors = parsed.atrules.flatMap((rule) => rule.descriptors)
  const named = [...parsed.properties, ...descriptors]
  return {
    names: new Set(
      named
        .map((definition) => definition.name)
        .filter((name) => HYPHENATED_NAME.test(name)),
    ),
    valueWords: new Set([
      ...keywordsReachedFrom(
        named.map((definition) => definition.syntax ?? ''),
        parsed,
      ),
      ...parsed.functions
        .map((definition) => definition.name.replace(FUNCTION_BRACKETS, ''))
        .filter((name) => HYPHENATED_NAME.test(name)),
    ]),
    signedNames: new Set(
      [...parsed.selectors, ...parsed.atrules]
        .map((definition) => definition.name.replace(FUNCTION_BRACKETS, ''))
        .filter((name) => SIGNED_NAME.test(name)),
    ),
  }
}

/** The names, once read: every test of a file reads them from one parse of the package's file. */
let namesOfThePackage: CssNames | undefined

/**
 * Gives CSS's names from the development dependency `@webref/css` (its `css.json`), read once for the process.
 *
 * The test of the sentences the pages draw (`lib/content-names.test.ts`) and the read of the specimens' sentences
 * (`tests/site/specimen-fit.spec.ts`) call it.
 *
 * @returns The names, and the words of values ({@link cssNamesOf}).
 *
 * @example
 * ```ts
 * readCssNames().names.has('view-transition-name') // => true
 * ```
 */
export function readCssNames(): CssNames {
  namesOfThePackage ??= cssNamesOf(
    JSON.parse(
      readFileSync(
        createRequire(import.meta.url).resolve('@webref/css/css.json'),
        'utf8',
      ),
    ),
  )
  return namesOfThePackage
}

/**
 * A word joined by hyphens that a sentence writes, which no path, address, file or id holds, with a selector's or an
 * at-rule's sign: alone (`:focus-visible`, `@font-face`) or written on an element (the `:focus-visible` of
 * `button:focus-visible`).
 */
const WORD_WITH_HYPHENS =
  /(?:(?<=[\w\])])::?|(?<![\w`/.#@:-])(?::{1,2}|@)?)[a-z][a-z0-9]*(?:-[a-z0-9]+)+(?![\w-])/gu

/** A word joined by hyphens anywhere in a text, in code or a quotation as well: what tells that the text speaks of CSS. */
const ANY_WORD_WITH_HYPHENS = /[a-z][a-z0-9]*(?:-[a-z0-9]+)+/gu

/**
 * The words that say a text is about CSS's names: CSS itself, or a word it calls a value, a keyword or a function, the
 * first letter of the three in either case, since a sentence may begin with one. A property of one word ("font",
 * "color") is no such word: English writes it too, and "a sans-serif font" is English.
 */
const WORDS_OF_CSS = /\b(?:CSS|[Vv]alues?|[Kk]eywords?|[Ff]unctions?)\b/u

/**
 * The words of a CSS value that English writes too, each with a sentence of the catalog that writes it as English: a
 * sentence names CSS with one only where it speaks of CSS ({@link cssNamesIn}). The source says what CSS is; this says
 * which of its words are English as well, and `lib/content-names.test.ts` holds each to its sentence, so that a word
 * leaves the list when the catalog no longer writes it as English.
 */
export const ENGLISH_TOO: ReadonlyMap<string, string> = new Map([
  ['cross-fade', 'the default cross-fade of a view transition'],
  ['full-width', 'Each choice is a full-width row'],
  ['left-to-right', 'keeps its own left-to-right order'],
  ['right-to-left', 'In right-to-left text the chevron'],
  ['sans-serif', 'the classes of sans-serif type'],
])

/**
 * Tells whether a sentence speaks of CSS: it names a property, a descriptor or a media feature of words joined by
 * hyphens (`font-family`; a name of one word, "font", is English too), in words or in code, or it says CSS, a value, a
 * keyword or a function.
 *
 * @param context - The sentence, with what it is about.
 * @param names - CSS's names.
 * @returns Whether a word that English writes too is a CSS name there.
 */
function speaksOfCss(context: string, names: CssNames): boolean {
  return (
    WORDS_OF_CSS.test(context) ||
    Array.from(context.matchAll(ANY_WORD_WITH_HYPHENS)).some(([word]) =>
      names.names.has(word),
    )
  )
}

/**
 * Tells whether the source names a word, written as a sentence writes it: a property, a descriptor, a media feature, a
 * keyword of a value or a function's name, or a selector or an at-rule with its sign.
 *
 * @param word - A word joined by hyphens, with its sign if it has one.
 * @param names - CSS's names.
 * @returns Whether CSS names it.
 */
function isCssName(word: string, names: CssNames): boolean {
  return (
    names.names.has(word) ||
    names.valueWords.has(word) ||
    names.signedNames.has(word)
  )
}

/**
 * Lists the words of CSS that a run of a sentence writes as words: a property, a descriptor, a media feature, a keyword
 * of a value or a function's name, or a selector or an at-rule with its sign (`:focus-visible`, also written on an
 * element, as in `button:focus-visible`), wherever it stands. A
 * word that English writes too ({@link ENGLISH_TOO}) is one only where its sentence speaks of CSS: "a full-width row"
 * and "right-to-left text" are words, "the `text-transform` values uppercase and full-width" names CSS. A word that CSS
 * does not name ("signed-in") is never one, and neither is a name in a path, an address or a file.
 *
 * The test of the sentences the pages draw and the read of the specimens' sentences call it on the words a page draws
 * as plain words, with the sentence they stand in.
 *
 * @param words - A run of a sentence that the page draws as plain words.
 * @param context - The whole sentence, with what it is about (a Look for line's source title), which says whether it
 * speaks of CSS.
 * @param names - CSS's names ({@link readCssNames}).
 * @returns The CSS names the run writes as words, in the order they stand.
 *
 * @example
 * ```ts
 * cssNamesIn('each curve named by the cubic-bezier it runs', 'each curve named by the cubic-bezier it runs', names)
 * // => ['cubic-bezier']
 * cssNamesIn('a full-width row', 'a full-width row', names) // => []
 * ```
 */
export function cssNamesIn(
  words: string,
  context: string,
  names: CssNames,
): string[] {
  return Array.from(words.matchAll(WORD_WITH_HYPHENS), ([word]) => word).filter(
    (word) =>
      isCssName(word, names) &&
      (!ENGLISH_TOO.has(word) || speaksOfCss(context, names)),
  )
}
