import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  BROWSER_WORDS,
  LAUNCH_WORDS,
  untaggedLaunchesIn,
  untaggedLaunchesInSpecs,
} from '../../../lib/browser-launch-scan.ts'
import { findingsWithoutCoverage } from '../../../lib/findings-without-coverage.ts'
import { mayHold } from '../code/text-words.ts'

/**
 * Why this file exists. Playwright's own browser of a test is the one of its project, and each job of the end-to-end
 * workflow installs the browser of its project alone (`playwright install --with-deps <browser>`). A test that starts
 * a browser by name (`chromium.launch(...)`, for the Blink settings of a touch screen) fails in every other project
 * with `browserType.launch: Executable doesn't exist`: 67 tests did so in the Firefox run 47584176655, and the WebKit,
 * iPhone and iPad jobs would have failed the same way. `playwright.config.ts` leaves the tests that say `@chromium` out of
 * the four other projects, and this file fails on a test that launches a browser by name without it.
 *
 * Only `@chromium` can keep a test to a browser's project by that browser's name. A test that starts Firefox or WebKit
 * by name has no way to pass: no tag leaves it out of every other project. A test that needs Firefox's own preferences
 * starts the project's own browser (`playwright[browserName].launch(...)`) under `@firefox` instead, which
 * `playwright.config.ts` leaves out of the four other projects.
 */

/** The folder of the Playwright specs of the five projects. */
const SPEC_FOLDER = new URL('../../site/', import.meta.url)

/** The module of the scan, which the test of every spec runs in a worker thread ({@link findingsWithoutCoverage}). */
const SCAN = new URL('../../../lib/browser-launch-scan.ts', import.meta.url)

/**
 * Tells whether the scan reads a spec: its text holds the name of a browser type and a method that starts one, or an
 * escape that may write either ({@link mayHold}). Under coverage the parser took 3.3 s of this test's 5 on a runner of
 * CI, and 55 of the specs name a browser type (`browserName === 'webkit'`, a project's name) while few launch one.
 *
 * @param text - The spec's text.
 * @returns Whether the spec may start a browser by name.
 */
function mayLaunch(text: string): boolean {
  return mayHold(text, BROWSER_WORDS) && mayHold(text, LAUNCH_WORDS)
}

test('every test of tests/site/ that starts a browser by name carries @chromium, so the Firefox, WebKit, iPhone and iPad jobs, which install their own browser alone, never fail with "Executable doesn\'t exist"', async () => {
  // Arrange
  const specs = readdirSync(SPEC_FOLDER).filter((file) =>
    file.endsWith('.spec.ts'),
  )

  // Act
  // Only the specs whose text may start a browser by name are parsed
  const found = await findingsWithoutCoverage(SCAN, 'untaggedLaunchesInSpecs', [
    specs
      .map((spec) => ({
        file: spec,
        text: readFileSync(new URL(spec, SPEC_FOLDER), 'utf8'),
      }))
      .filter(({ text }) => mayLaunch(text)),
  ])

  // Assert
  expect(specs.length).toBeGreaterThan(50)
  expect(found).toEqual([])
})

test("the scan in its worker thread names the tests of each spec handed to it that start a browser by name without being kept to its project, as the scan in the test's own thread does", async () => {
  // Arrange
  const launchesUntagged =
    "test('a tap works', async () => { await chromium.launch() })"
  const launchesTagged =
    "test('a tap works', { tag: '@chromium' }, async () => { await chromium.launch() })"
  const launchesWebkit =
    "test('a scroll works', async () => { await webkit.launch() })"

  const specs = [
    { file: 'one.spec.ts', text: launchesUntagged },
    { file: 'two.spec.ts', text: launchesTagged },
    { file: 'three.spec.ts', text: launchesWebkit },
  ]

  // Act
  const found = await findingsWithoutCoverage(SCAN, 'untaggedLaunchesInSpecs', [
    specs,
  ])
  const foundInTheTestsThread = untaggedLaunchesInSpecs(specs)

  // Assert
  expect(found).toEqual([
    "one.spec.ts:1 'a tap works' starts chromium without @chromium",
    "three.spec.ts:1 'a scroll works' starts webkit and no tag keeps a test to its project: start the project's own browser with playwright[browserName]",
  ])
  expect(foundInTheTestsThread).toEqual(found)
})

test('a test that starts Chromium by name without @chromium is found, directly, through a helper of its file or through a helper of a helper, and a test that starts Firefox or WebKit is found whatever it carries', () => {
  // Arrange
  const wrongSpec = [
    "import { chromium, firefox, webkit } from '@playwright/test'",
    'async function openOnPhone() {',
    '  return chromium.launch(TOUCH_SCREEN)',
    '}',
    'const openTwice = async () => openOnPhone()',
    "test('a tap on the button works', async () => {",
    '  await chromium.launch(TOUCH_SCREEN)',
    '})',
    "test('a tap on the switch works', async () => {",
    '  await openOnPhone()',
    '})',
    "test('a tap on the chip works', async () => {",
    '  await openTwice()',
    '})',
    "test('a swipe works', { tag: '@chromium' }, async () => {",
    '  await firefox.launch()',
    '})',
    "test('a pinch works @chromium', async () => {",
    '  await webkit.launch()',
    '})',
  ].join('\n')

  // Act
  const found = untaggedLaunchesIn('wrong.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    "wrong.spec.ts:6 'a tap on the button works' starts chromium without @chromium",
    "wrong.spec.ts:9 'a tap on the switch works' starts chromium without @chromium",
    "wrong.spec.ts:12 'a tap on the chip works' starts chromium without @chromium",
    "wrong.spec.ts:15 'a swipe works' starts firefox and no tag keeps a test to its project: start the project's own browser with playwright[browserName]",
    "wrong.spec.ts:18 'a pinch works @chromium' starts webkit and no tag keeps a test to its project: start the project's own browser with playwright[browserName]",
  ])
})

test('a test that starts Chromium by name passes when @chromium is in its title, in its own details or in the title or the details of a describe round it', () => {
  // Arrange
  const keptSpec = [
    "import { chromium } from '@playwright/test'",
    'async function openOnPhone() {',
    '  return chromium.launch(TOUCH_SCREEN)',
    '}',
    "test('a tap works @chromium', async () => {",
    '  await openOnPhone()',
    '})',
    "test('a swipe works', { tag: '@chromium' }, async () => {",
    '  await openOnPhone()',
    '})',
    "test('a drag works', { tag: ['@desktop', '@chromium'] }, async () => {",
    '  await openOnPhone()',
    '})',
    "test.describe('the phone', { tag: '@chromium' }, () => {",
    "  test('a pinch works', async () => {",
    '    await chromium.launch()',
    '  })',
    '})',
    "test.describe('the tablet @chromium', () => {",
    '  for (const width of [768, 1024]) {',
    '    test(`a press works at ${width}`, async () => {',
    '      await openOnPhone()',
    '    })',
    '  }',
    '})',
    "test('a click works', async ({ page }) => {",
    '  await page.goto("/")',
    '})',
  ].join('\n')

  // Act
  const found = untaggedLaunchesIn('kept.spec.ts', keptSpec)

  // Assert
  expect(found).toEqual([])
})

test('finds a launch spelt the way a reader would not think of first: an escape in the name of the type or of the method, the call across lines, an optional chain, and a persistent context of WebKit', () => {
  // Arrange
  const escapedType = "test('a tap works', async () => chrom\\u0069um.launch())"
  const escapedMethod =
    "test('a tap works', async () => chromium.l\\u0061unch())"
  const escapedPersistentMethod =
    "test('a tap works', async () => webkit.launchPersistent\\u0043ontext(folder))"
  const acrossLines = [
    "test('a tap works', async () => {",
    '  await chromium',
    '    .launch()',
    '})',
  ].join('\n')
  const optionalChain = "test('a tap works', async () => chromium?.launch())"
  const persistentWebkit =
    "test('a tap works', async () => playwright.webkit.launchPersistentContext(folder))"

  // Act
  const found = [
    escapedType,
    escapedMethod,
    escapedPersistentMethod,
    acrossLines,
    optionalChain,
    persistentWebkit,
  ].map((text) => untaggedLaunchesIn('wrong.spec.ts', text))

  // Assert
  expect(found).toEqual([
    ["wrong.spec.ts:1 'a tap works' starts chromium without @chromium"],
    ["wrong.spec.ts:1 'a tap works' starts chromium without @chromium"],
    [
      "wrong.spec.ts:1 'a tap works' starts webkit and no tag keeps a test to its project: start the project's own browser with playwright[browserName]",
    ],
    ["wrong.spec.ts:1 'a tap works' starts chromium without @chromium"],
    ["wrong.spec.ts:1 'a tap works' starts chromium without @chromium"],
    [
      "wrong.spec.ts:1 'a tap works' starts webkit and no tag keeps a test to its project: start the project's own browser with playwright[browserName]",
    ],
  ])
})

test('a spec that names no browser type, or writes no launching method, is not parsed, and one that writes both, even through an escape, is, so the scan never misses a launch and its cost follows the specs that can matter', () => {
  // Arrange
  const namesNone = "test('a click works', async ({ page }) => page.goto('/'))"
  const namesATypeAndNoLaunch =
    "test('a tap works', async ({ browserName }) => browserName === 'webkit')"
  const launchesNoType = "test('a tap works', async () => server.launch())"
  const namesOne = "test('a tap works', async () => chromium.launch())"
  const launchesPersistent =
    "test('a tap works', async () => chromium.launchPersistentContext(folder))"
  const namesOneThroughAnEscape =
    "test('a tap works', async () => playwright['chrom\\x69um'].launch())"
  const launchesThroughAnEscape =
    "test('a tap works', async () => chromium['la\\u0075nch']())"
  const wrongSpecs = [namesOne, launchesPersistent]

  // Act
  const areRead = [
    namesNone,
    namesATypeAndNoLaunch,
    launchesNoType,
    namesOne,
    launchesPersistent,
    namesOneThroughAnEscape,
    launchesThroughAnEscape,
  ].map((text) => mayLaunch(text))
  const found = wrongSpecs.flatMap((text) =>
    untaggedLaunchesIn('wrong.spec.ts', text),
  )

  // Assert
  expect(areRead).toEqual([false, false, false, true, true, true, true])
  expect(found).toEqual([
    "wrong.spec.ts:1 'a tap works' starts chromium without @chromium",
    "wrong.spec.ts:1 'a tap works' starts chromium without @chromium",
  ])
})
