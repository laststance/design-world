import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { expect, onTestFinished, test } from 'vitest'

import { SPECIMEN_IDS } from './registry.ts'
import {
  leftOutSourcesTransform,
  sourcesLeftOutOfStyles,
  SPECIMEN_ROUTE,
  toVitePath,
} from './specimen-styles.ts'

/**
 * A project whose `specimens/` holds the files of the specimen route, every registered specimen, the helpers only some
 * of them import (as Push and Inline import PanelParts), a test file and the registry, beside the route itself, which
 * imports the registry, the document, the host and the list of pages, as the real one does.
 */
const PROJECT_FILES: Readonly<Record<string, string>> = {
  'pages/_specimens/[id].astro': [
    '---',
    "import { loadCatalog } from '../../lib/catalog.ts'",
    "import { SPECIMEN_IDS } from '../../specimens/registry.ts'",
    "import SpecimenDocument from '../../specimens/SpecimenDocument.astro'",
    "import SpecimenHost from '../../specimens/SpecimenHost.tsx'",
    "import { specimenPagePaths } from '../../specimens/specimen-pages.ts'",
    '---',
    '',
    '<SpecimenDocument><SpecimenHost client:only="react" /></SpecimenDocument>',
    '',
  ].join('\n'),
  'lib/catalog.ts': 'export const loadCatalog = () => ({})\n',
  'specimens/SpecimenHost.tsx':
    "import { SPECIMENS } from 'virtual:design-world/specimen-registry'\nimport { connect } from './frame-bridge.ts'\n",
  'specimens/frame-bridge.ts': 'export const connect = () => {}\n',
  'specimens/SpecimenDocument.astro':
    "---\nimport 'blume:examples-theme'\n---\n\n<slot />\n",
  'specimens/specimen-pages.ts':
    "import { loadCatalog } from '../lib/catalog.ts'\n\nexport const PAGES = []\n",
  'specimens/registry.ts': 'export const SPECIMEN_FILES = {}\n',
  'specimens/drawer/Overlay.tsx':
    "import { AppScreen } from '../shared/AppScreen.tsx'\nimport type { State } from '../../lib/states.ts'\n",
  'specimens/drawer/Push.tsx':
    "import {\n  PanelDetails,\n} from './PanelParts.tsx'\nimport { AppScreen } from '../shared/AppScreen.tsx'\n",
  'specimens/drawer/Inline.tsx':
    "import { PanelDetails } from './PanelParts.tsx'\n",
  'specimens/drawer/PanelParts.tsx':
    "export { FileDetails } from '../shared/FileDetails.tsx'\n",
  'specimens/drawer/Push.test.tsx': "import Push from './Push.tsx'\n",
  'specimens/modal/Confirmation.tsx':
    "import { AppScreen } from '../shared/AppScreen.tsx'\n",
  'specimens/shared/AppScreen.tsx': 'export const AppScreen = () => null\n',
  'specimens/shared/FileDetails.tsx': 'export const FileDetails = () => null\n',
}

/**
 * Writes a project of the given files, each by its path from the project's folder, and removes it once the test is
 * done.
 *
 * @param files - The files' texts by their paths.
 * @returns The project's folder.
 */
function writeProject(files: Readonly<Record<string, string>>): string {
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-styles-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })
  // Each file in its folder
  for (const [path, text] of Object.entries(files)) {
    const file = join(projectRoot, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  return projectRoot
}

test('a build that shows no variant with a specimen leaves every file of specimens/ out of its styles, beside the tests, the scripts and the test files', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = [[], ['card--unknown']].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds),
  )

  // Assert
  const expected = [
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'SpecimenDocument.astro'),
    join(specimens, 'SpecimenHost.tsx'),
    join(specimens, 'drawer/Inline.tsx'),
    join(specimens, 'drawer/Overlay.tsx'),
    join(specimens, 'drawer/PanelParts.tsx'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'drawer/Push.tsx'),
    join(specimens, 'frame-bridge.ts'),
    join(specimens, 'modal/Confirmation.tsx'),
    join(specimens, 'registry.ts'),
    join(specimens, 'shared/AppScreen.tsx'),
    join(specimens, 'shared/FileDetails.tsx'),
    join(specimens, 'specimen-pages.ts'),
  ]
  expect(leftOut).toEqual([expected, expected])
})

test('a build that shows Overlay alone keeps its specimen, the route and what they name in its styles, and leaves out the helpers only Push and Inline name', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(leftOut).toEqual([
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'drawer/Inline.tsx'),
    join(specimens, 'drawer/PanelParts.tsx'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'drawer/Push.tsx'),
    join(specimens, 'modal/Confirmation.tsx'),
    join(specimens, 'shared/FileDetails.tsx'),
  ])
})

test('a build that shows Push keeps the helpers it names, and the ones they name, in its styles', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--push'])

  // Assert
  expect(leftOut).toEqual([
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'drawer/Inline.tsx'),
    join(specimens, 'drawer/Overlay.tsx'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'modal/Confirmation.tsx'),
  ])
})

test('the review build, which shows every variant, keeps every specimen and helper in its styles and leaves out only what no page runs', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, [
    'drawer--overlay',
    'drawer--push',
    'drawer--inline',
    'modal--confirm',
  ])

  // Assert
  expect(leftOut).toEqual([
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'drawer/Push.test.tsx'),
  ])
})

test('a build that shows a specimen keeps in its styles a file the specimen imports only once it runs, through import()', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx':
      "import { lazy } from 'react'\n\nconst Details = lazy(() => import('./Details.tsx'))\n",
    'specimens/drawer/Details.tsx':
      'export default function Details() {\n  return null\n}\n',
  })
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  // The file loaded later is kept, and a sibling that nothing imports is still left out
  expect(
    [
      join(specimens, 'drawer/Details.tsx'),
      join(specimens, 'drawer/Inline.tsx'),
    ].map((file) => leftOut.includes(file)),
  ).toEqual([false, true])
})

test("an import written in a comment or in a string brings no file into a build's styles, and one of a file taken away fails nothing", () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "// import './Removed.tsx'",
      "/* import { Note } from './Commented.tsx' */",
      'const example = "import \'./Quoted.tsx\'"',
      '',
      'export default function Overlay() {',
      '  return example',
      '}',
      '',
    ].join('\n'),
    'specimens/drawer/Commented.tsx': 'export const Note = () => null\n',
    'specimens/drawer/Quoted.tsx': 'export default () => null\n',
  })
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      join(specimens, 'drawer/Commented.tsx'),
      join(specimens, 'drawer/Quoted.tsx'),
      join(specimens, 'drawer/Overlay.tsx'),
    ].map((file) => leftOut.includes(file)),
  ).toEqual([true, true, false])
})

test("an import that leaves out the file's extension, names a folder by its index, carries a query or names a script's output keeps the file Vite finds for it in a build's styles", () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "import { Parts } from './Parts'",
      "import { notes } from '../shared/notes'",
      "import help from './Help.tsx?raw'",
      "import { legacy } from './legacy.js'",
      '',
    ].join('\n'),
    'specimens/drawer/Parts.tsx': 'export const Parts = () => null\n',
    'specimens/shared/notes/index.ts': 'export const notes = []\n',
    'specimens/drawer/Help.tsx': 'export default () => null\n',
    'specimens/drawer/legacy.ts': 'export const legacy = 1\n',
  })
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      join(specimens, 'drawer/Parts.tsx'),
      join(specimens, 'shared/notes/index.ts'),
      join(specimens, 'drawer/Help.tsx'),
      join(specimens, 'drawer/legacy.ts'),
      join(specimens, 'drawer/Inline.tsx'),
    ].map((file) => leftOut.includes(file)),
  ).toEqual([false, false, false, false, true])
})

test('an import of a file that is not there, or of a folder without an index, fails no build: the bundler reports it', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "import { gone } from './Gone.tsx'",
      "import { nothing } from './empty'",
      "import { AppScreen } from '../shared/AppScreen.tsx'",
      '',
    ].join('\n'),
    'specimens/drawer/empty/notes.txt': 'No index here.\n',
  })
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      join(specimens, 'shared/AppScreen.tsx'),
      join(specimens, 'drawer/empty/notes.txt'),
    ].map((file) => leftOut.includes(file)),
  ).toEqual([false, true])
})

test('what the specimen route imports of specimens/ is read from the route itself: a file it starts to import is kept in the styles of a build that shows a variant', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'pages/_specimens/[id].astro': (
      PROJECT_FILES['pages/_specimens/[id].astro'] ?? ''
    ).replace(
      '---\n\n',
      "import { frameOptions } from '../../specimens/frame-options.ts'\n---\n\n",
    ),
    'specimens/frame-options.ts': 'export const frameOptions = {}\n',
  })
  const frameOptions = join(projectRoot, 'specimens/frame-options.ts')

  // Act
  const leftOut = [['drawer--overlay'], []].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds).includes(frameOptions),
  )

  // Assert
  expect(leftOut).toEqual([false, true])
})

test("a type-only import or export, which the build erases, keeps no file in a build's styles", () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "import type { Shape } from './Shape.tsx'",
      "export type { Size } from './Size.tsx'",
      "import { AppScreen } from '../shared/AppScreen.tsx'",
      '',
    ].join('\n'),
    'specimens/drawer/Shape.tsx':
      'export interface Shape {\n  readonly width: number\n}\n',
    'specimens/drawer/Size.tsx': 'export type Size = number\n',
  })
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      join(specimens, 'drawer/Shape.tsx'),
      join(specimens, 'drawer/Size.tsx'),
      join(specimens, 'shared/AppScreen.tsx'),
    ].map((file) => leftOut.includes(file)),
  ).toEqual([true, true, false])
})

test('a link under specimens/ that leads nowhere, or to a folder, fails no build that does not need it: it is left out of the styles as itself, never followed', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'outside/Vendor.tsx': 'export const Vendor = () => null\n',
  })
  const specimens = join(projectRoot, 'specimens')
  symlinkSync('Nowhere.tsx', join(specimens, 'drawer/Old.tsx'))
  symlinkSync('../outside', join(specimens, 'vendor'))

  // Act
  const leftOut = [[], ['drawer--overlay']].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds),
  )

  // Assert
  // Each link is left out, and nothing behind the link to a folder is listed
  expect(
    leftOut.map((paths) =>
      [
        join(specimens, 'drawer/Old.tsx'),
        join(specimens, 'vendor'),
        join(specimens, 'vendor/Vendor.tsx'),
      ].map((path) => paths.includes(path)),
    ),
  ).toEqual([
    [true, true, false],
    [true, true, false],
  ])
})

test('a build fails, naming the link, when a specimen it shows needs a file that is a link or that lies behind a folder that is one', () => {
  // Arrange
  const linkedFile = writeProject({
    ...PROJECT_FILES,
    'outside/AppScreen.tsx': 'export const AppScreen = () => null\n',
  })
  rmSync(join(linkedFile, 'specimens/shared/AppScreen.tsx'))
  symlinkSync(
    '../../outside/AppScreen.tsx',
    join(linkedFile, 'specimens/shared/AppScreen.tsx'),
  )
  const linkedFolder = writeProject({
    ...PROJECT_FILES,
    'outside/shared/AppScreen.tsx': 'export const AppScreen = () => null\n',
  })
  rmSync(join(linkedFolder, 'specimens/shared'), { recursive: true })
  symlinkSync('../outside/shared', join(linkedFolder, 'specimens/shared'))

  // Act
  const failures = [linkedFile, linkedFolder].map((projectRoot) => {
    try {
      sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])
      return 'no failure'
    } catch (error) {
      return error instanceof Error ? error.message.split(':')[0] : 'unknown'
    }
  })

  // Assert
  expect(failures).toEqual([
    'specimens/shared/AppScreen.tsx is a link, or lies behind one, and a specimen this build shows needs it',
    'specimens/shared/AppScreen.tsx is a link, or lies behind one, and a specimen this build shows needs it',
  ])
})

test('a style sheet Tailwind reads gets an @source not line for each path the build leaves out, after its own lines', () => {
  // Arrange
  const stylesheet =
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n'
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    ['/project/tests', '/project/specimens/drawer/Push.tsx'],
  )

  // Act
  const withLines = transform(
    stylesheet,
    '/project/.blume/src/generated/app.css',
  )

  // Assert
  expect(withLines).toBe(
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n@source not "/project/tests";\n@source not "/project/specimens/drawer/Push.tsx";\n',
  )
})

test("Blume's style sheet gets the lines on Windows too, where Node writes the sheet's path with backslashes and Vite the module's id with slashes", () => {
  // Arrange
  // The path fileURLToPath gives on Windows for Blume's runtime folder
  const transform = leftOutSourcesTransform(
    ['C:\\project\\.blume\\src\\generated\\app.css'],
    ['C:/project/tests'],
    'win32',
  )
  const stylesheet = '@import "tailwindcss";\n'

  // Act
  const transformed = [
    'C:/project/.blume/src/generated/app.css',
    'C:/project/.blume/src/generated/app.css?direct',
    'C:/project/.blume/src/generated/theme.css',
  ].map((id) => transform(stylesheet, id))

  // Assert
  expect(transformed).toEqual([
    '@import "tailwindcss";\n@source not "C:/project/tests";\n',
    '@import "tailwindcss";\n@source not "C:/project/tests";\n',
    undefined,
  ])
})

test('a path of Windows is written as Vite writes a module: slashes, the drive kept, so that the glob of the test files keeps its stars, while a backslash elsewhere stays part of a name', () => {
  // Arrange
  const paths = [
    ['C:\\project\\**\\*.test.{ts,tsx}', 'win32'],
    ['C:\\project\\specimens\\drawer\\Push.tsx', 'win32'],
    ['/project/specimens/drawer/Push.tsx', 'darwin'],
    ['/project/specimens/odd\\name.tsx', 'linux'],
  ] as const

  // Act
  const written = paths.map(([path, platform]) => toVitePath(path, platform))

  // Assert
  expect(written).toEqual([
    'C:/project/**/*.test.{ts,tsx}',
    'C:/project/specimens/drawer/Push.tsx',
    '/project/specimens/drawer/Push.tsx',
    '/project/specimens/odd\\name.tsx',
  ])
})

test('a Blume style sheet asked for as a script (its text, its address, a worker) gets no line, which would break the script, and one asked for as a style sheet gets them', () => {
  // Arrange
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    ['/project/tests'],
  )
  const queries = [
    '?raw',
    '?url',
    '?worker',
    '?worker&url',
    '?sharedworker',
    '?import&raw',
    '?direct',
    '?inline',
  ]

  // Act
  const withLines = queries.map(
    (query) =>
      transform(
        'export default "@import \\"tailwindcss\\";"\n',
        `/project/.blume/src/generated/app.css${query}`,
      ) !== undefined,
  )

  // Assert
  expect(withLines).toEqual([
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
  ])
})

/** One name a module imports from another module of the project. */
interface NamedImport {
  /** The absolute path of the module it imports from. */
  readonly file: string
  readonly name: string
}

/**
 * Lists the names a module imports from other modules by their paths (`import { NAME } from './file.ts'`), read by
 * TypeScript's parser; of an Astro component, what its frontmatter imports.
 *
 * @param file - The module's path.
 * @returns Each name with the module it comes from.
 */
function namedImportsOf(file: string): NamedImport[] {
  const text = readFileSync(file, 'utf8')
  // A component's frontmatter is its code
  const code = file.endsWith('.astro') ? (text.split('---')[1] ?? '') : text
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest)
  return source.statements.flatMap((statement) => {
    const bindings = ts.isImportDeclaration(statement)
      ? statement.importClause?.namedBindings
      : undefined
    // Only named imports bring a module's constants in by name
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      bindings === undefined ||
      !ts.isNamedImports(bindings)
    ) {
      return []
    }
    const from = resolve(dirname(file), statement.moduleSpecifier.text)
    return bindings.elements.map((element) => ({
      file: from,
      name: (element.propertyName ?? element.name).text,
    }))
  })
}

/**
 * Lists the constants of a string that a module exports, the form a list of classes the specimens share takes.
 *
 * @param file - The module's path.
 * @returns Their names; none for a file that is no script.
 */
function exportedStringsOf(file: string): string[] {
  // Only a script exports constants
  if (!/\.tsx?$/u.test(file)) {
    return []
  }
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
  )
  return source.statements.flatMap((statement) =>
    ts.isVariableStatement(statement) &&
    statement.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    ) === true
      ? statement.declarationList.declarations.flatMap((declaration) =>
          ts.isIdentifier(declaration.name) &&
          declaration.initializer !== undefined &&
          ts.isStringLiteralLike(declaration.initializer)
            ? [declaration.name.text]
            : [],
        )
      : [],
  )
}

/**
 * Lists, for each variant, the strings a file its build keeps in its styles exports without the build using them: no
 * file the build keeps, nor the specimen route, imports them. A list of classes there would put its rules into a
 * build whose specimen asks for none of them.
 *
 * @param projectRoot - The absolute path of the project.
 * @param variantIds - The variants, each shown alone.
 * @returns Each such string as `<variant>: <file> <name>`.
 */
function classListsUnused(
  projectRoot: string,
  variantIds: readonly string[],
): string[] {
  const files = readdirSync(join(projectRoot, 'specimens'), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
  return variantIds.flatMap((variantId) => {
    const leftOut = new Set(sourcesLeftOutOfStyles(projectRoot, [variantId]))
    const kept = files.filter((file) => !leftOut.has(file))
    const imported = [...kept, join(projectRoot, SPECIMEN_ROUTE)].flatMap(
      namedImportsOf,
    )
    return kept.flatMap((file) =>
      exportedStringsOf(file)
        .filter(
          (name) =>
            !imported.some(
              (named) => named.file === file && named.name === name,
            ),
        )
        .map((name) => `${variantId}: ${relative(projectRoot, file)} ${name}`),
    )
  })
}

test('every list of classes a file of specimens/ exports is used by each variant whose build keeps the file, so that no build holds a rule only another variant asks for', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  // Act
  const unused = classListsUnused(projectRoot, SPECIMEN_IDS)

  // Assert
  expect(SPECIMEN_IDS.length).toBeGreaterThan(0)
  expect(unused).toEqual([])
})

test('the guard of shared class lists names a list that a variant whose build keeps its file never uses', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/shared/class-names.ts':
      "export const QUIET_CLASS = 'rounded-md border'\nexport const STRONG_CLASS = 'bg-neutral-100 text-neutral-950'\n",
    'specimens/drawer/Overlay.tsx':
      "import { QUIET_CLASS } from '../shared/class-names.ts'\n",
    'specimens/modal/Confirmation.tsx':
      "import { QUIET_CLASS, STRONG_CLASS } from '../shared/class-names.ts'\n",
  })

  // Act
  const unused = classListsUnused(projectRoot, [
    'drawer--overlay',
    'modal--confirm',
  ])

  // Assert
  expect(unused).toEqual([
    'drawer--overlay: specimens/shared/class-names.ts STRONG_CLASS',
  ])
})
