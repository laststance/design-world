import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

import ts from 'typescript'
import { expect, test, vi } from 'vitest'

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

/** How a test's title opens when it names what the code returns or ought to do, where the rule asks for what a reader can observe. */
const TITLE_OPENING_OF_IMPLEMENTATION = /^(?:returns?|should)\b/iu

/** The names Astro asks of a route's exports: a docstring names one as Astro's word, not as one symbol of the project. */
const NAMES_ASTRO_ASKS_OF_A_ROUTE = ['getStaticPaths']

/**
 * The time the scan may take: it reads every source file of the project, so its time grows with the project, and a
 * run that measures coverage on a machine with two cores takes several times as long as a laptop does.
 */
const SCANNING_EVERY_FILE_TIMEOUT_MS = 60_000

vi.setConfig({ testTimeout: SCANNING_EVERY_FILE_TIMEOUT_MS })

/** The syntax tree of each file parsed so far, by its path: every rule reads the one tree of a file. */
const parsedFiles = new Map<string, ts.SourceFile>()

/**
 * Parses a source file, once: four rules read each file, and each of them parsing it anew doubled the scan's time.
 *
 * @param file - The file's path from the project's root.
 * @returns The file's syntax tree, with parents set.
 */
function parse(file: string): ts.SourceFile {
  const parsed = parsedFiles.get(file)
  // A file already parsed keeps its tree
  if (parsed !== undefined) {
    return parsed
  }
  const sourceFile = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  parsedFiles.set(file, sourceFile)
  return sourceFile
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
 * Lists the names a source file exports: its functions, classes, constants, types, interfaces and enums.
 *
 * @param file - The file's path from the project's root.
 * @returns The exported names, as the file declares them.
 */
function exportedNamesIn(file: string): string[] {
  return parse(file)
    .statements.filter(isExported)
    .flatMap((statement) => {
      // One constant statement may declare several names
      if (ts.isVariableStatement(statement)) {
        return statement.declarationList.declarations.map((declaration) =>
          declaration.name.getText(),
        )
      }
      const isNamed =
        ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement)
      return isNamed && statement.name !== undefined
        ? [statement.name.text]
        : []
    })
}

/**
 * Lists the docstrings of a file that name a symbol of the project in backticks, where the owner's rule asks for a
 * `{@link}` of it.
 *
 * @param file - The path of a source file or an Astro component from the project's root.
 * @param symbols - The names the project's files export, and the names of its components.
 * @returns One finding for each mention, as `file:line` with the name as it is written.
 */
function backtickedSymbolsIn(
  file: string,
  symbols: ReadonlySet<string>,
): string[] {
  const text = readFileSync(file, 'utf8')
  return [...text.matchAll(/\/\*\*[\s\S]*?\*\//gu)].flatMap((docstring) =>
    [...docstring[0].matchAll(/`([A-Za-z_$][\w$]*)(?:\(\))?`/gu)]
      .filter((mention) => symbols.has(mention[1] ?? ''))
      .map((mention) => {
        const lineNumber = text
          .slice(0, docstring.index + mention.index)
          .split('\n').length
        return `${file}:${lineNumber} ${mention[0]}`
      }),
  )
}

/**
 * Says whether a node is a branch or a loop that the owner's rule gives a comment of its own: an `if` that opens a
 * chain (an `else if` belongs to its chain), a loop statement or a `switch`.
 *
 * @param node - A node of a source file.
 * @returns Whether a comment is asked for right before it.
 */
function isBranchOrLoop(node: ts.Node): boolean {
  const isElseIf =
    ts.isIfStatement(node) &&
    ts.isIfStatement(node.parent) &&
    node.parent.elseStatement === node
  return (
    (ts.isIfStatement(node) && !isElseIf) ||
    ts.isIterationStatement(node, false) ||
    ts.isSwitchStatement(node)
  )
}

/**
 * Lists the branches and loops of a file that no comment stands before: an `if`, a loop or a `switch` says why it is
 * there on a line of its own between the code before it and itself.
 *
 * @param file - The file's path from the project's root.
 * @returns One finding for each, as `file:line` with the statement's first line.
 */
function uncommentedBranchesIn(file: string): string[] {
  const sourceFile = parse(file)
  const text = sourceFile.getFullText()
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    // A comment on the line of the statement before it belongs to that statement, and TypeScript does not list it here
    if (
      isBranchOrLoop(node) &&
      (ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []).length === 0
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart())
      found.push(
        `${file}:${line + 1} ${node.getText().split('\n', 1).join('')}`,
      )
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return found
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
 * Describes a `test(` whose title opens with what the code returns or should do, where the owner's rule asks for the
 * behaviour a reader can observe.
 *
 * @param call - A call expression of a test file.
 * @returns One description when the call is such a test, none otherwise.
 */
function titleBreaks(call: ts.CallExpression): string[] {
  const isTest =
    ts.isIdentifier(call.expression) && call.expression.text === 'test'
  const title = call.arguments[0]
  const words =
    title !== undefined && ts.isStringLiteralLike(title) ? title.text : ''
  return isTest && TITLE_OPENING_OF_IMPLEMENTATION.test(words)
    ? [`has a test whose title opens with what the code returns: ${words}`]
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
 * Lists the names an import clause brings into a file as values: its default name, its namespace or its named
 * imports, without the ones marked as types.
 *
 * @param clause - The clause of an import that is no type's import as a whole.
 * @returns The names as the file uses them.
 */
function valueNamesOf(clause: ts.ImportClause): string[] {
  const defaultName = clause.name === undefined ? [] : [clause.name.text]
  const bindings = clause.namedBindings
  // `import * as name` brings in the one name
  if (bindings !== undefined && ts.isNamespaceImport(bindings)) {
    return [...defaultName, bindings.name.text]
  }
  const namedImports = (bindings?.elements ?? [])
    .filter((element) => !element.isTypeOnly)
    .map((element) => element.name.text)
  return [...defaultName, ...namedImports]
}

/**
 * Lists the names a test file imports as values from other files of the project (a relative path): the code under
 * test and its helpers, from which no assertion may take its expected value.
 *
 * @param sourceFile - The test file's syntax tree.
 * @returns The imported names, as the file uses them.
 */
function namesImportedFromTheProject(
  sourceFile: ts.SourceFile,
): ReadonlySet<string> {
  const clauses = sourceFile.statements.flatMap((statement) => {
    const clause = ts.isImportDeclaration(statement)
      ? statement.importClause
      : undefined
    const isValueImportOfTheProject =
      clause !== undefined &&
      clause.phaseModifier !== ts.SyntaxKind.TypeKeyword &&
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text.startsWith('.')
    return clause !== undefined && isValueImportOfTheProject ? [clause] : []
  })
  return new Set(clauses.flatMap(valueNamesOf))
}

/**
 * Says whether an expression is the subject of an assertion: `expect(…)`, also with `.not`, `.resolves` or
 * `.poll(…)` on the way to the matcher.
 *
 * @param expression - What a matcher is called on.
 * @returns Whether the chain's first word is `expect`.
 */
function startsAtExpect(expression: ts.Expression): boolean {
  let first: ts.Expression = expression
  // Each call and each property of the chain is left behind until its first word is reached
  while (ts.isPropertyAccessExpression(first) || ts.isCallExpression(first)) {
    first = first.expression
  }
  return ts.isIdentifier(first) && first.text === 'expect'
}

/**
 * Lists the names an expression refers to: each identifier in it that is no property's name.
 *
 * @param expression - An argument of a matcher.
 * @returns The names, one for each mention.
 */
function namesReferredToIn(expression: ts.Node): string[] {
  const names: string[] = []
  const visit = (node: ts.Node): void => {
    const isPropertyName =
      (ts.isPropertyAccessExpression(node.parent) ||
        ts.isPropertyAssignment(node.parent)) &&
      node.parent.name === node
    // A property's name, after a dot or as an object's key, names no value of the file
    if (ts.isIdentifier(node) && !isPropertyName) {
      names.push(node.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(expression)
  return names
}

/**
 * Describes an assertion that takes its expected value from another file of the project, where the owner's rule asks
 * for the value written out: such an assertion holds whatever that file says.
 *
 * @param call - A call expression of a test file.
 * @param importedNames - The names the file imports as values from the project.
 * @returns One description for each such name in the arguments of a `to…` matcher, none otherwise.
 */
function expectedValueBreaks(
  call: ts.CallExpression,
  importedNames: ReadonlySet<string>,
): string[] {
  const callee = call.expression
  const isMatcher =
    ts.isPropertyAccessExpression(callee) &&
    /^to[A-Z]/u.test(callee.name.text) &&
    startsAtExpect(callee.expression)
  const namesInArguments = isMatcher
    ? new Set(call.arguments.flatMap(namesReferredToIn))
    : new Set<string>()
  return [...namesInArguments]
    .filter((name) => importedNames.has(name))
    .map(
      (name) =>
        `takes the expected value of an assertion from another file of the project: ${name}`,
    )
}

/**
 * Lists the ways one call breaks the owner's test rules: a short form of `test`, a skipped or focused test, a
 * `test(` without its three comments in order or with a title that opens with what the code returns, an assertion
 * with `toBeInTheDocument`, or one whose expected value comes from another file of the project.
 *
 * @param call - A call expression of a test file.
 * @param importedNames - The names the file imports as values from the project.
 * @returns One description for each break, empty when the call breaks no rule.
 */
function testCallBreaks(
  call: ts.CallExpression,
  importedNames: ReadonlySet<string>,
): string[] {
  const callee = call.expression
  return [
    ...shortFormBreaks(callee),
    ...skipBreaks(callee),
    ...arrangeActAssertBreaks(call),
    ...titleBreaks(call),
    ...inTheDocumentBreaks(callee),
    ...expectedValueBreaks(call, importedNames),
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
  const importedNames = namesImportedFromTheProject(sourceFile)
  const breaks: string[] = []
  const visit = (node: ts.Node): void => {
    // Only a call can break a rule of the tests: every other node is just walked through
    if (ts.isCallExpression(node)) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart())
      breaks.push(
        ...testCallBreaks(node, importedNames).map(
          (found) => `${file}:${line + 1} ${found}`,
        ),
      )
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return breaks
}

test("applies the owner's code rules to every file written: each exported function, class and constant has a docstring with its @param, @returns, @throws and @example, each .astro component opens with one, a docstring names a symbol of the project with {@link}, each if, loop and switch has a comment before it, and no test calls it, skips or focuses a test, lacks its Arrange, Act and Assert comments, opens its title with what the code returns, or takes the expected value of an assertion from another file of the project", () => {
  // Arrange
  const files = projectFiles()
  const sourceFiles = files.filter((file) =>
    /\.(?:ts|tsx|mts|mjs)$/u.test(file),
  )
  const testFiles = sourceFiles.filter((file) =>
    /\.(?:test|spec)\.tsx?$/u.test(file),
  )
  const astroFiles = files.filter((file) => file.endsWith('.astro'))
  const symbols = new Set(
    [
      ...sourceFiles.flatMap(exportedNamesIn),
      ...astroFiles.map((file) => basename(file, '.astro')),
    ].filter((name) => !NAMES_ASTRO_ASKS_OF_A_ROUTE.includes(name)),
  )

  // Act
  const docstringGaps = sourceFiles.flatMap(docstringGapsIn)
  const backtickedSymbols = [...sourceFiles, ...astroFiles].flatMap((file) =>
    backtickedSymbolsIn(file, symbols),
  )
  const uncommentedBranches = sourceFiles.flatMap(uncommentedBranchesIn)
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
  expect(backtickedSymbols).toEqual([])
  expect(uncommentedBranches).toEqual([])
  expect(testRuleBreaks).toEqual([])
  expect(astroFilesWithoutDocstring).toEqual([])
})
