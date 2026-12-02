import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'

/** The folders that hold the site's islands: the stage and the copy control of the entry page, and the specimens. */
const ISLAND_FOLDERS = [
  'features/entry/stage/',
  'features/entry/copy/',
  'specimens/',
]

/** The statements and expressions that decide, repeat, fail or define a type of object: logic, not layout. */
const LOGIC_KINDS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.SwitchStatement,
  ts.SyntaxKind.TryStatement,
  ts.SyntaxKind.ThrowStatement,
  ts.SyntaxKind.ConditionalExpression,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.ClassExpression,
  ts.SyntaxKind.FunctionExpression,
])

/** The operators that choose between two values. */
const LOGICAL_OPERATORS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
])

/** The test tools the project has: the unit-test runner, its coverage and the browser tests with their checker. */
const TEST_TOOLS = [
  '@axe-core/playwright',
  '@playwright/test',
  '@vitest/coverage-v8',
  'vitest',
]

/** A package that is a test framework or a tool of one. */
const TEST_PACKAGE =
  /jest|mocha|jasmine|karma|cypress|testing-library|vitest|playwright|puppeteer|webdriver|^ava$|^tap$|^uvu$|astro.*test/iu

/** A piece of code an Astro file runs: its frontmatter, or the text of one of its script elements. */
interface CodeBlock {
  readonly kind: 'frontmatter' | 'script'
  readonly code: string
}

/**
 * Splits an Astro file into the code it runs: the frontmatter between the `---` fences, and each `<script>` element.
 *
 * @param source - The text of an `.astro` file.
 * @returns The file's code blocks, frontmatter first.
 */
function codeBlocksOf(source: string): CodeBlock[] {
  const blocks: CodeBlock[] = []
  const frontmatter = /^---\n([\s\S]*?)\n---/u.exec(source)
  // A file with no frontmatter has none to read
  if (frontmatter?.[1] !== undefined) {
    blocks.push({ kind: 'frontmatter', code: frontmatter[1] })
  }
  for (const script of source.matchAll(
    /<script\b[^>]*>([\s\S]*?)<\/script>/gu,
  )) {
    blocks.push({ kind: 'script', code: script[1] ?? '' })
  }
  return blocks
}

/**
 * Finds what a block of an Astro file does that a template does not: a branch, a loop, a class, a function of its
 * own, a choice between two values, or a statement of a kind its block does not take.
 *
 * @param block - The frontmatter or script element to read.
 * @returns One description for each finding, empty when the block only imports, declares types, takes constants from
 * calls and calls functions.
 */
function logicIn(block: CodeBlock): string[] {
  const sourceFile = ts.createSourceFile(
    'block.ts',
    block.code,
    ts.ScriptTarget.Latest,
    true,
  )
  const findings: string[] = []
  const visit = (node: ts.Node): void => {
    // A statement or an expression that decides, repeats or fails
    if (LOGIC_KINDS.has(node.kind)) {
      findings.push(ts.SyntaxKind[node.kind] ?? 'unknown syntax')
    }
    // `a && b`, `a || b` and `a ?? b` choose between two values
    if (
      ts.isBinaryExpression(node) &&
      LOGICAL_OPERATORS.has(node.operatorToken.kind)
    ) {
      findings.push(`logical ${node.operatorToken.getText(sourceFile)}`)
    }
    // An arrow function may only map a value, as one expression
    if (ts.isArrowFunction(node) && ts.isBlock(node.body)) {
      findings.push('arrow function with a block body')
    }
    // Astro asks for `getStaticPaths` in a page, and it may only return what a module works out
    if (ts.isFunctionDeclaration(node)) {
      const [onlyStatement] = node.body?.statements ?? []
      const isStaticPathsReturn =
        node.name?.text === 'getStaticPaths' &&
        node.body?.statements.length === 1 &&
        onlyStatement !== undefined &&
        ts.isReturnStatement(onlyStatement)
      if (!isStaticPathsReturn) {
        findings.push(`function ${node.name?.text ?? '(anonymous)'}`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  for (const statement of sourceFile.statements) {
    const isCallStatement =
      ts.isExpressionStatement(statement) &&
      ts.isCallExpression(statement.expression)
    const isDeclaration =
      ts.isImportDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isVariableStatement(statement) ||
      ts.isFunctionDeclaration(statement)
    // A script element calls what it imports; frontmatter declares and takes
    const isAllowed =
      block.kind === 'script'
        ? ts.isImportDeclaration(statement) || isCallStatement
        : isDeclaration
    if (!isAllowed) {
      findings.push(`statement ${ts.SyntaxKind[statement.kind]}`)
    }
  }
  return findings
}

/**
 * Lists the relative `.ts` modules that an Astro file imports, as paths from the project's root.
 *
 * @param file - The path of an `.astro` file from the project's root.
 * @returns The modules' paths.
 */
function importedTsModules(file: string): string[] {
  return codeBlocksOf(readFileSync(file, 'utf8')).flatMap((block) =>
    ts
      .createSourceFile('block.ts', block.code, ts.ScriptTarget.Latest, true)
      .statements.filter(ts.isImportDeclaration)
      .map((statement) =>
        ts.isStringLiteral(statement.moduleSpecifier)
          ? statement.moduleSpecifier.text
          : '',
      )
      .filter(
        (specifier) => specifier.startsWith('.') && specifier.endsWith('.ts'),
      )
      .map((specifier) => join(dirname(file), specifier)),
  )
}

/**
 * Lists the modules a source file imports from React, react-dom and Base UI.
 *
 * @param file - The path of a source file from the project's root (an `.astro` file is read by its frontmatter).
 * @returns The names of the React modules it imports, empty when it imports none.
 */
function reactModulesImportedBy(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const code = file.endsWith('.astro')
    ? (/^---\n([\s\S]*?)\n---/u.exec(text)?.[1] ?? '')
    : text
  return ts
    .createSourceFile(
      'source.tsx',
      code,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    .statements.filter(ts.isImportDeclaration)
    .map((statement) =>
      ts.isStringLiteral(statement.moduleSpecifier)
        ? statement.moduleSpecifier.text
        : '',
    )
    .filter((specifier) =>
      /^(?:react|react-dom|@base-ui\/react)(?:\/|$)/u.test(specifier),
    )
}

/**
 * Lists the React components an Astro file renders without a `client:` directive, which would render them on the
 * server and never hydrate them.
 *
 * @param file - The path of an `.astro` file from the project's root.
 * @returns For each opening tag of an imported `.tsx` component with no directive, the component's name.
 */
function componentsRenderedWithoutDirective(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const frontmatter = /^---\n([\s\S]*?)\n---/u.exec(text)?.[1] ?? ''
  const componentNames = ts
    .createSourceFile(
      'frontmatter.ts',
      frontmatter,
      ts.ScriptTarget.Latest,
      true,
    )
    .statements.filter(ts.isImportDeclaration)
    .filter(
      (statement) =>
        ts.isStringLiteral(statement.moduleSpecifier) &&
        statement.moduleSpecifier.text.endsWith('.tsx'),
    )
    .flatMap((statement) => {
      const clause = statement.importClause
      const namedImports =
        clause?.namedBindings !== undefined &&
        ts.isNamedImports(clause.namedBindings)
          ? clause.namedBindings.elements.map((element) => element.name.text)
          : []
      return [
        ...(clause?.name === undefined ? [] : [clause.name.text]),
        ...namedImports,
      ]
    })
  return componentNames.flatMap((name) =>
    [...text.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gu'))]
      .filter(
        (tag) => !/\bclient:(?:load|idle|visible|media|only)\b/u.test(tag[0]),
      )
      .map(() => name),
  )
}

test('keeps every .astro file a template: its frontmatter and scripts import, declare types, take constants from calls and call functions, with no branch, loop, class or function of their own, every .ts module they import has a unit test beside it, and no second test framework is installed', () => {
  // Arrange
  const astroFiles = projectFiles().filter((file) => file.endsWith('.astro'))
  const manifest: {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
  } = JSON.parse(readFileSync('package.json', 'utf8'))

  // Act
  const logicFound = astroFiles.flatMap((file) =>
    codeBlocksOf(readFileSync(file, 'utf8')).flatMap((block) =>
      logicIn(block).map((finding) => `${file} (${block.kind}): ${finding}`),
    ),
  )
  const modulesWithoutATest = astroFiles
    .flatMap(importedTsModules)
    .filter((module) => !existsSync(module.replace(/\.ts$/u, '.test.ts')))
  const otherTestFrameworks = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter((name) => TEST_PACKAGE.test(name) && !TEST_TOOLS.includes(name))

  // Assert
  // A scan that found no Astro file would pass on nothing
  expect(astroFiles.length).toBeGreaterThan(0)
  expect(logicFound).toEqual([])
  expect(modulesWithoutATest).toEqual([])
  expect(otherTestFrameworks).toEqual([])
})

test('runs React only in islands: every .tsx file and every file that imports React, react-dom or Base UI is in features/entry/stage/, features/entry/copy/ or specimens/, and each React component an .astro file renders carries a client: directive', () => {
  // Arrange
  const sourceFiles = projectFiles().filter(
    (file) =>
      /\.(?:ts|tsx|mjs|astro)$/u.test(file) &&
      !/\.(?:test|spec)\.tsx?$/u.test(file),
  )

  // Act
  const reactFiles = sourceFiles.filter(
    (file) => file.endsWith('.tsx') || reactModulesImportedBy(file).length > 0,
  )
  const reactFilesOutsideIslands = reactFiles.filter(
    (file) => !ISLAND_FOLDERS.some((folder) => file.startsWith(folder)),
  )
  const componentsWithoutDirective = sourceFiles
    .filter((file) => file.endsWith('.astro'))
    .flatMap((file) =>
      componentsRenderedWithoutDirective(file).map(
        (name) => `${file}: ${name}`,
      ),
    )

  // Assert
  // A scan that found no React file would pass on nothing
  expect(reactFiles).toContain('features/entry/stage/EntryStage.tsx')
  expect(reactFilesOutsideIslands).toEqual([])
  expect(componentsWithoutDirective).toEqual([])
})
