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
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { expect, onTestFinished, test } from 'vitest'

import { SPECIMEN_IDS } from './registry.ts'
import {
  fileImported,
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

/**
 * Tells how the paths a build leaves out of its styles turn out for a project: the first clause of the error that
 * stops the build, up to its first colon, or that nothing stops it.
 *
 * @param projectRoot - The project's folder.
 * @param shownVariantIds - The variants the build shows.
 * @returns The error's first clause, or `'no failure'`.
 */
function failureOf(
  projectRoot: string,
  shownVariantIds: readonly string[],
): string {
  try {
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds)
    return 'no failure'
  } catch (error) {
    return error instanceof Error ? (error.message.split(':')[0] ?? '') : ''
  }
}

test('a build that shows no variant with a specimen leaves every file of specimens/ out of its styles, beside the tests, the scripts and the test files', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)

  // Act
  const leftOut = [[], ['card--unknown']].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds),
  )

  // Assert
  // Every path in Vite's form, as the build writes it, on Windows too
  const root = toVitePath(projectRoot)
  const expected = [
    `${root}/tests`,
    `${root}/scripts`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/specimens/SpecimenDocument.astro`,
    `${root}/specimens/SpecimenHost.tsx`,
    `${root}/specimens/drawer/Inline.tsx`,
    `${root}/specimens/drawer/Overlay.tsx`,
    `${root}/specimens/drawer/PanelParts.tsx`,
    `${root}/specimens/drawer/Push.test.tsx`,
    `${root}/specimens/drawer/Push.tsx`,
    `${root}/specimens/frame-bridge.ts`,
    `${root}/specimens/modal/Confirmation.tsx`,
    `${root}/specimens/registry.ts`,
    `${root}/specimens/shared/AppScreen.tsx`,
    `${root}/specimens/shared/FileDetails.tsx`,
    `${root}/specimens/specimen-pages.ts`,
  ]
  expect(leftOut).toEqual([expected, expected])
})

test('a build that shows Overlay alone keeps its specimen, the route and what they name in its styles, and leaves out the helpers only Push and Inline name', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  const root = toVitePath(projectRoot)
  expect(leftOut).toEqual([
    `${root}/tests`,
    `${root}/scripts`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/specimens/drawer/Inline.tsx`,
    `${root}/specimens/drawer/PanelParts.tsx`,
    `${root}/specimens/drawer/Push.test.tsx`,
    `${root}/specimens/drawer/Push.tsx`,
    `${root}/specimens/modal/Confirmation.tsx`,
    `${root}/specimens/shared/FileDetails.tsx`,
  ])
})

test('a build that shows Push keeps the helpers it names, and the ones they name, in its styles', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--push'])

  // Assert
  const root = toVitePath(projectRoot)
  expect(leftOut).toEqual([
    `${root}/tests`,
    `${root}/scripts`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/specimens/drawer/Inline.tsx`,
    `${root}/specimens/drawer/Overlay.tsx`,
    `${root}/specimens/drawer/Push.test.tsx`,
    `${root}/specimens/modal/Confirmation.tsx`,
  ])
})

test('the review build, which shows every variant, keeps every specimen and helper in its styles and leaves out only what no page runs', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, [
    'drawer--overlay',
    'drawer--push',
    'drawer--inline',
    'modal--confirm',
  ])

  // Assert
  const root = toVitePath(projectRoot)
  expect(leftOut).toEqual([
    `${root}/tests`,
    `${root}/scripts`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/specimens/drawer/Push.test.tsx`,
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
  const root = toVitePath(projectRoot)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  // The file loaded later is kept, and a sibling that nothing imports is still left out
  expect(
    [
      `${root}/specimens/drawer/Details.tsx`,
      `${root}/specimens/drawer/Inline.tsx`,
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
  const root = toVitePath(projectRoot)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      `${root}/specimens/drawer/Commented.tsx`,
      `${root}/specimens/drawer/Quoted.tsx`,
      `${root}/specimens/drawer/Overlay.tsx`,
    ].map((file) => leftOut.includes(file)),
  ).toEqual([true, true, false])
})

test("an import that leaves out the file's extension, names a folder by its index or names a script's output keeps the file Vite finds for it in a build's styles", () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "import { Parts } from './Parts'",
      "import { notes } from '../shared/notes'",
      "import { legacy } from './legacy.js'",
      '',
    ].join('\n'),
    'specimens/drawer/Parts.tsx': 'export const Parts = () => null\n',
    'specimens/shared/notes/index.ts': 'export const notes = []\n',
    'specimens/drawer/legacy.ts': 'export const legacy = 1\n',
  })
  const root = toVitePath(projectRoot)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      `${root}/specimens/drawer/Parts.tsx`,
      `${root}/specimens/shared/notes/index.ts`,
      `${root}/specimens/drawer/legacy.ts`,
      `${root}/specimens/drawer/Inline.tsx`,
    ].map((file) => leftOut.includes(file)),
  ).toEqual([false, false, false, true])
})

test('a build fails, naming the import, when a specimen imports a code file with a query, also beside imports that leave out the extension, name a folder by its index or name a script output', () => {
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

  // Act
  const failure = failureOf(projectRoot, ['drawer--overlay'])

  // Assert
  expect(failure).toBe(
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./Help.tsx?raw'), which Vite may load as its text, its address or a worker",
  )
})

test('a build fails, naming the import, when a file it runs imports a code file with any query or a fragment, which Vite may load as its text, its address or a worker', () => {
  // Arrange
  const imports = [
    "import help from './Help.tsx?raw'",
    "import helpAddress from './Help?url'",
    "import NotesWorker from './notes-worker.ts?worker'",
    "import helpInline from './Help.tsx?inline'",
    "import helpOfVersion from './Help.tsx?v=2'",
    "import helpPart from './Help.tsx#notes'",
  ]
  const projects = imports.map((line) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': `${line}\n`,
      'specimens/drawer/Help.tsx': 'export default () => null\n',
      'specimens/drawer/notes-worker.ts': 'export {}\n',
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./Help.tsx?raw'), which Vite may load as its text, its address or a worker",
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./Help?url'), which Vite may load as its text, its address or a worker",
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./notes-worker.ts?worker'), which Vite may load as its text, its address or a worker",
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./Help.tsx?inline'), which Vite may load as its text, its address or a worker",
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./Help.tsx?v=2'), which Vite may load as its text, its address or a worker",
    "specimens/drawer/Overlay.tsx imports a code file with a query ('./Help.tsx#notes'), which Vite may load as its text, its address or a worker",
  ])
})

test("a style sheet or a picture imported with a query stays in a build's styles as a leaf: its query is taken off, and its text is never read as code", () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "import panelStyles from './panel.css?inline'",
      "import closeIcon from './close.svg?url'",
      '',
    ].join('\n'),
    // Read as code, its first line would import a file that is not there, and fail the build
    'specimens/drawer/panel.css':
      "import './Gone.tsx'\n.panel {\n  color: white;\n}\n",
    'specimens/drawer/close.svg':
      '<svg xmlns="http://www.w3.org/2000/svg" />\n',
  })
  const root = toVitePath(projectRoot)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      `${root}/specimens/drawer/panel.css`,
      `${root}/specimens/drawer/close.svg`,
      `${root}/specimens/drawer/Inline.tsx`,
    ].map((file) => leftOut.includes(file)),
  ).toEqual([false, false, true])
})

test('a build fails, naming the file, when a file it runs imports the files a pattern matches (import.meta.glob)', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx':
      "const panels = import.meta.glob('./panels/*.tsx')\n\nexport default panels\n",
    'specimens/drawer/panels/Details.tsx': 'export default () => null\n',
  })

  // Act
  const failure = failureOf(projectRoot, ['drawer--overlay'])

  // Assert
  expect(failure).toBe(
    'specimens/drawer/Overlay.tsx imports the files a pattern matches (import.meta.glob)',
  )
})

test('a build fails, naming the file, when a file it runs imports a module by a path that is not written out', () => {
  // Arrange
  const loads = [
    "const detailsPath = './Details.tsx'\nconst Details = lazy(() => import(detailsPath))\n",
    'const name = "Details"\nconst Details = lazy(() => import(`./${name}.tsx`))\n',
  ]
  const projects = loads.map((code) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': `import { lazy } from 'react'\n\n${code}`,
      'specimens/drawer/Details.tsx': 'export default () => null\n',
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    'specimens/drawer/Overlay.tsx imports a module by a path that is not written out (an import() of a value)',
    'specimens/drawer/Overlay.tsx imports a module by a path that is not written out (an import() of a value)',
  ])
})

test('a build fails, naming the document, when the route or an Astro document it loads has a script element that loads a file by its src', () => {
  // Arrange
  const inDocument = writeProject({
    ...PROJECT_FILES,
    'specimens/SpecimenDocument.astro':
      '---\nimport \'blume:examples-theme\'\n---\n\n<slot />\n<script src="./controls.ts"></script>\n',
    'specimens/controls.ts': 'export {}\n',
  })
  const inRoute = writeProject({
    ...PROJECT_FILES,
    'pages/_specimens/[id].astro': `${PROJECT_FILES['pages/_specimens/[id].astro'] ?? ''}<script src="../../specimens/controls.ts"></script>\n`,
    'specimens/controls.ts': 'export {}\n',
  })

  // Act
  const failures = [inDocument, inRoute].map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    'specimens/SpecimenDocument.astro has a script element that may load a file by its src (<script src>)',
    'pages/_specimens/[id].astro has a script element that may load a file by its src (<script src>)',
  ])
})

test("a build fails when a script element's start tag hides what it loads (an expression, a spread, a quoted value holding a >), and reads a plain script element's code", () => {
  // Arrange
  const scripts = [
    '<script define:vars={{ controls }}>console.log(controls)</script>',
    '<script {...scriptAttributes}></script>',
    '<script data-note="a>b" src="./controls.ts"></script>',
    "<script>\n  import { AppScreen } from './shared/AppScreen.tsx'\n</script>",
    '<script is:inline>console.log(1)</script>',
  ]
  const projects = scripts.map((script) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/SpecimenDocument.astro': `---\nimport 'blume:examples-theme'\n---\n\n<slot />\n${script}\n`,
      'specimens/controls.ts': 'export {}\n',
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    failureOf(projectRoot, ['modal--confirm']),
  )
  // Inline's specimen imports no AppScreen: only the plain script element of the document does
  const keptByPlainScript = !sourcesLeftOutOfStyles(projects[3] ?? '', [
    'drawer--inline',
  ]).includes(`${toVitePath(projects[3] ?? '')}/specimens/shared/AppScreen.tsx`)

  // Assert
  expect(failures).toEqual([
    'specimens/SpecimenDocument.astro has a script element that may load a file by its src (<script src>)',
    'specimens/SpecimenDocument.astro has a script element that may load a file by its src (<script src>)',
    'specimens/SpecimenDocument.astro has a script element that may load a file by its src (<script src>)',
    'no failure',
    'no failure',
  ])
  expect(keptByPlainScript).toBe(true)
})

test('a build fails, naming the import, when a file it runs imports a file that is not there or a folder without an index: the bundler might find a file the scan does not', () => {
  // Arrange
  const withBoth = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': [
      "import { gone } from './Gone.tsx'",
      "import { nothing } from './empty'",
      "import { AppScreen } from '../shared/AppScreen.tsx'",
      '',
    ].join('\n'),
    'specimens/drawer/empty/notes.txt': 'No index here.\n',
  })
  const withFolder = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': "import { nothing } from './empty'\n",
    'specimens/drawer/empty/notes.txt': 'No index here.\n',
  })

  // Act
  const failures = [withBoth, withFolder].map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports './Gone.tsx', which names no file",
    "specimens/drawer/Overlay.tsx imports './empty', which names no file",
  ])
})

test("a build fails, naming the import, when a file it runs imports a path from the project's root or a subpath import, which Vite finds from elsewhere than the importer's folder", () => {
  // Arrange
  const imports = [
    "import { AppScreen } from '/specimens/shared/AppScreen.tsx'",
    "import { AppScreen } from '#shared/AppScreen.tsx'",
  ]
  const projects = imports.map((line) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': `${line}\n`,
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports '/specimens/shared/AppScreen.tsx', which Vite finds from the project's root or from the imports of package.json, not from the importer's folder",
    "specimens/drawer/Overlay.tsx imports '#shared/AppScreen.tsx', which Vite finds from the project's root or from the imports of package.json, not from the importer's folder",
  ])
})

test("a build fails, naming the configuration, when the project's tsconfig.json or jsconfig.json gives Vite path aliases (paths or baseUrl, also through extends) or cannot be read whole, also a build that shows no variant", () => {
  // Arrange
  const configurations: readonly Readonly<Record<string, string>>[] = [
    {
      'tsconfig.json':
        '{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }\n',
    },
    { 'tsconfig.json': '{ "compilerOptions": { "baseUrl": "." } }\n' },
    {
      'tsconfig.json': '{ "extends": "./tsconfig.base.json" }\n',
      'tsconfig.base.json':
        '{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }\n',
    },
    {
      'jsconfig.json':
        '{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }\n',
    },
    { 'tsconfig.json': '{ "extends": "not-installed/tsconfig.json" }\n' },
    { 'tsconfig.json': '{ "compilerOptions": { "strict": true } }\n' },
  ]
  const projects = configurations.map((files) =>
    writeProject({ ...PROJECT_FILES, ...files }),
  )

  // Act
  const failures = [
    ...projects.map((projectRoot) =>
      failureOf(projectRoot, ['drawer--overlay']),
    ),
    failureOf(projects[0] ?? '', []),
  ]

  // Assert
  expect(failures).toEqual([
    'tsconfig.json holds paths or baseUrl, through which Blume and TypeScript read a bare specifier as a file of the project, which the scan takes for a package',
    'tsconfig.json holds paths or baseUrl, through which Blume and TypeScript read a bare specifier as a file of the project, which the scan takes for a package',
    'tsconfig.json holds paths or baseUrl, through which Blume and TypeScript read a bare specifier as a file of the project, which the scan takes for a package',
    'jsconfig.json holds paths or baseUrl, through which Blume and TypeScript read a bare specifier as a file of the project, which the scan takes for a package',
    "tsconfig.json cannot be read whole by TypeScript (File 'not-installed/tsconfig.json' not found.), so the scan cannot tell whether it gives Vite path aliases",
    'no failure',
    'tsconfig.json holds paths or baseUrl, through which Blume and TypeScript read a bare specifier as a file of the project, which the scan takes for a package',
  ])
})

test('a build fails, naming the import, when a file it runs imports a Markdown or MDX page, whose own imports the scan does not read', () => {
  // Arrange
  const imports = [
    "import Notes from './notes.mdx'",
    "import * as guide from './guide.md'",
  ]
  const projects = imports.map((line) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': `${line}\n`,
      'specimens/drawer/notes.mdx':
        "import { AppScreen } from '../shared/AppScreen.tsx'\n\n# Notes\n",
      'specimens/drawer/guide.md': '# Guide\n',
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports a Markdown page ('./notes.mdx'), whose own imports the scan does not read",
    "specimens/drawer/Overlay.tsx imports a Markdown page ('./guide.md'), whose own imports the scan does not read",
  ])
})

test('a build fails, naming the file, when a file it runs names a file by its address next to the module or starts a worker, which Vite loads apart from the imports', () => {
  // Arrange
  const loads = [
    "const closeIcon = new URL('./close.svg', import.meta.url)\n",
    "const notes = new Worker('./notes-worker.js', { type: 'module' })\n",
    "const notes = new SharedWorker('./notes-worker.js', { type: 'module' })\n",
    "const atlas = new URL('/atlas', 'https://example.com')\n",
  ]
  const projects = loads.map((code) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': code,
      'specimens/drawer/close.svg':
        '<svg xmlns="http://www.w3.org/2000/svg" />\n',
      'specimens/drawer/notes-worker.js': 'export {}\n',
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  // An address resolved against another base than the module's names no file of the project
  expect(failures).toEqual([
    'specimens/drawer/Overlay.tsx names a file by its address next to the module (new URL(…, import.meta.url)), which Vite emits apart',
    'specimens/drawer/Overlay.tsx starts a worker (new Worker(…)), whose module Vite bundles apart',
    'specimens/drawer/Overlay.tsx starts a worker (new SharedWorker(…)), whose module Vite bundles apart',
    'no failure',
  ])
})

test("a build fails, naming the import, when a file it runs imports a folder that holds a package.json, which Vite reads before the folder's index, and finds a file of the same name first, as Vite does", () => {
  // Arrange
  const packageFolder = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': "import { notes } from '../shared/notes'\n",
    'specimens/shared/notes/index.ts': 'export const notes = []\n',
    'specimens/shared/notes/package.json': '{ "main": "./notes.ts" }\n',
    'specimens/shared/notes/notes.ts': 'export const notes = []\n',
  })
  const fileBesideIt = writeProject({
    ...PROJECT_FILES,
    'specimens/drawer/Overlay.tsx': "import { notes } from '../shared/notes'\n",
    'specimens/shared/notes.ts': 'export const notes = []\n',
    'specimens/shared/notes/package.json': '{ "main": "./index.ts" }\n',
  })

  // Act
  const failures = [packageFolder, fileBesideIt].map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports '../shared/notes', a folder that holds a package.json, which Vite reads before the folder's index",
    'no failure',
  ])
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
  const frameOptions = `${toVitePath(projectRoot)}/specimens/frame-options.ts`

  // Act
  const leftOut = [['drawer--overlay'], []].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds).includes(frameOptions),
  )

  // Assert
  expect(leftOut).toEqual([false, true])
})

test('a helper of the specimen route outside specimens/ is read like any file: what it imports of specimens/ is kept in the styles of a build that shows a variant', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'pages/_specimens/[id].astro': (
      PROJECT_FILES['pages/_specimens/[id].astro'] ?? ''
    ).replace('---\n\n', "import { frameOptions } from './frame.ts'\n---\n\n"),
    'pages/_specimens/frame.ts':
      "export { frameOptions } from '../../specimens/frame-options.ts'\n",
    'specimens/frame-options.ts': 'export const frameOptions = {}\n',
  })
  const frameOptions = `${toVitePath(projectRoot)}/specimens/frame-options.ts`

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
  const root = toVitePath(projectRoot)

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(
    [
      `${root}/specimens/drawer/Shape.tsx`,
      `${root}/specimens/drawer/Size.tsx`,
      `${root}/specimens/shared/AppScreen.tsx`,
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
  const root = toVitePath(projectRoot)

  // Act
  const leftOut = [[], ['drawer--overlay']].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds),
  )

  // Assert
  // Each link is left out, and nothing behind the link to a folder is listed
  expect(
    leftOut.map((paths) =>
      [
        `${root}/specimens/drawer/Old.tsx`,
        `${root}/specimens/vendor`,
        `${root}/specimens/vendor/Vendor.tsx`,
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
  const failures = [linkedFile, linkedFolder].map((projectRoot) =>
    failureOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    'specimens/shared/AppScreen.tsx is a link, or lies behind one, and a specimen this build shows needs it',
    'specimens/shared/AppScreen.tsx is a link, or lies behind one, and a specimen this build shows needs it',
  ])
})

test('a build fails, naming the link, when the specimen route reaches a file of its own through a folder that is a link', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'pages/_specimens/[id].astro': (
      PROJECT_FILES['pages/_specimens/[id].astro'] ?? ''
    ).replace(
      '---\n\n',
      "import { frameOptions } from './helpers/frame.ts'\n---\n\n",
    ),
    'outside/helpers/frame.ts': 'export const frameOptions = {}\n',
  })
  symlinkSync(
    '../../outside/helpers',
    join(projectRoot, 'pages/_specimens/helpers'),
  )

  // Act
  const failure = failureOf(projectRoot, ['drawer--overlay'])

  // Assert
  expect(failure).toBe(
    'pages/_specimens/helpers/frame.ts is a link, or lies behind one, and a specimen this build shows needs it',
  )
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
  /** The module it imports from, found as the build finds it ({@link fileImported}), as the system writes its path. */
  readonly file: string
  readonly name: string
}

/** What the guard of shared class lists reads of one module of `specimens/`. */
interface ModuleNames {
  /** The module's path, as the system writes it. */
  readonly file: string
  /** The names it imports from other modules of the project. */
  readonly imports: readonly NamedImport[]
  /** The constants of a string it exports, the form a list of classes the specimens share takes. */
  readonly exportedStrings: readonly string[]
}

/** What the guard of shared class lists compares for one variant shown alone. */
interface ClassListReading {
  readonly variantId: string
  /** The project's folder, as the system writes it. */
  readonly projectRoot: string
  /** Every module of `specimens/`. */
  readonly modules: readonly ModuleNames[]
  /** What the specimen route imports by name. */
  readonly routeImports: readonly NamedImport[]
  /** The paths the variant's build leaves out of its styles, in Vite's form, as {@link sourcesLeftOutOfStyles} gives them. */
  readonly leftOut: readonly string[]
  /** The system that wrote the other paths, which the Windows test sets. */
  readonly platform: NodeJS.Platform
}

/** A module whose code may import or export names: a script, or an Astro component. */
const MODULE_SOURCE = /\.(?:tsx?|astro)$/u

/**
 * Gives the names an import declaration brings in that the build keeps: the `{ NAME }` of `import { NAME } from '…'`,
 * and none of an `import type`, which the build erases.
 *
 * @param statement - An import declaration.
 * @returns The named imports, or `undefined` for an import that brings in no constant by name.
 */
function keptNamedImportsOf(
  statement: ts.ImportDeclaration,
): ts.NamedImports | undefined {
  const clause = statement.importClause
  const bindings =
    clause?.phaseModifier === ts.SyntaxKind.TypeKeyword
      ? undefined
      : clause?.namedBindings
  // A default or a namespace import names no constant
  return bindings !== undefined && ts.isNamedImports(bindings)
    ? bindings
    : undefined
}

/**
 * Lists the names a module imports from other modules of the project (`import { NAME } from './file.ts'`), read by
 * TypeScript's parser, each module found as the build finds it ({@link fileImported}), an import that leaves out its
 * extension too; of an Astro component, what its frontmatter imports. An `import type`, which the build erases, uses no
 * list ({@link keptNamedImportsOf}).
 *
 * @param file - The module's path.
 * @param projectRoot - The project's folder.
 * @returns Each name with the module it comes from.
 */
function namedImportsOf(file: string, projectRoot: string): NamedImport[] {
  const text = readFileSync(file, 'utf8')
  // A component's frontmatter is its code
  const code = file.endsWith('.astro') ? (text.split('---')[1] ?? '') : text
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest)
  return source.statements
    .filter(ts.isImportDeclaration)
    .flatMap((statement) => {
      const bindings = keptNamedImportsOf(statement)
      // Only named imports that the build keeps bring a module's constants in by name
      if (
        bindings === undefined ||
        !ts.isStringLiteral(statement.moduleSpecifier)
      ) {
        return []
      }
      const from = fileImported(
        file,
        statement.moduleSpecifier.text,
        projectRoot,
      )
      // A package's names are none of the project's lists
      return from === undefined
        ? []
        : bindings.elements.map((element) => ({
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
 * Lists the strings a module the variant's build keeps in its styles exports without the build using them: no module
 * the build keeps, nor the specimen route, imports them. Every path is compared in Vite's form ({@link toVitePath}),
 * the form of what a build leaves out, so that the guard holds where the system writes its paths with backslashes.
 *
 * @param reading - The modules, what the route imports, and what the variant's build leaves out.
 * @returns Each such string as `<variant>: <file, from the project's folder with slashes> <name>`.
 */
function unusedClassLists(reading: ClassListReading): string[] {
  const inViteForm = (path: string): string =>
    toVitePath(path, reading.platform)
  const leftOut = new Set(reading.leftOut)
  const kept = reading.modules.filter(
    ({ file }) => !leftOut.has(inViteForm(file)),
  )
  const used = new Set(
    [...reading.routeImports, ...kept.flatMap(({ imports }) => imports)].map(
      ({ file, name }) => `${inViteForm(file)} ${name}`,
    ),
  )
  return kept.flatMap(({ file, exportedStrings }) =>
    exportedStrings
      .filter((name) => !used.has(`${inViteForm(file)} ${name}`))
      .map(
        (name) =>
          `${reading.variantId}: ${posix.relative(inViteForm(reading.projectRoot), inViteForm(file))} ${name}`,
      ),
  )
}

/**
 * Lists, for each variant, the strings a file its build keeps in its styles exports without the build using them
 * ({@link unusedClassLists}), read from a project on the disk. A list of classes there would put its rules into a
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
  const modules = readdirSync(join(projectRoot, 'specimens'), {
    recursive: true,
    withFileTypes: true,
  })
    // Only a module of code imports and exports names
    .filter((entry) => entry.isFile() && MODULE_SOURCE.test(entry.name))
    .map((entry) => {
      const file = join(entry.parentPath, entry.name)
      return {
        file,
        imports: namedImportsOf(file, projectRoot),
        exportedStrings: exportedStringsOf(file),
      }
    })
  const routeImports = namedImportsOf(
    join(projectRoot, SPECIMEN_ROUTE),
    projectRoot,
  )
  return variantIds.flatMap((variantId) =>
    unusedClassLists({
      variantId,
      projectRoot,
      modules,
      routeImports,
      leftOut: sourcesLeftOutOfStyles(projectRoot, [variantId]),
      platform: process.platform,
    }),
  )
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

test('the guard of shared class lists finds the module of a name imported without its extension as the build finds it, and takes the list for used', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/shared/class-names.ts':
      "export const QUIET_CLASS = 'rounded-md border'\n",
    'specimens/drawer/Overlay.tsx':
      "import { QUIET_CLASS } from '../shared/class-names'\n",
  })

  // Act
  const unused = classListsUnused(projectRoot, ['drawer--overlay'])

  // Assert
  expect(unused).toEqual([])
})

test('the guard of shared class lists reads the paths of Windows as a build compares them: the files with backslashes, what a build leaves out with slashes', () => {
  // Arrange
  // On Windows the disk names the modules with backslashes, and a build writes what it leaves out with slashes
  const classNames = 'C:\\project\\specimens\\shared\\class-names.ts'
  const modules = [
    {
      file: classNames,
      imports: [],
      exportedStrings: ['QUIET_CLASS', 'STRONG_CLASS'],
    },
    {
      file: 'C:\\project\\specimens\\drawer\\Overlay.tsx',
      imports: [{ file: classNames, name: 'QUIET_CLASS' }],
      exportedStrings: [],
    },
    {
      file: 'C:\\project\\specimens\\modal\\Confirmation.tsx',
      imports: [
        { file: classNames, name: 'QUIET_CLASS' },
        { file: classNames, name: 'STRONG_CLASS' },
      ],
      exportedStrings: [],
    },
  ]

  // Act
  const unused = unusedClassLists({
    variantId: 'drawer--overlay',
    projectRoot: 'C:\\project',
    modules,
    routeImports: [],
    leftOut: [
      'C:/project/tests',
      'C:/project/scripts',
      'C:/project/**/*.test.{ts,tsx}',
      'C:/project/specimens/modal/Confirmation.tsx',
    ],
    platform: 'win32',
  })

  // Assert
  // The Modal, which the build leaves out, uses the strong list for none of Overlay's rules
  expect(unused).toEqual([
    'drawer--overlay: specimens/shared/class-names.ts STRONG_CLASS',
  ])
})
