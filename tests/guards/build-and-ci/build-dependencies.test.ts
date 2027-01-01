import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { expect, test } from 'vitest'

/** A path from the importer's own folder: a module of the project, which comes with the module that loads it. */
const RELATIVE_PATH = /^\.{1,2}\//u

/** A module named with a scheme (`node:fs`, `virtual:…`, `blume:…`): one of Node's own, or a virtual one, no package. */
const SCHEME = /^[a-z][\w+.-]*:/iu

/**
 * Gives the module a declaration loads: of an `import … from` or `import '…'` (but `import type`, which is erased),
 * and of an `export … from` (but `export type`).
 *
 * @param node - A node of the code.
 * @returns The module's path as the code writes it, or `undefined` for any other node.
 */
function declaredModuleOf(node: ts.Node): ts.Expression | undefined {
  // An import stays when the module is loaded unless the whole of it is a type's
  if (ts.isImportDeclaration(node)) {
    return node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword
      ? undefined
      : node.moduleSpecifier
  }
  // An export from another module loads that module unless it is a type's
  return ts.isExportDeclaration(node) && !node.isTypeOnly
    ? node.moduleSpecifier
    : undefined
}

/**
 * Tells whether a call's callee is `import.meta.resolve`, which finds a package by its name, as the configuration finds
 * the fonts.
 *
 * @param callee - The callee of a call.
 * @returns Whether it is `import.meta.resolve`.
 */
function isImportMetaResolve(callee: ts.Expression): boolean {
  return (
    ts.isPropertyAccessExpression(callee) &&
    ts.isMetaProperty(callee.expression) &&
    callee.expression.keywordToken === ts.SyntaxKind.ImportKeyword &&
    callee.name.text === 'resolve'
  )
}

/**
 * Gives the module a call loads: the first argument of an `import()` and of an `import.meta.resolve()`.
 *
 * @param node - A node of the code.
 * @returns The argument; `null` for such a call without one; `undefined` for any other node.
 */
function loadedModuleOf(node: ts.Node): ts.Expression | null | undefined {
  const isLoad =
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      isImportMetaResolve(node.expression))
  // Any other node loads nothing
  return isLoad ? (node.arguments[0] ?? null) : undefined
}

/**
 * Gives the path a node of code needs when the module is loaded, if it needs one ({@link declaredModuleOf},
 * {@link loadedModuleOf}).
 *
 * @param node - A node of the code.
 * @returns The path as written; `null` for one that is not written out, which the test cannot read; `undefined` for a
 * node that needs nothing.
 */
function pathNeededBy(node: ts.Node): string | null | undefined {
  const module = declaredModuleOf(node) ?? loadedModuleOf(node)
  // A node that loads nothing needs no path, and a load without an argument is one the test cannot read
  if (module === undefined || module === null) {
    return module
  }
  // A path written out is read; a value is one the test cannot read
  return ts.isStringLiteralLike(module) ? module.text : null
}

/**
 * Names the package a path names, the folder of `node_modules` it is installed in: `blume` for
 * `blume/core/frontmatter.ts`, `@fontsource/albert-sans` for `@fontsource/albert-sans/package.json`.
 *
 * @param path - The path, a package's name with or without a file of it.
 * @returns The package's name.
 */
function packageNameOf(path: string): string {
  const parts = path.split('/')
  // A scoped package's name has two parts
  return (path.startsWith('@') ? parts.slice(0, 2) : parts.slice(0, 1)).join(
    '/',
  )
}

/**
 * Lists the packages a module needs when it is loaded, with those of every module of the project it loads, however
 * deep, read by TypeScript's parser ({@link pathNeededBy}). Node's own modules and virtual ones are no packages.
 *
 * @param file - The module's path.
 * @param read - The modules read so far, each read once.
 * @returns The packages' names, sorted, each once.
 * @throws When a module loads a path that is not written out: the test cannot tell what it needs.
 */
function packagesLoadedWith(
  file: string,
  read: Set<string> = new Set([file]),
): string[] {
  const code = readFileSync(file, 'utf8')
  const paths: string[] = []
  const visit = (node: ts.Node): void => {
    const path = pathNeededBy(node)
    // A path the test cannot read would let a package through unchecked
    if (path === null) {
      throw new Error(
        `${file} loads a module by a path that is not written out: this test cannot tell which package it needs.`,
      )
    }
    // A node that needs a module adds its path; any node may hold a load deeper down
    if (path !== undefined) {
      paths.push(path)
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest))
  const packages = paths.flatMap((path) => {
    // Node's own module or a virtual one is no package
    if (SCHEME.test(path)) {
      return []
    }
    // A package's name is the folder it is installed in
    if (!RELATIVE_PATH.test(path)) {
      return [packageNameOf(path)]
    }
    const module = resolve(dirname(file), path)
    // A module of the project brings in what it needs in turn, once
    if (read.has(module)) {
      return []
    }
    read.add(module)
    return packagesLoadedWith(module, read)
  })
  return [...new Set(packages)].toSorted()
}

test('every package the configuration and the modules of the project it loads need is a dependency, so that an install for production (pnpm install --prod) can build the site', () => {
  // Arrange
  const manifest: { readonly dependencies: Readonly<Record<string, string>> } =
    JSON.parse(
      readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
    )
  const configuration = fileURLToPath(
    new URL('../../../blume.config.ts', import.meta.url),
  )

  // Act
  const loaded = packagesLoadedWith(configuration)
  const notDependencies = loaded.filter(
    (name) => !Object.hasOwn(manifest.dependencies, name),
  )

  // Assert
  // The modules the configuration loads reach Blume, Zod and the parser the styles' scan reads the specimens with
  expect(loaded).toEqual(expect.arrayContaining(['blume', 'zod']))
  expect(notDependencies).toEqual([])
})

test('the site is built static with no adapter of a host: package.json names none of Astro’s adapters, so Vercel serves the files the build writes', () => {
  // Arrange
  const manifest: {
    readonly dependencies?: Readonly<Record<string, string>>
    readonly devDependencies?: Readonly<Record<string, string>>
  } = JSON.parse(readFileSync('package.json', 'utf8'))

  // Act
  const adapters = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter((name) =>
    /^@astrojs\/(?:vercel|netlify|cloudflare|node|deno)$/u.test(name),
  )

  // Assert
  expect(adapters).toEqual([])
})
