import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path/posix'
import { Worker } from 'node:worker_threads'

import { Window } from 'happy-dom'
import { afterAll, expect, test } from 'vitest'

import {
  loadCatalog,
  specimenFile,
  specimenFileOfPiece,
  stillFile,
} from '../../../lib/catalog.ts'
import type { Catalog } from '../../../lib/catalog.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 * @throws When the content has a problem, as {@link loadCatalog} does.
 *
 * @example
 * ```ts
 * catalogOnce().variants.length // => 1004
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** The text of each file of the project that a test has read, so that the tests of the file read each file once. */
const textsRead = new Map<string, string>()

/**
 * Reads the text of a file of the project, once.
 *
 * @param path - The path from the project root.
 * @returns The file's text.
 * @throws When the file is not there.
 *
 * @example
 * ```ts
 * textOf('specimens/drawer/Overlay.tsx').startsWith('import') // => true
 * ```
 */
function textOf(path: string): string {
  const known = textsRead.get(path)
  // A file that an earlier test read is not read again
  if (known !== undefined) {
    return known
  }
  const text = readFileSync(path, 'utf8')
  textsRead.set(path, text)
  return text
}

/** A recording that stands beside a variant's file: its still, its still for a phone's stage, its accessibility tree. */
const RECORDING_NAME = /\.(?:narrow\.png|png|aria\.yml)$/u

test('has the file every variant names as its specimen under specimens/, so that no specimen page loads nothing', () => {
  // Arrange
  const catalog = catalogOnce()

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
  const catalog = catalogOnce()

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
  const catalog = catalogOnce()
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
  return existsSync(path) ? textOf(path) : undefined
}

/** The files of the specimens' folders, listed once for the tests of the file. */
let specimenFilesListed: string[] | undefined

/**
 * Lists every file under `specimens/<folder>/` that a specimen is made of: not the tests beside the code, and not the
 * files at the top of `specimens/`, which are the host's.
 *
 * @returns The paths from the project root, sorted; the same list for every call.
 *
 * @example
 * ```ts
 * specimenFilesOnDisk()[0] // => 'specimens/accessibility-annotation/design-layers.html'
 * ```
 */
function specimenFilesOnDisk(): string[] {
  specimenFilesListed ??= listSpecimenFiles()
  return specimenFilesListed
}

/**
 * Walks `specimens/<folder>/` for the files a specimen is made of.
 *
 * @returns The paths from the project root, sorted.
 */
function listSpecimenFiles(): string[] {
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

/** What the import reader answers: the request's number, and the names each text imports or what stopped the reader. */
type ImportAnswer =
  | { readonly id: number; readonly imports: string[][] }
  | { readonly id: number; readonly error: string }

/** A worker thread that reads imports, and why it is gone once it is. */
interface ImportReader {
  readonly thread: Worker
  gone: Error | undefined
}

/**
 * Starts the worker thread that names the imports of each text (`specimen-imports-worker.ts`), where V8's coverage does
 * not run, and notes why it is gone if it fails or exits, so that a request made after that starts one anew and a
 * failure is never an error that nobody listens to.
 *
 * @returns The reader.
 */
function startImportReader(): ImportReader {
  const reader: ImportReader = {
    thread: new Worker(
      new URL('./specimen-imports-worker.ts', import.meta.url),
      { execArgv: [] },
    ),
    gone: undefined,
  }
  reader.thread.on('error', (error) => {
    reader.gone = error
  })
  reader.thread.on('exit', (code) => {
    reader.gone ??= new Error(`The import reader exited with code ${code}`)
  })
  return reader
}

/**
 * The import reader, started with the file: it loads TypeScript while the first tests run, as the file's own import of
 * TypeScript did before the reader moved to a thread, and a test asks it when it follows the imports.
 */
let importReader = startImportReader()

/** How many requests the file has made of the import reader, which numbers the next. */
let importRequests = 0

afterAll(async () => {
  await importReader.thread.terminate()
})

/**
 * Asks the import reader for the names that each text imports, in the order of the texts.
 *
 * @param texts - The texts of the files of code.
 * @returns For each text, the names its imports give, as written (`./two.ts`, `react-dom/client`).
 * @throws When the reader stopped on a text, with the text of its error; when the reader failed or exited, with the
 *   cause, at once.
 *
 * @example
 * ```ts
 * await importsOf(["import { two } from './two.ts'"]) // => [['./two.ts']]
 * ```
 */
async function importsOf(texts: readonly string[]): Promise<string[][]> {
  // A reader that failed or exited is started anew for this request
  if (importReader.gone !== undefined) {
    importReader = startImportReader()
  }
  const { thread } = importReader
  importRequests += 1
  const id = importRequests
  return new Promise((resolve, reject) => {
    /** Stops listening once the request is settled. */
    const settle = (): void => {
      thread.off('message', onAnswer)
      thread.off('error', reject)
      thread.off('exit', onExit)
    }
    /**
     * Takes the answer to this request.
     *
     * @param answer - What the reader posted.
     */
    const onAnswer = (answer: ImportAnswer): void => {
      // An answer to another request is not this one's
      if (answer.id !== id) {
        return
      }
      settle()
      // A reader that stopped on a text says why
      if ('error' in answer) {
        reject(new Error(answer.error))
        return
      }
      resolve(answer.imports)
    }
    /**
     * Fails the request of a reader that exited before it answered.
     *
     * @param code - The reader's exit code.
     */
    const onExit = (code: number): void => {
      settle()
      reject(
        new Error(
          `The import reader exited with code ${code} before it answered`,
        ),
      )
    }
    thread.on('message', onAnswer)
    thread.on('error', reject)
    thread.on('exit', onExit)
    thread.postMessage({ id, texts })
  })
}

/**
 * Finds the files the given ones load, however deep: the files themselves, what they import (an `import`, an
 * `export … from`, an `import()` of a path written out), what those import, and so on. Only a relative path is
 * followed; a package is no file of the specimens. The files are followed in waves, the files of each wave being the
 * ones the wave before imports, so that the imports of a whole wave are read in one request.
 *
 * @param roots - The files to start from, as paths from the project root.
 * @param read - Reads a file's text, or gives `undefined` for a file that is not there.
 * @param readImports - Names what each text imports, in the order of the texts ({@link importsOf}).
 * @returns The paths of the files found, the roots that exist among them.
 */
async function filesLoadedFrom(
  roots: readonly string[],
  read: (path: string) => string | undefined,
  readImports: (texts: readonly string[]) => Promise<string[][]>,
): Promise<Set<string>> {
  const loaded = new Set<string>()
  let wave: readonly string[] = roots
  // Each wave holds what the wave before it imports, until a wave brings no file that was not met before
  while (wave.length > 0) {
    const code: { readonly file: string; readonly text: string }[] = []
    // Each file of the wave, once
    for (const file of wave) {
      const text = loaded.has(file) ? undefined : read(file)
      // A file met before, or one that is not there, adds nothing
      if (text === undefined) {
        continue
      }
      loaded.add(file)
      // A fragment of markup loads nothing
      if (CODE_FILE.test(file)) {
        code.push({ file, text })
      }
    }
    const imports = await readImports(code.map(({ text }) => text))
    wave = code.flatMap(({ file }, index) =>
      (imports[index] ?? [])
        // A package or a name of Vite's own starts with no dot
        .filter((fileName) => fileName.startsWith('.'))
        .map((fileName) =>
          join(dirname(file), fileName.replace(IMPORT_QUERY, '')),
        ),
    )
  }
  return loaded
}

/**
 * The one window whose parser reads every fragment: a window of its own for each of the specimens' fragments cost more
 * than reading the fragment, so the time of the scan grew by the window's cost with each static specimen.
 */
const PARSING_WINDOW = new Window()

/** A script element, as a browser starts one: `<script`, in any letter case. */
const SCRIPT_TAG = /<script/iu

/**
 * A start tag: `<` and a letter, then everything up to the `>` that no pair of quotes encloses. The tokenizer of HTML
 * opens a quoted value only right after `=` (white space may stand between), so a quote anywhere else, in an unquoted
 * value (`alt=Bob's`) or in an attribute name (`data-x"y`), is one more character of the tag and pairs with nothing:
 * pairing it with a quote of a later tag would hide a handler that stands between them. A `>` inside a quoted value is
 * no end of the tag.
 */
const START_TAG = /<[a-zA-Z](?:=\s*"[^"]*"|=\s*'[^']*'|[^>])*/gu

/** A value in quotes, with the `=` that opens it, which holds words but no attribute name. */
const QUOTED_VALUE = /=\s*"[^"]*"|=\s*'[^']*'/gu

/**
 * An attribute name that starts with `on`, as the parser reads one: after white space, a slash, or the quote that ends
 * the value before it (`<a href="#"onclick="go()">`), in any letter case.
 */
const HANDLER_NAME = /[\s/"']on/iu

/**
 * Tells whether the markup can hold what a browser runs: a `<script` anywhere, or an attribute name that starts with
 * `on` inside a start tag, outside the quotes of a value. Most of the words "on", "one" and "only" of a fragment are text,
 * and none of them stands in a tag as a name, so the parser reads the fragments for which this holds and no others: a
 * window's parser is the cost of the scan, and under coverage it took 2 s of the test's 5 on a runner of CI.
 *
 * @param markup - The fragment's text.
 * @returns Whether the fragment has to be read by the parser.
 *
 * @example
 * ```ts
 * mayHoldMarkupThatRuns('<button onclick="go()">Go</button>') // => true
 * mayHoldMarkupThatRuns('<p title="Turn on">Only one</p>') // => false
 * ```
 */
function mayHoldMarkupThatRuns(markup: string): boolean {
  // A script element is written `<script`, whatever the case
  if (SCRIPT_TAG.test(markup)) {
    return true
  }
  // A handler is an attribute, so it stands in a start tag and not in a value or in the text between the tags
  return [...markup.matchAll(START_TAG)].some(([tag]) =>
    HANDLER_NAME.test(tag.replaceAll(QUOTED_VALUE, '=""')),
  )
}

/**
 * Finds what a browser would run in a fragment of markup: a `<script>` element and an event-handler attribute
 * (`onclick`, `onerror`), read from the document the parser makes of it, as a browser does. A fragment whose text
 * cannot hold either ({@link mayHoldMarkupThatRuns}) is not parsed.
 *
 * @param markup - The fragment's text.
 * @returns One line for each, such as `<script>` or `onclick on <button>`; none for markup and styles alone.
 */
function runnableIn(markup: string): string[] {
  // A fragment with no script and no attribute that starts with "on" runs nothing
  if (!mayHoldMarkupThatRuns(markup)) {
    return []
  }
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

test('has every file under specimens/<folder>/ loaded by some variant or some exhibition piece: named as its specimen, or imported, however deep, by a file that is', async () => {
  // Arrange
  const catalog = catalogOnce()
  const onDisk = specimenFilesOnDisk()

  // Act
  const loaded = await filesLoadedFrom(
    [
      ...catalog.variants.map(specimenFile),
      ...catalog.exhibitions
        .flatMap((exhibition) => exhibition.pieces)
        .map(specimenFileOfPiece),
    ],
    readIfThere,
    importsOf,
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

test('follows an import, an export from and an import() through every file to find what a variant loads, and leaves out a file no one imports', async () => {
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
  const loaded = await filesLoadedFrom(
    ['specimens/a/One.tsx', 'specimens/c/dot.html'],
    (path) => files.get(path),
    importsOf,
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
      runnableIn(textOf(file)).map((found) => `${file}: ${found}`),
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

test('parses every fragment that can run something, however it writes the script or the handler, and no fragment whose words "on", "one" and "only" are text or values, so that the scan reads the fragments that can matter and none goes unread', () => {
  // Arrange
  const fragmentsThatRun = {
    script: '<p>Hi</p><script>alert(1)</script>',
    upperCaseScript: '<SCRIPT>alert(1)</SCRIPT>',
    handler: '<button onclick="go()">Go</button>',
    upperCaseHandler: '<IMG SRC="x" ONERROR="alert(1)">',
    handlerAfterAGreaterThanInAValue: '<a title="1 > 0" onclick="go()">Go</a>',
    handlerGluedToTheQuoteBefore: '<a href="#"onclick="go()">Go</a>',
    handlerAfterASlash: '<img/onerror=alert(1)>',
    handlerOnSvg: '<svg onload="go()"></svg>',
    handlerOnAnotherLine: '<input\n  onfocus="go()">',
    handlerWithNoValue: '<button onclick>Go</button>',
    handlerAfterAnApostropheInAnUnquotedValue:
      "<p title=it's onclick=go()>Go</p>",
    handlerAfterTwoValues:
      '<a title=\'say "on"\' class="one" onmouseover="go()">Go</a>',
    handlerInALaterTagAfterAnApostropheInAnUnquotedValue:
      '<img alt=Bob\'s src=x.png><button onclick="go()">Don\'t</button>',
    handlerInALaterTagAfterAQuoteInAnAttributeName:
      '<a data-x"y><button onclick="go()">Go</button>',
    handlerInALaterTagAfterAnApostropheInAnAttributeName:
      '<a data-x\'y><button onclick="go()">Go</button>',
    handlerAfterATabInMixedCase: '<button\tOnClick="go()">Go</button>',
    handlerAfterSpacesAroundTheEquals:
      '<a title = "1 > 0" onclick = "go()">Go</a>',
  }
  const fragmentsThatRunNothing = {
    wordOnInText: '<p>Turn it on. Only one, once.</p>',
    wordOnInValues:
      '<button aria-label="Turn on" title=\'Only one\' data-state="on">Go</button>',
    wordOnInStyle:
      '<style>.row > .on { color: red; } .only { margin: 0; }</style><span class="on">on</span>',
    namesThatHoldOnInsideThem:
      '<input data-icon="x" aria-description="y" min="0">',
    apostropheInAnUnquotedValueAndOnlyText:
      "<img alt=Bob's src=x.png><p>Only one, once, on the left.</p>",
    handlerWordInAValueAfterAnEquals:
      '<a title = "turn on" class=\'on\'>Go</a>',
  }

  // Act
  const readOfThoseThatRun = Object.fromEntries(
    Object.entries(fragmentsThatRun).map(([name, markup]) => [
      name,
      mayHoldMarkupThatRuns(markup),
    ]),
  )
  const readOfThoseThatRunNothing = Object.fromEntries(
    Object.entries(fragmentsThatRunNothing).map(([name, markup]) => [
      name,
      mayHoldMarkupThatRuns(markup),
    ]),
  )
  const fragmentsTheParserFindsNothingIn = Object.entries(fragmentsThatRun)
    .filter(([, markup]) => runnableIn(markup).length === 0)
    .map(([name]) => name)

  // Assert
  expect(readOfThoseThatRun).toEqual({
    script: true,
    upperCaseScript: true,
    handler: true,
    upperCaseHandler: true,
    handlerAfterAGreaterThanInAValue: true,
    handlerGluedToTheQuoteBefore: true,
    handlerAfterASlash: true,
    handlerOnSvg: true,
    handlerOnAnotherLine: true,
    handlerWithNoValue: true,
    handlerAfterAnApostropheInAnUnquotedValue: true,
    handlerAfterTwoValues: true,
    handlerInALaterTagAfterAnApostropheInAnUnquotedValue: true,
    handlerInALaterTagAfterAQuoteInAnAttributeName: true,
    handlerInALaterTagAfterAnApostropheInAnAttributeName: true,
    handlerAfterATabInMixedCase: true,
    handlerAfterSpacesAroundTheEquals: true,
  })
  expect(readOfThoseThatRunNothing).toEqual({
    wordOnInText: false,
    wordOnInValues: false,
    wordOnInStyle: false,
    namesThatHoldOnInsideThem: false,
    apostropheInAnUnquotedValueAndOnlyText: false,
    handlerWordInAValueAfterAnEquals: false,
  })
  // The parser finds a script or a handler in each fragment that the gate reads, so the gate leaves out none it would flag
  expect(fragmentsTheParserFindsNothingIn).toEqual([])
})

/** A line height of 0 written as a class (`leading-[0]`) or as a style (`line-height: 0`, never `0.9`). */
const ZERO_LINE_HEIGHT = /leading-\[0\]|line-height:\s*0(?![\d.])/u

test('has no specimen with a line height of 0 but the time field, whose two words stand inside a line, and the activity rings, whose block holds nothing but a drawing: on any other block or flex item it collapses the box to its padding', () => {
  // Arrange
  const onDisk = specimenFilesOnDisk()

  // Act
  const withZeroLineHeight = onDisk.filter((path) =>
    ZERO_LINE_HEIGHT.test(textOf(path)),
  )

  // Assert
  // A scan that found no specimen file would pass on nothing
  expect(onDisk).toContain('specimens/drawer/Overlay.tsx')
  expect(withZeroLineHeight).toEqual([
    'specimens/activity-rings/goals.html',
    'specimens/time-field/class-names.ts',
  ])
})
