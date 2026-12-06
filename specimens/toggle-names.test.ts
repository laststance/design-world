import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path/posix'

import ts from 'typescript'
import { expect, test } from 'vitest'

/** A test beside a specimen's code: it is no part of the specimen. */
const TEST_FILE = /\.test\.tsx?$/u

/**
 * The word that a file with a toggle button holds: the name of the attribute that makes a control one. A file whose text
 * lacks it has no toggle button to look at and is not parsed, which leaves out the specimens that carry no
 * `aria-pressed`: most of the 700 files of the folder. A JSX attribute name has no escape (`aria-pr\u0065ssed` is no
 * name), so the plain word is the whole gate, where the guard of `text-words.ts` would add the escapes that a string can
 * hold (the specimens' folder may not import the root's guards, `.fallowrc.json`).
 */
const TOGGLE_WORDS = /aria-pressed/u

/**
 * Tells whether an expression writes words: a string, a template or a template with parts.
 *
 * @param expression - An expression of a branch.
 * @returns Whether it is text written out in the source.
 */
function isWrittenText(expression: ts.Expression): boolean {
  return (
    ts.isStringLiteral(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression) ||
    ts.isTemplateExpression(expression)
  )
}

/**
 * Strips the parentheses around an expression, which `(on ? 'a' : 'b')` may carry.
 *
 * @param expression - An expression.
 * @returns The expression inside the parentheses.
 */
function withoutParentheses(expression: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(expression)
    ? withoutParentheses(expression.expression)
    : expression
}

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
 * Finds an attribute of a tag by its name.
 *
 * @param tag - A JSX tag.
 * @param name - The attribute's name, `aria-pressed` for one.
 * @returns The attribute, or nothing when the tag lacks it.
 */
function attributeOf(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  name: string,
): ts.JsxAttribute | undefined {
  return tag.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  )
}

/**
 * Collects every name that a piece of code reads: `isOn` of `isOn`, and `state` and `isOn` of `state.isOn`.
 *
 * @param node - Any node, such as the value of `aria-pressed` or the test of a condition.
 * @returns The names, in no order.
 */
function namesReadBy(node: ts.Node): Set<string> {
  const names = new Set<string>()

  /**
   * Adds the name of an identifier and goes on into the node's children.
   *
   * @param part - A node of the code.
   */
  function collect(part: ts.Node): void {
    // An identifier is a name the code reads
    if (ts.isIdentifier(part)) {
      names.add(part.text)
    }
    ts.forEachChild(part, collect)
  }
  collect(node)
  return names
}

/**
 * Tells whether a condition reads the state that `aria-pressed` carries: a name in its test is a name in the state.
 * A condition on something else (whether a time is shown) leaves the name the same in both states of the toggle.
 *
 * @param condition - A conditional expression.
 * @param stateNames - The names that the value of `aria-pressed` reads.
 * @returns Whether the test of the condition reads one of them.
 */
function readsState(
  condition: ts.ConditionalExpression,
  stateNames: ReadonlySet<string>,
): boolean {
  return [...namesReadBy(condition.condition)].some((name) =>
    stateNames.has(name),
  )
}

/**
 * Tells whether an expression is a condition on the toggle's state that picks between words, or words and nothing.
 *
 * @param expression - An expression.
 * @param stateNames - The names that the value of `aria-pressed` reads.
 * @returns Whether it is `on ? 'words' : b` or `on ? b : 'words'`, `on` being the state.
 */
function picksWords(
  expression: ts.Expression,
  stateNames: ReadonlySet<string>,
): boolean {
  return (
    ts.isConditionalExpression(expression) &&
    readsState(expression, stateNames) &&
    (isWrittenText(withoutParentheses(expression.whenTrue)) ||
      isWrittenText(withoutParentheses(expression.whenFalse)))
  )
}

/**
 * Tells whether a part of a toggle button holds words that a condition chooses, below the part and not inside anything
 * hidden from assistive technology (a state word in an `aria-hidden` span is no part of the name).
 *
 * @param node - A child of the toggle button, or a part of one.
 * @param stateNames - The names that the value of `aria-pressed` reads.
 * @returns Whether the part, or anything inside it that is read, has a condition on the state that picks words.
 */
function holdsConditionalWords(
  node: ts.Node,
  stateNames: ReadonlySet<string>,
): boolean {
  const tag = tagOf(node)
  // A part that assistive technology does not read takes no part in the name
  if (tag !== undefined && attributeOf(tag, 'aria-hidden') !== undefined) {
    return false
  }
  // A condition with words in one of its two branches changes the name with the state
  if (
    ts.isJsxExpression(node) &&
    node.expression !== undefined &&
    picksWords(withoutParentheses(node.expression), stateNames)
  ) {
    return true
  }
  return (
    ts.forEachChild(node, (child) =>
      holdsConditionalWords(child, stateNames),
    ) ?? false
  )
}

/**
 * Tells whether a tag's `aria-label` is one text or another by a condition.
 *
 * @param tag - A JSX tag.
 * @param stateNames - The names that the value of `aria-pressed` reads.
 * @returns Whether the label is `{on ? 'Mute' : 'Unmute'}`, `on` being the state.
 */
function hasConditionalLabel(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  stateNames: ReadonlySet<string>,
): boolean {
  const initializer = attributeOf(tag, 'aria-label')?.initializer
  // A label that is no expression is one fixed text
  if (initializer === undefined || !ts.isJsxExpression(initializer)) {
    return false
  }
  const condition =
    initializer.expression === undefined
      ? undefined
      : withoutParentheses(initializer.expression)
  return (
    condition !== undefined &&
    ts.isConditionalExpression(condition) &&
    readsState(condition, stateNames) &&
    isWrittenText(withoutParentheses(condition.whenTrue)) &&
    isWrittenText(withoutParentheses(condition.whenFalse))
  )
}

/**
 * Lists the toggle buttons of a source file whose name changes with their state: a control that carries `aria-pressed`
 * and whose `aria-label` is one text or another by a condition on its state, or whose children hold words that a
 * condition on its state chooses (`{isOn ? 'Sound on' : 'Sound off'}`, `isOn` being what `aria-pressed` carries). A
 * condition on anything else (whether a time shows) is the same in both states and stands. The WAI-ARIA toggle button pattern keeps the name and lets `aria-pressed` say
 * the state: with both, a screen reader says "Sound off, toggle button, not pressed".
 *
 * A file whose text holds no `aria-pressed` has no such button and is not parsed: the parser is the
 * cost of the scan, and under coverage it took 5 s of the test's 5 on a runner of CI.
 *
 * @param fileName - The file's name, for the report.
 * @param source - The file's TSX text.
 * @returns One line for each such button, with its place in the file; none for a file that has none.
 *
 * @example
 * ```ts
 * togglesWithChangingNames('a.tsx', "<button aria-pressed={on}>{on ? 'Sound on' : 'Sound off'}</button>")
 * // => ['a.tsx:1 words that a condition chooses']
 * ```
 */
function togglesWithChangingNames(fileName: string, source: string): string[] {
  // A file that never writes the attribute has no toggle button
  if (!TOGGLE_WORDS.test(source)) {
    return []
  }
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const problems: string[] = []

  /**
   * Looks at one node, and at every node below it.
   *
   * @param node - A node of the file.
   */
  function visit(node: ts.Node): void {
    const tag = tagOf(node)
    const pressed =
      tag === undefined ? undefined : attributeOf(tag, 'aria-pressed')
    // Only a control that says aria-pressed is a toggle button
    if (tag !== undefined && pressed !== undefined) {
      const stateNames = namesReadBy(pressed)
      const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line
      const place = `${fileName}:${String(line + 1)}`
      // A label that is one text or another is a name that changes with the state
      if (hasConditionalLabel(tag, stateNames)) {
        problems.push(`${place} a label that a condition chooses`)
      }
      // The words between the tags are the other part of the name
      if (
        ts.isJsxElement(node) &&
        node.children.some((child) => holdsConditionalWords(child, stateNames))
      ) {
        problems.push(`${place} words that a condition chooses`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return problems
}

test('a toggle button that carries aria-pressed keeps its name when its state changes, in every specimen', () => {
  // Arrange
  const folder = 'specimens'
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.tsx') && !TEST_FILE.test(file))
  const sources = files.map((file) => readFileSync(join(folder, file), 'utf8'))

  // Act
  const problems = files.flatMap((file, at) =>
    togglesWithChangingNames(file, sources[at] ?? ''),
  )

  // Assert
  expect(files.length).toBeGreaterThan(100)
  // A scan that reads no file with a toggle button would pass on nothing
  expect(
    sources.filter((source) => TOGGLE_WORDS.test(source)).length,
  ).toBeGreaterThan(20)
  expect(problems).toEqual([])
})

test('the scan names a toggle whose words or label a condition chooses, and lets a state word hidden from assistive technology, and a condition on something other than the state, stand', () => {
  // Arrange
  const sources = {
    words: `<button aria-pressed={on}>{on ? 'Sound on' : 'Sound off'}</button>`,
    label: `<button aria-label={on ? 'Mute' : 'Unmute'} aria-pressed={on} />`,
    hiddenWord: `<button aria-pressed={on}>Disable<span aria-hidden="true">{on ? 'On' : 'Off'}</span></button>`,
    fixedName: `<button aria-pressed={on}><Icon isOn={on} />Sound</button>`,
    iconThatComesAndGoes: `<button aria-pressed={on}>{on ? <Check /> : null}Bold</button>`,
    conditionOnSomethingElse: `<button aria-pressed={isOpen}>Event{hasTime ? '' : \`\${range}, \`}</button>`,
    conditionOnAPartOfTheState: `<button aria-pressed={state.isOn}>{state.isOn ? 'Sound on' : 'Sound off'}</button>`,
  }

  // Act
  const found = Object.fromEntries(
    Object.entries(sources).map(([name, source]) => [
      name,
      togglesWithChangingNames('x.tsx', source),
    ]),
  )

  // Assert
  expect(found).toEqual({
    words: ['x.tsx:1 words that a condition chooses'],
    label: ['x.tsx:1 a label that a condition chooses'],
    hiddenWord: [],
    fixedName: [],
    iconThatComesAndGoes: [],
    conditionOnSomethingElse: [],
    conditionOnAPartOfTheState: ['x.tsx:1 words that a condition chooses'],
  })
})

test('the scan reads a file that writes aria-pressed, and leaves out one that does not, so that the specimens that carry no toggle button cost nothing and none that carries one goes unread', () => {
  // Arrange
  const withToggle = `<button aria-pressed={on}>{on ? 'Sound on' : 'Sound off'}</button>`
  const withToggleAmongOtherAttributes = `<button type="button" className="chip" aria-pressed={on} aria-label={on ? 'Mute' : 'Unmute'} />`
  const withoutToggle = `<button type="button" onClick={() => setOn(!on)}>{on ? 'Sound on' : 'Sound off'}</button>`

  // Act
  const areRead = [
    withToggle,
    withToggleAmongOtherAttributes,
    withoutToggle,
  ].map((source) => TOGGLE_WORDS.test(source))
  const problems = togglesWithChangingNames('x.tsx', withoutToggle)

  // Assert
  expect(areRead).toEqual([true, true, false])
  expect(problems).toEqual([])
})

test('the scan names a toggle spelt in a way a reader would not think of first: a label that a template chooses, a spread and comments among the attributes, a tag over many lines, a state that a hook hands over, aria-pressed written with a string, and words that a negation chooses', () => {
  // Arrange
  const sources = {
    templateLabel:
      '<button aria-pressed={on} aria-label={on ? `Mute ${name}` : "Unmute"} />',
    spreadAndComments: [
      '<Toggle',
      '  {...rest}',
      '  /* the state */',
      '  aria-pressed={on}',
      '  // the name',
      '  aria-label={on ? "Mute" : "Unmute"}',
      '/>',
    ].join('\n'),
    manyLines: [
      '<button',
      '  type="button"',
      '  aria-pressed={',
      '    isOn',
      '  }',
      '>',
      '  {isOn',
      '    ? "Sound on"',
      '    : "Sound off"}',
      '</button>',
    ].join('\n'),
    stateFromAHook:
      '<button aria-pressed={sound.isOn}>{sound.isOn ? "Sound on" : "Sound off"}</button>',
    stringValue:
      '<button aria-pressed="true" aria-label={on ? "Mute" : "Unmute"} />',
    wordsThatANegationChooses:
      '<button aria-pressed={on}>{!on ? "Sound off" : null}</button>',
  }

  // Act
  const found = Object.fromEntries(
    Object.entries(sources).map(([name, source]) => [
      name,
      togglesWithChangingNames('x.tsx', source),
    ]),
  )

  // Assert
  expect(found).toEqual({
    templateLabel: ['x.tsx:1 a label that a condition chooses'],
    spreadAndComments: ['x.tsx:1 a label that a condition chooses'],
    manyLines: ['x.tsx:1 words that a condition chooses'],
    stateFromAHook: ['x.tsx:1 words that a condition chooses'],
    stringValue: [],
    wordsThatANegationChooses: ['x.tsx:1 words that a condition chooses'],
  })
})
