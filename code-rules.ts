import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

import ts from 'typescript'

import { projectFiles } from './git-files.ts'
import { mayHold } from './text-words.ts'

/**
 * Why this file exists. The owner's code rules (a docstring on every exported function, a comment before every branch,
 * the test rules) are checked on every file of the project, and the TypeScript parser is what the check costs. Under
 * V8's coverage, which every shard of CI runs with, the parser is five times slower than it is without (6.4 s against
 * 1.3 s for the project's 2,200 files), and the one test that read them all took 24 s of its 60. So `code-rules.test.ts`
 * runs these rules in a worker thread, where no coverage is measured (it measures the project's own files, and none of
 * these runs in the worker), and asks it for one rule at a time. Each rule reads only the files whose text can hold
 * what it looks for ({@link mayHold}), and the worker keeps the tree of each file it parsed, so that a file is parsed
 * once for every rule that needs it.
 */

/** The rules the scan applies, each reported on its own so that a failure names the rule. */
export const RULE_NAMES = [
  'project-files',
  'docstrings',
  'backticked-symbols',
  'branches',
  'test-rules',
  'astro-docstrings',
] as const

/** The name of one rule of the scan. */
export type RuleName = (typeof RULE_NAMES)[number]

/**
 * One share of the files a rule reads: the files whose place in the list, counted from 0, leaves the share's index when
 * divided by the number of shares. A rule that reads thousands of files is asked for each share in a test of its own,
 * so that no test carries the whole scan, and a slower scan asks for more shares, never for a longer limit.
 */
export interface FileShare {
  /** Which share this is, from 0 up to `of - 1`. */
  readonly index: number
  /** How many shares the files are dealt out into. */
  readonly of: number
}

/** What one rule found in the project. */
export interface RuleFindings {
  /** How many files the rule read, which a scan that found no file would leave at 0. */
  readonly filesRead: number
  /** One line for each break of the rule, as `file:line what`; empty when the project keeps the rule. */
  readonly findings: string[]
}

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

/** The share that holds every file: the one a rule that is asked for no share reads. */
const ALL_FILES: FileShare = { index: 0, of: 1 }

/** The calls on `test`, `it` and `describe` that skip, focus or postpone a test, which no test may use. */
const CALLS_THAT_SKIP = ['skip', 'only', 'todo', 'fixme']

/** The short forms of a test call, which the project does not use: its word is `test`. */
const SHORT_FORMS_OF_TEST = ['it', 'xit', 'fit', 'xtest', 'xdescribe']

/** How a test's title opens when it names what the code returns or ought to do, where the rule asks for what a reader can observe. */
const TITLE_OPENING_OF_IMPLEMENTATION = /^(?:returns?|should)\b/iu

/**
 * The names a framework asks of a module's exports: Astro's `getStaticPaths` of a route, and Vercel's `config` of a
 * function (`api/mcp.ts`). A docstring names one as the framework's word, not as one symbol of the project.
 */
const NAMES_A_FRAMEWORK_ASKS_OF_A_MODULE = ['getStaticPaths', 'config']

/** A source file of the project: a module, or a test. */
const SOURCE_FILE = /\.(?:ts|tsx|mts|mjs)$/u

/** A test file: a unit test of Vitest or a spec of Playwright. */
const TEST_FILE = /\.(?:test|spec)\.tsx?$/u

/**
 * The word that a file with an exported declaration holds: the keyword. A file whose text lacks it exports nothing, so
 * the docstring rule and the list of exported names do not parse it ({@link mayHold}).
 */
const EXPORT_WORDS = /\bexport\b/u

/**
 * The words that a file with a branch or a loop holds: the keyword of an `if`, a `for`, a `while`, a `do` or a
 * `switch`. A file whose text holds none has nothing that the comment rule looks at ({@link mayHold}).
 */
const BRANCH_WORDS = /\b(?:if|for|while|do|switch)\b/u

/**
 * Parses the text of a source file.
 *
 * @param file - The file's path from the project's root, which tells a `.tsx` file from a `.ts` one.
 * @param text - The file's text.
 * @returns The file's syntax tree, with parents set.
 */
function parseSource(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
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
 * @param sourceFile - The file's syntax tree.
 * @returns One finding for each gap, as `file:line name: what is missing`.
 */
function docstringGapsIn(sourceFile: ts.SourceFile): string[] {
  const file = sourceFile.fileName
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
 * @param sourceFile - The file's syntax tree.
 * @returns The exported names, as the file declares them.
 */
function exportedNamesIn(sourceFile: ts.SourceFile): string[] {
  return sourceFile.statements.filter(isExported).flatMap((statement) => {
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
    return isNamed && statement.name !== undefined ? [statement.name.text] : []
  })
}

/**
 * Lists the docstrings of a file that name a symbol of the project in backticks, where the owner's rule asks for a
 * `{@link}` of it.
 *
 * @param file - The path of a source file or an Astro component from the project's root.
 * @param text - The file's text.
 * @param symbols - The names the project's files export, and the names of its components.
 * @returns One finding for each mention, as `file:line` with the name as it is written.
 */
function backtickedSymbolsIn(
  file: string,
  text: string,
  symbols: ReadonlySet<string>,
): string[] {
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
 * @param sourceFile - The file's syntax tree.
 * @returns One finding for each, as `file:line` with the statement's first line.
 */
function uncommentedBranchesIn(sourceFile: ts.SourceFile): string[] {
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
        `${sourceFile.fileName}:${line + 1} ${node.getText().split('\n', 1).join('')}`,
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
 * @param sourceFile - The test file's syntax tree.
 * @returns One finding for each break, as `file:line what`.
 */
function testRuleBreaksIn(sourceFile: ts.SourceFile): string[] {
  const importedNames = namesImportedFromTheProject(sourceFile)
  const breaks: string[] = []
  const visit = (node: ts.Node): void => {
    // Only a call can break a rule of the tests: every other node is just walked through
    if (ts.isCallExpression(node)) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart())
      breaks.push(
        ...testCallBreaks(node, importedNames).map(
          (found) => `${sourceFile.fileName}:${line + 1} ${found}`,
        ),
      )
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return breaks
}

/**
 * Says whether an Astro component opens with a docstring that has an `@example`, in its frontmatter.
 *
 * @param text - The component's text.
 * @returns Whether the first thing after the opening `---` is a block comment that holds `@example`.
 */
function opensWithDocstring(text: string): boolean {
  return /^---\n\/\*\*[\s\S]*?@example[\s\S]*?\*\//u.test(text)
}

/**
 * Makes the scan of the project's files for the owner's code rules: it reads each file once, parses a file only for a
 * rule whose words its text holds ({@link mayHold}), and keeps the tree of each file it parsed for the rules that come
 * after. `code-rules.test.ts` asks a worker thread for it, and its own tests ask it about wrong files.
 *
 * @param files - The files to scan, as paths from the project's root; every file git tracks or would take unless given.
 * @param readText - Gives a file's text; the file on disk unless given.
 * @returns A function that applies one rule to the files, or to one share of them ({@link FileShare}).
 *
 * @example
 * ```ts
 * const scan = createProjectScanner()
 * scan('branches', { index: 0, of: 3 }) // => { filesRead: 660, findings: [] }
 * ```
 */
export function createProjectScanner(
  files: readonly string[] = projectFiles(),
  readText: (file: string) => string = (file) => readFileSync(file, 'utf8'),
): (rule: RuleName, share?: FileShare) => RuleFindings {
  const sourceFiles = files.filter((file) => SOURCE_FILE.test(file))
  const testFiles = sourceFiles.filter((file) => TEST_FILE.test(file))
  const astroFiles = files.filter((file) => file.endsWith('.astro'))
  const texts = new Map<string, string>()
  const trees = new Map<string, ts.SourceFile>()
  /**
   * Reads the text of a file, once.
   *
   * @param file - The file's path.
   * @returns The text.
   */
  const textOf = (file: string): string => {
    const known = texts.get(file)
    // A file that an earlier rule read is not read again
    if (known !== undefined) {
      return known
    }
    const text = readText(file)
    texts.set(file, text)
    return text
  }
  /**
   * Parses a file, once.
   *
   * @param file - The file's path.
   * @returns The syntax tree.
   */
  const treeOf = (file: string): ts.SourceFile => {
    const known = trees.get(file)
    // A file that an earlier rule parsed is not parsed again
    if (known !== undefined) {
      return known
    }
    const tree = parseSource(file, textOf(file))
    trees.set(file, tree)
    return tree
  }
  /**
   * Keeps the files whose text can hold what a rule looks for.
   *
   * @param candidates - The files to choose from.
   * @param words - The rule's words.
   * @returns The files to parse for the rule.
   */
  const filesThatMayHold = (
    candidates: readonly string[],
    words: RegExp,
  ): string[] => candidates.filter((file) => mayHold(textOf(file), words))
  /**
   * Lists every name the project's files export, and the names of its components, which a docstring may not write in
   * backticks.
   *
   * @returns The names the rule of backticked symbols looks for.
   */
  const symbolsOfTheProject = (): Set<string> =>
    new Set(
      [
        ...filesThatMayHold(sourceFiles, EXPORT_WORDS).flatMap((file) =>
          exportedNamesIn(treeOf(file)),
        ),
        ...astroFiles.map((file) => basename(file, '.astro')),
      ].filter((name) => !NAMES_A_FRAMEWORK_ASKS_OF_A_MODULE.includes(name)),
    )
  /**
   * Keeps the files of one share, dealt out one by one.
   *
   * @param candidates - The files to choose from.
   * @param share - The share to keep.
   * @returns The files whose place in the list falls to the share.
   */
  const inShare = (candidates: readonly string[], share: FileShare): string[] =>
    candidates.filter((_file, at) => at % share.of === share.index)
  return (rule, share = ALL_FILES) => {
    // Each rule reads the files its words select, and reports how many it read
    switch (rule) {
      case 'project-files': {
        // Reads every file once, so that the rules after it find the texts read
        const read = [...sourceFiles, ...astroFiles]
        return {
          filesRead: read.filter((file) => textOf(file) !== '').length,
          findings: [],
        }
      }
      case 'docstrings': {
        const read = filesThatMayHold(inShare(sourceFiles, share), EXPORT_WORDS)
        return {
          filesRead: read.length,
          findings: read.flatMap((file) => docstringGapsIn(treeOf(file))),
        }
      }
      case 'backticked-symbols': {
        const symbols = symbolsOfTheProject()
        const read = [...sourceFiles, ...astroFiles]
        return {
          filesRead: read.length,
          findings: read.flatMap((file) =>
            backtickedSymbolsIn(file, textOf(file), symbols),
          ),
        }
      }
      case 'branches': {
        const read = filesThatMayHold(inShare(sourceFiles, share), BRANCH_WORDS)
        return {
          filesRead: read.length,
          findings: read.flatMap((file) => uncommentedBranchesIn(treeOf(file))),
        }
      }
      case 'test-rules':
        return {
          filesRead: testFiles.length,
          findings: testFiles.flatMap((file) => testRuleBreaksIn(treeOf(file))),
        }
      case 'astro-docstrings':
        return {
          filesRead: astroFiles.length,
          findings: astroFiles.filter(
            (file) => !opensWithDocstring(textOf(file)),
          ),
        }
    }
  }
}
