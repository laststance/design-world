import { readFileSync } from 'node:fs'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'

/** The parts of a function that its docstring must cover. */
interface FunctionParts {
  readonly parameters: readonly ts.ParameterDeclaration[]
  readonly type?: ts.TypeNode | undefined
  readonly body?: ts.Node | undefined
}

/** What a docstring says, read from its text. */
interface Docstring {
  readonly description: string
  readonly tags: ReadonlySet<string>
  readonly parameterNames: ReadonlySet<string>
}

/** The calls on `test`, `it` and `describe` that skip, focus or postpone a test, which no test may use. */
const CALLS_THAT_SKIP = ['skip', 'only', 'todo', 'fixme']

/** The short forms of a test call, which the project does not use: its word is `test`. */
const SHORT_FORMS_OF_TEST = ['it', 'xit', 'fit', 'xtest', 'xdescribe']

/**
 * Parses a source file.
 *
 * @param file - The file's path from the project's root.
 * @returns The file's syntax tree, with parents set.
 */
function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

/**
 * Reads the JSDoc block right before a node.
 *
 * @param sourceFile - The file the node is in.
 * @param node - The declaration whose docstring to read.
 * @returns The docstring's description and tags, or `undefined` when the node has none.
 */
function docstringBefore(
  sourceFile: ts.SourceFile,
  node: ts.Node,
): Docstring | undefined {
  const text = sourceFile.getFullText()
  const comments = ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []
  const docComment = comments
    .filter((range) => text.startsWith('/**', range.pos))
    .at(-1)
  // A declaration with no docstring right before it has none
  if (docComment === undefined) {
    return undefined
  }
  const lines = text
    .slice(docComment.pos + 3, docComment.end - 2)
    .split('\n')
    .map((line) => line.replace(/^\s*\*? ?/u, ''))
  const firstTag = lines.findIndex((line) => line.startsWith('@'))
  const tagLines = firstTag === -1 ? [] : lines.slice(firstTag)
  const valueOf = (pattern: RegExp): string[] =>
    tagLines.flatMap((line) => {
      const value = pattern.exec(line)?.[1]
      return value === undefined ? [] : [value]
    })
  return {
    description: lines
      .slice(0, firstTag === -1 ? lines.length : firstTag)
      .join(' ')
      .trim(),
    tags: new Set(valueOf(/^@(\w+)/u)),
    parameterNames: new Set(
      valueOf(/^@param\s+(?:\{[^}]*\}\s+)?\[?([A-Za-z_$][\w$]*)/u),
    ),
  }
}

/**
 * Says whether a statement carries the `export` keyword.
 *
 * @param statement - A top-level statement.
 * @returns Whether it is exported.
 */
function isExported(statement: ts.Statement): boolean {
  return (
    ts.canHaveModifiers(statement) &&
    (ts.getModifiers(statement) ?? []).some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    )
  )
}

/**
 * Says whether a function's own body throws, not counting the functions inside it.
 *
 * @param body - The function's body.
 * @returns Whether a `throw` statement is in the body itself.
 */
function throwsItself(body: ts.Node): boolean {
  let throws = false
  const visit = (node: ts.Node): void => {
    // A function inside this one throws for itself
    if (node !== body && ts.isFunctionLike(node)) {
      return
    }
    throws = throws || ts.isThrowStatement(node)
    ts.forEachChild(node, visit)
  }
  visit(body)
  return throws
}

/**
 * Lists what a docstring lacks for the function it describes: a `@param` for each parameter, a `@returns` unless the
 * function returns nothing, a `@throws` when its own body throws, and an `@example`.
 *
 * @param parts - The function's parameters, return type and body.
 * @param docstring - The docstring of the function.
 * @returns What is missing, one finding for each part.
 */
function functionGaps(parts: FunctionParts, docstring: Docstring): string[] {
  const returnsNothing = /^(?:void|Promise<void>)$/u.test(
    parts.type?.getText() ?? '',
  )
  const parametersWithoutTag = parts.parameters
    .filter((parameter) =>
      // A destructured parameter has no name to match, so any @param describes it
      ts.isIdentifier(parameter.name)
        ? !docstring.parameterNames.has(parameter.name.text)
        : docstring.parameterNames.size === 0,
    )
    .map((parameter) => `@param ${parameter.name.getText()}`)
  const doesThrow = parts.body !== undefined && throwsItself(parts.body)
  return [
    ...parametersWithoutTag,
    ...(returnsNothing || docstring.tags.has('returns') ? [] : ['@returns']),
    ...(doesThrow && !docstring.tags.has('throws') ? ['@throws'] : []),
    ...(docstring.tags.has('example') ? [] : ['@example']),
  ]
}

/**
 * Gives the function that a constant holds, when its value is an arrow function or a function expression (a
 * component).
 *
 * @param statement - A top-level statement.
 * @returns The function's name and parts, or `undefined` when the statement is no such constant.
 */
function functionInConstant(
  statement: ts.Statement,
): { name: string; parts: FunctionParts } | undefined {
  const declaration = ts.isVariableStatement(statement)
    ? statement.declarationList.declarations[0]
    : undefined
  const initializer = declaration?.initializer
  const isFunction =
    initializer !== undefined &&
    (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
  return declaration !== undefined && isFunction
    ? { name: declaration.name.getText(), parts: initializer }
    : undefined
}

/**
 * Gives the function an exported declaration holds, when it holds one: a function declaration, or a constant that is
 * an arrow function or a function expression (a component).
 *
 * @param statement - An exported top-level statement.
 * @returns The function's name and parts, or `undefined` for a class, a constant or anything else.
 */
function functionOf(
  statement: ts.Statement,
): { name: string; parts: FunctionParts } | undefined {
  return ts.isFunctionDeclaration(statement)
    ? { name: statement.name?.text ?? 'default', parts: statement }
    : functionInConstant(statement)
}

/**
 * Lists what the docstrings of a file's exported functions, classes and constants lack of the owner's docstring rule.
 *
 * @param file - The file's path from the project's root.
 * @returns One finding for each gap, as `file:line name: what is missing`.
 */
function docstringGapsIn(file: string): string[] {
  const sourceFile = parse(file)
  const declarations = sourceFile.statements.filter(
    (statement) =>
      isExported(statement) &&
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isVariableStatement(statement)),
  )
  return declarations.flatMap((statement) => {
    const { line } = sourceFile.getLineAndCharacterOfPosition(
      statement.getStart(),
    )
    const function_ = functionOf(statement)
    const name =
      function_?.name ??
      (ts.isClassDeclaration(statement)
        ? (statement.name?.text ?? 'default')
        : 'constant')
    const where = `${file}:${line + 1} ${name}`
    const docstring = docstringBefore(sourceFile, statement)
    // Every exported function, class and constant has a docstring that says what it is for
    if (docstring === undefined || docstring.description === '') {
      return [`${where}: no docstring`]
    }
    // A class or a constant is described by its description alone
    if (function_ === undefined) {
      return []
    }
    return functionGaps(function_.parts, docstring).map(
      (gap) => `${where}: no ${gap}`,
    )
  })
}

/**
 * Says whether the body of a test holds its Arrange, Act and Assert comments, in that order.
 *
 * @param body - The source text of the test's function.
 * @returns Whether `// Arrange`, `// Act` and `// Assert` are all there, each after the one before.
 */
function hasArrangeActAssertInOrder(body: string): boolean {
  const arrange = body.indexOf('// Arrange')
  const act = body.indexOf('// Act')
  const assert = body.indexOf('// Assert')
  return arrange >= 0 && act > arrange && assert > act
}

/**
 * Describes a call of a short form of `test`: `it(`, `xit(` and the others.
 *
 * @param callee - The expression a call calls.
 * @returns One description when the callee is such a short form, none otherwise.
 */
function shortFormBreaks(callee: ts.Expression): string[] {
  const name = ts.isIdentifier(callee) ? callee.text : ''
  return SHORT_FORMS_OF_TEST.includes(name) ? [`calls ${name}(`] : []
}

/**
 * Describes a call that skips, focuses or postpones a test: `test.skip(`, `test.only(`, `test.todo(`, `test.fixme(`.
 *
 * @param callee - The expression a call calls.
 * @returns One description when the callee is such a call, none otherwise.
 */
function skipBreaks(callee: ts.Expression): string[] {
  const skips =
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    ['test', 'it', 'describe'].includes(callee.expression.text) &&
    CALLS_THAT_SKIP.includes(callee.name.text)
  return skips ? [`calls ${callee.getText()}(`] : []
}

/**
 * Describes a `test(` whose body lacks the Arrange, Act and Assert comments in order.
 *
 * @param call - A call expression of a test file.
 * @returns One description when the call is such a test, none otherwise.
 */
function arrangeActAssertBreaks(call: ts.CallExpression): string[] {
  const isTest =
    ts.isIdentifier(call.expression) && call.expression.text === 'test'
  const body = call.arguments
    .find(
      (argument) =>
        ts.isArrowFunction(argument) || ts.isFunctionExpression(argument),
    )
    ?.getText()
  return isTest && body !== undefined && !hasArrangeActAssertInOrder(body)
    ? ['has a test body without // Arrange, // Act, // Assert in order']
    : []
}

/**
 * Describes an assertion with `toBeInTheDocument`, where `toBeVisible` is the owner's word for what is on screen.
 *
 * @param callee - The expression a call calls.
 * @returns One description when the callee is that assertion, none otherwise.
 */
function inTheDocumentBreaks(callee: ts.Expression): string[] {
  return ts.isPropertyAccessExpression(callee) &&
    callee.name.text === 'toBeInTheDocument'
    ? ['asserts with toBeInTheDocument, where toBeVisible is the word']
    : []
}

/**
 * Lists the ways one call breaks the owner's test rules: a short form of `test`, a skipped or focused test, a
 * `test(` without its three comments in order, or an assertion with `toBeInTheDocument`.
 *
 * @param call - A call expression of a test file.
 * @returns One description for each break, empty when the call breaks no rule.
 */
function testCallBreaks(call: ts.CallExpression): string[] {
  const callee = call.expression
  return [
    ...shortFormBreaks(callee),
    ...skipBreaks(callee),
    ...arrangeActAssertBreaks(call),
    ...inTheDocumentBreaks(callee),
  ]
}

/**
 * Lists the ways the tests of a file break the owner's test rules.
 *
 * @param file - The path of a test file from the project's root.
 * @returns One finding for each break, as `file:line what`.
 */
function testRuleBreaksIn(file: string): string[] {
  const sourceFile = parse(file)
  const breaks: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart())
      breaks.push(
        ...testCallBreaks(node).map((found) => `${file}:${line + 1} ${found}`),
      )
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return breaks
}

test("applies the owner's code rules to every file written: each exported function, class and constant has a docstring with its @param, @returns, @throws and @example, each .astro component opens with one, and no test calls it, skips or focuses a test, or lacks its Arrange, Act and Assert comments", () => {
  // Arrange
  const files = projectFiles()
  const sourceFiles = files.filter((file) => /\.(?:ts|tsx|mts)$/u.test(file))
  const testFiles = sourceFiles.filter((file) =>
    /\.(?:test|spec)\.tsx?$/u.test(file),
  )
  const astroFiles = files.filter((file) => file.endsWith('.astro'))

  // Act
  const docstringGaps = sourceFiles.flatMap(docstringGapsIn)
  const testRuleBreaks = testFiles.flatMap(testRuleBreaksIn)
  const astroFilesWithoutDocstring = astroFiles.filter(
    (file) =>
      !/^---\n\/\*\*[\s\S]*?@example[\s\S]*?\*\//u.test(
        readFileSync(file, 'utf8'),
      ),
  )

  // Assert
  // A scan that found no source file, no test file and no component would pass on nothing
  expect(sourceFiles.length).toBeGreaterThan(100)
  expect(testFiles.length).toBeGreaterThan(100)
  expect(astroFiles.length).toBeGreaterThan(0)
  expect(docstringGaps).toEqual([])
  expect(testRuleBreaks).toEqual([])
  expect(astroFilesWithoutDocstring).toEqual([])
})
