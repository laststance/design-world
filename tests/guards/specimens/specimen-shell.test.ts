import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { specimenFile } from '../../../lib/catalog.ts'
import type { VariantData } from '../../../lib/schemas.ts'
import { projectFiles } from '../code/git-files.ts'

/** The parts of a variant file that this test reads: its specimen, and its text written for readers, which no source file may copy. */
type VariantShellParts = Pick<VariantData, 'specimen' | 'keptBecause'>

/**
 * Finds the files whose text holds any of the given texts, as `source.includes(text)` would for each pair, without a
 * search for every pair: a search for each of the 634 texts in each of the 2,400 files took 350 ms of the test under
 * coverage on a laptop and about a second on a runner of CI, and nearly every file holds none.
 *
 * Every text is at least `shortest` characters long. A file that holds one holds, at a place that is a multiple of
 * `step`, one of the `gram`-character slices that start in the first `step` characters of the text, because
 * `step - 1 + gram` is no longer than the shortest text. So the file is read in slices at every `step`-th place and
 * looked up among the texts' slices, and only a file in which one is found is searched for the texts themselves: the
 * files found are the ones the search of every pair finds.
 *
 * @param texts - The texts to look for.
 * @param sources - The files' texts, by path.
 * @returns The paths of the files that hold one of the texts, in the order of `sources`.
 *
 * @example
 * ```ts
 * filesHoldingAnyOf(['a sentence of a variant'], new Map([['a.ts', "const kept = 'a sentence of a variant'"], ['b.ts', '']]))
 * // => ['a.ts']
 * ```
 */
function filesHoldingAnyOf(
  texts: readonly string[],
  sources: ReadonlyMap<string, string>,
): string[] {
  const shortest = Math.min(...texts.map((text) => text.length))
  // No text, no finding; an empty text is held by every file, so every file is searched for the texts
  if (texts.length === 0 || shortest === 0) {
    return [...sources]
      .filter(([, source]) => texts.some((text) => source.includes(text)))
      .map(([path]) => path)
  }
  const gram = Math.ceil(shortest / 2)
  const step = shortest - gram + 1
  const slicesOfTheTexts = new Set(
    texts.flatMap((text) =>
      Array.from({ length: step }, (_, start) =>
        text.slice(start, start + gram),
      ),
    ),
  )
  /**
   * Tells whether a file has, at a place that is a multiple of `step`, a slice that one of the texts has.
   *
   * @param source - The file's text.
   * @returns Whether the file may hold a text, and has to be searched for each.
   */
  const mayHoldAText = (source: string): boolean => {
    // Each slice at a multiple of the step, until the last slice that is whole
    for (let start = 0; start + gram <= source.length; start += step) {
      // A slice that a text has makes the file one to search
      if (slicesOfTheTexts.has(source.slice(start, start + gram))) {
        return true
      }
    }
    return false
  }
  return [...sources]
    .filter(
      ([, source]) =>
        mayHoldAText(source) && texts.some((text) => source.includes(text)),
    )
    .map(([path]) => path)
}

test("builds every variant on one shared shell and keeps each variant's texts in its file: every specimen imports AppScreen from specimens/shared/, no source file holds a reason, and fallow dupes runs at its defaults in pnpm verify and in CI", () => {
  // Arrange
  const files = projectFiles()
  const manifest: { scripts: Record<string, string> } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  )
  const fallowConfiguration: Record<string, unknown> = JSON.parse(
    readFileSync('.fallowrc.json', 'utf8'),
  )
  const workflow: { jobs: Record<string, { steps: { run?: string }[] }> } =
    parse(readFileSync('.github/workflows/fallow.yml', 'utf8'))
  const variantFiles = files.filter((file) =>
    /^variants\/[^/]+\/[^/]+\.json$/u.test(file),
  )
  // Source code, with the tests left out: a test may hold a text as the value it expects
  const sourceFiles = files.filter(
    (file) =>
      /\.(?:ts|tsx|mjs|astro)$/u.test(file) &&
      !/\.(?:test|spec)\.tsx?$/u.test(file),
  )
  // Each file is read once: a specimen is a source file too
  const sources = new Map(
    sourceFiles.map((file) => [file, readFileSync(file, 'utf8')]),
  )
  const variants = variantFiles.map((file) => {
    const variant: VariantShellParts = JSON.parse(readFileSync(file, 'utf8'))
    return variant
  })

  // Act
  // A static specimen (.html) is markup with no imports, so only the React ones take the shell
  const reactSpecimenFiles = variants
    .map((variant) => specimenFile(variant))
    .filter((file) => file.endsWith('.tsx'))
  const specimensWithoutTheShell = reactSpecimenFiles.filter(
    (file) =>
      !(sources.get(file) ?? readFileSync(file, 'utf8')).includes(
        "from '../shared/AppScreen.tsx'",
      ),
  )
  const writtenTexts = variants.map((variant) => variant.keptBecause)
  const sourceFilesHoldingAText = filesHoldingAnyOf(writtenTexts, sources)
  const dupesCommands = (workflow.jobs.dupes?.steps ?? []).flatMap((step) =>
    step.run === undefined ? [] : [step.run],
  )
  const verifyCommands = (manifest.scripts.verify ?? '')
    .split('&&')
    .map((command) => command.trim())

  // Assert
  // A scan that found no specimen and no variant would pass on nothing
  expect(reactSpecimenFiles.length).toBeGreaterThan(0)
  expect(variantFiles.length).toBeGreaterThan(0)
  expect(specimensWithoutTheShell).toEqual([])
  expect(sourceFilesHoldingAText).toEqual([])
  expect(manifest.scripts.dupes).toBe('fallow dupes --fail-on-issues')
  expect(verifyCommands).toContain('pnpm dupes')
  expect(dupesCommands).toEqual(['pnpm dupes'])
  expect(fallowConfiguration).not.toHaveProperty('duplicates')
})

test('finds a file that holds a text wherever the text starts in it, and no file that holds only a part of one, as a search of every text in every file does', () => {
  // Arrange
  const drawerText = 'A drawer kept because the page stays in view beside it.'
  const toastText =
    'A toast kept because it leaves the focus where it was, and says what it did.'
  const texts = [drawerText, toastText]
  const sources = new Map([
    ['at-the-start.ts', `${drawerText} and code after it`],
    ['after-one-character.ts', `x${toastText}`],
    ['after-thirteen-characters.tsx', `const kept = '${drawerText}'`],
    ['at-the-end.astro', `<p>Some words, then ${toastText}`],
    ['the-whole-file.mjs', toastText],
    ['the-first-half.ts', drawerText.slice(0, 30)],
    ['all-but-the-last-letter.ts', toastText.slice(0, -1)],
    ['all-but-the-first-letter.ts', drawerText.slice(1)],
    ['none.ts', 'export const none = 0'],
    ['empty.ts', ''],
  ])

  // Act
  const found = filesHoldingAnyOf(texts, sources)
  // The text after 0 to 39 characters: every place a step of the finder can fall on
  const foundAtEveryStart = Array.from({ length: 40 }, (_, start) =>
    filesHoldingAnyOf(
      texts,
      new Map([['f.ts', `${'.'.repeat(start)}${drawerText}`]]),
    ),
  ).filter((paths) => paths.length === 1).length
  const foundForAOneLetterText = filesHoldingAnyOf(
    ['q', drawerText],
    new Map([
      ['a.ts', 'no letter of the first text'],
      ['b.ts', 'equal'],
    ]),
  )
  const foundForAnEmptyText = filesHoldingAnyOf(
    [''],
    new Map([
      ['a.ts', 'code'],
      ['b.ts', ''],
    ]),
  )
  const foundForNoText = filesHoldingAnyOf([], sources)

  // Assert
  expect(found).toEqual([
    'at-the-start.ts',
    'after-one-character.ts',
    'after-thirteen-characters.tsx',
    'at-the-end.astro',
    'the-whole-file.mjs',
  ])
  expect(foundAtEveryStart).toBe(40)
  expect(foundForAOneLetterText).toEqual(['b.ts'])
  expect(foundForAnEmptyText).toEqual(['a.ts', 'b.ts'])
  expect(foundForNoText).toEqual([])
})
