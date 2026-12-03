import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { expect, onTestFinished, test } from 'vitest'

import { SPECIMEN_IDS } from '../lib/specimen-files.ts'

import {
  filesOnlyLeftOutSpecimensLoad,
  keptFilesNeverLoaded,
  leftOutFileOf,
  leftOutSourcesTransform,
  modulesInUse,
  projectFoldersOf,
  realPathAsVite,
  scanJudge,
  sourcesLeftOutOfStyles,
  toVitePath,
} from './specimen-styles.ts'
import type { ModuleImport } from './specimen-styles.ts'

/**
 * A project whose `specimens/` holds the files of the specimen route, every registered specimen, the helpers only some
 * of them import (as Push and Inline import PanelParts), a test file and the registry, beside the route itself, which
 * imports the registry, the document, the host and the list of pages, as the real one does.
 */
const PROJECT_FILES: Readonly<Record<string, string>> = {
  'pages/_specimens/[id].astro': [
    '---',
    "import { loadCatalog } from '../../lib/catalog.ts'",
    "import { SPECIMEN_IDS } from '../../lib/specimen-files.ts'",
    "import SpecimenDocument from '../../specimens/SpecimenDocument.astro'",
    "import SpecimenHost from '../../specimens/SpecimenHost.tsx'",
    "import { specimenPagePaths } from '../../specimens/specimen-pages.ts'",
    '---',
    '',
    '<SpecimenDocument><SpecimenHost client:only="react" /></SpecimenDocument>',
    '',
  ].join('\n'),
  'lib/catalog.ts':
    "import { SPECIMEN_FILES } from './specimen-files.ts'\n\nexport const loadCatalog = () => ({ SPECIMEN_FILES })\n",
  'specimens/SpecimenHost.tsx':
    "import { SPECIMENS } from 'virtual:design-world/specimen-registry'\nimport { connect } from './frame-bridge.ts'\n",
  'specimens/frame-bridge.ts': 'export const connect = () => {}\n',
  'specimens/SpecimenDocument.astro':
    "---\nimport 'blume:examples-theme'\n---\n\n<slot />\n",
  'specimens/specimen-pages.ts':
    "import { loadCatalog } from '../lib/catalog.ts'\n\nexport const PAGES = []\n",
  'lib/specimen-files.ts': 'export const SPECIMEN_FILES = {}\n',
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
 * done. The project is a folder of its own in the test's temporary folder, so that a path that starts with `../`
 * writes a file beside the project, outside it and still inside what the test removes.
 *
 * @param files - The files' texts by their paths.
 * @returns The project's folder.
 */
function writeProject(files: Readonly<Record<string, string>>): string {
  const testFolder = mkdtempSync(join(tmpdir(), 'design-world-styles-'))
  onTestFinished(() => {
    rmSync(testFolder, { recursive: true, force: true })
  })
  const projectRoot = join(testFolder, 'project')
  // Each file in its folder
  for (const [path, text] of Object.entries(files)) {
    const file = join(projectRoot, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  return projectRoot
}

/**
 * Tells how a step that may stop a build turns out: the whole message of its error, what to do included, or that
 * nothing stops it.
 *
 * @param step - The step, a call of the scan or of its judge.
 * @returns The error's message, or `'no failure'`.
 */
function stoppedBy(step: () => unknown): string {
  try {
    step()
    return 'no failure'
  } catch (error) {
    return error instanceof Error ? error.message : ''
  }
}

/**
 * Tells how the paths a build leaves out of its styles turn out for a project: the whole message of the error that
 * stops the build, what to do included, or that nothing stops it.
 *
 * @param projectRoot - The project's folder.
 * @param shownVariantIds - The variants the build shows.
 * @param specimenFiles - A registry of the test's own, else the project's.
 * @returns The error's message, or `'no failure'`.
 */
function errorOf(
  projectRoot: string,
  shownVariantIds: readonly string[],
  specimenFiles?: Readonly<Record<string, string>>,
): string {
  return stoppedBy(() =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds, specimenFiles),
  )
}

/**
 * Tells how the paths a build leaves out of its styles turn out for a project: the first clause of the error that
 * stops the build, up to its first colon ({@link errorOf}), or that nothing stops it.
 *
 * @param projectRoot - The project's folder.
 * @param shownVariantIds - The variants the build shows.
 * @param specimenFiles - A registry of the test's own, else the project's.
 * @returns The error's first clause, or `'no failure'`.
 */
function failureOf(
  projectRoot: string,
  shownVariantIds: readonly string[],
  specimenFiles?: Readonly<Record<string, string>>,
): string {
  return (
    errorOf(projectRoot, shownVariantIds, specimenFiles).split(':')[0] ?? ''
  )
}

test('a build that shows no variant with a specimen leaves every file of specimens/ out of its styles, beside the tests, the scripts, the spec ledger, the test files and the documents at the root', () => {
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
    `${root}/spec`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/CLAUDE.md`,
    `${root}/DESIGN.md`,
    `${root}/ERRORS.md`,
    `${root}/PRODUCT_GOAL.md`,
    `${root}/README.md`,
    `${root}/specimens/SpecimenDocument.astro`,
    `${root}/specimens/SpecimenHost.tsx`,
    `${root}/specimens/drawer/Inline.tsx`,
    `${root}/specimens/drawer/Overlay.tsx`,
    `${root}/specimens/drawer/PanelParts.tsx`,
    `${root}/specimens/drawer/Push.test.tsx`,
    `${root}/specimens/drawer/Push.tsx`,
    `${root}/specimens/frame-bridge.ts`,
    `${root}/specimens/modal/Confirmation.tsx`,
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
    `${root}/spec`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/CLAUDE.md`,
    `${root}/DESIGN.md`,
    `${root}/ERRORS.md`,
    `${root}/PRODUCT_GOAL.md`,
    `${root}/README.md`,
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
    `${root}/spec`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/CLAUDE.md`,
    `${root}/DESIGN.md`,
    `${root}/ERRORS.md`,
    `${root}/PRODUCT_GOAL.md`,
    `${root}/README.md`,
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
    `${root}/spec`,
    `${root}/**/*.test.{ts,tsx}`,
    `${root}/CLAUDE.md`,
    `${root}/DESIGN.md`,
    `${root}/ERRORS.md`,
    `${root}/PRODUCT_GOAL.md`,
    `${root}/README.md`,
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

test('a build fails, naming the document, when a script element with a src stands in an HTML comment, and says that one in a comment counts as well', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/SpecimenDocument.astro':
      '---\nimport \'blume:examples-theme\'\n---\n\n<!-- <script src="./controls.js"></script> -->\n<slot />\n',
  })

  // Act
  const failure = errorOf(projectRoot, ['modal--confirm'])

  // Assert
  expect(failure).toBe(
    'specimens/SpecimenDocument.astro has a script element that may load a file by its src (<script src>): specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Import the file in the frontmatter or in the code of a script element, or teach specimens/specimen-styles.ts to read it. A script element in an HTML comment counts as well: the scan does not tell a comment from markup.',
  )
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

test('a build fails, naming the import, when a file it runs imports a path that leads out of the project, whether or not a file is there', () => {
  // Arrange
  const imports = [
    // A file beside the project, of the machine that builds the site
    "import { caption } from '../../../shared/caption.ts'",
    // Nothing there
    "import { caption } from '../../../elsewhere/caption.ts'",
    // The project's folder itself, beside which Vite would look for a file
    "import { caption } from '../..'",
  ]
  const projects = imports.map((line) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': `${line}\n`,
      '../shared/caption.ts': "export const caption = 'Caption'\n",
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    errorOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports '../../../shared/caption.ts', which leads out of the project: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. A file a build runs is a file of the project, which a clean checkout has: put the file in the project, or install it as a package.",
    "specimens/drawer/Overlay.tsx imports '../../../elsewhere/caption.ts', which leads out of the project: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. A file a build runs is a file of the project, which a clean checkout has: put the file in the project, or install it as a package.",
    "specimens/drawer/Overlay.tsx imports '../..', which leads out of the project: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. A file a build runs is a file of the project, which a clean checkout has: put the file in the project, or install it as a package.",
  ])
})

test('a build fails, naming the variant, when the registry names a file for it that leads out of specimens/, to a file of the project or beside it', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'Shared.tsx': 'export const Shared = () => null\n',
    '../Shared.tsx': 'export const Shared = () => null\n',
  })
  const registries = [
    { 'drawer--overlay': '../Shared.tsx' },
    { 'drawer--overlay': '../../Shared.tsx' },
  ]

  // Act
  const failures = registries.map((specimenFiles) =>
    failureOf(projectRoot, ['drawer--overlay'], specimenFiles),
  )

  // Assert
  expect(failures).toEqual([
    "lib/specimen-files.ts names '../Shared.tsx' for drawer--overlay, which leads out of specimens/",
    "lib/specimen-files.ts names '../../Shared.tsx' for drawer--overlay, which leads out of specimens/",
  ])
})

test('a build fails, naming the import, when a file it runs imports an address with a scheme (file:, data:, http:, https:), and takes a module of Node or of Astro and a virtual one for packages', () => {
  // Arrange
  const imports = [
    "import { caption } from 'file:///elsewhere/caption.ts'",
    "import caption from 'data:text/javascript,export default 1'",
    "import { caption } from 'http://example.com/caption.js'",
    "import { caption } from 'https://example.com/caption.js'",
    "import { join } from 'node:path'\nimport { getCollection } from 'astro:content'\nimport { SPECIMENS } from 'virtual:design-world/specimen-registry'",
  ]
  const projects = imports.map((line) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/Overlay.tsx': `${line}\n`,
    }),
  )

  // Act
  const failures = projects.map((projectRoot) =>
    errorOf(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(failures).toEqual([
    "specimens/drawer/Overlay.tsx imports 'file:///elsewhere/caption.ts', an address with a scheme, which Vite may load from a file or from the network: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Write the import plainly (a relative path written out, without a query, in an import of the code), or teach specimens/specimen-styles.ts to read it.",
    "specimens/drawer/Overlay.tsx imports 'data:text/javascript,export default 1', an address with a scheme, which Vite may load from a file or from the network: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Write the import plainly (a relative path written out, without a query, in an import of the code), or teach specimens/specimen-styles.ts to read it.",
    "specimens/drawer/Overlay.tsx imports 'http://example.com/caption.js', an address with a scheme, which Vite may load from a file or from the network: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Write the import plainly (a relative path written out, without a query, in an import of the code), or teach specimens/specimen-styles.ts to read it.",
    "specimens/drawer/Overlay.tsx imports 'https://example.com/caption.js', an address with a scheme, which Vite may load from a file or from the network: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Write the import plainly (a relative path written out, without a query, in an import of the code), or teach specimens/specimen-styles.ts to read it.",
    'no failure',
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

test('every build stops on a tsconfig.json whose extends TypeScript cannot follow or read, naming the extends or the file, and says to install it where TypeScript finds it or take the extends out', () => {
  // Arrange
  const notInstalled = writeProject({
    ...PROJECT_FILES,
    'tsconfig.json': '{ "extends": "not-installed/tsconfig.json" }\n',
  })
  const unreadable = writeProject({
    ...PROJECT_FILES,
    'tsconfig.json': '{ "extends": "broken/tsconfig.json" }\n',
    'node_modules/broken/tsconfig.json':
      '{ "compilerOptions": { "strict": true, } x }\n',
  })

  // Act
  const failures = [notInstalled, unreadable].map((projectRoot) =>
    errorOf(projectRoot, []),
  )

  // Assert
  expect(failures).toEqual([
    "tsconfig.json cannot be read whole by TypeScript (File 'not-installed/tsconfig.json' not found.), so the scan cannot tell whether it gives Vite path aliases: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Install the configuration its extends names where TypeScript finds it (a package in the node_modules of the project, where pnpm-workspace.yaml hoists astro), or take that extends out, and mend what else TypeScript reports; or teach specimens/specimen-styles.ts to read it.",
    "tsconfig.json cannot be read whole by TypeScript (',' expected. in node_modules/broken/tsconfig.json), so the scan cannot tell whether it gives Vite path aliases: specimens/specimen-styles.ts does not read that, and a build keeps in its styles only the files of specimens/ that it follows from the specimen route and the shown specimens. Install the configuration its extends names where TypeScript finds it (a package in the node_modules of the project, where pnpm-workspace.yaml hoists astro), or take that extends out, and mend what else TypeScript reports; or teach specimens/specimen-styles.ts to read it.",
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
    'specimens/shared/AppScreen.tsx is a link, or lies behind one, and a specimen needs it',
    'specimens/shared/AppScreen.tsx is a link, or lies behind one, and a specimen needs it',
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
    'pages/_specimens/helpers/frame.ts is a link, or lies behind one, and a specimen needs it',
  )
})

test('a style sheet Tailwind reads gets an @source not line for each path the build leaves out, after its own lines', () => {
  // Arrange
  const stylesheet =
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n'
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    ['/project/tests', '/project/specimens/drawer/Push.tsx'],
    { given: '/project', real: '/project' },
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
    { given: 'C:/project', real: 'C:/project' },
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

test("Blume's style sheet gets the lines when the checkout is given in another letter case than its folder has on the disk, since Vite names the sheet as the disk spells it", () => {
  // Arrange
  const projectRoot = writeProject({
    '.blume/src/generated/app.css': '@import "tailwindcss";\n',
  })
  const givenOtherwise = join(dirname(projectRoot), 'PROJECT')
  // A disk that folds letter case (macOS) reaches the folder by the other spelling; on another, a link leads there
  if (!existsSync(givenOtherwise)) {
    symlinkSync('project', givenOtherwise)
  }
  const transform = leftOutSourcesTransform(
    [join(givenOtherwise, '.blume/src/generated/app.css')],
    ['/project/tests'],
    projectFoldersOf(givenOtherwise),
  )
  // Vite names a module by its real path as the disk spells it
  const id = toVitePath(
    realpathSync.native(join(givenOtherwise, '.blume/src/generated/app.css')),
  )

  // Act
  const transformed = transform('@import "tailwindcss";\n', `${id}?direct`)

  // Assert
  expect(transformed).toBe(
    '@import "tailwindcss";\n@source not "/project/tests";\n',
  )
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
    { given: '/project', real: '/project' },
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

test('a module Vite loads is a file the scan left out when it is one of the paths a build leaves out, lies under one or matches the pattern of the test files, its query taken off, and a virtual module never is', () => {
  // Arrange
  const sources = [
    '/project/tests',
    '/project/scripts',
    '/project/**/*.test.{ts,tsx}',
    '/project/README.md',
    '/project/specimens/drawer/Push.tsx',
    '/project/specimens/vendor',
  ]
  const ids = [
    '/project/specimens/drawer/Push.tsx?astro&type=script&index=0&lang.ts',
    '/project/specimens/vendor/caption.ts',
    '/project/tests/review/stage.spec.ts',
    '/project/lib/site.test.ts',
    '/project/specimens/drawer/Push.tsx.map',
    '/project/specimens/drawer/Overlay.tsx',
    '\0virtual:design-world/specimen-registry',
  ]

  const folders = { given: '/project', real: '/project' }

  // Act
  const leftOut = ids.map((id) => leftOutFileOf(id, sources, folders))

  // Assert
  expect(leftOut).toEqual([
    'specimens/drawer/Push.tsx',
    'specimens/vendor/caption.ts',
    'tests/review/stage.spec.ts',
    'lib/site.test.ts',
    undefined,
    undefined,
    undefined,
  ])
})

test("a module Vite names by the real path of a checkout reached through a link is judged as on a plain checkout, by its path from the project's folder", () => {
  // Arrange
  // The scan names its files from the folder as given, a link; Vite names a module from the folder's real path
  const folders = {
    given: '/home/author/design-world',
    real: '/disk/design-world',
  }
  const sources = [
    '/home/author/design-world/tests',
    '/home/author/design-world/**/*.test.{ts,tsx}',
    '/home/author/design-world/specimens/drawer/Push.tsx',
  ]
  const ids = [
    '/disk/design-world/specimens/drawer/Push.tsx?astro&type=script&index=0&lang.ts',
    '/disk/design-world/tests/review/stage.spec.ts',
    '/disk/design-world/lib/site.test.ts',
    '/home/author/design-world/specimens/drawer/Push.tsx',
    '/disk/design-world/specimens/drawer/Overlay.tsx',
    '/disk/elsewhere/specimens/drawer/Push.tsx',
  ]

  // Act
  const leftOut = ids.map((id) => leftOutFileOf(id, sources, folders))

  // Assert
  expect(leftOut).toEqual([
    'specimens/drawer/Push.tsx',
    'tests/review/stage.spec.ts',
    'lib/site.test.ts',
    'specimens/drawer/Push.tsx',
    undefined,
    undefined,
  ])
})

test("a module of Windows is judged by its path from the project's folder, whether its id is written with Vite's slashes or with Node's backslashes", () => {
  // Arrange
  // The paths a build leaves out and the project's folders, in Vite's form, as the judge holds them on Windows
  const sources = [
    'C:/project/specimens/drawer/Push.tsx',
    'C:/project/**/*.test.{ts,tsx}',
  ]
  const folders = { given: 'C:/project', real: 'D:/disk/project' }
  const ids = [
    'C:/project/specimens/drawer/Push.tsx?v=1',
    'C:\\project\\specimens\\drawer\\Push.tsx',
    'D:\\disk\\project\\specimens\\drawer\\Push.tsx?astro&type=script&index=0&lang.ts',
    'D:\\disk\\project\\lib\\site.test.ts',
    'C:\\project\\specimens\\drawer\\Overlay.tsx',
  ]

  // Act
  const leftOut = ids.map((id) => leftOutFileOf(id, sources, folders, 'win32'))

  // Assert
  expect(leftOut).toEqual([
    'specimens/drawer/Push.tsx',
    'specimens/drawer/Push.tsx',
    'specimens/drawer/Push.tsx',
    'lib/site.test.ts',
    undefined,
  ])
})

test('the real path of the project is spelled as Vite names a module: as the disk spells it, and on Windows with the drive letter it was given in', () => {
  // Arrange
  const paths = [
    ['/users/author/project', '/Users/author/Project', 'darwin'],
    ['c:\\work\\project', 'C:\\Work\\Project', 'win32'],
    ['C:\\work\\project', 'C:\\Work\\Project', 'win32'],
    ['c:\\work\\link', 'D:\\disk\\project', 'win32'],
    ['c:\\work\\project', 'C:\\Work\\Project', 'linux'],
  ] as const

  // Act
  const spelled = paths.map(([given, disk, platform]) =>
    realPathAsVite(given, disk, platform),
  )

  // Assert
  expect(spelled).toEqual([
    '/Users/author/Project',
    'c:\\Work\\Project',
    'C:\\Work\\Project',
    'D:\\disk\\project',
    'C:\\Work\\Project',
  ])
})

test('the judge stops a build that runs a file the scan left out of its styles: an import in an expression of an Astro template, which the scan does not read', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/SpecimenDocument.astro':
      "---\nimport 'blume:examples-theme'\n---\n\n<slot />\n<p class={(await import('./label-classes.ts')).LABEL}>Caption</p>\n",
    'specimens/label-classes.ts': "export const LABEL = 'text-sm'\n",
  })
  const judge = scanJudge({
    projectRoot,
    shownVariantIds: ['modal--confirm'],
    sources: sourcesLeftOutOfStyles(projectRoot, ['modal--confirm']),
  })

  // Act
  const failure = stoppedBy(() => {
    judge.moduleLoaded(join(projectRoot, 'specimens/label-classes.ts'))
  })

  // Assert
  expect(failure).toBe(
    "specimens/label-classes.ts is left out of this build's styles, yet the build runs it: it is imported in a way specimens/specimen-styles.ts does not follow, and a class only it names would get no style rule. Write the import plainly (a relative path written out, in an import of the code), or teach specimens/specimen-styles.ts to read it.",
  )
})

test('the files the scan kept that a build never loaded are named in order, and none once the build loaded each', () => {
  // Arrange
  const kept = [
    '/project/specimens/notes.ts',
    '/project/specimens/drawer/Overlay.tsx',
    '/project/lib/catalog.ts',
  ]
  const loads = [
    new Set(['/project/specimens/drawer/Overlay.tsx']),
    new Set(kept),
  ]

  const folders = { given: '/project', real: '/project' }

  // Act
  const neverLoaded = loads.map((loaded) =>
    keptFilesNeverLoaded(kept, loaded, folders),
  )

  // Assert
  expect(neverLoaded).toEqual([['lib/catalog.ts', 'specimens/notes.ts'], []])
})

test('the files the scan kept that a build never loaded are named as on a plain checkout when the checkout is reached through a link and Vite names its modules by their real paths', () => {
  // Arrange
  // The scan names its files from the folder as given, a link; Vite names a module from the folder's real path
  const folders = {
    given: '/home/author/design-world',
    real: '/disk/design-world',
  }
  const kept = [
    '/home/author/design-world/specimens/notes.ts',
    '/home/author/design-world/specimens/drawer/Overlay.tsx',
    '/home/author/design-world/lib/catalog.ts',
  ]
  const loaded = new Set([
    '/disk/design-world/specimens/drawer/Overlay.tsx',
    '/disk/design-world/lib/catalog.ts',
  ])

  // Act
  const neverLoaded = keptFilesNeverLoaded(kept, loaded, folders)

  // Assert
  expect(neverLoaded).toEqual(['specimens/notes.ts'])
})

test('the judge stops a build at a file the scan kept that the build never ran: an import in a script element inside an HTML comment, which the scan reads and Astro leaves out', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/SpecimenDocument.astro':
      "---\nimport 'blume:examples-theme'\n---\n\n<!-- <script>import './notes.ts'</script> -->\n<slot />\n",
    'specimens/notes.ts': "export const NOTES = 'Notes'\n",
  })
  const judge = scanJudge({
    projectRoot,
    shownVariantIds: ['modal--confirm'],
    sources: sourcesLeftOutOfStyles(projectRoot, ['modal--confirm']),
  })
  // What Vite loads: every file the build runs, and nothing of the comment
  const loadedByVite = [
    'pages/_specimens/[id].astro',
    'lib/catalog.ts',
    'lib/specimen-files.ts',
    'specimens/SpecimenDocument.astro',
    'specimens/SpecimenHost.tsx',
    'specimens/frame-bridge.ts',
    'specimens/specimen-pages.ts',
    'specimens/modal/Confirmation.tsx',
    'specimens/shared/AppScreen.tsx',
  ]
  // The plugin's transform hands the judge each module as Vite loads it
  for (const file of loadedByVite) {
    judge.moduleLoaded(join(projectRoot, file))
  }

  // Act
  const failure = stoppedBy(judge.buildDone)

  // Assert
  expect(failure).toBe(
    "The scan kept in this build's styles what the build runs nothing of: specimens/notes.ts. specimens/specimen-styles.ts read an import of each that the build does not run (one in an HTML comment, or in markup Astro leaves out), so a class only such a file names would get a style rule this build does not need. Take the import out, or teach specimens/specimen-styles.ts to tell it apart.",
  )
})

test('the judge holds a checkout given in another letter case than its folder has on the disk to what Vite loads, as a plain one: Vite names each module as the disk spells it', () => {
  // Arrange
  const projectRoot = writeProject(PROJECT_FILES)
  const givenOtherwise = join(dirname(projectRoot), 'PROJECT')
  // A disk that folds letter case (macOS) reaches the folder by the other spelling; on another, a link leads there
  if (!existsSync(givenOtherwise)) {
    symlinkSync('project', givenOtherwise)
  }
  const judge = scanJudge({
    projectRoot: givenOtherwise,
    shownVariantIds: ['modal--confirm'],
    sources: sourcesLeftOutOfStyles(givenOtherwise, ['modal--confirm']),
  })
  // Vite names a module by its real path as the disk spells it
  const asVite = (file: string): string =>
    realpathSync.native(join(givenOtherwise, file))
  const loadedByVite = [
    'pages/_specimens/[id].astro',
    'lib/catalog.ts',
    'lib/specimen-files.ts',
    'specimens/SpecimenDocument.astro',
    'specimens/SpecimenHost.tsx',
    'specimens/frame-bridge.ts',
    'specimens/specimen-pages.ts',
    'specimens/modal/Confirmation.tsx',
    'specimens/shared/AppScreen.tsx',
  ]
  // The plugin's transform hands the judge each module as Vite loads it
  for (const file of loadedByVite) {
    judge.moduleLoaded(asVite(file))
  }

  // Act
  const outcomes = [
    stoppedBy(judge.buildDone),
    stoppedBy(() => {
      judge.moduleLoaded(asVite('specimens/drawer/Push.tsx'))
    }),
  ]

  // Assert
  expect(outcomes).toEqual([
    'no failure',
    "specimens/drawer/Push.tsx is left out of this build's styles, yet the build runs it: it is imported in a way specimens/specimen-styles.ts does not follow, and a class only it names would get no style rule. Write the import plainly (a relative path written out, in an import of the code), or teach specimens/specimen-styles.ts to read it.",
  ])
})

test('a file outside specimens/ that only the specimens a build leaves out import is named when the build never loaded it, and not when the build loaded it, runs it by the scan or keeps it in specimens/', () => {
  // Arrange
  const fromLeftOut = [
    '/project/specimens/drawer/Push.tsx',
    '/project/specimens/shared/class-names.ts',
    '/project/lib/drawer-classes.ts',
    '/project/lib/site.ts',
    '/project/lib/catalog.ts',
  ]

  // Act
  const named = filesOnlyLeftOutSpecimensLoad({
    kept: ['/project/lib/catalog.ts'],
    fromLeftOut,
    loaded: ['/project/lib/site.ts'],
    folders: { given: '/project', real: '/project' },
  })

  // Assert
  expect(named).toEqual(['lib/drawer-classes.ts'])
})

test('a file outside specimens/ that only the specimens a build leaves out import is named as on a plain checkout when the checkout is reached through a link and Vite names its modules by their real paths', () => {
  // Arrange
  // The scan names its files from the folder as given, a link; Vite names a module from the folder's real path
  const folders = {
    given: '/home/author/design-world',
    real: '/disk/design-world',
  }
  const fromLeftOut = [
    '/home/author/design-world/specimens/drawer/Push.tsx',
    '/home/author/design-world/lib/drawer-classes.ts',
    '/home/author/design-world/lib/site.ts',
    '/home/author/design-world/lib/catalog.ts',
  ]

  // Act
  const named = filesOnlyLeftOutSpecimensLoad({
    kept: ['/home/author/design-world/lib/catalog.ts'],
    fromLeftOut,
    loaded: ['/disk/design-world/lib/site.ts'],
    folders,
  })

  // Assert
  expect(named).toEqual(['lib/drawer-classes.ts'])
})

test('the judge stops a build that shows no variant at a file outside specimens/ that only a specimen it leaves out imports, and lets the build pass once the site loads the file too', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'lib/drawer-classes.ts': "export const PUSH_PADDING_CLASS = 'p-[137px]'\n",
    'specimens/drawer/Push.tsx':
      "import { PanelDetails } from './PanelParts.tsx'\nimport { PUSH_PADDING_CLASS } from '../../lib/drawer-classes.ts'\n",
  })
  const sources = sourcesLeftOutOfStyles(projectRoot, [])
  const homeAlone = scanJudge({ projectRoot, shownVariantIds: [], sources })
  const withSiteModule = scanJudge({
    projectRoot,
    shownVariantIds: [],
    sources,
  })
  // Every build's own pages load the catalog and the list of the specimens' files it reads, which the specimen
  // route imports too
  for (const judge of [homeAlone, withSiteModule]) {
    judge.moduleLoaded(join(projectRoot, 'lib/catalog.ts'))
    judge.moduleLoaded(join(projectRoot, 'lib/specimen-files.ts'))
  }
  // In the second build a module of the site loads the file too
  withSiteModule.moduleLoaded(join(projectRoot, 'lib/drawer-classes.ts'))

  // Act
  const failures = [homeAlone, withSiteModule].map((judge) =>
    stoppedBy(judge.buildDone),
  )

  // Assert
  expect(failures).toEqual([
    'Only what this build leaves out imports lib/drawer-classes.ts (the specimens of the variants it does not show, and in a build that shows none the specimen route and the host), and the build runs nothing of it, yet Tailwind reads it for classes in every build. Move each such file under specimens/, where a build that runs none of it leaves it out of its styles.',
    'no failure',
  ])
})

test('the judge stops a build that shows no variant at a file outside specimens/ that only the specimen host imports, since such a build has no specimen route, and lets it pass once the site loads the file too or a build shows a variant, which runs the host', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'lib/specimen-waiting.ts':
      "export const SPECIMEN_WAITING_CLASS = 'p-[173px]'\n",
    'specimens/SpecimenHost.tsx': [
      "import { SPECIMENS } from 'virtual:design-world/specimen-registry'",
      "import { connect } from './frame-bridge.ts'",
      "import { SPECIMEN_WAITING_CLASS } from '../lib/specimen-waiting.ts'",
      '',
    ].join('\n'),
  })
  const homeAlone = scanJudge({
    projectRoot,
    shownVariantIds: [],
    sources: sourcesLeftOutOfStyles(projectRoot, []),
  })
  const withSiteModule = scanJudge({
    projectRoot,
    shownVariantIds: [],
    sources: sourcesLeftOutOfStyles(projectRoot, []),
  })
  const withVariant = scanJudge({
    projectRoot,
    shownVariantIds: ['modal--confirm'],
    sources: sourcesLeftOutOfStyles(projectRoot, ['modal--confirm']),
  })
  // Every build's own pages load the catalog and the list of the specimens' files it reads, which the specimen
  // route imports too
  for (const judge of [homeAlone, withSiteModule]) {
    judge.moduleLoaded(join(projectRoot, 'lib/catalog.ts'))
    judge.moduleLoaded(join(projectRoot, 'lib/specimen-files.ts'))
  }
  // In the second build a module of the site loads the file too
  withSiteModule.moduleLoaded(join(projectRoot, 'lib/specimen-waiting.ts'))
  // The third build mounts the specimen route, and Vite loads it with all it imports
  const loadedWithVariant = [
    'pages/_specimens/[id].astro',
    'lib/catalog.ts',
    'lib/specimen-waiting.ts',
    'lib/specimen-files.ts',
    'specimens/SpecimenDocument.astro',
    'specimens/SpecimenHost.tsx',
    'specimens/frame-bridge.ts',
    'specimens/specimen-pages.ts',
    'specimens/modal/Confirmation.tsx',
    'specimens/shared/AppScreen.tsx',
  ]
  // Vite reports each module of the third build to the judge as it loads it
  for (const file of loadedWithVariant) {
    withVariant.moduleLoaded(join(projectRoot, file))
  }

  // Act
  const failures = [homeAlone, withSiteModule, withVariant].map((judge) =>
    stoppedBy(judge.buildDone),
  )

  // Assert
  expect(failures).toEqual([
    'Only what this build leaves out imports lib/specimen-waiting.ts (the specimens of the variants it does not show, and in a build that shows none the specimen route and the host), and the build runs nothing of it, yet Tailwind reads it for classes in every build. Move each such file under specimens/, where a build that runs none of it leaves it out of its styles.',
    'no failure',
    'no failure',
  ])
})

test('the judge lets a build pass when only a specimen it leaves out imports a picture under variants/ or a style sheet outside specimens/, which Tailwind never reads for classes, and stops it at a module beside them', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'variants/drawer/drawer--push.png': 'PNG\n',
    'lib/drawer-panel.css': '.panel {\n  color: white;\n}\n',
    'lib/drawer-classes.ts': "export const PUSH_PADDING_CLASS = 'p-[137px]'\n",
    'specimens/drawer/Push.tsx': [
      "import { PanelDetails } from './PanelParts.tsx'",
      "import pushStill from '../../variants/drawer/drawer--push.png'",
      "import '../../lib/drawer-panel.css'",
      "import { PUSH_PADDING_CLASS } from '../../lib/drawer-classes.ts'",
      '',
    ].join('\n'),
  })
  const judge = scanJudge({
    projectRoot,
    shownVariantIds: [],
    sources: sourcesLeftOutOfStyles(projectRoot, []),
  })
  // Every build's own pages load the catalog and the list of the specimens' files it reads, which the specimen
  // route imports too
  judge.moduleLoaded(join(projectRoot, 'lib/catalog.ts'))
  judge.moduleLoaded(join(projectRoot, 'lib/specimen-files.ts'))

  // Act
  const failure = stoppedBy(judge.buildDone)

  // Assert
  expect(failure).toBe(
    'Only what this build leaves out imports lib/drawer-classes.ts (the specimens of the variants it does not show, and in a build that shows none the specimen route and the host), and the build runs nothing of it, yet Tailwind reads it for classes in every build. Move each such file under specimens/, where a build that runs none of it leaves it out of its styles.',
  )
})

/** What the guard of shared class lists reads of one module a variant's build runs. */
interface ModuleNames {
  /** The module's path, as the system writes it. */
  readonly file: string
  /** What it imports, each file with the names it takes by name, as the build's walk reads it ({@link modulesInUse}). */
  readonly imports: readonly ModuleImport[]
  /** The constants of a string it exports, the form a list of classes the specimens share takes. */
  readonly exportedStrings: readonly string[]
  /** What it does that the guard reads no list through, in the guard's words ({@link refusalsOf}). */
  readonly refusals: readonly string[]
}

/** What the guard of shared class lists compares for one variant shown alone. */
interface ClassListReading {
  readonly variantId: string
  /** The project's folder, as the system writes it. */
  readonly projectRoot: string
  /** Every module the variant's build runs ({@link modulesInUse}), wherever it is and whatever its extension. */
  readonly modules: readonly ModuleNames[]
  /** The system that wrote the paths, which the Windows test sets. */
  readonly platform: NodeJS.Platform
}

/** A script, by the extensions the build's walk reads as code: a file that may export a list of classes. */
const SCRIPT_FILE = /\.[cm]?[jt]sx?$/u

/** The target of a CommonJS export: `exports`, `module.exports`, or a property of either. */
const COMMONJS_EXPORTS = /^(?:module\.)?exports\b/u

/** A file of specimens/ that holds lists of classes alone, by its name: `class-names.ts`, or a name ending in `-class-names.ts`. */
const CLASS_LIST_FILE = /[\\/-]class-names\.ts$/u

/**
 * Gives the value an expression holds when the code runs, looking through what does not change it: parentheses, a type
 * assertion (`as const`, `as T`, `<T>`), `satisfies` and a non-null mark, however deep.
 *
 * @param expression - The expression.
 * @returns The expression inside them all.
 */
function valueOf(expression: ts.Expression): ts.Expression {
  // A wrapper that leaves the value as it is is looked through
  return ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isTypeAssertionExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isNonNullExpression(expression)
    ? valueOf(expression.expression)
    : expression
}

/**
 * Tells whether a statement is exported (`export const …`).
 *
 * @param statement - A variable statement.
 * @returns Whether it carries `export`.
 */
function isExported(statement: ts.VariableStatement): boolean {
  return (
    statement.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    ) === true
  )
}

/**
 * Lists the constants of a string that a script exports, the form a list of classes the specimens share takes, read
 * whatever TypeScript wraps the string in ({@link valueOf}).
 *
 * @param source - The script, read by TypeScript's parser.
 * @returns Their names.
 */
function exportedStringsOf(source: ts.SourceFile): string[] {
  return source.statements.flatMap((statement) =>
    ts.isVariableStatement(statement) && isExported(statement)
      ? statement.declarationList.declarations.flatMap((declaration) =>
          ts.isIdentifier(declaration.name) &&
          declaration.initializer !== undefined &&
          ts.isStringLiteralLike(valueOf(declaration.initializer))
            ? [declaration.name.text]
            : [],
        )
      : [],
  )
}

/**
 * Tells whether a statement of a class-list file is a list of classes as one is written: `export const NAME =
 * '<classes>'`, one constant of one string literal, read through what does not change its value ({@link valueOf}).
 *
 * @param statement - A statement of the file.
 * @returns Whether it is such a list.
 */
function isClassList(statement: ts.Statement): boolean {
  // Only an exported constant can be a list
  if (
    !ts.isVariableStatement(statement) ||
    !isExported(statement) ||
    (statement.declarationList.flags & ts.NodeFlags.BlockScoped) !==
      ts.NodeFlags.Const
  ) {
    return false
  }
  const [declaration, ...others] = statement.declarationList.declarations
  return (
    others.length === 0 &&
    declaration !== undefined &&
    ts.isIdentifier(declaration.name) &&
    declaration.initializer !== undefined &&
    ts.isStringLiteral(valueOf(declaration.initializer))
  )
}

/**
 * Lists the statements of a class-list file that are no list of classes as one is written ({@link isClassList}), in
 * the guard's words, each named by its text on one line: a template, an object, a list, a function, a re-export, a
 * constant that is not exported. The guard reads a list only in that form, so a file of lists holds nothing else.
 *
 * @param source - The class-list file.
 * @returns The refusals, in the file's order.
 */
function strayStatementsOf(source: ts.SourceFile): string[] {
  return source.statements
    .filter((statement) => !isClassList(statement))
    .map(
      (statement) =>
        `holds ${statement.getText(source).replaceAll(/\s+/gu, ' ')}, which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'`,
    )
}

/**
 * Tells whether an export from another module hands on types alone: a list whose every name is marked `type`
 * (`export { type A, type B } from '…'`), which hands a module that takes a name from it no value, as a declaration
 * marked `type` does.
 *
 * @param statement - An export from another module.
 * @returns Whether it hands on no value.
 */
function exportsTypesAlone(statement: ts.ExportDeclaration): boolean {
  const clause = statement.exportClause
  // Only a list names what it hands on: `export *` and `export * as` hand on every value of the module
  return (
    clause !== undefined &&
    ts.isNamedExports(clause) &&
    clause.elements.every((element) => element.isTypeOnly)
  )
}

/**
 * Tells whether a node of a script, or one inside it, assigns to a CommonJS export (`exports.NAME = …`,
 * `module.exports = …`), through which the guard reads no list.
 *
 * @param node - A node of the script.
 * @param source - The script.
 * @returns Whether such an assignment is there.
 */
function assignsCommonJsExport(node: ts.Node, source: ts.SourceFile): boolean {
  // An assignment to exports or module.exports, or to one of their properties
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    COMMONJS_EXPORTS.test(node.left.getText(source))
  ) {
    return true
  }
  // Any node may hold one deeper down
  return (
    ts.forEachChild(
      node,
      (child) => assignsCommonJsExport(child, source) || undefined,
    ) ?? false
  )
}

/**
 * Lists what a module does that the guard of shared class lists reads no list through, so that the guard refuses it
 * rather than read it wrong: a file of `specimens/` that is CommonJS (a `.cjs` file, or one that assigns to `exports`
 * or `module.exports`), whose lists are no `export const`; any file that re-exports names from another module
 * (`export { … } from`, `export * from`; one of types alone aside, {@link exportsTypesAlone}), since a module that takes
 * a name from it takes none from the file that writes the list; and each statement of a class-list file of
 * `specimens/` ({@link CLASS_LIST_FILE}) that is no list as one is written ({@link strayStatementsOf}).
 *
 * @param file - The module's path.
 * @param source - The module's script, or nothing for a file that is no script (an Astro component).
 * @param isSpecimens - Whether the file is one of `specimens/`.
 * @returns The refusals, in the guard's words.
 */
function refusalsOf(
  file: string,
  source: ts.SourceFile | undefined,
  isSpecimens: boolean,
): string[] {
  const isCommonJs =
    isSpecimens &&
    source !== undefined &&
    (file.endsWith('.cjs') || assignsCommonJsExport(source, source))
  const reExports =
    source?.statements.some(
      (statement) =>
        ts.isExportDeclaration(statement) &&
        statement.moduleSpecifier !== undefined &&
        !statement.isTypeOnly &&
        !exportsTypesAlone(statement),
    ) === true
  const isClassListFile = isSpecimens && CLASS_LIST_FILE.test(file)
  return [
    // A CommonJS file writes its lists where the guard reads none
    ...(isCommonJs
      ? ['is CommonJS: write a list of classes as an export const']
      : []),
    // A re-export hands on names the guard counts for the file that hands them on
    ...(reExports
      ? [
          're-exports from another module: export a list of classes where it is written',
        ]
      : []),
    // A file of lists holds lists alone, each in the one form the guard reads
    ...(isClassListFile && source !== undefined
      ? strayStatementsOf(source)
      : []),
  ]
}

/**
 * Lists the strings a module the variant's build runs exports without the build using them: no module the build runs,
 * wherever it is, imports them by name. Before them, what a module does that the guard reads no list through
 * ({@link refusalsOf}). Each file is named from the project's folder with slashes, as a build writes paths, also where
 * the system writes them with backslashes.
 *
 * @param reading - The modules the variant's build runs.
 * @returns Each refusal and each such string as `<variant>: <file, from the project's folder with slashes> <words>`.
 */
function unusedClassLists(reading: ClassListReading): string[] {
  const used = new Set(
    reading.modules.flatMap(({ imports }) =>
      imports.flatMap(({ file, names }) =>
        names.map((name) => `${file} ${name}`),
      ),
    ),
  )
  return reading.modules.flatMap(({ file, exportedStrings, refusals }) =>
    [
      ...refusals,
      ...exportedStrings.filter((name) => !used.has(`${file} ${name}`)),
    ].map(
      (name) =>
        `${reading.variantId}: ${posix.relative(toVitePath(reading.projectRoot, reading.platform), toVitePath(file, reading.platform))} ${name}`,
    ),
  )
}

/**
 * Lists, for each variant, the strings a file of `specimens/` its build runs exports without the build using them
 * ({@link unusedClassLists}), read from a project on the disk through the build's own walk ({@link modulesInUse}), and
 * what the guard reads no list through. A list of classes there would put its rules into a build whose specimen asks
 * for none of them.
 *
 * @param projectRoot - The absolute path of the project.
 * @param variantIds - The variants, each shown alone.
 * @returns Each refusal and each such string as `<variant>: <file> <words>`.
 */
function classListsUnused(
  projectRoot: string,
  variantIds: readonly string[],
): string[] {
  const specimensFolder = `${join(projectRoot, 'specimens')}${sep}`
  return variantIds.flatMap((variantId) =>
    unusedClassLists({
      variantId,
      projectRoot,
      modules: [...modulesInUse(projectRoot, [variantId])].map(
        ([file, imports]) => {
          const isSpecimens = file.startsWith(specimensFolder)
          // Only a script exports a list, and an Astro component is read for none
          const source = SCRIPT_FILE.test(file)
            ? ts.createSourceFile(
                file,
                readFileSync(file, 'utf8'),
                ts.ScriptTarget.Latest,
              )
            : undefined
          return {
            file,
            imports,
            // Only a file of specimens/ is in question: every other file is in the styles of every build
            exportedStrings:
              isSpecimens && source !== undefined
                ? exportedStringsOf(source)
                : [],
            refusals: refusalsOf(file, source, isSpecimens),
          }
        },
      ),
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

test('the guard of shared class lists takes a list for used when a helper of the specimen route under pages/ imports it, as the build runs that helper', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'pages/_specimens/[id].astro': (
      PROJECT_FILES['pages/_specimens/[id].astro'] ?? ''
    ).replace(
      '---\n\n',
      "import { waitingWords } from './waiting-words.ts'\n---\n\n",
    ),
    'pages/_specimens/waiting-words.ts':
      "import { SPECIMEN_WAITING_WORDS } from '../../specimens/SpecimenHost.tsx'\n\nexport const waitingWords = () => SPECIMEN_WAITING_WORDS\n",
    'specimens/SpecimenHost.tsx':
      "import { connect } from './frame-bridge.ts'\n\nexport const SPECIMEN_WAITING_WORDS = 'The specimen is on its way.'\n",
  })

  // Act
  const unused = classListsUnused(projectRoot, ['drawer--overlay'])

  // Assert
  expect(unused).toEqual([])
})

test('the guard of shared class lists takes a list for used when a .jsx or an .mjs module the build runs imports it', () => {
  // Arrange
  const helpers: readonly Readonly<Record<string, string>>[] = [
    {
      'specimens/drawer/Overlay.tsx':
        "import { Caption } from './Caption.jsx'\n",
      'specimens/drawer/Caption.jsx':
        "import { QUIET_CLASS } from '../shared/class-names.ts'\n\nexport const Caption = () => <p className={QUIET_CLASS}>Caption</p>\n",
    },
    {
      'specimens/drawer/Overlay.tsx':
        "import { captionClass } from './caption.mjs'\n",
      'specimens/drawer/caption.mjs':
        "import { QUIET_CLASS } from '../shared/class-names.ts'\n\nexport const captionClass = () => QUIET_CLASS\n",
    },
  ]
  const projects = helpers.map((files) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/shared/class-names.ts':
        "export const QUIET_CLASS = 'rounded-md border'\n",
      ...files,
    }),
  )

  // Act
  const unused = projects.map((projectRoot) =>
    classListsUnused(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(unused).toEqual([[], []])
})

test('the guard of shared class lists names a list in a .js file that a variant whose build runs the file never uses', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/shared/class-names.js':
      "export const QUIET_CLASS = 'rounded-md border'\nexport const STRONG_CLASS = 'bg-neutral-100 text-neutral-950'\n",
    'specimens/drawer/Overlay.tsx':
      "import { QUIET_CLASS } from '../shared/class-names.js'\n",
  })

  // Act
  const unused = classListsUnused(projectRoot, ['drawer--overlay'])

  // Assert
  expect(unused).toEqual([
    'drawer--overlay: specimens/shared/class-names.js STRONG_CLASS',
  ])
})

test("the guard of shared class lists names a file of Windows from the project's folder with slashes, as a build writes paths", () => {
  // Arrange
  // On Windows the disk names the modules with backslashes
  const classNames = 'C:\\project\\specimens\\shared\\class-names.ts'
  const modules = [
    {
      file: classNames,
      imports: [],
      exportedStrings: ['QUIET_CLASS', 'STRONG_CLASS'],
      refusals: [],
    },
    {
      file: 'C:\\project\\specimens\\drawer\\Overlay.tsx',
      imports: [{ file: classNames, names: ['QUIET_CLASS'] }],
      exportedStrings: [],
      refusals: [],
    },
  ]

  // Act
  const unused = unusedClassLists({
    variantId: 'drawer--overlay',
    projectRoot: 'C:\\project',
    modules,
    platform: 'win32',
  })

  // Assert
  expect(unused).toEqual([
    'drawer--overlay: specimens/shared/class-names.ts STRONG_CLASS',
  ])
})

test('the guard of shared class lists names a CommonJS file of specimens/ that a build runs, whose lists it cannot read: a list of classes is written as an export const', () => {
  // Arrange
  const commonJsFiles: readonly Readonly<Record<string, string>>[] = [
    {
      'specimens/shared/class-names.cjs':
        "module.exports = { QUIET_CLASS: 'rounded-md border' }\n",
      'specimens/drawer/Overlay.tsx':
        "import names from '../shared/class-names.cjs'\n",
    },
    {
      'specimens/shared/class-names.js':
        "exports.QUIET_CLASS = 'rounded-md border'\n",
      'specimens/drawer/Overlay.tsx':
        "import { QUIET_CLASS } from '../shared/class-names.js'\n",
    },
  ]
  const projects = commonJsFiles.map((files) =>
    writeProject({ ...PROJECT_FILES, ...files }),
  )

  // Act
  const unused = projects.map((projectRoot) =>
    classListsUnused(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(unused).toEqual([
    [
      'drawer--overlay: specimens/shared/class-names.cjs is CommonJS: write a list of classes as an export const',
    ],
    [
      'drawer--overlay: specimens/shared/class-names.js is CommonJS: write a list of classes as an export const',
    ],
  ])
})

test('the guard of shared class lists names a file a build runs that re-exports from another module, by name or all at once: a list of classes is exported where it is written', () => {
  // Arrange
  const reExports = [
    "export { QUIET_CLASS } from '../shared/class-names.ts'\n",
    "export * from '../shared/class-names.ts'\n",
  ]
  const projects = reExports.map((reExport) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/shared/class-names.ts':
        "export const QUIET_CLASS = 'rounded-md border'\n",
      'specimens/drawer/class-names.ts': reExport,
      'specimens/drawer/Overlay.tsx':
        "import { QUIET_CLASS } from './class-names.ts'\n",
    }),
  )

  // Act
  const unused = projects.map((projectRoot) =>
    classListsUnused(projectRoot, ['drawer--overlay']),
  )

  // Assert
  // Overlay takes the list from the file that re-exports it, so the file that writes it seems unused as well; and the
  // file that re-exports is a file of class lists, which holds lists alone
  expect(unused).toEqual([
    [
      'drawer--overlay: specimens/drawer/class-names.ts re-exports from another module: export a list of classes where it is written',
      "drawer--overlay: specimens/drawer/class-names.ts holds export { QUIET_CLASS } from '../shared/class-names.ts', which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
      'drawer--overlay: specimens/shared/class-names.ts QUIET_CLASS',
    ],
    [
      'drawer--overlay: specimens/drawer/class-names.ts re-exports from another module: export a list of classes where it is written',
      "drawer--overlay: specimens/drawer/class-names.ts holds export * from '../shared/class-names.ts', which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
      'drawer--overlay: specimens/shared/class-names.ts QUIET_CLASS',
    ],
  ])
})

test('the guard of shared class lists names a list used by Push alone whatever TypeScript wraps its string in (as const, as, satisfies, parentheses), as a build keeps its class for Overlay too', () => {
  // Arrange
  const projectRoot = writeProject({
    ...PROJECT_FILES,
    'specimens/shared/class-names.ts': [
      "export const QUIET_CLASS = 'rounded-md border'",
      "export const PUSH_PADDING = 'p-[173px]' as const",
      "export const PUSH_MARGIN = 'm-[173px]' as string",
      "export const PUSH_GAP = 'gap-[173px]' satisfies string",
      "export const PUSH_WIDTH = ('w-[173px]')",
      '',
    ].join('\n'),
    'specimens/drawer/Overlay.tsx':
      "import { QUIET_CLASS } from '../shared/class-names.ts'\n",
    'specimens/drawer/Push.tsx':
      "import { PUSH_GAP, PUSH_MARGIN, PUSH_PADDING, PUSH_WIDTH, QUIET_CLASS } from '../shared/class-names.ts'\n",
  })

  // Act
  const unused = classListsUnused(projectRoot, [
    'drawer--overlay',
    'drawer--push',
  ])

  // Assert
  expect(unused).toEqual([
    'drawer--overlay: specimens/shared/class-names.ts PUSH_PADDING',
    'drawer--overlay: specimens/shared/class-names.ts PUSH_MARGIN',
    'drawer--overlay: specimens/shared/class-names.ts PUSH_GAP',
    'drawer--overlay: specimens/shared/class-names.ts PUSH_WIDTH',
  ])
})

test('the guard of shared class lists names each statement of a class-list file that is no export const of one string (an object of classes, a list, a template, a function, a constant not exported), and says how a list is written', () => {
  // Arrange
  const statements = [
    "export const PANEL_CLASSES = { quiet: 'rounded-md border' }",
    "export const ROW_CLASSES = ['rounded-md', 'border']",
    'export const LABEL_CLASS = `${QUIET_CLASS} text-sm`',
    "export function rowClass(): string {\n  return 'rounded-md border'\n}",
    "const BORDER_CLASS = 'border'",
  ]
  const projects = statements.map((statement) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/drawer/class-names.ts': `export const QUIET_CLASS = 'rounded-md'\n${statement}\n`,
      'specimens/drawer/Overlay.tsx':
        "import { QUIET_CLASS } from './class-names.ts'\n",
    }),
  )
  const withSuffix = writeProject({
    ...PROJECT_FILES,
    'specimens/shared/panel-class-names.ts': `export const QUIET_CLASS = 'rounded-md'\n${statements[0] ?? ''}\n`,
    'specimens/drawer/Overlay.tsx':
      "import { QUIET_CLASS } from '../shared/panel-class-names.ts'\n",
  })

  // Act
  const unused = [...projects, withSuffix].map((projectRoot) =>
    classListsUnused(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(unused).toEqual([
    [
      "drawer--overlay: specimens/drawer/class-names.ts holds export const PANEL_CLASSES = { quiet: 'rounded-md border' }, which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
    ],
    [
      "drawer--overlay: specimens/drawer/class-names.ts holds export const ROW_CLASSES = ['rounded-md', 'border'], which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
    ],
    [
      "drawer--overlay: specimens/drawer/class-names.ts holds export const LABEL_CLASS = `${QUIET_CLASS} text-sm`, which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
    ],
    [
      "drawer--overlay: specimens/drawer/class-names.ts holds export function rowClass(): string { return 'rounded-md border' }, which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
    ],
    [
      "drawer--overlay: specimens/drawer/class-names.ts holds const BORDER_CLASS = 'border', which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
    ],
    [
      "drawer--overlay: specimens/shared/panel-class-names.ts holds export const PANEL_CLASSES = { quiet: 'rounded-md border' }, which is no list of classes: a file of class lists holds lists alone, each written as export const NAME = '<classes>'",
    ],
  ])
})

test('the guard of shared class lists takes an export from another module whose every name is marked type for no re-export, as it takes a declaration marked type, and still names a list that hands on a value beside its types', () => {
  // Arrange
  const reExports = [
    "export { type SampleFile } from '../shared/sample-files.ts'\n",
    "export { type SampleFile, OPEN_FILE } from '../shared/sample-files.ts'\n",
  ]
  const projects = reExports.map((reExport) =>
    writeProject({
      ...PROJECT_FILES,
      'specimens/shared/sample-files.ts':
        "export interface SampleFile {\n  readonly name: string\n}\n\nexport const OPEN_FILE: SampleFile = { name: 'Notes' }\n",
      'specimens/drawer/Overlay.tsx': `import { AppScreen } from '../shared/AppScreen.tsx'\n${reExport}`,
    }),
  )

  // Act
  const unused = projects.map((projectRoot) =>
    classListsUnused(projectRoot, ['drawer--overlay']),
  )

  // Assert
  expect(unused).toEqual([
    [],
    [
      'drawer--overlay: specimens/drawer/Overlay.tsx re-exports from another module: export a list of classes where it is written',
    ],
  ])
})
