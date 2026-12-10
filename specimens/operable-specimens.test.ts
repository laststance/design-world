import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, normalize } from 'node:path/posix'

import { Window } from 'happy-dom'
import ts from 'typescript'
import { expect, test } from 'vitest'

import { isStaticSpecimen, loadCatalog, specimenFile } from '../lib/catalog.ts'
import type { Variant } from '../lib/catalog.ts'

/**
 * Every entry has a specimen that a reader operates (`PRODUCT_GOAL.md`: "見本は mouse、keyboard、touch で操作できる";
 * `DESIGN.md`, "A concept's specimen is operated"; issue #530). The audit of version 1 found 40 entries whose every
 * specimen was a drawing: no button, link, field or other control that takes the focus, so that a reader who entered
 * the stage had nothing to press. A specimen is operable when the reader can put the focus on something in it and
 * act on it. Three readings say so, the cheapest first:
 *
 * - its committed accessibility tree (recorded from the running page, and held equal to it by `tests/site/lens.spec.ts`)
 *   lists a control, and in a static specimen one that is not disabled;
 * - the markup of a static specimen holds an element that takes the focus (a summary, a scrolling region with
 *   `tabindex="0"`), outside what is `inert`, `aria-hidden`, `hidden` or disabled;
 * - the JSX of a React specimen, or of a module of `specimens/` that it imports, holds such an element outside an
 *   `inert` or `aria-hidden` element: a control that comes only after a scroll is in no recorded tree.
 *
 * The parser reads no style, so a control that a specimen's own CSS hides still counts; the walk of every specimen page
 * in `tests/site/specimen-keyboard.spec.ts` finds a stop that shows nothing.
 */

/**
 * The roles of a node of an accessibility tree that a reader presses, types into, drags or moves through: a node with
 * one of them is a control.
 */
const CONTROL_ROLES = new Set([
  'button',
  'checkbox',
  'combobox',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'searchbox',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'textbox',
  'treeitem',
])

/** The role that opens a line of a tree as `ariaSnapshot()` writes it (`- button "Close"`, `- 'heading "A: B"'`). */
const TREE_LINE_ROLE = /^\s*- '?(?<role>[a-z]+)\b/u

/** The mark that a line of a tree carries for a control that takes no press. */
const DISABLED_MARK = '[disabled]'

/**
 * Tells whether an accessibility tree lists a control that a reader can act on. A static specimen runs no script, so a
 * control it writes disabled stays disabled; a React specimen's disabled control is one state of its script (the
 * typewriter's buttons are off while the system asks for less motion, the state the tree is recorded in), so it counts.
 *
 * @param tree - The text of a recorded tree, as `ariaSnapshot()` writes it.
 * @param isStatic - Whether the tree is a static specimen's, whose disabled control never turns on.
 * @returns Whether a line of it is a control, and not a disabled one in a static specimen.
 *
 * @example
 * ```ts
 * treeHoldsAControl('- main:\n  - radio "Small" [checked]\n', true) // => true
 * treeHoldsAControl('- main:\n  - img "Three circles"\n', true) // => false
 * treeHoldsAControl('- main:\n  - button "Replay" [disabled]\n', true) // => false
 * treeHoldsAControl('- main:\n  - button "Replay" [disabled]\n', false) // => true
 * ```
 */
function treeHoldsAControl(tree: string, isStatic: boolean): boolean {
  return tree.split('\n').some((line) => {
    const role = TREE_LINE_ROLE.exec(line)?.groups?.role ?? ''
    return (
      CONTROL_ROLES.has(role) && (!isStatic || !line.includes(DISABLED_MARK))
    )
  })
}

/** The one window whose parser reads the markup of the static specimens this file opens. */
const PARSING_WINDOW = new Window()

/** The elements of markup that take the focus from a Tab or a press. */
const FOCUSABLE =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex^="-"]), [contenteditable=""], [contenteditable="true"], audio[controls], video[controls]'

/** What takes an element and everything in it out of a reader's reach: no press, no focus, or not drawn at all. */
const OUT_OF_REACH = '[inert], [aria-hidden="true"], [hidden]'

/**
 * Tells whether the markup of a static specimen holds an element that a reader can put the focus on and act on.
 *
 * @param markup - The specimen's markup, as its `.html` file holds it.
 * @returns Whether an element takes the focus outside what is inert, `aria-hidden`, hidden or disabled, and no
 * negative `tabindex` takes it out of the Tab order.
 *
 * @example
 * ```ts
 * markupHoldsAControl('<label><input type="radio" name="a" /> Small</label>') // => true
 * markupHoldsAControl('<div role="img" aria-label="Three circles"></div>') // => false
 * markupHoldsAControl('<div inert><button>Add</button></div>') // => false
 * ```
 */
function markupHoldsAControl(markup: string): boolean {
  // The parser reads the markup as a browser does, and runs none of it
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  return [...document.querySelectorAll(FOCUSABLE)].some(
    (element) =>
      element.closest(OUT_OF_REACH) === null &&
      !element.hasAttribute('disabled') &&
      element.closest('fieldset[disabled]') === null &&
      !(element.getAttribute('tabindex') ?? '').trim().startsWith('-'),
  )
}

/** The tags of JSX that a browser always gives the focus to. */
const FOCUSABLE_TAGS = new Set(['button', 'select', 'summary', 'textarea'])

/** The attributes of JSX that take an element and what it holds out of a reader's reach. */
const OUT_OF_REACH_ATTRIBUTES = ['inert', 'aria-hidden', 'hidden']

/**
 * Gives the tag of a JSX element, whether it has children or not.
 *
 * @param node - Any node of a file.
 * @returns The opening tag of an element with children, the tag of one without, or nothing for any other node.
 */
function tagOf(
  node: ts.Node,
): ts.JsxOpeningElement | ts.JsxSelfClosingElement | undefined {
  // An element with children has its tag in its opening part
  if (ts.isJsxElement(node)) {
    return node.openingElement
  }
  return ts.isJsxSelfClosingElement(node) ? node : undefined
}

/**
 * Gives the value an attribute of a JSX tag is written with: the text of a string, or the source of an expression.
 *
 * @param tag - A JSX tag.
 * @param name - The attribute's name.
 * @returns The value, `true` for an attribute written with none, or nothing when the tag lacks it.
 */
function attributeValueOf(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  name: string,
): string | true | undefined {
  const attribute = tag.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  )
  const initializer = attribute?.initializer
  // An attribute that is not there has no value
  if (attribute === undefined) {
    return undefined
  }
  // A bare attribute (`inert`) is on
  if (initializer === undefined) {
    return true
  }
  // A string is its text, an expression its source without the braces, an element its source
  if (ts.isStringLiteral(initializer)) {
    return initializer.text
  }
  return ts.isJsxExpression(initializer)
    ? (initializer.expression?.getText() ?? '')
    : initializer.getText()
}

/**
 * Tells whether a JSX tag takes the focus: a tag that always does, a link with an address, a field that is not hidden,
 * or any element with a `tabIndex` that is not negative.
 *
 * @param tag - A JSX tag.
 * @returns Whether a reader can put the focus on the element.
 */
function takesTheFocus(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
): boolean {
  const name = tag.tagName.getText()
  const tabIndex = attributeValueOf(tag, 'tabIndex')
  return (
    FOCUSABLE_TAGS.has(name) ||
    (name === 'a' && attributeValueOf(tag, 'href') !== undefined) ||
    (name === 'input' && attributeValueOf(tag, 'type') !== 'hidden') ||
    (typeof tabIndex === 'string' && !tabIndex.trim().startsWith('-'))
  )
}

/**
 * Tells whether a JSX tag takes itself and what it holds out of a reader's reach.
 *
 * @param tag - A JSX tag.
 * @returns Whether it carries `inert`, `hidden` or an `aria-hidden` that is not written `false`.
 */
function takesItselfOutOfReach(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
): boolean {
  return OUT_OF_REACH_ATTRIBUTES.some((name) => {
    const value = attributeValueOf(tag, name)
    return value !== undefined && value !== 'false'
  })
}

/**
 * Tells whether the JSX of a module holds an element that takes the focus outside an element that takes itself out of
 * reach.
 *
 * @param source - The text of a `.tsx` module.
 * @returns Whether a reader can put the focus on an element the module draws.
 *
 * @example
 * ```ts
 * jsxHoldsAControl('export const A = () => <div role="region" tabIndex={0} />') // => true
 * jsxHoldsAControl('export const A = () => <div inert><button>Add</button></div>') // => false
 * ```
 */
function jsxHoldsAControl(source: string): boolean {
  const file = ts.createSourceFile(
    'specimen.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  /**
   * Walks a node and what it holds, and stops under a tag that takes itself out of reach.
   *
   * @param node - A node of the module.
   * @returns Whether it, or a node under it, takes the focus.
   */
  function walk(node: ts.Node): boolean {
    const tag = tagOf(node)
    // What an inert, hidden or aria-hidden element holds takes no focus
    if (tag !== undefined && takesItselfOutOfReach(tag)) {
      return false
    }
    // A tag that takes the focus ends the walk
    if (tag !== undefined && takesTheFocus(tag)) {
      return true
    }
    return ts.forEachChild(node, walk) ?? false
  }
  return walk(file)
}

/** An import of a module by a path, with or without a query: `from './Article.tsx'`, `import('../shared/x.ts')`. */
const RELATIVE_IMPORT =
  /(?:from|import)\s*\(?\s*['"](?<path>\.{1,2}\/[^'"?]+)/gu

/**
 * Lists a React specimen's module and every module of `specimens/` that it imports, at any depth: the specimen is
 * what they draw together.
 *
 * @param file - The specimen's path from the project root.
 * @returns The paths of the modules that exist, the specimen's first.
 */
function modulesOf(file: string): string[] {
  const found = new Set<string>()
  const waiting = [file]
  // Each module is read once, and the modules it imports wait their turn
  while (waiting.length > 0) {
    const next = waiting.pop() ?? ''
    // A module read already, or a name that is no file, adds nothing
    if (found.has(next) || !existsSync(next)) {
      continue
    }
    found.add(next)
    const source = readFileSync(next, 'utf8')
    // Each import by a path waits to be read
    for (const match of source.matchAll(RELATIVE_IMPORT)) {
      waiting.push(normalize(join(dirname(next), match.groups?.path ?? '')))
    }
  }
  return [...found]
}

/**
 * Tells whether the JSX of a React specimen, or of a module of `specimens/` that it imports at any depth, holds an
 * element that takes the focus.
 *
 * @param file - The specimen's path from the project root.
 * @returns Whether a module it is drawn from holds a control.
 */
function modulesHoldAControl(file: string): boolean {
  return modulesOf(file)
    .filter((module) => module.endsWith('.tsx'))
    .some((module) => jsxHoldsAControl(readFileSync(module, 'utf8')))
}

/**
 * Tells whether a reader can operate a variant's specimen: its tree lists a control, or its markup or its JSX holds an
 * element that takes the focus.
 *
 * @param variant - A variant of the catalog.
 * @returns Whether the specimen holds something a reader acts on.
 */
function isOperable(variant: Variant): boolean {
  const isStatic = isStaticSpecimen(variant)
  // The recorded tree is the cheapest reading, and holds most specimens' controls
  if (
    variant.accessibilityTree !== null &&
    treeHoldsAControl(variant.accessibilityTree, isStatic)
  ) {
    return true
  }
  const file = specimenFile(variant)
  // A static specimen is its markup
  if (isStatic) {
    return markupHoldsAControl(readFileSync(file, 'utf8'))
  }
  return modulesHoldAControl(file)
}

test('every entry has a specimen that a reader operates by mouse, keyboard and touch, so that no entry page shows only a drawing', () => {
  // Arrange
  const catalog = loadCatalog()
  const operableEntries = new Set(
    catalog.variants.filter(isOperable).map((variant) => variant.entry),
  )

  // Act
  const entriesWithNoOperableSpecimen = catalog.entries
    .map((entry) => entry.id)
    .filter((id) => !operableEntries.has(id))

  // Assert
  expect(catalog.entries.length).toBeGreaterThan(400)
  expect(entriesWithNoOperableSpecimen).toEqual([])
})

test("a tree that lists a control is operable, a tree of pictures and text is not, and a static specimen's disabled control is not while a React specimen's is", () => {
  // Arrange
  const chipTree =
    '- main:\n  - group "Height":\n    - radio "Short" [checked]\n'
  const drawingTree =
    '- main:\n  - heading "Lines" [level=2]\n  - img "Ruler lines on letters"\n  - paragraph: The stems climb.\n'
  const disabledTree = '- main:\n  - button "Add to cart" [disabled]\n'

  // Act
  const staticReadings = [chipTree, drawingTree, disabledTree].map((tree) =>
    treeHoldsAControl(tree, true),
  )
  const reactReadings = [chipTree, drawingTree, disabledTree].map((tree) =>
    treeHoldsAControl(tree, false),
  )

  // Assert
  expect(staticReadings).toEqual([true, false, false])
  expect(reactReadings).toEqual([true, false, true])
})

test('static markup with a chip, a summary or a scrolling region is operable, and markup whose only control is inert, aria-hidden or disabled is not', () => {
  // Arrange
  const operable = [
    '<fieldset><label class="pick"><input class="vh" type="radio" name="h" checked /> Short</label></fieldset>',
    '<details><summary>More</summary><p>Text</p></details>',
    '<div role="region" tabindex="0" aria-label="Wide table"><table></table></div>',
  ]
  const drawings = [
    '<div role="img" aria-label="Three circles of light"><span class="dot"></span></div>',
    '<div class="card"><span class="btn">Add to cart</span></div>',
    '<div class="sample" inert><button>Add to cart</button></div>',
    '<div aria-hidden="true"><a href="#top">Top</a></div>',
    '<button disabled>Add to cart</button>',
    '<fieldset disabled><label><input type="checkbox" /> Red</label></fieldset>',
    '<button tabindex="-1">Add to cart</button>',
  ]

  // Act
  const operableReadings = operable.map(markupHoldsAControl)
  const drawingReadings = drawings.map(markupHoldsAControl)

  // Assert
  expect(operableReadings).toEqual([true, true, true])
  expect(drawingReadings).toEqual([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
})

test('JSX with a button or a focusable scrolling region is operable, and JSX whose only control is inert or aria-hidden is not', () => {
  // Arrange
  const operable = [
    'export const A = () => <div role="region" tabIndex={0}><p>Text</p></div>',
    'export const A = () => <button type="button">Back to top</button>',
    'export const A = () => <a href="#top">Top</a>',
  ]
  const drawings = [
    'export const A = () => <div inert><button type="button">Add</button></div>',
    'export const A = () => <div aria-hidden="true"><input type="text" /></div>',
    'export const A = () => <h2 tabIndex={-1}>Title</h2>',
    'export const A = () => <span className="btn">Add to cart</span>',
  ]

  // Act
  const operableReadings = operable.map(jsxHoldsAControl)
  const drawingReadings = drawings.map(jsxHoldsAControl)

  // Assert
  expect(operableReadings).toEqual([true, true, true])
  expect(drawingReadings).toEqual([false, false, false, false])
})

test('a React specimen is operable when a module it imports draws the control, and not when no module of it does', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'operable-'))
  writeFileSync(
    join(folder, 'Article.tsx'),
    "import { BackButton } from './BackButton.tsx'\nexport const Article = () => <article><p>Text</p><BackButton /></article>\n",
  )
  writeFileSync(
    join(folder, 'BackButton.tsx'),
    'export const BackButton = () => <button type="button">Back to top</button>\n',
  )
  writeFileSync(
    join(folder, 'Drawing.tsx'),
    "import { Shape } from './Shape.tsx'\nexport const Drawing = () => <figure><Shape /></figure>\n",
  )
  writeFileSync(
    join(folder, 'Shape.tsx'),
    'export const Shape = () => <span className="btn">Add to cart</span>\n',
  )

  // Act
  const readings = [
    modulesHoldAControl(join(folder, 'Article.tsx')),
    modulesHoldAControl(join(folder, 'Drawing.tsx')),
  ]
  rmSync(folder, { recursive: true })

  // Assert
  expect(readings).toEqual([true, false])
})
