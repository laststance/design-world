import { readdirSync, readFileSync } from 'node:fs'

import { Window } from 'happy-dom'
import type {
  Document as ParsedDocument,
  Element as ParsedElement,
} from 'happy-dom'
import ts from 'typescript'
import { afterAll, expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'
import { startScanThread } from '../../../lib/findings-without-coverage.ts'
import {
  focusableHeldCopies,
  focusableHeldCopiesIn,
  HELD_COPY_WORDS,
} from '../../../lib/held-copies-scan.ts'
import { HELD_STATE_CLASSES } from '../../../lib/held-states.ts'
import { readStaticSpecimen, staticSpecimens } from '../styles/style-sheets.ts'
import type { StyleRule } from '../styles/style-sheets.ts'

/**
 * The rules the specimens are held to in their own text (`DESIGN.md`, "Specimens: feedback, motion and states"). Each
 * test reads every specimen file of the project, and is proved on one wrong specimen written in the test, so that a
 * scan which found nothing could not pass for one that found it all.
 */

/** What a rule of the specimens' text finds wrong, one line each: the file and what stands there. */
type Findings = string[]

/**
 * Names the rules whose selector asks for the pointer's hover and that no `@media (hover: hover)` holds: on a touch
 * screen a browser keeps `:hover` on the control that was tapped until the next tap elsewhere, so such a control
 * stays lit.
 *
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each such rule.
 *
 * @example
 * ```ts
 * hoverOutsideHoverMedia(readStaticSpecimen('a.html', '<style>.b:hover { color: red }</style>').rules, 'a.html')
 * // => ['a.html: .b:hover']
 * ```
 */
function hoverOutsideHoverMedia(
  rules: readonly StyleRule[],
  file: string,
): Findings {
  return rules
    .filter(({ selector }) => selector.includes(':hover'))
    .filter(
      ({ conditions }) =>
        !conditions.some(
          (condition) =>
            condition.startsWith('@media ') &&
            !/\bnot\b/u.test(condition) &&
            condition.includes('(hover: hover)'),
        ),
    )
    .map(({ selector }) => `${file}: ${selector}`)
}

/**
 * Names the preludes that swallow an at-rule: a selector list that ends in a comma before an `@media` leaves the
 * browser to drop the whole block that follows, so the transition, the press or the hover written there never
 * applies, and nothing else reports it. The reader sees such a block as a prelude that holds an `@` after a selector.
 *
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each distinct prelude, of a rule or of the blocks round it, that holds an `@` and does not
 * start with one.
 *
 * @example
 * ```ts
 * selectorsThatSwallowAnAtRule(readStaticSpecimen('a.html', '<style>.a:active, @media (hover: hover) { .b { color: red } }</style>').rules, 'a.html')
 * // => ['a.html: .a:active, @media (hover: hover)']
 * ```
 */
function selectorsThatSwallowAnAtRule(
  rules: readonly StyleRule[],
  file: string,
): Findings {
  const preludes = rules.flatMap(({ selector, conditions }) => [
    selector,
    ...conditions,
  ])
  return [
    ...new Set(
      preludes.filter(
        (prelude) => prelude.includes('@') && !prelude.startsWith('@'),
      ),
    ),
  ].map((prelude) => `${file}: ${prelude}`)
}

/**
 * The one window whose parser reads every specimen's markup: a window of its own for each of the 318 specimens cost
 * more than reading the markup.
 */
const PARSING_WINDOW = new Window()

/**
 * The worker thread of the held-copies scan, where V8's coverage does not run: started with the file, so that it loads
 * happy-dom while the tests before the held copies run, and ended after the file's tests.
 */
const HELD_COPIES_THREAD = startScanThread(
  new URL('../../../lib/held-copies-scan.ts', import.meta.url),
)

afterAll(async () => {
  await HELD_COPIES_THREAD.end()
})

/** The static specimens, read once for the whole file: each read lists, reads and parses the style of all of them. */
let staticSpecimensOfTheFile: ReturnType<typeof staticSpecimens> | undefined

/**
 * Reads the static specimens the first time a test of the file asks for them, and hands the same ones to every test
 * after: eight tests read them, and each read listed the project's files, read every specimen and parsed its style.
 *
 * @returns The static specimens ({@link staticSpecimens}).
 *
 * @example
 * ```ts
 * staticSpecimensOnce().length // => 318
 * ```
 */
function staticSpecimensOnce(): ReturnType<typeof staticSpecimens> {
  staticSpecimensOfTheFile ??= staticSpecimens()
  return staticSpecimensOfTheFile
}

/**
 * The properties that lay a page out: a movement that animates one of them makes the browser lay the page out again
 * on every frame, where `transform` and `opacity` are drawn by the graphics processor.
 */
const LAYOUT_PROPERTY =
  /^(?:top|right|bottom|left|inset(?:-[a-z]+)*|width|height|(?:min|max)-(?:width|height)|margin(?:-[a-z]+)*|padding(?:-[a-z]+)*|gap|row-gap|column-gap|font-size|line-height|letter-spacing|flex|flex-basis|flex-grow|flex-shrink|grid-template-columns|grid-template-rows|border(?:-[a-z]+)*-width|all)$/u

/** The attribute with which a specimen says that the layout property it animates is what it shows. */
const SUBJECT_ATTRIBUTE = 'data-layout-motion'

/**
 * Says whether a rule styles the body of a `<details>` and nothing else: each selector of its list ends in
 * `::details-content`. Every `<details>` of a specimen folds by a transition of that body's grid track
 * (`DESIGN.md`, "A `<details>` folds as a transition"), so the track is the pattern every fold takes and never the
 * subject of one specimen, and needs no `data-layout-motion`.
 *
 * @param selector - The selector list of a rule.
 * @returns Whether every selector of the list ends in `::details-content`.
 *
 * @example
 * ```ts
 * stylesOnlyTheBodyOfADetails('details::details-content, .faq[open]::details-content') // => true
 * stylesOnlyTheBodyOfADetails('details::details-content, .panel') // => false
 * ```
 */
function stylesOnlyTheBodyOfADetails(selector: string): boolean {
  const parts: string[] = []
  let depth = 0
  let part = ''
  // A comma splits the list only outside every bracket: `:is(.a, .b)::details-content` is one selector
  for (const character of selector) {
    depth += character === '(' ? 1 : character === ')' ? -1 : 0
    // A comma at the top level ends a selector of the list
    if (character === ',' && depth === 0) {
      parts.push(part)
      part = ''
    } else {
      part += character
    }
  }
  parts.push(part)
  return parts.every((each) => each.trim().endsWith('::details-content'))
}

/**
 * Lists the layout properties a specimen's style blocks animate: the properties of its `transition` and
 * `transition-property` declarations, and the declarations inside its `@keyframes`. The grid track of a `<details>`
 * fold, transitioned on `::details-content` alone, is the fold every `<details>` takes and is left out
 * ({@link stylesOnlyTheBodyOfADetails}).
 *
 * @param rules - The rules of one specimen's style blocks.
 * @returns The properties, each once, in the order they are found.
 *
 * @example
 * ```ts
 * layoutPropertiesAnimated(readStaticSpecimen('a.html', '<style>.k { transition: left 1s }</style>').rules) // => ['left']
 * ```
 */
function layoutPropertiesAnimated(rules: readonly StyleRule[]): string[] {
  const found = rules.flatMap(({ selector, conditions, declarations }) => {
    const isKeyframe = conditions.some((condition) =>
      condition.startsWith('@keyframes'),
    )
    const isFold = stylesOnlyTheBodyOfADetails(selector)
    const transitioned = declarations.flatMap(({ property, value }) => {
      // Every declaration of a keyframe is a property that the animation moves
      if (isKeyframe) {
        return [property]
      }
      // A `transition` lists a property first in each of its parts, a `transition-property` is the list
      if (property === 'transition') {
        return value
          .split(/,(?![^(]*\))/u)
          .map((part) => part.trim().split(' ')[0] ?? '')
      }
      return property === 'transition-property'
        ? value.split(',').map((part) => part.trim())
        : []
    })
    // The body of a `<details>` that folds moves its grid track as every fold does; any other property still counts
    return isFold
      ? transitioned.filter((name) => name !== 'grid-template-rows')
      : transitioned
  })
  return [...new Set(found.filter((name) => LAYOUT_PROPERTY.test(name)))]
}

/**
 * Lists the layout properties that Tailwind classes in a source file transition: `transition-[width,height]` and
 * `transition-all`.
 *
 * @param source - The text of a `.ts` or `.tsx` file of a specimen.
 * @returns The properties, each once.
 *
 * @example
 * ```ts
 * layoutPropertiesTransitioned('motion-safe:transition-[width,visibility]') // => ['width']
 * ```
 */
function layoutPropertiesTransitioned(source: string): string[] {
  const named = [...source.matchAll(/\btransition-\[(?<list>[^\]]+)\]/gu)]
    .flatMap((found) => (found.groups?.list ?? '').split(','))
    .map((name) => name.trim())
  const all = /\btransition-all\b/u.test(source) ? ['all'] : []
  return [
    ...new Set([...named, ...all].filter((name) => LAYOUT_PROPERTY.test(name))),
  ]
}

/**
 * Lists the properties a file says are the subject of the specimen: the values of its `data-layout-motion`
 * attributes.
 *
 * @param text - A specimen's text: markup, or the source of a React specimen.
 * @returns The properties named, each once.
 *
 * @example
 * ```ts
 * layoutPropertiesShown('<div data-layout-motion="width, height"></div>') // => ['width', 'height']
 * ```
 */
function layoutPropertiesShown(text: string): string[] {
  return [
    ...new Set(
      [
        ...text.matchAll(
          new RegExp(
            `${SUBJECT_ATTRIBUTE}["']?\\s*[=:]\\s*["'{]+(?<list>[^"'}]+)`,
            'gu',
          ),
        ),
      ].flatMap((found) =>
        (found.groups?.list ?? '').split(/[\s,]+/u).filter(Boolean),
      ),
    ),
  ]
}

/**
 * Names the layout properties that a specimen animates and does not say are its subject.
 *
 * @param animated - What the specimen animates ({@link layoutPropertiesAnimated}, {@link layoutPropertiesTransitioned}).
 * @param text - The specimen's text, in which its subject is named.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each property.
 *
 * @example
 * ```ts
 * layoutMotionWithoutSubject(['left'], '<div></div>', 'a.html') // => ['a.html: left']
 * ```
 */
function layoutMotionWithoutSubject(
  animated: readonly string[],
  text: string,
  file: string,
): Findings {
  const shown = layoutPropertiesShown(text)
  return animated
    .filter((property) => !shown.includes(property))
    .map((property) => `${file}: ${property}`)
}

/**
 * The roles that a control, or a row a reader picks, has in the accessibility tree a recording writes: a name stands
 * after each, in quotation marks.
 */
const NAMED_ROLES = new Set([
  'button',
  'link',
  'radio',
  'checkbox',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'switch',
  'option',
  'combobox',
  'textbox',
  'searchbox',
  'slider',
  'spinbutton',
  'treeitem',
])

/**
 * Names the controls of a recorded accessibility tree whose accessible name starts with a pictograph (a shape such as
 * "●" or "■", a check mark): a browser reads the alternative text of a decorative glyph into the name, and a screen
 * reader says "black circle Header". A sign of arithmetic or of a number (`+1 minute`, `-0.02em`) is a word and no
 * pictograph.
 *
 * @param tree - The text of one `.aria.yml`.
 * @param file - The tree's path, which each finding names.
 * @returns One line for each such control: the role and the name.
 *
 * @example
 * ```ts
 * namesThatStartWithAGlyph('  - radio "● Header" [checked]\n  - button "+1 minute"', 'a.aria.yml')
 * // => ['a.aria.yml: radio "● Header"']
 * ```
 */
function namesThatStartWithAGlyph(tree: string, file: string): Findings {
  return tree.split('\n').flatMap((line) => {
    const named = /^\s*-\s+(?<role>[a-z]+)\s+"(?<name>(?:[^"\\]|\\.)*)"/u.exec(
      line,
    )
    const { role = '', name = '' } = named?.groups ?? {}
    // A named control whose name opens with a pictograph, or with a space
    return NAMED_ROLES.has(role) && /^(?:\p{So}|\s)/u.test(name)
      ? [`${file}: ${role} "${name}"`]
      : []
  })
}

/**
 * Names the rules of a static specimen whose generated content has an alternative text that opens with a pictograph or
 * a space (`content: '' / '\25CF  '`): a browser reads that text into the name of the control the marker stands in, so
 * the running specimen's tree says "● Header" where its recorded tree says "Header". The tree is only compared in a
 * browser, so the text of the specimen is read here, where a merge that brings a glyph back fails at once.
 *
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each such rule: its selector and its `content`.
 *
 * @example
 * ```ts
 * glyphAlternativeTexts(readStaticSpecimen('a.html', "<style>.b::before { content: '' / '\\25CF  ' }</style>").rules, 'a.html')
 * // => ["a.html: .b::before { content: '' / '\\25CF  ' }"]
 * ```
 */
function glyphAlternativeTexts(
  rules: readonly StyleRule[],
  file: string,
): Findings {
  return rules.flatMap((rule) =>
    rule.declarations
      .filter(({ property }) => property === 'content')
      .flatMap(({ value }) => {
        // What stands before the slash is strings and words, so a slash inside a string (`'/'`) is no separator
        const alternative =
          /^(?:'[^']*'|"[^"]*"|[^'"/])*\/\s*(?<quote>['"])(?<text>(?:(?!\k<quote>).)*)\k<quote>\s*$/u.exec(
            value,
          )?.groups?.text
        // Content with no alternative text, or with an empty one, adds nothing to a name
        if (alternative === undefined || alternative === '') {
          return []
        }
        // A CSS escape (`\25CF `) is the character of that code point
        const said = alternative.replaceAll(/\\[0-9a-f]{1,6}\s?/giu, (escape) =>
          String.fromCodePoint(Number.parseInt(escape.slice(1), 16)),
        )
        return /^(?:\p{So}|\s)/u.test(said)
          ? [`${file}: ${rule.selector} { content: ${value} }`]
          : []
      }),
  )
}

/** The source files of the React specimens: code under `specimens/` that is no test. */
const SPECIMEN_SOURCE = /^specimens\/.+\.tsx?$/u

/** The test files beside the specimens' code, which no specimen loads. */
const TEST_FILE = /\.test\.tsx?$/u

test('no static specimen has a :hover rule outside @media (hover: hover), so that a tap on a touch screen leaves no control lit', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const hoverRules = specimens.flatMap(({ rules }) =>
    rules.filter(({ selector }) => selector.includes(':hover')),
  )
  const found = specimens.flatMap(({ file, rules }) =>
    hoverOutsideHoverMedia(rules, file),
  )

  // Assert
  // A scan that read no style block would pass on nothing
  expect(specimens.length).toBeGreaterThan(300)
  expect(hoverRules.length).toBeGreaterThan(500)
  expect(found).toEqual([])
})

test('the scan of hover rules names a rule outside the media query and passes one inside it, one beside a held-on class, and one inside another at-rule', () => {
  // Arrange
  const wrong = readStaticSpecimen(
    'specimens/wrong/states.html',
    `<style>
      .sp .btn:hover, .sp .btn.is-hover { background: #333; }
      @media (hover: hover) { .sp .ok:hover { background: #333; } }
      @media (hover: hover) { .sp .ok.is-hover { background: #333; } }
      @media (prefers-reduced-motion: no-preference) { .sp .late:hover { scale: 1.1; } }
      @media (hover: hover) { @media (prefers-reduced-motion: no-preference) { .sp .both:hover { scale: 1.1; } } }
    </style>`,
  )

  // Act
  const found = hoverOutsideHoverMedia(wrong.rules, wrong.file)

  // Assert
  expect(found).toEqual([
    'specimens/wrong/states.html: .sp .btn:hover, .sp .btn.is-hover',
    'specimens/wrong/states.html: .sp .late:hover',
  ])
})

test('no static specimen has a selector that swallows an at-rule, so that a press, a hover or an ease written in a block is never dropped without a word', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const found = specimens.flatMap(({ file, rules }) =>
    selectorsThatSwallowAnAtRule(rules, file),
  )

  // Assert
  // A scan that read no style block would pass on nothing
  expect(specimens.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

test('the scan of swallowed at-rules names a selector list that ends in a comma before @media, and passes a media query that follows a closed rule', () => {
  // Arrange
  const wrong = readStaticSpecimen(
    'specimens/wrong/press.html',
    `<style>
      .sp .a:active,
      @media (prefers-reduced-motion: no-preference) { .sp .b { transition: filter 150ms; } }
      .sp .c:active { filter: brightness(0.82); }
      @media (hover: hover) { .sp .d:hover { filter: brightness(1.12); } }
    </style>`,
  )

  // Act
  const found = selectorsThatSwallowAnAtRule(wrong.rules, wrong.file)

  // Assert
  expect(found).toEqual([
    'specimens/wrong/press.html: .sp .a:active, @media (prefers-reduced-motion: no-preference)',
  ])
})

test('no static specimen holds a state on a control a reader can reach: a held-on copy of the hover, the focus, the press or the drag is a picture that Tab never lands on', async () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const held = specimens.filter(({ markup }) =>
    HELD_STATE_CLASSES.some((name) => markup.includes(name)),
  )
  const found = await HELD_COPIES_THREAD.findings('focusableHeldCopiesIn', [
    specimens.map(({ file, markup }) => ({ file, markup })),
  ])

  // Assert
  // A scan that met no held-on copy would pass on nothing
  expect(held.length).toBeGreaterThan(100)
  expect(found).toEqual([])
})

test("the scan of held-on copies in its worker thread names the copies of each specimen handed to it that Tab can reach, as the scan in the test's own thread does", async () => {
  // Arrange
  const focusHeld = '<button class="btn is-focus">Focus held</button>'
  const madeInert = '<button inert class="btn is-focus">Inert focus</button>'
  const dragHeld = '<div class="knob is-drag"><button>Drag held</button></div>'
  const heldRow =
    '<p class="row"><button>A</button><button>B</button></p><p class="row"><button inert class="is-focus">A</button><button>B</button></p>'

  const specimens = [
    { file: 'one.html', markup: focusHeld },
    { file: 'two.html', markup: madeInert },
    { file: 'three.html', markup: dragHeld },
    { file: 'four.html', markup: heldRow },
  ]

  // Act
  const found = await HELD_COPIES_THREAD.findings('focusableHeldCopiesIn', [
    specimens,
  ])
  const foundInTheTestsThread = focusableHeldCopiesIn(specimens)

  // Assert
  expect(found).toEqual([
    'one.html: <button class="btn is-focus"> holds <button>',
    'three.html: <div class="knob is-drag"> holds <button>',
    'four.html: the held row <p class="row"> holds a live <button>',
  ])
  expect(foundInTheTestsThread).toEqual(found)
})

test('the scan of held-on copies names a button, a link, a field and a label that hold the focus, the hover, the press or the drag, and passes a copy made inert, a copy that cannot take the focus and a disabled one', () => {
  // Arrange
  const markup = `
    <button class="btn is-focus">Button</button>
    <a href="#top" class="lnk is-focus">Link</a>
    <label class="opt is-focus"><input type="checkbox"> Label with a field</label>
    <button inert class="btn is-focus">Inert button</button>
    <label inert class="opt is-focus"><input type="checkbox"> Inert label</label>
    <span class="chip is-focus">Plain span</span>
    <button class="btn is-focus" disabled>Disabled button</button>
    <button class="btn">Not held on</button>
    <button class="btn is-hover">Hover held</button>
    <a href="#top" class="lnk is-active">Press held</a>
    <button class="btn is-pressed">Pressed held</button>
    <label class="opt is-press"><input class="vh" type="checkbox"> Press held on a label</label>
    <div class="knob is-drag"><button>Drag held</button></div>
    <button inert class="btn is-hover">Inert hover</button>
    <a inert href="#top" class="lnk is-active">Inert press</a>
    <span class="chip is-hover">Plain span hover</span>
  `
  const writtenWithOtherLetters =
    '<button class="Btn IS-FOCUS">Upper case</button>'
  const writtenWithAReference =
    '<button class="btn is&#45;focus">Reference</button>'
  const writtenWithAReferenceInSingleQuotes =
    "<button class='is&#x2d;focus btn'>Reference</button>"
  const writtenWithAReferenceUnquoted =
    '<button class=is&#45;focus>Reference</button>'
  const writtenAcrossLines =
    '<button class\n  =\n  "is&#45;focus">Across lines</button>'
  const writtenWithAReferenceForALetter =
    '<button class="is-&#102;ocus">Letter</button>'
  const writtenAfterAnApostropheInAnUnquotedValue =
    '<p title=it\'s class="is&#45;focus"><button>Inner</button></p>'
  const holdingNoCopy =
    '<button class="btn" title="Fish &amp; chips">Not held on</button><p>is not the focus</p>'

  // Act
  const found = focusableHeldCopies(markup, 'specimens/wrong/states.html')
  const isReadWithOtherLetters = HELD_COPY_WORDS.test(writtenWithOtherLetters)
  const foundWithAReference = focusableHeldCopies(
    writtenWithAReference,
    'b.html',
  )
  const foundWithAReferenceInSingleQuotes = focusableHeldCopies(
    writtenWithAReferenceInSingleQuotes,
    'c.html',
  )
  const foundWithAReferenceUnquoted = focusableHeldCopies(
    writtenWithAReferenceUnquoted,
    'd.html',
  )
  const foundAcrossLines = focusableHeldCopies(writtenAcrossLines, 'f.html')
  const foundWithAReferenceForALetter = focusableHeldCopies(
    writtenWithAReferenceForALetter,
    'g.html',
  )
  const foundAfterAnApostrophe = focusableHeldCopies(
    writtenAfterAnApostropheInAnUnquotedValue,
    'h.html',
  )
  const foundInAFragmentWithNoCopy = focusableHeldCopies(
    holdingNoCopy,
    'e.html',
  )

  // Assert
  expect(found).toEqual([
    'specimens/wrong/states.html: <button class="btn is-focus"> holds <button>',
    'specimens/wrong/states.html: <a class="lnk is-focus"> holds <a>',
    'specimens/wrong/states.html: <label class="opt is-focus"> holds <input>',
    'specimens/wrong/states.html: <button class="btn is-hover"> holds <button>',
    'specimens/wrong/states.html: <a class="lnk is-active"> holds <a>',
    'specimens/wrong/states.html: <button class="btn is-pressed"> holds <button>',
    'specimens/wrong/states.html: <label class="opt is-press"> holds <input>',
    'specimens/wrong/states.html: <div class="knob is-drag"> holds <button>',
  ])
  // The class is found however it is written: with a character reference for a character of it, and, since a browser in
  // quirks mode matches a class in any letter case, another letter case is read too (the parser of the test is not)
  expect(isReadWithOtherLetters).toBe(true)
  expect(foundWithAReference).toEqual([
    'b.html: <button class="btn is-focus"> holds <button>',
  ])
  expect(foundWithAReferenceInSingleQuotes).toEqual([
    'c.html: <button class="is-focus btn"> holds <button>',
  ])
  expect(foundWithAReferenceUnquoted).toEqual([
    'd.html: <button class="is-focus"> holds <button>',
  ])
  expect(foundAcrossLines).toEqual([
    'f.html: <button class="is-focus"> holds <button>',
  ])
  expect(foundWithAReferenceForALetter).toEqual([
    'g.html: <button class="is-focus"> holds <button>',
  ])
  expect(foundAfterAnApostrophe).toEqual([
    'h.html: <p class="is-focus"> holds <button>',
  ])
  expect(foundInAFragmentWithNoCopy).toEqual([])
})

test('the scan of held-on copies names each live option of a held row, the copy of a live row that holds one option on, and passes a held row made inert whole and a live button beside its held copy (#944)', () => {
  // Arrange
  const heldRowWithLiveOptions = `
    <section class="cell">
      <div class="row">
        <label class="tg"><input type="checkbox"> Bold</label>
        <label class="tg"><input type="checkbox"> Italic</label>
      </div>
      <div class="row">
        <label inert class="tg is-focus"><input type="checkbox"> Bold</label>
        <label class="tg"><input type="checkbox"> Italic</label>
      </div>
    </section>
    <div class="tb" aria-label="Live">
      <button class="tbi" aria-label="Undo"></button>
      <button class="tbi" aria-label="Redo"></button>
    </div>
    <div class="tb" aria-label="Hover, held on">
      <button class="tbi" aria-label="Undo"></button>
      <button inert class="tbi is-hover" aria-label="Redo"></button>
    </div>
  `
  const heldRowMadeInertWhole = `
    <div class="segs">
      <label class="seg"><input type="radio" name="a"> Small</label>
      <label class="seg"><input type="radio" name="a"> Medium</label>
    </div>
    <div inert class="segs">
      <label class="seg is-focus"><input type="radio" name="b"> Small</label>
      <label class="seg"><input type="radio" name="b"> Medium</label>
    </div>
  `
  const liveButtonBesideItsHeldCopy = `
    <div class="stage">
      <button class="btn">Save</button>
      <button inert class="btn is-hover">Save, hover held on</button>
    </div>
  `

  // Act
  const found = focusableHeldCopies(
    heldRowWithLiveOptions,
    'specimens/wrong/rows.html',
  )
  const foundInARowMadeInert = focusableHeldCopies(
    heldRowMadeInertWhole,
    'i.html',
  )
  const foundBesideALiveButton = focusableHeldCopies(
    liveButtonBesideItsHeldCopy,
    'j.html',
  )

  // Assert
  expect(found).toEqual([
    'specimens/wrong/rows.html: the held row <div class="row"> holds a live <input>',
    'specimens/wrong/rows.html: the held row <div class="tb"> holds a live <button>',
  ])
  expect(foundInARowMadeInert).toEqual([])
  expect(foundBesideALiveButton).toEqual([])
})

test('the scan of held-on copies names each live control of a held strip, a held row of tabs and the card of a held field whose live original stands in another cell, and passes cells that each hold a live button beside its held copy and a row that copies only a disabled row (#1014, #1031, #1033)', () => {
  // Arrange
  const heldStripInAnotherCell = `
    <section class="cell">
      <div class="bar"><a href="#top" class="logo">Logo</a>
        <ul><li><a href="#top">Projects</a></li><li><a href="#top">Tasks</a></li><li><a href="#top">Team</a></li></ul>
      </div>
    </section>
    <section class="cell">
      <div class="bar"><a href="#top" class="logo">Logo</a>
        <ul><li><a href="#top">Projects</a></li><li><a inert href="#top" class="is-focus">Tasks</a></li><li><a href="#top">Team</a></li></ul>
      </div>
    </section>
  `
  const heldTabsInAnotherCell = `
    <section class="cell">
      <div class="tl">
        <label class="tb"><input type="radio" name="a" checked> Overview</label>
        <label class="tb"><input type="radio" name="a"> Activity</label>
      </div>
    </section>
    <section class="cell">
      <div class="tl">
        <label class="tb"><input type="radio" name="b" checked> Overview</label>
        <label inert class="tb is-pressed"><input type="radio" name="b"> Activity</label>
      </div>
    </section>
  `
  const heldFieldCard = `
    <form class="sf" role="search">
      <input inert type="search" class="is-focus">
      <ul class="sug">
        <li><button type="button">invoice 1041</button></li>
        <li><button type="button">overdue invoices</button></li>
      </ul>
    </form>
  `
  const liveButtonsBesideTheirHeldCopiesInTwoCells = `
    <section class="cell">
      <div class="stage"><button class="btn">Send</button><button inert class="btn is-hover">Send</button></div>
    </section>
    <section class="cell">
      <div class="stage"><button class="btn">Send</button><button inert class="btn is-pressed">Send</button></div>
    </section>
  `
  const rowCopyingOnlyADisabledRow = `
    <div class="cards">
      <label class="cd"><input type="radio" name="a" disabled> Starter</label>
      <label class="cd"><input type="radio" name="a" disabled> Team</label>
    </div>
    <div class="cards">
      <label class="cd"><input type="radio" name="b"> Starter</label>
      <label inert class="cd is-hover"><input type="radio" name="c"> Team</label>
    </div>
  `

  // Act
  const foundInTheStrip = focusableHeldCopies(
    heldStripInAnotherCell,
    'specimens/wrong/strip.html',
  )
  const foundInTheTabs = focusableHeldCopies(
    heldTabsInAnotherCell,
    'specimens/wrong/tabs.html',
  )
  const foundInTheCard = focusableHeldCopies(
    heldFieldCard,
    'specimens/wrong/card.html',
  )
  const foundBesideHeldCopies = focusableHeldCopies(
    liveButtonsBesideTheirHeldCopiesInTwoCells,
    'k.html',
  )
  const foundCopyingADisabledRow = focusableHeldCopies(
    rowCopyingOnlyADisabledRow,
    'l.html',
  )

  // Assert
  expect(foundInTheStrip).toEqual([
    'specimens/wrong/strip.html: the held row <ul class=""> holds a live <a>',
    'specimens/wrong/strip.html: the held row <ul class=""> holds a live <a>',
    'specimens/wrong/strip.html: the held row <div class="bar"> holds a live <a>',
  ])
  expect(foundInTheTabs).toEqual([
    'specimens/wrong/tabs.html: the held row <div class="tl"> holds a live <input>',
  ])
  expect(foundInTheCard).toEqual([
    'specimens/wrong/card.html: the held form <form class="sf"> holds a live <button>',
    'specimens/wrong/card.html: the held form <form class="sf"> holds a live <button>',
  ])
  expect(foundBesideHeldCopies).toEqual([])
  expect(foundCopyingADisabledRow).toEqual([])
})

test("the scan of held-on copies takes a row in a disabled fieldset for no live original, and a control in that fieldset's first legend for a live one (CodeRabbit CLI review of #1048)", () => {
  // Arrange
  const rowCopyingARowOfADisabledFieldset = `
    <fieldset disabled>
      <legend>Off</legend>
      <div class="row"><button>A</button><button>B</button></div>
    </fieldset>
    <div class="row"><button inert class="is-focus">A</button><button>B</button></div>
  `
  const rowCopyingALegendsRow = `
    <fieldset disabled>
      <legend><span class="row"><button>A</button><button>B</button></span></legend>
    </fieldset>
    <span class="row"><button inert class="is-focus">A</button><button>B</button></span>
  `

  // Act
  const foundCopyingADisabledFieldset = focusableHeldCopies(
    rowCopyingARowOfADisabledFieldset,
    'm.html',
  )
  const foundCopyingALegend = focusableHeldCopies(
    rowCopyingALegendsRow,
    'specimens/wrong/legend.html',
  )

  // Assert
  expect(foundCopyingADisabledFieldset).toEqual([])
  expect(foundCopyingALegend).toEqual([
    'specimens/wrong/legend.html: the held row <span class="row"> holds a live <button>',
  ])
})

test('the scan of held-on copies names each live control of a frame whose own name says it is held, whatever draws its state: a row lit by a class outside the held list and a card of a field held in its error, and passes both made inert and a live frame whose name only holds the letters (#1085, #1092)', () => {
  // Arrange
  const rowLitByAnotherClass = `
    <fieldset class="rate">
      <legend>Rate this recipe</legend>
      <div class="stars"><label class="star"><input type="radio" name="a" value="1"> 1 star</label><label class="star"><input type="radio" name="a" value="2"> 2 stars</label></div>
    </fieldset>
    <fieldset class="rate">
      <legend>Rate this recipe, hover held at two</legend>
      <div class="stars is-preview-2"><label class="star"><input type="radio" name="b" value="1"> 1 star</label><label class="star"><input type="radio" name="b" value="2"> 2 stars</label></div>
    </fieldset>
  `
  const cardOfAFieldHeldInItsError = `
    <div class="pane lone" role="group" aria-label="Card, width error held">
      <label class="fld bad"><span>Width</span><input type="text" value="0" aria-invalid="true"></label>
      <p class="err">Width must be 1 or more.</p>
    </div>
    <section aria-labelledby="t"><h2 id="t">Plot focus, held on</h2><button type="button">Sales</button></section>
  `
  const bothMadeInert = `
    <fieldset inert class="rate">
      <legend>Rate this recipe, hover held at two</legend>
      <div class="stars is-preview-2"><label class="star"><input type="radio" name="b" value="1"> 1 star</label></div>
    </fieldset>
    <div inert class="pane lone" role="group" aria-label="Card, width error held">
      <label class="fld bad"><span>Width</span><input type="text" value="0" aria-invalid="true"></label>
    </div>
  `
  const liveFrameWhoseNameOnlyHoldsTheLetters = `
    <fieldset class="vote"><legend>Motions upheld this year</legend><label><input type="checkbox"> Budget</label></fieldset>
    <div role="group" aria-label="Hold to record"><button type="button">Record</button></div>
  `

  // Act
  const foundInTheRow = focusableHeldCopies(
    rowLitByAnotherClass,
    'specimens/wrong/row.html',
  )
  const foundInTheCard = focusableHeldCopies(
    cardOfAFieldHeldInItsError,
    'specimens/wrong/card.html',
  )
  const foundInert = focusableHeldCopies(bothMadeInert, 'n.html')
  const foundInALiveFrame = focusableHeldCopies(
    liveFrameWhoseNameOnlyHoldsTheLetters,
    'o.html',
  )

  // Assert
  expect(foundInTheRow).toEqual([
    'specimens/wrong/row.html: the frame named "Rate this recipe, hover held at two" <fieldset class="rate"> holds a live <input>',
    'specimens/wrong/row.html: the frame named "Rate this recipe, hover held at two" <fieldset class="rate"> holds a live <input>',
  ])
  expect(foundInTheCard).toEqual([
    'specimens/wrong/card.html: the frame named "Card, width error held" <div class="pane lone"> holds a live <input>',
    'specimens/wrong/card.html: the frame named "Plot focus, held on" <section class=""> holds a live <button>',
  ])
  expect(foundInert).toEqual([])
  expect(foundInALiveFrame).toEqual([])
  // A specimen whose only mark is a frame's name is parsed too
  expect(HELD_COPY_WORDS.test(cardOfAFieldHeldInItsError)).toBe(true)
})

test("the scan of held-on copies reads a frame's name written with a character reference, or split by an element inside its legend, as the name it stands for, in a legend, an aria-label and the element an aria-labelledby names (CodeRabbit CLI review of #1085, review of #1122)", () => {
  // Arrange
  const legendWithAReference =
    '<fieldset><legend><span>Size, hover h&#101;ld</span></legend><input type="radio"></fieldset>'
  const legendSplitByMarkup =
    '<fieldset><legend>Hover, he<span>ld</span></legend><button type="button">Stop</button></fieldset>'
  const labelWithAReference =
    '<div role="group" aria-label="Bar, focus h&#x65;ld"><button type="button">Stop</button></div>'
  const labelledByAReference =
    '<section aria-labelledby="t"><h2 id="t">Plot, h&#101;ld on</h2><button type="button">Sales</button></section>'
  const labelledByNothing =
    '<div role="group" aria-labelledby="" aria-label="Bar, press held"><button type="button">Stop</button></div>'
  const labelledEmpty =
    '<fieldset aria-label=" "><legend>Size, hover held</legend><input type="radio"></fieldset>'

  // Act
  const foundInTheLegend = focusableHeldCopies(legendWithAReference, 'p.html')
  const foundInASplitLegend = focusableHeldCopies(legendSplitByMarkup, 'u.html')
  const foundInTheLabel = focusableHeldCopies(labelWithAReference, 'q.html')
  const foundThroughTheLabelledBy = focusableHeldCopies(
    labelledByAReference,
    'r.html',
  )
  const foundBesideAnEmptyLabelledBy = focusableHeldCopies(
    labelledByNothing,
    's.html',
  )
  const foundBesideAnEmptyLabel = focusableHeldCopies(labelledEmpty, 't.html')

  // Assert
  expect(foundInTheLegend).toEqual([
    'p.html: the frame named "Size, hover held" <fieldset class=""> holds a live <input>',
  ])
  // A legend whose word markup splits is parsed too, and read as its words (the review of #1122)
  expect(foundInASplitLegend).toEqual([
    'u.html: the frame named "Hover, held" <fieldset class=""> holds a live <button>',
  ])
  expect(foundInTheLabel).toEqual([
    'q.html: the frame named "Bar, focus held" <div class=""> holds a live <button>',
  ])
  expect(foundThroughTheLabelledBy).toEqual([
    'r.html: the frame named "Plot, held on" <section class=""> holds a live <button>',
  ])
  // An aria-labelledby that names nothing gives way to the aria-label, as it does for a reader
  expect(foundBesideAnEmptyLabelledBy).toEqual([
    's.html: the frame named "Bar, press held" <div class=""> holds a live <button>',
  ])
  // An empty aria-label gives way to the legend (the CodeRabbit CLI review of #1085)
  expect(foundBesideAnEmptyLabel).toEqual([
    't.html: the frame named "Size, hover held" <fieldset class=""> holds a live <input>',
  ])
})

/** Intrinsic HTML tag names that are labelable elements in JSX (HTML, "Labelable elements"). */
const JSX_LABELABLE_TAGS: ReadonlySet<string> = new Set([
  'button',
  'input',
  'meter',
  'output',
  'progress',
  'select',
  'textarea',
])

/**
 * Reads an attribute's literal string value from a JSX element's attributes (`attr="x"` or `attr={'x'}`).
 *
 * @param attributes - The JSX element's attributes node.
 * @param name - The attribute name to look up.
 * @returns The string value when statically literal, or `undefined`.
 */
function jsxStringAttribute(
  attributes: ts.JsxAttributes,
  name: string,
): string | undefined {
  const attr = attributes.properties.find(
    (prop): prop is ts.JsxAttribute =>
      ts.isJsxAttribute(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === name,
  )
  // Missing attribute or bare boolean attribute carries no string value
  if (attr?.initializer === undefined) {
    return undefined
  }
  // Plain string literal attribute (id="x")
  if (ts.isStringLiteral(attr.initializer)) {
    return attr.initializer.text
  }
  // Expression container holding a string literal (id={'x'})
  if (
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression !== undefined &&
    ts.isStringLiteralLike(attr.initializer.expression)
  ) {
    return attr.initializer.expression.text
  }
  return undefined
}

/**
 * Tells whether a JSX element's attributes carry an active `inert` attribute (`inert`, `inert=""`, `inert={true}`, or
 * a dynamic expression), excluding an explicit literal `inert={false}`.
 *
 * @param attributes - The JSX element's attributes node.
 * @returns Whether the element itself is marked inert.
 */
function hasActiveInertAttribute(attributes: ts.JsxAttributes): boolean {
  const attr = attributes.properties.find(
    (prop): prop is ts.JsxAttribute =>
      ts.isJsxAttribute(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === 'inert',
  )
  // No inert attribute on this tag
  if (attr === undefined) {
    return false
  }
  return !(
    attr.initializer !== undefined &&
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression?.kind === ts.SyntaxKind.FalseKeyword
  )
}

/**
 * Tells whether an intrinsic JSX opening or self-closing tag is an HTML labelable control.
 *
 * @param tag - The JSX opening or self-closing element.
 * @returns Whether the tag is labelable (`input` other than `type="hidden"`, `button`, `select`, `textarea`, etc.).
 */
function isLabelableJsxTag(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
): boolean {
  const name = ts.isIdentifier(tag.tagName) ? tag.tagName.text : ''
  // Only intrinsic lowercase HTML labelable tags can be labeled controls
  if (!JSX_LABELABLE_TAGS.has(name)) {
    return false
  }
  return !(
    name === 'input' &&
    jsxStringAttribute(tag.attributes, 'type')?.toLowerCase() === 'hidden'
  )
}

/**
 * Finds the first descendant labelable control inside a JSX `<label>` in document order and reports whether that
 * associated control stands in an `inert` subtree.
 *
 * @param children - The JSX children of the `<label>` or an intermediate element.
 * @param inheritedInert - Whether an enclosing element inside the label carries `inert`.
 * @returns `true` when the first labelable control is inert, `false` when it is live, or `undefined` when none exists.
 */
function firstDescendantLabelableInert(
  children: readonly ts.JsxChild[],
  inheritedInert: boolean,
): boolean | undefined {
  // Walk children in source order so the first labelable control wins
  for (const child of children) {
    const found = labelableInertInChild(child, inheritedInert)
    // Stop at the first labelable control encountered
    if (found !== undefined) {
      return found
    }
  }
  return undefined
}

/**
 * Checks a JSX element (`<tag ...>...</tag>`) for the first labelable control and its inertness.
 *
 * @param element - A JSX element node.
 * @param inheritedInert - Whether an enclosing wrapper inside the label is inert.
 * @returns `true` if inert, `false` if live, or `undefined` if no labelable control is inside.
 */
function labelableInertInElement(
  element: ts.JsxElement,
  inheritedInert: boolean,
): boolean | undefined {
  const nextInert =
    inheritedInert || hasActiveInertAttribute(element.openingElement.attributes)
  return isLabelableJsxTag(element.openingElement)
    ? nextInert
    : firstDescendantLabelableInert(element.children, nextInert)
}

/**
 * Checks one JSX child node for the first labelable control and its inertness.
 *
 * @param child - A JSX child node.
 * @param inheritedInert - Whether an enclosing wrapper inside the label is inert.
 * @returns `true` if the first labelable control is inert, `false` if live, or `undefined` if none is inside.
 */
function labelableInertInChild(
  child: ts.JsxChild,
  inheritedInert: boolean,
): boolean | undefined {
  // Self-closing element such as <input inert />
  if (ts.isJsxSelfClosingElement(child)) {
    return isLabelableJsxTag(child)
      ? inheritedInert || hasActiveInertAttribute(child.attributes)
      : undefined
  }
  // Element with children such as <span><input inert /></span>
  if (ts.isJsxElement(child)) {
    return labelableInertInElement(child, inheritedInert)
  }
  // Fragment child such as <><input inert /></> renders its children directly into the DOM
  if (ts.isJsxFragment(child)) {
    return firstDescendantLabelableInert(child.children, inheritedInert)
  }
  // Expression child such as {cond && <input inert />}
  if (ts.isJsxExpression(child) && child.expression !== undefined) {
    return firstLabelableInExpression(child.expression, inheritedInert)
  }
  return undefined
}

/**
 * Merges the results of two mutually exclusive branches (such as a ternary expression): if either branch can render an
 * inert first labelable control, the expression can violate the rule.
 *
 * @param left - Result of the truthy branch.
 * @param right - Result of the falsy branch.
 * @returns `true` if either branch renders an inert control, `false` if at least one renders a live control, else `undefined`.
 */
function mergeBranchResults(
  left: boolean | undefined,
  right: boolean | undefined,
): boolean | undefined {
  // Any branch that can render an inert associated control makes the label unsafe
  if (left === true || right === true) {
    return true
  }
  return left === false || right === false ? false : undefined
}

/**
 * Walks a JS expression inside a `<label>` looking for the first JSX labelable element, checking both branches of a
 * conditional expression.
 *
 * @param node - Any AST node inside a JSX expression.
 * @param inheritedInert - Whether an enclosing wrapper inside the label is inert.
 * @returns `true` if a branch's first labelable control is inert, `false` if live, or `undefined` if none is found.
 */
function firstLabelableInExpression(
  node: ts.Node,
  inheritedInert: boolean,
): boolean | undefined {
  // Handle JSX nodes directly when reached inside a conditional or call expression
  if (
    ts.isJsxSelfClosingElement(node) ||
    ts.isJsxElement(node) ||
    ts.isJsxFragment(node)
  ) {
    return labelableInertInChild(node, inheritedInert)
  }
  // Both branches of a ternary can become the rendered first control at runtime
  if (ts.isConditionalExpression(node)) {
    return mergeBranchResults(
      firstLabelableInExpression(node.whenTrue, inheritedInert),
      firstLabelableInExpression(node.whenFalse, inheritedInert),
    )
  }
  let result: boolean | undefined
  ts.forEachChild(node, (child) => {
    // Keep the first labelable control found in source order
    if (result === undefined) {
      result = firstLabelableInExpression(child, inheritedInert)
    }
  })
  return result
}

/**
 * Extracts the opening or self-closing JSX tag from a node when it is a JSX element.
 *
 * @param node - Any TypeScript AST node.
 * @returns The opening or self-closing tag, or `undefined`.
 */
function jsxTagOf(
  node: ts.Node,
): ts.JsxOpeningElement | ts.JsxSelfClosingElement | undefined {
  // Normal JSX element with children
  if (ts.isJsxElement(node)) {
    return node.openingElement
  }
  return ts.isJsxSelfClosingElement(node) ? node : undefined
}

/**
 * Records a static `id` -> inertness entry when a JSX tag is an intrinsic labelable control carrying a literal id.
 *
 * @param tag - A JSX opening or self-closing tag, if any.
 * @param isInert - Whether this tag or an enclosing ancestor is inert.
 * @param controlsById - Map collecting static control ids and their inertness.
 */
function recordLabelableControl(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement | undefined,
  isInert: boolean,
  controlsById: Map<string, boolean>,
): void {
  // Only intrinsic labelable controls with a non-empty literal id can match htmlFor
  if (tag === undefined || !isLabelableJsxTag(tag)) {
    return
  }
  const id = jsxStringAttribute(tag.attributes, 'id')
  // Dynamic or empty ids cannot be matched statically
  if (id !== undefined && id !== '') {
    controlsById.set(id, isInert)
  }
}

/**
 * Tells whether a JSX node is a live `<label>` element (outside any `inert` subtree).
 *
 * @param node - Current AST node.
 * @param isInert - Whether this element or an enclosing ancestor is inert.
 * @returns Whether the node is a live `<label>` element.
 */
function isLiveJsxLabel(
  node: ts.Node,
  isInert: boolean,
): node is ts.JsxElement {
  return (
    !isInert &&
    ts.isJsxElement(node) &&
    ts.isIdentifier(node.openingElement.tagName) &&
    node.openingElement.tagName.text === 'label'
  )
}

/**
 * Collects static `id` -> inertness for intrinsic labelable controls and all live `<label>` elements from a TSX AST.
 *
 * @param node - Current AST node.
 * @param ancestorInert - Whether an enclosing JSX ancestor carries active `inert`.
 * @param controlsById - Map filled with static labelable control ids and their inertness.
 * @param liveLabels - Array filled with `<label>` elements outside any `inert` subtree.
 */
function collectJsxLabels(
  node: ts.Node,
  ancestorInert: boolean,
  controlsById: Map<string, boolean>,
  liveLabels: ts.JsxElement[],
): void {
  const tag = jsxTagOf(node)
  const nextInert =
    ancestorInert ||
    (tag !== undefined && hasActiveInertAttribute(tag.attributes))
  recordLabelableControl(tag, nextInert, controlsById)
  // Collect live <label> elements (neither self nor ancestor inert)
  if (isLiveJsxLabel(node, nextInert)) {
    liveLabels.push(node)
  }
  ts.forEachChild(node, (child) => {
    collectJsxLabels(child, nextInert, controlsById, liveLabels)
  })
}

/**
 * Tells whether a live JSX `<label>` points to or wraps an `inert` labelable control.
 *
 * @param label - One live `<label>` JSX element.
 * @param controlsById - Static id -> inertness map of labelable controls in the same file.
 * @returns Whether the label's associated control is inert.
 */
function jsxLabelTargetsInert(
  label: ts.JsxElement,
  controlsById: ReadonlyMap<string, boolean>,
): boolean {
  const htmlFor = jsxStringAttribute(label.openingElement.attributes, 'htmlFor')
  // Explicit htmlFor resolves by id; otherwise the first labelable descendant is associated
  if (htmlFor !== undefined && htmlFor !== '') {
    return controlsById.get(htmlFor) === true
  }
  return firstDescendantLabelableInert(label.children, false) === true
}

/**
 * Names each live `<label>` in a React specimen source (`.tsx`) whose associated control (either by `htmlFor` or its
 * first labelable descendant) is `inert`, using TypeScript's JSX parser so nested braces, attribute values containing
 * `"inert"`, `inert={false}`, and `inert` ancestors are handled accurately (`DESIGN.md`, "A held-on state is a
 * picture", #1144).
 *
 * @param source - One `.tsx` specimen file's text.
 * @param file - The file's path, which each finding names.
 * @returns One line for each live `<label>` paired with an `inert` control.
 *
 * @example
 * ```ts
 * liveLabelsInReactSource('<label className="row"><input inert type="checkbox" /></label>', 'specimens/a/A.tsx')
 * // => ['specimens/a/A.tsx: live <label> hands a press to an inert control']
 * ```
 */
function liveLabelsInReactSource(source: string, file: string): Findings {
  // Files without both a <label and inert cannot violate this rule
  if (!source.includes('<label') || !source.includes('inert')) {
    return []
  }
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const controlsById = new Map<string, boolean>()
  const liveLabels: ts.JsxElement[] = []
  collectJsxLabels(tree, false, controlsById, liveLabels)
  return liveLabels
    .filter((label) => jsxLabelTargetsInert(label, controlsById))
    .map(() => `${file}: live <label> hands a press to an inert control`)
}

test('the scan of held-on copies names a live label round or for an inert control, and passes the label made inert itself, inside an inert frame, or holding only a decorative inert span (#1144)', () => {
  // Arrange
  const liveWrappingLabel = `
    <div class="win" role="group" aria-label="Focus, held on">
      <label class="row"><input inert class="swt is-focus" type="checkbox" role="switch" checked></label>
    </div>`
  const liveForLabel = `
    <div class="field">
      <label class="lbl" for="held-field">Project name</label>
      <input inert id="held-field" class="is-focus" type="text" value="Sedgewhorl">
    </div>`
  const inertFrameAndSafeLabels = `
    <div inert class="win" role="group" aria-label="Focus, held on">
      <label class="row"><input class="swt is-focus" type="checkbox" role="switch" checked></label>
    </div>
    <label inert class="field">Client<input type="text" class="is-focus" value="Marlquoll Studio"></label>
    <div inert class="field">
      <label class="lbl" for="held-ok">Project name</label>
      <input id="held-ok" class="is-focus" type="text" value="Sedgewhorl">
    </div>
    <label class="live-with-deco"><input type="checkbox"><span inert>Hint</span></label>
    <label for="">Empty target</label>
    <label for="missing">Missing target</label>
    <label for="live-box">Live</label><input id="live-box" type="checkbox">`

  // Act
  const foundWrapping = focusableHeldCopies(
    liveWrappingLabel,
    'specimens/wrong/wrap.html',
  )
  const foundFor = focusableHeldCopies(liveForLabel, 'specimens/wrong/for.html')
  const foundInert = focusableHeldCopies(inertFrameAndSafeLabels, 'ok.html')

  // Assert
  expect(foundWrapping).toEqual([
    'specimens/wrong/wrap.html: live <label class="row"> hands a press to an inert control',
  ])
  expect(foundFor).toEqual([
    'specimens/wrong/for.html: live <label class="lbl"> hands a press to an inert control',
  ])
  expect(foundInert).toEqual([])
})

test('no React specimen source puts inert inside or targeted by a live <label>, and the AST scan handles htmlFor, nested braces, inert in values, inert={false}, inert ancestors and decorative inert spans (#1144)', () => {
  // Arrange
  const sources = classSourcesOnce().filter(({ file }) => file.endsWith('.tsx'))
  const wrongCases = [
    '<label className="row"><input inert className="swt" type="checkbox" /></label>',
    '<label htmlFor="held-id">On</label><input id="held-id" inert type="checkbox" />',
    '<label style={{ color: "red" }}><input inert type="checkbox" /></label>',
    '<label title="inert example"><input inert type="checkbox" /></label>',
    '<label inert={false}><input inert type="checkbox" /></label>',
    '<label><><input inert type="checkbox" /></></label>',
    '<label>{showLive ? <input type="checkbox" /> : <input inert type="checkbox" />}</label>',
  ]
  const rightCases = [
    '<label inert><input inert type="checkbox" /></label>',
    '<div inert><label><input inert type="checkbox" /></label></div>',
    '<label><input inert={false} type="checkbox" /></label>',
    '<label><input type="checkbox" /><span inert>Hint</span></label>',
    '<label className="row" inert={isOpen}><input className="swt" type="checkbox" /></label>',
    '<label>{showLive ? <input type="checkbox" /> : <input type="radio" />}</label>',
  ]

  // Act
  const foundInRepo = sources.flatMap(({ file, text }) =>
    liveLabelsInReactSource(text, file),
  )
  const foundInWrong = wrongCases.flatMap((snippet, index) =>
    liveLabelsInReactSource(snippet, `specimens/wrong/Wrong${index}.tsx`),
  )
  const foundInRight = rightCases.flatMap((snippet, index) =>
    liveLabelsInReactSource(snippet, `specimens/right/Right${index}.tsx`),
  )

  // Assert
  // A scan that read no React specimen source would pass on nothing
  expect(sources.length).toBeGreaterThan(100)
  expect(foundInRepo).toEqual([])
  expect(foundInWrong).toEqual([
    'specimens/wrong/Wrong0.tsx: live <label> hands a press to an inert control',
    'specimens/wrong/Wrong1.tsx: live <label> hands a press to an inert control',
    'specimens/wrong/Wrong2.tsx: live <label> hands a press to an inert control',
    'specimens/wrong/Wrong3.tsx: live <label> hands a press to an inert control',
    'specimens/wrong/Wrong4.tsx: live <label> hands a press to an inert control',
    'specimens/wrong/Wrong5.tsx: live <label> hands a press to an inert control',
    'specimens/wrong/Wrong6.tsx: live <label> hands a press to an inert control',
  ])
  expect(foundInRight).toEqual([])
})

test('no specimen animates a layout property unless it says that property is its subject, so that a movement is drawn by the graphics processor and never lays the page out on every frame', () => {
  // Arrange
  const staticFindings = staticSpecimensOnce().flatMap(
    ({ file, markup, rules }) =>
      layoutMotionWithoutSubject(layoutPropertiesAnimated(rules), markup, file),
  )
  const sources = projectFiles().filter(
    (file) => SPECIMEN_SOURCE.test(file) && !TEST_FILE.test(file),
  )

  // Act
  const reactFindings = sources.flatMap((file) => {
    const source = readFileSync(file, 'utf8')
    return layoutMotionWithoutSubject(
      layoutPropertiesTransitioned(source),
      source,
      file,
    )
  })

  // Assert
  // A scan that read no source would pass on nothing
  expect(sources.length).toBeGreaterThan(300)
  expect([...staticFindings, ...reactFindings]).toEqual([])
})

test('the scan of layout motion passes the grid track of a <details> fold on ::details-content with no mark, and still names the grid track on another selector, in a list that holds another selector, and a height on ::details-content', () => {
  // Arrange
  const fold = readStaticSpecimen(
    'specimens/right/fold.html',
    `<details><summary>More</summary><p>Body</p></details>
    <style>
      details::details-content, :is(.faq, :not(.compact))[open]::details-content { display: grid; grid-template-rows: 0fr; }
      @media (prefers-reduced-motion: no-preference) {
        details::details-content, :is(.faq, :not(.compact))::details-content { transition: grid-template-rows 200ms ease-out, content-visibility 200ms allow-discrete; }
      }
    </style>`,
  )
  const otherSelector = readStaticSpecimen(
    'specimens/wrong/panel.html',
    `<div class="panel"><p>Body</p></div>
    <style>.panel { transition: grid-template-rows 200ms ease-out; }</style>`,
  )
  const mixedList = readStaticSpecimen(
    'specimens/wrong/mixed.html',
    `<details><summary>More</summary><div class="panel"><p>Body</p></div></details>
    <style>details::details-content, .panel { transition-property: grid-template-rows; }</style>`,
  )
  const otherProperty = readStaticSpecimen(
    'specimens/wrong/height.html',
    `<details><summary>More</summary><p>Body</p></details>
    <style>details::details-content { transition: height 200ms ease-out; }</style>`,
  )

  // Act
  const found = [fold, otherSelector, mixedList, otherProperty].flatMap(
    (specimen) =>
      layoutMotionWithoutSubject(
        layoutPropertiesAnimated(specimen.rules),
        specimen.markup,
        specimen.file,
      ),
  )

  // Assert
  expect(found).toEqual([
    'specimens/wrong/panel.html: grid-template-rows',
    'specimens/wrong/mixed.html: grid-template-rows',
    'specimens/wrong/height.html: height',
  ])
})

test("a layout property that a constant of the source names as its subject counts, as `data-layout-motion=\"width\"` and as the key `'data-layout-motion': 'height'` do", () => {
  // Arrange
  const markup = '<div data-layout-motion="width"></div>'
  const source =
    "export const PANEL_SUBJECT = { 'data-layout-motion': 'height' } as const"

  // Act
  const fromMarkup = layoutMotionWithoutSubject(['width'], markup, 'a.html')
  const fromSource = layoutMotionWithoutSubject(['height'], source, 'a.ts')
  const other = layoutMotionWithoutSubject(['left'], source, 'a.ts')

  // Assert
  expect(fromMarkup).toEqual([])
  expect(fromSource).toEqual([])
  expect(other).toEqual(['a.ts: left'])
})

test('the scan of layout motion names a transition of left, a keyframe of width, a Tailwind transition of height and one of all, and passes colour, transform, opacity and a layout property the specimen names as its subject', () => {
  // Arrange
  const wrong = readStaticSpecimen(
    'specimens/wrong/states.html',
    `<div data-layout-motion="margin"></div>
    <style>
      .sp .knob { transition: left 0.15s ease, background-color 0.15s, opacity 0.2s; }
      .sp .fade { transition-property: transform, opacity; }
      .sp .gap { transition: margin 0.2s; }
      @keyframes bar { from { width: 0 } to { width: 100%; opacity: 1 } }
      @keyframes slide { from { transform: translateX(0) } to { transform: translateX(10px) } }
    </style>`,
  )
  const tailwind =
    'motion-safe:transition-[height,opacity] transition-all motion-safe:transition-[background-color,color]'

  // Act
  const staticFound = layoutMotionWithoutSubject(
    layoutPropertiesAnimated(wrong.rules),
    wrong.markup,
    wrong.file,
  )
  const tailwindFound = layoutMotionWithoutSubject(
    layoutPropertiesTransitioned(tailwind),
    tailwind,
    'specimens/wrong/Wrong.tsx',
  )

  // Assert
  expect(staticFound).toEqual([
    'specimens/wrong/states.html: left',
    'specimens/wrong/states.html: width',
  ])
  expect(tailwindFound).toEqual([
    'specimens/wrong/Wrong.tsx: height',
    'specimens/wrong/Wrong.tsx: all',
  ])
})

test('no control of a recorded accessibility tree is named by a decorative glyph, so that a screen reader says "Header" and not "black circle Header"', () => {
  // Arrange
  const folders = readdirSync('variants', { withFileTypes: true }).filter(
    (entry) => entry.isDirectory(),
  )
  const trees = folders.flatMap((folder) =>
    readdirSync(`variants/${folder.name}`)
      .filter((name) => name.endsWith('.aria.yml'))
      .map((name) => `variants/${folder.name}/${name}`),
  )

  // Act
  const found = trees.flatMap((tree) =>
    namesThatStartWithAGlyph(readFileSync(tree, 'utf8'), tree),
  )

  // Assert
  // A scan that read no tree would pass on nothing
  expect(trees.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

test('the scan of control names names a radio, a check box and a button that start with a shape or a check mark, and passes a sign of arithmetic, a number, a heading and plain text', () => {
  // Arrange
  const tree = `
- main:
  - radio "● Header" [checked]
  - text: ● Header
  - checkbox "■ Landmarks"
  - button "✓ Done"
  - button "+1 minute"
  - radio "-0.02em"
  - option "+44"
  - heading "● Not a control" [level=2]
  - radio "Header"
`

  // Act
  const found = namesThatStartWithAGlyph(tree, 'variants/wrong/wrong.aria.yml')

  // Assert
  expect(found).toEqual([
    'variants/wrong/wrong.aria.yml: radio "● Header"',
    'variants/wrong/wrong.aria.yml: checkbox "■ Landmarks"',
    'variants/wrong/wrong.aria.yml: button "✓ Done"',
  ])
})

/**
 * The utility Tailwind writes as `:is(:where(.group):focus-within .x)`. WebKit keeps that form on its list of rules that
 * depend on the focus and, on every focus change, pays for it on every page that carries the style sheet: the site's
 * one sheet holds the utilities of every specimen, and one such rule took a Tab press on the Variants index from 7 ms
 * to 16 ms, the whole walk of the focus mark from 4 seconds to 10 on a Mac. The same state written as a variant with a
 * selector, `[.group:focus-within_&]:x`, comes out as `.group:focus-within .x`, which costs nothing.
 */
const GROUP_FOCUS_WITHIN = /(?<![\w-])group-focus-within:/u

/** The files of the specimens that may carry a class: React code and static markup, never a test. */
const SPECIMEN_CLASS_SOURCE = /^specimens\/.+\.(?:tsx?|html)$/u

/** The specimens' files that may carry a class, each with its text, read once for the whole file. */
let classSourcesOfTheFile: { file: string; text: string }[] | undefined

/**
 * Reads the specimens' files that may carry a class the first time a test of the file asks for them, and hands the same
 * texts to every test after: three scans read them, and each read listed the project's files and read some 1,700 of them.
 *
 * @returns Each file's path and text.
 *
 * @example
 * ```ts
 * classSourcesOnce().length // => 1730
 * ```
 */
function classSourcesOnce(): { file: string; text: string }[] {
  classSourcesOfTheFile ??= projectFiles()
    .filter((file) => SPECIMEN_CLASS_SOURCE.test(file) && !TEST_FILE.test(file))
    .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
  return classSourcesOfTheFile
}

/**
 * Names the specimen text that writes the `group-focus-within:` utility.
 *
 * @param text - One specimen file's text.
 * @param file - The file's path, which the finding names.
 * @returns One line when the text holds the utility, none otherwise.
 *
 * @example
 * ```ts
 * groupFocusWithinIn('opacity-0 group-focus-within:opacity-100', 'specimens/a/A.tsx') // => ['specimens/a/A.tsx: group-focus-within:']
 * ```
 */
function groupFocusWithinIn(text: string, file: string): Findings {
  return GROUP_FOCUS_WITHIN.test(text) ? [`${file}: group-focus-within:`] : []
}

test('no specimen writes group-focus-within:, whose rule makes every Tab press on every page of the site slower in WebKit', () => {
  // Arrange
  const sources = classSourcesOnce()

  // Act
  const found = sources.flatMap(({ file, text }) =>
    groupFocusWithinIn(text, file),
  )

  // Assert
  // A scan that read no source would pass on nothing
  expect(sources.length).toBeGreaterThan(1000)
  expect(found).toEqual([])
})

test('the scan of group-focus-within: names the utility among other classes and passes the same state written as a selector, a plain focus-within and a hover of the group', () => {
  // Arrange
  const wrong =
    'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
  const right =
    'opacity-0 [.group:focus-within_&]:opacity-100 group-hover:opacity-100 focus-within:outline-2 has-focus-within:ring-2'

  // Act
  const foundInWrong = groupFocusWithinIn(wrong, 'specimens/wrong/Wrong.tsx')
  const foundInRight = groupFocusWithinIn(right, 'specimens/right/Right.tsx')

  // Assert
  expect(foundInWrong).toEqual([
    'specimens/wrong/Wrong.tsx: group-focus-within:',
  ])
  expect(foundInRight).toEqual([])
})

test('no static specimen gives a drawn marker an alternative text that is a shape, so that the running specimen names its controls as its recorded tree does', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const found = specimens.flatMap(({ file, rules }) =>
    glyphAlternativeTexts(rules, file),
  )

  // Assert
  // A scan that read no specimen would pass on nothing
  expect(specimens.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

test('the scan of alternative texts names a marker whose text is a shape, written as an escape or as itself, or a space, and passes an empty text, a word, content with no alternative text and a slash that is the content itself', () => {
  // Arrange
  const specimen = readStaticSpecimen(
    'specimens/wrong/wrong.html',
    `<style>
  .a::before { content: '' / '\\25CF  '; }
  .b::before { content: '' / "■ "; }
  .c::before { content: '' / ' '; }
  .d::before { content: '' / ''; }
  .e::before { content: '\\2713 ' / ''; }
  .f::before { content: '' / 'Selected'; }
  .g::before { content: '\\25CF'; }
  .h::before { content: '/' / ''; }
</style>`,
  )

  // Act
  const found = glyphAlternativeTexts(specimen.rules, specimen.file)

  // Assert
  expect(found).toEqual([
    "specimens/wrong/wrong.html: .a::before { content: '' / '\\25CF ' }",
    'specimens/wrong/wrong.html: .b::before { content: \'\' / "■ " }',
    "specimens/wrong/wrong.html: .c::before { content: '' / ' ' }",
  ])
})

/**
 * Names a static specimen that holds a live non-empty `<details>` (one a reader can press that actually discloses a
 * body, not an `inert` picture and not a bare `<details>` toggle with only a `<summary>`) without a
 * `::details-content` transition rule (`DESIGN.md`, "Motion and place in a specimen", #285).
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which a finding names.
 * @returns One line for the file when it holds a live non-empty `<details>` and no `::details-content` transition.
 */
function detailsWithoutFoldTransition(
  markup: string,
  rules: readonly StyleRule[],
  file: string,
): Findings {
  // Most specimens hold no `<details>` at all and need no DOM parse
  if (!/<details\b/iu.test(markup)) {
    return []
  }
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const hasLiveBody = [...document.querySelectorAll('details')].some(
    (details) => {
      const isPicture =
        details.hasAttribute('inert') ||
        details.closest('[inert], [aria-hidden="true"]') !== null
      const hasBody = [...details.children].some(
        (child) => child.tagName !== 'SUMMARY',
      )
      return !isPicture && hasBody
    },
  )
  // A file whose `<details>` are all pictures or empty toggles has no body to fold
  if (!hasLiveBody) {
    return []
  }
  const hasFoldTransition = rules.some(
    ({ selector, declarations }) =>
      selector.includes('::details-content') &&
      declarations.some(({ property }) => property === 'transition'),
  )
  return hasFoldTransition
    ? []
    : [`${file}: <details> has no ::details-content transition`]
}

test('every static specimen with a live non-empty <details> folds it with a ::details-content transition', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const found = specimens.flatMap(({ file, markup, rules }) =>
    detailsWithoutFoldTransition(markup, rules, file),
  )

  // Assert
  // A scan that read no specimen would pass on nothing
  expect(specimens.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

test('the scan of <details> folds names a live non-empty <details> with no ::details-content transition and passes one with the transition, an inert picture and an empty toggle', () => {
  // Arrange
  const wrong = readStaticSpecimen(
    'specimens/wrong/states.html',
    '<details><summary>More</summary><p>Body</p></details><style>details { display: block; }</style>',
  )
  const right = readStaticSpecimen(
    'specimens/right/states.html',
    `<details data-layout-motion="grid-template-rows"><summary>More</summary><p>Body</p></details>
    <style>
      details::details-content { display: grid; grid-template-rows: 0fr; }
      @media (prefers-reduced-motion: no-preference) {
        details::details-content { transition: grid-template-rows 200ms ease-out, content-visibility 200ms allow-discrete; }
      }
    </style>`,
  )
  const picture = readStaticSpecimen(
    'specimens/picture/states.html',
    '<details inert open><summary>More</summary><p>Body</p></details><style></style>',
  )
  const emptyToggle = readStaticSpecimen(
    'specimens/toggle/states.html',
    '<details open><summary>Settings</summary></details><style></style>',
  )

  // Act
  const foundWrong = detailsWithoutFoldTransition(
    wrong.markup,
    wrong.rules,
    wrong.file,
  )
  const foundRight = detailsWithoutFoldTransition(
    right.markup,
    right.rules,
    right.file,
  )
  const foundPicture = detailsWithoutFoldTransition(
    picture.markup,
    picture.rules,
    picture.file,
  )
  const foundToggle = detailsWithoutFoldTransition(
    emptyToggle.markup,
    emptyToggle.rules,
    emptyToggle.file,
  )

  // Assert
  expect(foundWrong).toEqual([
    'specimens/wrong/states.html: <details> has no ::details-content transition',
  ])
  expect(foundRight).toEqual([])
  expect(foundPicture).toEqual([])
  expect(foundToggle).toEqual([])
})

/**
 * Names a static specimen whose `<details>` fold can draw its body outside its box while it moves (`DESIGN.md`, "A
 * `<details>` folds as a transition", #588). A fold is a `::details-content` rule whose transition moves the grid track.
 * Three things keep its body inside the box at every frame: the track folds on `minmax(0, 0fr)`, since a bare `0fr`
 * keeps the body's padding as the track's least height (the body then stood 16px under the closed box, its first line
 * drawn there); the closed `::details-content` clips (`overflow: clip`), since the body overflows a track of no height;
 * and the open one lets go of the clip (`overflow: visible`) only when the open has ended (`overflow … step-end`), so
 * that a focus ring inside the body is whole once it stands open.
 *
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each of the three that the specimen's fold lacks; none for a specimen with no fold.
 *
 * @example
 * ```ts
 * foldsThatDrawOutsideTheirBox(readStaticSpecimen('a.html', '<style>details::details-content { grid-template-rows: 0fr; transition: grid-template-rows 200ms }</style>').rules, 'a.html')
 * // => three lines, one for each of the three
 * ```
 */
function foldsThatDrawOutsideTheirBox(
  rules: readonly StyleRule[],
  file: string,
): Findings {
  const bodyRules = rules.filter(({ selector }) =>
    stylesOnlyTheBodyOfADetails(selector),
  )
  /** The value a rule declares for a property, on one line; empty where it declares none. */
  const valueOf = (rule: StyleRule, property: string): string =>
    (
      rule.declarations.find((declaration) => declaration.property === property)
        ?.value ?? ''
    )
      .replace(/\s+/gu, ' ')
      .trim()
  const isFold = bodyRules.some((rule) =>
    valueOf(rule, 'transition').includes('grid-template-rows'),
  )
  // A specimen whose `<details>` only fades, or has none, folds no track
  if (!isFold) {
    return []
  }
  const isOpen = (rule: StyleRule): boolean => rule.selector.includes('[open]')
  const findings: Findings = []
  // A bare `0fr` is as tall as the body's padding
  if (bodyRules.some((rule) => valueOf(rule, 'grid-template-rows') === '0fr')) {
    findings.push(
      `${file}: the fold's track is 0fr, which keeps the body's padding under the closed box (fold on minmax(0, 0fr))`,
    )
  }
  // The closed body overflows a track of no height unless its box clips it
  if (
    !bodyRules.some(
      (rule) => !isOpen(rule) && valueOf(rule, 'overflow') === 'clip',
    )
  ) {
    findings.push(
      `${file}: the fold's body is not clipped at the foot of its box while it moves (overflow: clip on ::details-content)`,
    )
  }
  const letsGoWhenOpen = bodyRules.some(
    (rule) => isOpen(rule) && valueOf(rule, 'overflow') === 'visible',
  )
  const letsGoAtTheEnd = bodyRules.some(
    (rule) =>
      isOpen(rule) &&
      /(?:^|, )overflow \S+ step-end\b/u.test(valueOf(rule, 'transition')),
  )
  // The clip comes off once an open has ended, and not before
  if (!letsGoWhenOpen || !letsGoAtTheEnd) {
    findings.push(
      `${file}: the fold's clip does not come off when an open has ended (overflow: visible and overflow 200ms step-end allow-discrete on [open]::details-content)`,
    )
  }
  return findings
}

test('every static specimen whose <details> folds on a grid track folds it to nothing and clips it at the foot of its box until an open has ended, so that no line of its body is drawn under the box while it moves (#588)', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const folds = specimens.filter(({ rules }) =>
    rules.some(
      ({ selector, declarations }) =>
        stylesOnlyTheBodyOfADetails(selector) &&
        declarations.some(
          ({ property, value }) =>
            property === 'transition' && value.includes('grid-template-rows'),
        ),
    ),
  )
  const found = folds.flatMap(({ file, rules }) =>
    foldsThatDrawOutsideTheirBox(rules, file),
  )

  // Assert
  // A scan that read no fold would pass on nothing: 31 specimens fold a <details> on 2026-12-11, once #559 took seven
  // popups out of their <details> and their folds with them, and #682 made the picker's Save routine a button that
  // saves once, no fold
  expect(folds.length).toBeGreaterThanOrEqual(31)
  expect(found).toEqual([])
})

test("the scan of folds names the three faults of the fold that drew its body under the closed box, and passes the fold that clips at the box's foot and a fold that only fades", () => {
  // Arrange
  const wrong = readStaticSpecimen(
    'specimens/wrong/states.html',
    `<details><summary>More</summary><p>Body</p></details>
    <style>
      details::details-content { display: grid; grid-template-rows: 0fr; }
      details[open]::details-content { grid-template-rows: 1fr; }
      details > :not(summary) { min-height: 0; overflow: clip; overflow-clip-margin: 6px; }
      @media (prefers-reduced-motion: no-preference) {
        details::details-content { transition: grid-template-rows 200ms ease-out, content-visibility 200ms allow-discrete; }
      }
    </style>`,
  )
  const right = readStaticSpecimen(
    'specimens/right/states.html',
    `<details><summary>More</summary><p>Body</p></details>
    <style>
      details::details-content { display: grid; grid-template-rows: minmax(0, 0fr); overflow: clip; }
      details[open]::details-content { grid-template-rows: minmax(0, 1fr); overflow: visible; }
      details > :not(summary) { min-height: 0; overflow: clip; overflow-clip-margin: 6px; }
      @media (prefers-reduced-motion: no-preference) {
        details::details-content { transition: grid-template-rows 200ms ease-out, content-visibility 200ms allow-discrete; }
        details[open]::details-content {
          transition:
            grid-template-rows 200ms ease-out,
            content-visibility 200ms allow-discrete,
            overflow 200ms step-end allow-discrete;
        }
      }
    </style>`,
  )
  const fade = readStaticSpecimen(
    'specimens/fade/states.html',
    `<details><summary>More</summary><p>Body</p></details>
    <style>
      .sp details::details-content { opacity: 0; }
      .sp details[open]::details-content { opacity: 1; }
      @media (prefers-reduced-motion: no-preference) {
        .sp details::details-content { transition: opacity 200ms ease-out, content-visibility 200ms allow-discrete; }
      }
    </style>`,
  )

  // Act
  const foundWrong = foldsThatDrawOutsideTheirBox(wrong.rules, wrong.file)
  const foundRight = foldsThatDrawOutsideTheirBox(right.rules, right.file)
  const foundFade = foldsThatDrawOutsideTheirBox(fade.rules, fade.file)

  // Assert
  expect(foundWrong).toEqual([
    "specimens/wrong/states.html: the fold's track is 0fr, which keeps the body's padding under the closed box (fold on minmax(0, 0fr))",
    "specimens/wrong/states.html: the fold's body is not clipped at the foot of its box while it moves (overflow: clip on ::details-content)",
    "specimens/wrong/states.html: the fold's clip does not come off when an open has ended (overflow: visible and overflow 200ms step-end allow-discrete on [open]::details-content)",
  ])
  expect(foundRight).toEqual([])
  expect(foundFade).toEqual([])
})

/** The attribute selector of an open `<details>` (or dialog). */
const OPEN = '[open]'

/**
 * Says whether a `:has(` holds the place of a selector list: whether, at that place, a `:has(` is still open. It helps
 * {@link carriesOpenOutside}.
 *
 * @param selector - The selector list of a rule.
 * @param place - The index of a character of it.
 * @returns Whether a `:has(` that opened before the place is not yet closed there.
 *
 * @example
 * ```ts
 * isInsideHas('.a:has(.b[open]) .c', 11) // => true
 * isInsideHas('.a:has(.b) .c[open]', 14) // => false
 * ```
 */
function isInsideHas(selector: string, place: number): boolean {
  // For each bracket still open: whether it opened a `:has(`
  const brackets: boolean[] = []
  // Each character before the place
  for (let index = 0; index < place; index += 1) {
    const character = selector.charAt(index)
    // A bracket opens and notes whether it is a `:has(`, or closes
    if (character === '(') {
      brackets.push(selector.slice(0, index).endsWith(':has'))
    } else if (character === ')') {
      brackets.pop()
    }
  }
  return brackets.includes(true)
}

/**
 * Says whether a sibling combinator follows the compound that holds a place of a selector list: the compound ends at
 * the first space, combinator or comma outside every bracket it stands in. It helps {@link carriesOpenOutside}.
 *
 * @param selector - The selector list of a rule.
 * @param place - The index where an `[open]` starts.
 * @returns Whether `~` or `+` comes next after the compound.
 *
 * @example
 * ```ts
 * isFollowedBySibling('details[open] ~ .hint', 7) // => true
 * isFollowedBySibling('details[open] > summary + p', 7) // => false
 * ```
 */
function isFollowedBySibling(selector: string, place: number): boolean {
  let depth = 0
  let end = place + OPEN.length
  // Walk to the end of the compound, out of every bracket it stands in
  for (; end < selector.length; end += 1) {
    const character = selector.charAt(end)
    depth += character === '(' ? 1 : 0
    depth -= character === ')' ? 1 : 0
    // A space, a combinator or a comma at the compound's own level ends it
    if (depth <= 0 && /[\s>~+,]/u.test(character)) {
      break
    }
  }
  return /^\s*[~+]/u.test(selector.slice(end))
}

/**
 * Says whether a selector carries the open state of a `<details>` out of it: an `[open]` inside `:has()` styles what
 * holds the `<details>` or stands beside it, and an `[open]` in the compound that a `~` or a `+` follows styles a
 * sibling. A selector that styles the `<details>` or what it holds (`details[open] > summary .chev`,
 * `details[open] > summary + p`, `.faq[open]::details-content`) keeps the state inside.
 *
 * @param selector - The selector list of a rule.
 * @returns Whether a selector of the list carries an `[open]` out of its element.
 *
 * @example
 * ```ts
 * carriesOpenOutside('.stage:has(.sd[open]) > .surface') // => true
 * carriesOpenOutside('details[open] ~ .hint') // => true
 * carriesOpenOutside('details[open] > summary + p') // => false
 * ```
 */
function carriesOpenOutside(selector: string): boolean {
  const places = [...selector.matchAll(/\[open\]/gu)].map(
    (found) => found.index,
  )
  return places.some(
    (place) =>
      isInsideHas(selector, place) || isFollowedBySibling(selector, place),
  )
}

/**
 * Names the live `<details>` of a static specimen that show a popup rather than disclose a body of their own
 * (`DESIGN.md`, "A static specimen never uses `<details>` for a popup", issues #369 and #496). A `<details>` is an inline
 * disclosure: Escape does not close it, and a page with no script cannot, so whatever it shows outside itself stays open
 * on Escape. Two forms show it: a `<details>` that holds nothing but its `<summary>`, whose open state can only show
 * something else (the HUD panel's settings button showed its card that way), and a style rule whose selector carries
 * `[open]` out of its `<details>` ({@link carriesOpenOutside}: the HUD panel's `.stage:has(.sd[open]) > .surface`, the
 * old popover's `details[open] ~ .gh`). A `<details>` that no reader can press is a picture: it is `inert`, inside an
 * `inert` or `aria-hidden` part, or its `<summary>` is `inert` (a held copy of a state).
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each `<details>` with no body and each rule that carries `[open]` out.
 *
 * @example
 * ```ts
 * const hud = readStaticSpecimen('a.html', '<details open><summary>Settings</summary></details><style>.s:has(details[open]) + .c { opacity: 1 }</style>')
 * detailsThatShowAPopup(hud.markup, hud.rules, hud.file)
 * // => ['a.html: <details> "Settings" holds no body', 'a.html: .s:has(details[open]) + .c carries [open] out of its <details>']
 * ```
 */
function detailsThatShowAPopup(
  markup: string,
  rules: readonly StyleRule[],
  file: string,
): Findings {
  // Most specimens hold no `<details>` at all and need no DOM parse
  if (!/<details\b/iu.test(markup)) {
    return []
  }
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const emptyToggles = [...document.querySelectorAll('details')].flatMap(
    (details) => {
      const summary = details.querySelector(':scope > summary')
      const isPicture =
        details.closest('[inert], [aria-hidden="true"]') !== null ||
        summary?.hasAttribute('inert') === true
      const hasBody = [...details.children].some(
        (child) => child.tagName !== 'SUMMARY',
      )
      // A live `<details>` with nothing but its summary shows, if anything, something outside it
      return isPicture || hasBody
        ? []
        : [
            `${file}: <details> "${(summary?.getAttribute('aria-label') ?? summary?.textContent ?? '').trim()}" holds no body`,
          ]
    },
  )
  const carriers = [
    ...new Set(
      rules
        .filter(({ selector }) => carriesOpenOutside(selector))
        .map(({ selector }) => selector),
    ),
  ].map(
    (selector) => `${file}: ${selector} carries [open] out of its <details>`,
  )
  return [...emptyToggles, ...carriers]
}

/** A value of `position` that takes a box out of the flow, so that it floats over the page. */
const FLOATING_POSITION = /^(?:absolute|fixed)\b/u

/** The states a selector may hold that no markup at rest shows: a `<details>` opened, a hover, a press, a focus. */
const STATE_IN_SELECTOR =
  /:not\(\[open\]\)|\[open\]|:(?:hover|active|focus-visible|focus-within|focus|checked|popover-open)\b/gu

/** The pseudo-element that holds the body of a `<details>`. */
const DETAILS_CONTENT = '::details-content'

/**
 * Splits a selector list at its commas, leaving the commas inside brackets (`:is(a, b)`) in their selector.
 *
 * @param list - The selector list of a rule.
 * @returns Each selector, trimmed.
 *
 * @example
 * ```ts
 * selectorsOf('.a :is(b, c), .d') // => ['.a :is(b, c)', '.d']
 * ```
 */
function selectorsOf(list: string): string[] {
  const selectors: string[] = []
  let depth = 0
  let start = 0
  // Each character, which a comma outside every bracket ends a selector at
  for (let index = 0; index < list.length; index += 1) {
    const character = list.charAt(index)
    depth += character === '(' ? 1 : 0
    depth -= character === ')' ? 1 : 0
    // A comma at the list's own level ends a selector
    if (character === ',' && depth === 0) {
      selectors.push(list.slice(start, index).trim())
      start = index + 1
    }
  }
  selectors.push(list.slice(start).trim())
  return selectors
}

/**
 * Says which elements of a specimen's markup at rest a selector would style once its states are held: what it matches
 * with its `[open]`, hover, press and focus taken out, and whether it styles their `::details-content`. A selector that
 * ends in another pseudo-element styles a drawing (a chevron, a dot), never a body, and matches nothing here.
 *
 * @param document - The specimen's markup, parsed.
 * @param selector - One selector of a rule.
 * @returns The elements it styles, and whether it styles their `::details-content`.
 *
 * @example
 * ```ts
 * elementsStyledBy(document, '.more details[open]::details-content') // => { elements: [<details>], content: true }
 * ```
 */
function elementsStyledBy(
  document: ParsedDocument,
  selector: string,
): { readonly elements: readonly ParsedElement[]; readonly content: boolean } {
  const content = selector.endsWith(DETAILS_CONTENT)
  const atRest = selector
    .slice(0, content ? -DETAILS_CONTENT.length : undefined)
    .replaceAll(STATE_IN_SELECTOR, '')
  // A pseudo-element other than the body's styles a drawing, and a selector of no element styles nothing
  if (atRest.includes('::') || atRest.trim() === '') {
    return { elements: [], content }
  }
  return { elements: [...document.querySelectorAll(atRest)], content }
}

/**
 * Names the live `<details>` of a static specimen whose body floats over the page as a popup (`DESIGN.md`, "A static
 * specimen never uses `<details>` for a popup", issue #559): a rule puts its `::details-content`, or a child of it other
 * than its `<summary>`, out of the flow (`position: absolute` or `fixed`). Such a body floats as a menu or a panel, and
 * Escape leaves it open. A `<details>` that no reader can press is a picture (as {@link detailsThatShowAPopup} reads it).
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param rules - The rules of one specimen's style blocks.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each `<details>` whose body a rule floats, naming the rule.
 *
 * @example
 * ```ts
 * const menu = readStaticSpecimen('a.html', '<details class="m"><summary>Menu</summary><ul><li>A</li></ul></details><style>.m ul { position: absolute }</style>')
 * detailsWhoseBodyFloats(menu.markup, menu.rules, menu.file)
 * // => ['a.html: <details> "Menu" floats its body (.m ul: position absolute)']
 * ```
 */
function detailsWhoseBodyFloats(
  markup: string,
  rules: readonly StyleRule[],
  file: string,
): Findings {
  // Most specimens hold no `<details>` at all and need no DOM parse
  if (!/<details\b/iu.test(markup)) {
    return []
  }
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const live = [...document.querySelectorAll('details')].filter(
    (details) =>
      details.closest('[inert], [aria-hidden="true"]') === null &&
      details.querySelector(':scope > summary')?.hasAttribute('inert') !== true,
  )
  const floating = rules.filter(
    ({ conditions, declarations }) =>
      !conditions.some((condition) => condition.startsWith('@keyframes')) &&
      declarations.some(
        ({ property, value }) =>
          property === 'position' && FLOATING_POSITION.test(value),
      ),
  )
  return live.flatMap((details) => {
    const summary = details.querySelector(':scope > summary')
    const name = (
      summary?.getAttribute('aria-label') ??
      summary?.textContent ??
      ''
    )
      .replaceAll(/\s+/gu, ' ')
      .trim()
    const floaters = floating.flatMap(({ selector, declarations }) =>
      selectorsOf(selector)
        .filter((one) => {
          const { elements, content } = elementsStyledBy(document, one)
          // The body floats when the rule moves the details' own body box, or a child of the details that is no summary
          return content
            ? elements.includes(details)
            : elements.some(
                (element) =>
                  element.parentElement === details && element !== summary,
              )
        })
        .map(
          (one) =>
            `${one}: position ${declarations.find(({ property }) => property === 'position')?.value ?? ''}`,
        ),
    )
    return [...new Set(floaters)].map(
      (floater) => `${file}: <details> "${name}" floats its body (${floater})`,
    )
  })
}

test('no static specimen floats the body of a live <details> over the page: no ::details-content and no child of a <details> but its summary is placed absolute or fixed (#559)', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const found = specimens.flatMap(({ file, markup, rules }) =>
    detailsWhoseBodyFloats(markup, rules, file),
  )

  // Assert
  // A scan that read no specimen would pass on nothing
  expect(specimens.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

test("the scan of floating <details> bodies names the breadcrumbs' hidden levels and the floating action button's speed dial as they stood before #559, and passes an inline disclosure, a picture, a drawing in the summary and a visually hidden label", () => {
  // Arrange
  const breadcrumbs = readStaticSpecimen(
    'specimens/breadcrumbs/states.html',
    `<ol class="crumbs sep"><li><a href="#sp-top">Home</a></li><li class="more"><details><summary aria-label="Show 2 hidden levels">…</summary><ul class="inner"><li><a href="#sp-top">Projects</a></li></ul></details></li></ol>
    <style>
      .more details::details-content { position: absolute; top: 100%; left: 0; z-index: 1; }
      details::details-content { display: grid; overflow: clip; }
    </style>`,
  )
  const speedDial = readStaticSpecimen(
    'specimens/floating-action-button/states.html',
    `<main class="sp"><div class="screen"><details class="dial" open><summary class="fab" aria-label="Quick add"><i class="pl"></i></summary><ul><li><a class="act" href="#sp-top">New invoice</a></li></ul></details></div></main>
    <style>
      .sp .screen > .fab, .sp .dial { position: absolute; right: 16px; bottom: 16px; }
      .sp .dial ul { position: absolute; right: 0; bottom: 68px; }
      .sp .dial[open] .pl::before { transform: rotate(45deg); }
    </style>`,
  )
  const inline = readStaticSpecimen(
    'specimens/faq/states.html',
    `<main class="sp"><details class="faq"><summary>Shipping <span class="chev"></span></summary><p>Body <span class="vh">more</span></p></details>
    <details class="faq" inert open><summary>Picture</summary><ul class="pic"><li>A</li></ul></details>
    <div aria-hidden="true"><details open><summary>Picture</summary><ul class="pic"><li>A</li></ul></details></div></main>
    <style>
      .sp .faq { position: relative; }
      .sp .faq summary .chev { position: absolute; right: 0; }
      .sp .faq[open]::after { position: absolute; inset: 0; }
      .sp .vh { position: absolute; width: 1px; height: 1px; }
      .sp .pic { position: absolute; }
      @keyframes rise { from { position: absolute; } }
    </style>`,
  )

  // Act
  const foundBreadcrumbs = detailsWhoseBodyFloats(
    breadcrumbs.markup,
    breadcrumbs.rules,
    breadcrumbs.file,
  )
  const foundSpeedDial = detailsWhoseBodyFloats(
    speedDial.markup,
    speedDial.rules,
    speedDial.file,
  )
  const foundInline = detailsWhoseBodyFloats(
    inline.markup,
    inline.rules,
    inline.file,
  )

  // Assert
  expect(foundBreadcrumbs).toEqual([
    'specimens/breadcrumbs/states.html: <details> "Show 2 hidden levels" floats its body (.more details::details-content: position absolute)',
  ])
  expect(foundSpeedDial).toEqual([
    'specimens/floating-action-button/states.html: <details> "Quick add" floats its body (.sp .dial ul: position absolute)',
  ])
  expect(foundInline).toEqual([])
})

test('no static specimen shows a popup from a <details>: no live <details> without a body, and no selector that carries [open] out of its <details>', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const found = specimens.flatMap(({ file, markup, rules }) =>
    detailsThatShowAPopup(markup, rules, file),
  )

  // Assert
  // A scan that read no specimen would pass on nothing
  expect(specimens.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

test("the scan of <details> popups names the HUD panel's empty settings toggle and its :has() selector, the old popover's sibling selector and a closed state carried to a sibling, and passes a disclosure, a held copy, an inert picture and selectors that stay inside", () => {
  // Arrange
  const hud = readStaticSpecimen(
    'specimens/hud/settings.html',
    `<div class="stage"><div class="bar"><details class="sd" open><summary class="ib" aria-label="Settings"></summary></details></div><div class="surface">Card</div></div>
    <style>.sp .stage:has(.sd[open]) > .surface { visibility: visible; }</style>`,
  )
  const siblings = readStaticSpecimen(
    'specimens/pop/states.html',
    `<details class="pop"><summary>Notify team</summary><div class="bub">Who should hear?</div></details><span class="gh">The popover opens here</span>
    <style>.sp details[open] ~ .gh { display: none; } .sp .pop:not([open]) + .gh { opacity: 1; }</style>`,
  )
  const inside = readStaticSpecimen(
    'specimens/faq/states.html',
    `<details class="faq"><summary>Shipping <span class="chev"></span></summary><p>Body</p></details>
    <details inert open><summary>Picture</summary></details>
    <div aria-hidden="true"><details open><summary>Picture</summary></details></div>
    <details><summary inert class="is-hover">Hover held</summary></details>
    <style>
      .sp details[open] > summary .chev { rotate: 180deg; }
      .sp details[open] > summary + p { margin: 0; }
      .sp .faq[open]::details-content { grid-template-rows: 1fr; }
      .sp li:nth-child(2n+1) [class~="row"] { color: red; }
    </style>`,
  )

  // Act
  const foundHud = detailsThatShowAPopup(hud.markup, hud.rules, hud.file)
  const foundSiblings = detailsThatShowAPopup(
    siblings.markup,
    siblings.rules,
    siblings.file,
  )
  const foundInside = detailsThatShowAPopup(
    inside.markup,
    inside.rules,
    inside.file,
  )

  // Assert
  expect(foundHud).toEqual([
    'specimens/hud/settings.html: <details> "Settings" holds no body',
    'specimens/hud/settings.html: .sp .stage:has(.sd[open]) > .surface carries [open] out of its <details>',
  ])
  expect(foundSiblings).toEqual([
    'specimens/pop/states.html: .sp details[open] ~ .gh carries [open] out of its <details>',
    'specimens/pop/states.html: .sp .pop:not([open]) + .gh carries [open] out of its <details>',
  ])
  expect(foundInside).toEqual([])
})

/**
 * A Tailwind utility that draws a box's ring for any focus inside it: an outline or a ring under `focus-within:` (or a
 * variant that ends in it, `has-focus-within:`). A focus that a script hands to a control inside after a press of a
 * mouse or a finger then rings the box as a key does: the two selects' Period label drew the white ring after a tap on
 * Clear (`pr631-wd-101`). The box's ring follows the keyboard's focus inside it, `has-focus-visible:` (`DESIGN.md`, "A
 * focus that a script hands on says whose it is"). A utility that takes the ring away (`outline-none`, `ring-0`) draws
 * none, and the same state written as a selector of a group (`[.group:focus-within_&]:`) is left to its own rule.
 */
const FOCUS_WITHIN_RING_UTILITY =
  /(?<![\w:[])(?:[\w-]+-)?focus-within:(?:[\w-]+:)*(?:\[(?:outline|box-shadow)|(?:outline|ring)(?!-(?:none|hidden|0)(?![\w-])))[^\s'"`]*/gu

/** The properties of a static specimen's style that draw a ring round a box. */
const RING_PROPERTY = /^(?:outline|outline-style|outline-width|box-shadow)$/u

/** A value of a ring property that draws nothing. */
const NO_RING_VALUE = /^(?:none|0|0px|hidden)$/u

/**
 * Gives the compound of a selector that names the element the rule styles: the part after its last combinator (a
 * space, `>`, `+` or `~`) outside every bracket.
 *
 * @param selector - One selector.
 * @returns Its last compound.
 *
 * @example
 * ```ts
 * lastCompoundOf('.sp .field:focus-within .lbl') // => '.lbl'
 * lastCompoundOf('.sp .ig:has(> input)') // => '.ig:has(> input)'
 * ```
 */
function lastCompoundOf(selector: string): string {
  let depth = 0
  let start = 0
  // Each character, counting the brackets it stands in
  for (let index = 0; index < selector.length; index += 1) {
    const character = selector.charAt(index)
    depth += character === '(' ? 1 : 0
    depth -= character === ')' ? 1 : 0
    // A combinator outside every bracket starts a new compound
    if (depth === 0 && /[\s>+~]/u.test(character)) {
      start = index + 1
    }
  }
  return selector.slice(start)
}

/**
 * Names what draws a box's ring for any focus inside it, in a specimen file: each such Tailwind utility
 * ({@link FOCUS_WITHIN_RING_UTILITY}), and each rule of a static specimen's style whose element is the one with
 * `:focus-within` and that draws an outline or a shadow.
 *
 * @param text - One specimen file's text.
 * @param file - The file's path, which each finding names.
 * @returns One line for each utility and each selector found.
 *
 * @example
 * ```ts
 * focusWithinRingsIn("'rounded focus-within:outline-2'", 'specimens/a/A.tsx') // => ['specimens/a/A.tsx: focus-within:outline-2']
 * ```
 */
function focusWithinRingsIn(text: string, file: string): Findings {
  const utilities = [...text.matchAll(FOCUS_WITHIN_RING_UTILITY)].map(
    ([utility]) => `${file}: ${utility}`,
  )
  // Only a static specimen's file holds a style block
  const rules = file.endsWith('.html')
    ? readStaticSpecimen(file, text).rules
    : []
  const selectors = rules
    .filter(({ declarations }) =>
      declarations.some(
        ({ property, value }) =>
          RING_PROPERTY.test(property) && !NO_RING_VALUE.test(value),
      ),
    )
    .flatMap(({ selector }) => selectorsOf(selector))
    .filter((selector) => lastCompoundOf(selector).includes(':focus-within'))
    .map((selector) => `${file}: ${selector}`)
  return [...utilities, ...selectors]
}

test('no specimen draws the ring of a label or a box for any focus inside it, so that a press that hands the focus to a control inside draws no keyboard ring there', () => {
  // Arrange
  const sources = classSourcesOnce()

  // Act
  const found = sources.flatMap(({ file, text }) =>
    focusWithinRingsIn(text, file),
  )

  // Assert
  // A scan that read no source would pass on nothing
  expect(sources.length).toBeGreaterThan(1000)
  expect(found).toEqual([])
})

test("the scan of focus-within rings names the two selects' old label, a variant that ends in focus-within and a static box ringed for any focus inside, and passes the ring under has-focus-visible, a ring taken away, a group's selector and a colour that a field's label takes", () => {
  // Arrange
  const oldLabel =
    "'inline-flex h-11 rounded-md ring-1 ring-white/20 ring-inset focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white has-focus-within:ring-2'"
  const right =
    "'inline-flex h-11 has-focus-visible:outline-2 has-focus-visible:outline-white focus-within:outline-none [.group:focus-within_&]:opacity-100 focus-within:bg-white/5'"
  const staticWrong =
    '<div class="ig"><input aria-label="Deposit"></div><style>.sp .ig:focus-within, .sp .ig.is-focus { outline: 3px solid #7cb7ff; }</style>'
  const staticRight =
    '<div class="ig"><input aria-label="Deposit"></div><style>.sp .ig:has(:focus-visible) { outline: 3px solid #7cb7ff; } .sp .field:focus-within .lbl { outline: 2px solid #fff; } .sp .ig:focus-within { border-color: #7cb7ff; outline: none; }</style>'

  // Act
  const foundInOldLabel = focusWithinRingsIn(
    oldLabel,
    'specimens/wrong/filter-class-names.ts',
  )
  const foundInRight = focusWithinRingsIn(right, 'specimens/right/Right.tsx')
  const foundInStaticWrong = focusWithinRingsIn(
    staticWrong,
    'specimens/wrong/addons.html',
  )
  const foundInStaticRight = focusWithinRingsIn(
    staticRight,
    'specimens/right/addons.html',
  )

  // Assert
  expect(foundInOldLabel).toEqual([
    'specimens/wrong/filter-class-names.ts: focus-within:outline-2',
    'specimens/wrong/filter-class-names.ts: focus-within:outline-offset-2',
    'specimens/wrong/filter-class-names.ts: focus-within:outline-white',
    'specimens/wrong/filter-class-names.ts: has-focus-within:ring-2',
  ])
  expect(foundInRight).toEqual([])
  expect(foundInStaticWrong).toEqual([
    'specimens/wrong/addons.html: .sp .ig:focus-within',
  ])
  expect(foundInStaticRight).toEqual([])
})

/** The class that takes the outline away in every state: Tailwind 4's `outline-none` sets `--tw-outline-style: none`. */
const OUTLINE_NONE = 'outline-none'

/** A ring's width under the keyboard's focus, the bare `outline` among them, which takes its style from `--tw-outline-style`. */
const FOCUS_RING_WIDTH = /^focus-visible:-?outline(?:-(?:\d+|\[[^\]]+\]))?$/u

/** A ring's own style under the keyboard's focus, which stands whatever `outline-none` set. */
const FOCUS_RING_STYLE =
  /^focus-visible:outline-(?:solid|dashed|dotted|double)$/u

/** The quotes, braces and marks that stand round a class in a line of code, which are no part of its name. */
const AROUND_A_CLASS = /^[`'"{(]+|[`'",;)}]+$/gu

/**
 * Names the class lists of a specimen's text that hold `outline-none` beside a width of the keyboard's ring and no style
 * of it: such a control draws no ring at all, since the width reads the style that `outline-none` set to none (issue
 * #732; Load more's first new note, #627). A class list is read as the words of one line: Prettier keeps a string on
 * one line, and a class may hold quotes itself (`after:content-[""]`) or stand beside an interpolation.
 *
 * @param text - One specimen file's text.
 * @param file - The file's path, which the finding names.
 * @returns One line for each line of the text that holds such a class list, with the ring's width it holds.
 *
 * @example
 * ```ts
 * ringsTakenAwayIn("'text-lg outline-none focus-visible:outline-2'", 'specimens/a/a.ts')
 * // => ['specimens/a/a.ts: outline-none beside focus-visible:outline-2']
 * ```
 */
function ringsTakenAwayIn(text: string, file: string): Findings {
  return text.split('\n').flatMap((line) => {
    const classes = line
      .split(/\s+/u)
      .map((word) => word.replace(AROUND_A_CLASS, ''))
    const width = classes.find((name) => FOCUS_RING_WIDTH.test(name))
    // Only a list with both, and no style of the ring's own, draws no ring
    if (
      !classes.includes(OUTLINE_NONE) ||
      width === undefined ||
      classes.some((name) => FOCUS_RING_STYLE.test(name))
    ) {
      return []
    }
    return [`${file}: ${OUTLINE_NONE} beside ${width}`]
  })
}

test('no class list of a specimen holds outline-none beside the width of the keyboard ring, so that every control the keyboard reaches draws its ring', () => {
  // Arrange
  const sources = classSourcesOnce()

  // Act
  const found = sources.flatMap(({ file, text }) =>
    ringsTakenAwayIn(text, file),
  )

  // Assert
  // A scan that read no source would pass on nothing
  expect(sources.length).toBeGreaterThan(1000)
  expect(found).toEqual([])
})

test("the scan of rings taken away names the success title of the form's class names as it stood before #732, in a string, in a template, beside a class that holds quotes and beside an interpolation, and passes the same list without outline-none, a list that gives the ring its own style, and outline-none under the focus alone", () => {
  // Arrange
  const successTitleBefore = `/** The heading of the success panel: the focus lands on it, so it shows no ring of its own beyond the outline. */
export const SUCCESS_TITLE_CLASS =
  'text-base font-semibold text-emerald-200 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'`
  const footerBefore =
    'export const FOOTER_CLASS = `flex gap-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 ${FOCUS}`'
  const stretched = `  'relative rounded outline-none after:absolute after:content-[""] focus-visible:outline-2'`
  const withTernary =
    "      className={`rounded outline-none ${isOn ? 'bg-white/10' : ''} focus-visible:outline`}"
  const right = [
    "'text-base font-semibold text-emerald-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'",
    "'rounded-xl border outline-none focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-sky-300'",
    "'cursor-pointer text-sm underline focus-visible:outline-none'",
    '<button class="lk" type="button">Menu</button>',
  ].join('\n')

  // Act
  const foundInSuccessTitle = ringsTakenAwayIn(
    successTitleBefore,
    'specimens/form/class-names.ts',
  )
  const foundInFooter = ringsTakenAwayIn(
    footerBefore,
    'specimens/infinite-scroll/class-names.ts',
  )
  const foundInStretched = ringsTakenAwayIn(
    stretched,
    'specimens/wrong/class-names.ts',
  )
  const foundInTernary = ringsTakenAwayIn(
    withTernary,
    'specimens/wrong/Wrong.tsx',
  )
  const foundInRight = ringsTakenAwayIn(right, 'specimens/right/class-names.ts')

  // Assert
  expect(foundInSuccessTitle).toEqual([
    'specimens/form/class-names.ts: outline-none beside focus-visible:outline-2',
  ])
  expect(foundInFooter).toEqual([
    'specimens/infinite-scroll/class-names.ts: outline-none beside focus-visible:outline-2',
  ])
  expect(foundInStretched).toEqual([
    'specimens/wrong/class-names.ts: outline-none beside focus-visible:outline-2',
  ])
  expect(foundInTernary).toEqual([
    'specimens/wrong/Wrong.tsx: outline-none beside focus-visible:outline',
  ])
  expect(foundInRight).toEqual([])
})

/** A start tag's attributes, read with the quotes of their values, so that a `>` inside a value ends no tag. */
const TAG_ATTRIBUTES = String.raw`((?:[^>"']|"[^"]*"|'[^']*')*)`

/** One attribute of a start tag: its name, and its value in double quotes, in single quotes or bare. */
const ATTRIBUTE =
  /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gu

/**
 * Reads a start tag's attributes into their names, in lower case, and their whole values, so that a word inside a value
 * (`aria-label='use method="dialog"'`) is never read as an attribute of its own.
 *
 * @param attributes - The text of the tag between its name and its end.
 * @returns Each attribute's value by its name; an attribute with no value has an empty one.
 */
function attributesOf(attributes: string): Map<string, string> {
  return new Map(
    [...attributes.matchAll(ATTRIBUTE)].map(
      ([, name = '', doubled, single, bare]) => [
        name.toLowerCase(),
        doubled ?? single ?? bare ?? '',
      ],
    ),
  )
}

/**
 * Tells whether a control sends its form another way than the form says: a `formaction`, or a `formmethod` whose whole
 * value is not `dialog` (an unknown value sends the form by get).
 *
 * @param attributes - The control's attributes.
 * @returns Whether it would send its form.
 */
function sendsItsForm(attributes: Map<string, string>): boolean {
  const method = attributes.get('formmethod')
  return (
    attributes.has('formaction') ||
    (method !== undefined && method.toLowerCase() !== 'dialog')
  )
}

/**
 * Names each form of a static specimen that can send itself, and each control that sends its form another way. A
 * static specimen runs no script, so nothing answers a form's submit, and a form that does not say `method="dialog"`
 * sends itself: Enter in the search field's live fields loaded the specimen again, lost what was typed and dropped the
 * focus to the page's body (#1064, as #677 found on the token field), and so did the full-screen sections' form, whose
 * `action` named its own section (the code review of #1064: it loaded `?#sp-s3`). Every form says `method="dialog"`,
 * which sends nothing outside a dialog, and no button or input says `formaction`, or a `formmethod` other than
 * `dialog`, which would send the form anyway.
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each form that can send itself and each control that sends its form.
 */
function formsThatSendThemselves(markup: string, file: string): Findings {
  const forms = [
    ...markup.matchAll(new RegExp(`<form\\b${TAG_ATTRIBUTES}>`, 'giu')),
  ]
    .filter(
      ([, attributes = '']) =>
        attributesOf(attributes).get('method')?.toLowerCase() !== 'dialog',
    )
    .map(([tag]) => `${file}: ${tag.replace(/\s+/gu, ' ')}`)
  const overrides = [
    ...markup.matchAll(
      new RegExp(`<(?:button|input)\\b${TAG_ATTRIBUTES}>`, 'giu'),
    ),
  ]
    .filter(([, attributes = '']) => sendsItsForm(attributesOf(attributes)))
    .map(([tag]) => `${file}: ${tag.replace(/\s+/gu, ' ')}`)
  return [...forms, ...overrides]
}

test('no form of a static specimen sends itself: Enter in its field or a press of its buttons keeps the page, what was typed and the focus (#1064)', () => {
  // Arrange
  const specimens = staticSpecimensOnce()

  // Act
  const withForms = specimens.filter(({ markup }) => markup.includes('<form'))
  const found = specimens.flatMap(({ file, markup }) =>
    formsThatSendThemselves(markup, file),
  )

  // Assert
  // A scan that met no form would pass on nothing
  expect(withForms.length).toBeGreaterThan(10)
  expect(found).toEqual([])
})

test('the scan of forms names a form with no method, one sent by get or post, one sent to another page or to a fragment of its own, one whose method only a data attribute or the value of another attribute names, and a button that sends its form, and passes method="dialog" in any case and a > inside a value (#1064)', () => {
  // Arrange
  const markup = `
    <form class="sf" role="search"><input type="search"></form>
    <form method="get" class="a"><input></form>
    <form method="POST" action="/search"><input></form>
    <form action="#sp-s3"><input></form>
    <form data-method="dialog"><input></form>
    <form method="dialog"><button formmethod="get">Send</button><input type="submit" formaction="/elsewhere"></form>
    <form
      class="b"
      method="dialog"
    ><input></form>
    <form method='DIALOG'><input></form>
    <form aria-label="a > b" method="dialog"><button formmethod="dialog">Close</button></form>
    <form aria-label='use method="dialog" here'><input></form>
    <form method="dialog"><button formmethod="dialog-invalid">Send</button></form>`

  // Act
  const found = formsThatSendThemselves(markup, 'specimens/wrong/states.html')

  // Assert
  expect(found).toEqual([
    'specimens/wrong/states.html: <form class="sf" role="search">',
    'specimens/wrong/states.html: <form method="get" class="a">',
    'specimens/wrong/states.html: <form method="POST" action="/search">',
    'specimens/wrong/states.html: <form action="#sp-s3">',
    'specimens/wrong/states.html: <form data-method="dialog">',
    'specimens/wrong/states.html: <form aria-label=\'use method="dialog" here\'>',
    'specimens/wrong/states.html: <button formmethod="get">',
    'specimens/wrong/states.html: <input type="submit" formaction="/elsewhere">',
    'specimens/wrong/states.html: <button formmethod="dialog-invalid">',
  ])
})
