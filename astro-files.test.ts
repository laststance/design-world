import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'
import { mayHold } from './text-words.ts'

/**
 * The folders that hold the site's islands: the stage and the copy control of the entry page, the filters of the
 * Variants index, and the specimens.
 */
const ISLAND_FOLDERS = [
  'features/entry/stage/',
  'features/entry/copy/',
  'features/variants-index/',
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
const TEST_TOOLS = ['@playwright/test', '@vitest/coverage-v8', 'vitest']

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
  // Every script element of the file is code it runs, so each one is a block of its own
  for (const script of source.matchAll(
    /<script\b[^>]*>([\s\S]*?)<\/script>/gu,
  )) {
    blocks.push({ kind: 'script', code: script[1] ?? '' })
  }
  return blocks
}

/**
 * Describes a logical operator (`a && b`, `a || b`, `a ?? b`), which chooses between two values.
 *
 * @param node - A node of a code block.
 * @param sourceFile - The block's syntax tree, to read the operator's text from.
 * @returns One description when the node is such an operator, none otherwise.
 */
function logicalOperatorFindings(
  node: ts.Node,
  sourceFile: ts.SourceFile,
): string[] {
  return ts.isBinaryExpression(node) &&
    LOGICAL_OPERATORS.has(node.operatorToken.kind)
    ? [`logical ${node.operatorToken.getText(sourceFile)}`]
    : []
}

/**
 * Says whether a function declaration is the `getStaticPaths` that Astro asks of a page, kept to one `return`: it may
 * only hand back what a module works out.
 *
 * @param node - A function declaration of a code block.
 * @returns Whether it is `getStaticPaths` with a return statement as its only statement.
 */
function isStaticPathsReturn(node: ts.FunctionDeclaration): boolean {
  const statements = node.body?.statements ?? []
  const [onlyStatement] = statements
  return (
    node.name?.text === 'getStaticPaths' &&
    statements.length === 1 &&
    onlyStatement !== undefined &&
    ts.isReturnStatement(onlyStatement)
  )
}

/**
 * Describes what a single node does that a template does not: a statement or an expression that decides, repeats or
 * fails, a choice between two values, an arrow function with a block body, or a function of its own.
 *
 * @param node - A node of a code block.
 * @param sourceFile - The block's syntax tree.
 * @returns One description for each finding, empty for a node that is layout.
 */
function findingsOfNode(node: ts.Node, sourceFile: ts.SourceFile): string[] {
  const isFunctionOfItsOwn =
    ts.isFunctionDeclaration(node) && !isStaticPathsReturn(node)
  return [
    ...(LOGIC_KINDS.has(node.kind)
      ? [ts.SyntaxKind[node.kind] ?? 'unknown syntax']
      : []),
    ...logicalOperatorFindings(node, sourceFile),
    // An arrow function may only map a value, as one expression
    ...(ts.isArrowFunction(node) && ts.isBlock(node.body)
      ? ['arrow function with a block body']
      : []),
    ...(isFunctionOfItsOwn ? ['function of its own'] : []),
  ]
}

/**
 * Says whether a top-level statement only brings in or declares: an import, a type, a constant or a function.
 *
 * @param statement - A top-level statement of a frontmatter.
 * @returns Whether it is one of those.
 */
function isDeclarationStatement(statement: ts.Statement): boolean {
  return (
    ts.isImportDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isVariableStatement(statement) ||
    ts.isFunctionDeclaration(statement)
  )
}

/**
 * Describes a top-level statement of a kind its block does not take: a script element imports and calls, and a
 * frontmatter declares and takes constants.
 *
 * @param statement - A top-level statement of a code block.
 * @param kind - Whether the block is a frontmatter or a script element.
 * @returns One description when the statement does not belong, none otherwise.
 */
function statementFindings(
  statement: ts.Statement,
  kind: CodeBlock['kind'],
): string[] {
  const isCall =
    ts.isExpressionStatement(statement) &&
    ts.isCallExpression(statement.expression)
  const isAllowed =
    kind === 'script'
      ? ts.isImportDeclaration(statement) || isCall
      : isDeclarationStatement(statement)
  return isAllowed ? [] : [`statement ${ts.SyntaxKind[statement.kind]}`]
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
    findings.push(...findingsOfNode(node, sourceFile))
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return [
    ...findings,
    ...sourceFile.statements.flatMap((statement) =>
      statementFindings(statement, block.kind),
    ),
  ]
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

/** The word that every module of React, react-dom and Base UI holds in its name: `react`, `react-dom`, `@base-ui/react`. */
const REACT_WORDS = /react/u

/**
 * Lists the modules a source file imports from React, react-dom and Base UI.
 *
 * @param file - The path of a source file from the project's root (an `.astro` file is read by its frontmatter).
 * @returns The names of the React modules it imports, empty when it imports none.
 */
function reactModulesImportedBy(file: string): string[] {
  return reactModulesIn(file, readFileSync(file, 'utf8'))
}

/**
 * Lists the modules the text of a source file imports from React, react-dom and Base UI.
 *
 * A file whose text never writes `react` cannot import one of them, so only the files that do are parsed: the parser
 * is the cost of the scan, and nearly all of the project's files are specimens that import none.
 *
 * @param file - The path of the source file, which tells an `.astro` file (read by its frontmatter) from a module.
 * @param text - The file's text.
 * @returns The names of the React modules it imports, empty when it imports none.
 */
function reactModulesIn(file: string, text: string): string[] {
  // A text that cannot name a module of React is not parsed
  if (!mayHold(text, REACT_WORDS)) {
    return []
  }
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

test('runs React only in islands: every .tsx file and every file that imports React, react-dom or Base UI is in features/entry/stage/, features/entry/copy/, features/variants-index/ or specimens/, and each React component an .astro file renders carries a client: directive', () => {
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

test('finds the React modules a file imports however it writes the import, so that the text test that skips the files with no word react leaves no React file out of the scan', () => {
  // Arrange
  const reactImports: [file: string, text: string][] = [
    ['probe.ts', "import { useState } from 'react'"],
    ['probe.ts', "import { createRoot } from 'react-dom/client'"],
    ['probe.ts', "import { Dialog } from '@base-ui/react/dialog'"],
    ['probe.ts', "import { Dialog } from '@base-ui/react'"],
    ['probe.ts', "import type { ReactNode } from 'react'"],
    ['probe.ts', "export { useState } from 'react'\nimport 'react'"],
    ['Probe.astro', '---\nimport { useState } from "react"\n---\n<p />'],
    ['probe.ts', "import { useState } from 'r\\u0065act'"],
  ]
  const importsNoReact = [
    ['probe.ts', "import { join } from 'node:path'"],
    ['probe.ts', 'export const Toggle = () => null'],
  ] as const

  // Act
  const modulesFound = reactImports.map(([file, text]) =>
    reactModulesIn(file, text),
  )
  const modulesFoundInOthers = importsNoReact.map(([file, text]) =>
    reactModulesIn(file, text),
  )

  // Assert
  expect(modulesFound).toEqual([
    ['react'],
    ['react-dom/client'],
    ['@base-ui/react/dialog'],
    ['@base-ui/react'],
    ['react'],
    ['react'],
    ['react'],
    ['react'],
  ])
  expect(modulesFoundInOthers).toEqual([[], []])
})
