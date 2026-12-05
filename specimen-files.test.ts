import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path/posix'

import { Window } from 'happy-dom'
import ts from 'typescript'
import { expect, test } from 'vitest'

import {
  loadCatalog,
  specimenFile,
  specimenFileOfPiece,
  stillFile,
} from './lib/catalog.ts'

/** A recording that stands beside a variant's file: its still, its still for a phone's stage, its accessibility tree. */
const RECORDING_NAME = /\.(?:narrow\.png|png|aria\.yml)$/u

test('has the file every variant names as its specimen under specimens/, so that no specimen page loads nothing', () => {
  // Arrange
  const catalog = loadCatalog()

  // Act
  const variantsWithoutSpecimenFile = catalog.variants
    .filter((variant) => !existsSync(specimenFile(variant)))
    .map((variant) => variant.id)

  // Assert
  expect(catalog.variants.length).toBeGreaterThan(0)
  expect(variantsWithoutSpecimenFile).toEqual([])
})

test("has the still of a phone's stage beside every variant file, a mobile variant's too, so that the stage never draws a still of another width than the specimen that replaces it", () => {
  // Arrange
  const catalog = loadCatalog()

  // Act
  const variantsWithoutNarrowStill = catalog.variants
    .filter((variant) => !existsSync(stillFile(variant, 'narrow')))
    .map((variant) => variant.id)

  // Assert
  expect(catalog.variants.length).toBeGreaterThan(0)
  expect(variantsWithoutNarrowStill).toEqual([])
})

test('has a variant file for every committed still and accessibility tree, so that no recording outlives its variant', () => {
  // Arrange
  const catalog = loadCatalog()
  const variantIds = new Set(catalog.variants.map((variant) => variant.id))
  const entryFolders = readdirSync('variants', { withFileTypes: true })
    .filter((directory) => directory.isDirectory())
    .map((directory) => directory.name)

  // Act
  const recordingsOfNoVariant = entryFolders.flatMap((folder) =>
    readdirSync(`variants/${folder}`)
      .filter((name) => RECORDING_NAME.test(name))
      .filter((name) => !variantIds.has(name.replace(RECORDING_NAME, '')))
      .map((name) => `variants/${folder}/${name}`),
  )

  // Assert
  expect(recordingsOfNoVariant).toEqual([])
})

/** A test beside a specimen's code: it is no part of a specimen, and no variant loads it. */
const TEST_FILE = /\.test\.tsx?$/u

/** A file of code, which can import another; a fragment of markup (`.html`) imports nothing. */
const CODE_FILE = /\.tsx?$/u

/** The query Vite reads after a module's path (`?raw`), which is no part of the file's name. */
const IMPORT_QUERY = /\?.*$/u

/**
 * Reads a file of the project, or nothing where it is not there.
 *
 * @param path - The path from the project root.
 * @returns The file's text, or `undefined`.
 */
function readIfThere(path: string): string | undefined {
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined
}

/**
 * Lists every file under `specimens/<folder>/` that a specimen is made of: not the tests beside the code, and not the
 * files at the top of `specimens/`, which are the host's.
 *
 * @returns The paths from the project root, sorted.
 */
function specimenFilesOnDisk(): string[] {
  return readdirSync('specimens', { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((folder) =>
      readdirSync(`specimens/${folder.name}`, {
        recursive: true,
        withFileTypes: true,
      })
        .filter((entry) => entry.isFile() && !TEST_FILE.test(entry.name))
        .map((entry) => join(entry.parentPath, entry.name)),
    )
    .sort()
}

/**
 * Finds the files the given ones load, however deep: the files themselves, what they import (an `import`, an
 * `export … from`, an `import()` of a path written out), what those import, and so on. Only a relative path is
 * followed; a package is no file of the specimens.
 *
 * @param roots - The files to start from, as paths from the project root.
 * @param read - Reads a file's text, or gives `undefined` for a file that is not there.
 * @returns The paths of the files found, the roots that exist among them.
 */
function filesLoadedFrom(
  roots: readonly string[],
  read: (path: string) => string | undefined,
): Set<string> {
  const loaded = new Set<string>()
  const waiting = [...roots]
  // The list grows as files are read: each file waits for its turn, once
  for (const file of waiting) {
    const text = read(file)
    // A file met before, or one that is not there, adds nothing
    if (loaded.has(file) || text === undefined) {
      continue
    }
    loaded.add(file)
    // A fragment of markup loads nothing
    if (!CODE_FILE.test(file)) {
      continue
    }
    // Each import the file names, in any of the ways TypeScript reads
    for (const { fileName } of ts.preProcessFile(text, true, true)
      .importedFiles) {
      // A package or a name of Vite's own starts with no dot
      if (fileName.startsWith('.')) {
        waiting.push(join(dirname(file), fileName.replace(IMPORT_QUERY, '')))
      }
    }
  }
  return loaded
}

/**
 * The one window whose parser reads every fragment: a window of its own for each of the specimens' fragments cost more
 * than reading the fragment, so the time of the scan grew by the window's cost with each static specimen.
 */
const PARSING_WINDOW = new Window()

/**
 * Finds what a browser would run in a fragment of markup: a `<script>` element and an event-handler attribute
 * (`onclick`, `onerror`), read from the document the parser makes of it, as a browser does.
 *
 * @param markup - The fragment's text.
 * @returns One line for each, such as `<script>` or `onclick on <button>`; none for markup and styles alone.
 */
function runnableIn(markup: string): string[] {
  // The parser reads the markup as a browser does, and runs none of it
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  return Array.from(document.querySelectorAll('*')).flatMap((element) => [
    // A script element runs its code when the fragment is put on a page
    ...(element.localName === 'script' ? ['<script>'] : []),
    // An attribute that starts with "on" is a handler
    ...element
      .getAttributeNames()
      .filter((name) => name.startsWith('on'))
      .map((name) => `${name} on <${element.localName}>`),
  ])
}

test('has every file under specimens/<folder>/ loaded by some variant or some exhibition piece: named as its specimen, or imported, however deep, by a file that is', () => {
  // Arrange
  const catalog = loadCatalog()
  const onDisk = specimenFilesOnDisk()

  // Act
  const loaded = filesLoadedFrom(
    [
      ...catalog.variants.map(specimenFile),
      ...catalog.exhibitions
        .flatMap((exhibition) => exhibition.pieces)
        .map(specimenFileOfPiece),
    ],
    readIfThere,
  )
  const loadedByNoVariant = onDisk.filter((file) => !loaded.has(file))

  // Assert
  // A scan that found no specimen file would pass on nothing
  expect(onDisk).toContain('specimens/drawer/Overlay.tsx')
  expect(onDisk).toContain('specimens/exhibitions/easing/Curves.tsx')
  expect(loaded.has('specimens/drawer/Overlay.tsx')).toBe(true)
  expect(loaded.has('specimens/exhibitions/easing/Curves.tsx')).toBe(true)
  expect(loadedByNoVariant).toEqual([])
})

test('follows an import, an export from and an import() through every file to find what a variant loads, and leaves out a file no one imports', () => {
  // Arrange
  const files = new Map([
    [
      'specimens/a/One.tsx',
      "import { two } from './two.ts'\nimport { createRoot } from 'react-dom/client'\nexport const three = import('../b/Three.tsx')",
    ],
    ['specimens/a/two.ts', "export { four } from '../shared/four.ts'"],
    ['specimens/b/Three.tsx', 'export const three = 3'],
    ['specimens/shared/four.ts', 'export const four = 4'],
    ['specimens/shared/alone.ts', 'export const alone = 5'],
    ['specimens/c/dot.html', '<span class="dot"></span>'],
  ])

  // Act
  const loaded = filesLoadedFrom(
    ['specimens/a/One.tsx', 'specimens/c/dot.html'],
    (path) => files.get(path),
  )

  // Assert
  expect([...loaded].sort()).toEqual([
    'specimens/a/One.tsx',
    'specimens/a/two.ts',
    'specimens/b/Three.tsx',
    'specimens/c/dot.html',
    'specimens/shared/four.ts',
  ])
})

test('has no .html specimen with a script element or an event-handler attribute, which the browser would run', () => {
  // Arrange
  const onDisk = specimenFilesOnDisk()

  // Act
  const runnable = onDisk
    .filter((file) => file.endsWith('.html'))
    .flatMap((file) =>
      runnableIn(readFileSync(file, 'utf8')).map(
        (found) => `${file}: ${found}`,
      ),
    )

  // Assert
  // A scan that found no specimen file would pass on nothing
  expect(onDisk).toContain('specimens/drawer/Overlay.tsx')
  expect(runnable).toEqual([])
})

test('finds a script element and an event-handler attribute in a fragment, and nothing in markup and styles alone', () => {
  // Arrange
  const plain = '<span class="dot"></span><style>.dot { width: 8px; }</style>'
  const withScript = '<p>Hi</p><script>alert(1)</script>'
  const withHandler = '<button onclick="go()">Go</button>'
  const withUpperCaseHandler = '<IMG SRC="x" ONERROR="alert(1)">'

  // Act
  const found = {
    plain: runnableIn(plain),
    withScript: runnableIn(withScript),
    withHandler: runnableIn(withHandler),
    withUpperCaseHandler: runnableIn(withUpperCaseHandler),
  }

  // Assert
  expect(found).toEqual({
    plain: [],
    withScript: ['<script>'],
    withHandler: ['onclick on <button>'],
    withUpperCaseHandler: ['onerror on <img>'],
  })
})

/** A line height of 0 written as a class (`leading-[0]`) or as a style (`line-height: 0`, never `0.9`). */
const ZERO_LINE_HEIGHT = /leading-\[0\]|line-height:\s*0(?![\d.])/u

test('has no specimen with a line height of 0 but the time field, whose two words stand inside a line, and the activity rings, whose block holds nothing but a drawing: on any other block or flex item it collapses the box to its padding', () => {
  // Arrange
  const onDisk = specimenFilesOnDisk()

  // Act
  const withZeroLineHeight = onDisk.filter((path) =>
    ZERO_LINE_HEIGHT.test(readFileSync(path, 'utf8')),
  )

  // Assert
  // A scan that found no specimen file would pass on nothing
  expect(onDisk).toContain('specimens/drawer/Overlay.tsx')
  expect(withZeroLineHeight).toEqual([
    'specimens/activity-rings/goals.html',
    'specimens/time-field/class-names.ts',
  ])
})
