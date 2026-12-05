import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path/posix'

import ts from 'typescript'
import { expect, test } from 'vitest'

/** A test beside a specimen's code: it is no part of the specimen. */
const TEST_FILE = /\.test\.tsx?$/u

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
 * Tells whether an expression is a condition that picks between words, or words and nothing.
 *
 * @param expression - An expression.
 * @returns Whether it is `a ? 'words' : b` or `a ? b : 'words'`.
 */
function picksWords(expression: ts.Expression): boolean {
  return (
    ts.isConditionalExpression(expression) &&
    (isWrittenText(withoutParentheses(expression.whenTrue)) ||
      isWrittenText(withoutParentheses(expression.whenFalse)))
  )
}

/**
 * Tells whether a part of a toggle button holds words that a condition chooses, below the part and not inside anything
 * hidden from assistive technology (a state word in an `aria-hidden` span is no part of the name).
 *
 * @param node - A child of the toggle button, or a part of one.
 * @returns Whether the part, or anything inside it that is read, has a condition that picks words.
 */
function holdsConditionalWords(node: ts.Node): boolean {
  const tag = tagOf(node)
  // A part that assistive technology does not read takes no part in the name
  if (tag !== undefined && attributeOf(tag, 'aria-hidden') !== undefined) {
    return false
  }
  // A condition with words in one of its two branches changes the name with the state
  if (
    ts.isJsxExpression(node) &&
    node.expression !== undefined &&
    picksWords(withoutParentheses(node.expression))
  ) {
    return true
  }
  return ts.forEachChild(node, holdsConditionalWords) ?? false
}

/**
 * Tells whether a tag's `aria-label` is one text or another by a condition.
 *
 * @param tag - A JSX tag.
 * @returns Whether the label is `{on ? 'Mute' : 'Unmute'}`.
 */
function hasConditionalLabel(
  tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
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
    isWrittenText(withoutParentheses(condition.whenTrue)) &&
    isWrittenText(withoutParentheses(condition.whenFalse))
  )
}

/**
 * Lists the toggle buttons of a source file whose name changes with their state: a control that carries `aria-pressed`
 * and whose `aria-label` is one text or another by a condition, or whose children hold words that a condition chooses
 * (`{isOn ? 'Sound on' : 'Sound off'}`). The WAI-ARIA toggle button pattern keeps the name and lets `aria-pressed` say
 * the state: with both, a screen reader says "Sound off, toggle button, not pressed".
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
    // Only a control that says aria-pressed is a toggle button
    if (tag !== undefined && attributeOf(tag, 'aria-pressed') !== undefined) {
      const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line
      const place = `${fileName}:${String(line + 1)}`
      // A label that is one text or another is a name that changes with the state
      if (hasConditionalLabel(tag)) {
        problems.push(`${place} a label that a condition chooses`)
      }
      // The words between the tags are the other part of the name
      if (ts.isJsxElement(node) && node.children.some(holdsConditionalWords)) {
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

  // Act
  const problems = files.flatMap((file) =>
    togglesWithChangingNames(file, readFileSync(join(folder, file), 'utf8')),
  )

  // Assert
  expect(files.length).toBeGreaterThan(100)
  expect(problems).toEqual([])
})

test('the scan names a toggle whose words or label a condition chooses, and lets a state word hidden from assistive technology stand', () => {
  // Arrange
  const sources = {
    words: `<button aria-pressed={on}>{on ? 'Sound on' : 'Sound off'}</button>`,
    label: `<button aria-label={on ? 'Mute' : 'Unmute'} aria-pressed={on} />`,
    hiddenWord: `<button aria-pressed={on}>Disable<span aria-hidden="true">{on ? 'On' : 'Off'}</span></button>`,
    fixedName: `<button aria-pressed={on}><Icon isOn={on} />Sound</button>`,
    iconThatComesAndGoes: `<button aria-pressed={on}>{on ? <Check /> : null}Bold</button>`,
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
  })
})
