import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import {
  classRulesIn,
  findInBuild,
  findInBuiltFiles,
  machineFolderNeedles,
  mediaTypeOf,
  whole,
} from './built-files.ts'

/** The production build (`pnpm build`). */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** The hosted build with a base address (`pnpm build:hosted`). */
const HOSTED_OUTPUT = fileURLToPath(
  new URL('../../.hosted-build/dist/', import.meta.url),
)

/**
 * Writes a small synthetic build directory under the system temp folder for browser-backed built-file scans.
 *
 * @param files - Map of build-relative file paths to text contents.
 * @returns The temporary build directory path and a cleanup function.
 */
function makeTempBuild(files: Readonly<Record<string, string>>): {
  readonly dir: string
  readonly cleanup: () => void
} {
  const dir = mkdtempSync(join(tmpdir(), 'design-world-built-files-'))
  // Populate each synthetic build file under its parent folder
  for (const [relPath, content] of Object.entries(files)) {
    const full = join(dir, relPath)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return {
    dir,
    cleanup: (): void => {
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

test('finds a sentence split by <br> inside an iframe srcdoc and catches files named after a forbidden needle', async ({
  page,
}) => {
  // Arrange
  const build = makeTempBuild({
    'index.html':
      '<!doctype html><html><head><title>Home</title></head><body><iframe srcdoc="<p>hidden in a<br>drawer panel</p>"></iframe></body></html>',
    'secret-draft-id/index.html':
      '<!doctype html><html><head><title>Blank</title></head><body><p>Plain text only</p></body></html>',
  })

  // Act
  let result: { readonly fileCount: number; readonly found: readonly string[] }
  try {
    result = await findInBuild(page, build.dir, [
      'hidden in a drawer panel',
      whole('secret-draft-id'),
    ])
  } finally {
    build.cleanup()
  }

  // Assert
  expect(result.fileCount).toBe(2)
  expect(result.found).toEqual([
    'index.html: hidden in a drawer panel',
    'secret-draft-id/index.html: /(?<![\\w-])\\x73ecret\\x2ddraft\\x2did(?![\\w-])/u',
  ])
})

test('visits two built HTML files whose names differ only after # as distinct pages', async ({
  page,
}) => {
  // Arrange
  const build = makeTempBuild({
    'note#first.html':
      '<!doctype html><html><head><title>First</title></head><body><p>Alpha marker</p></body></html>',
    'note#second.html':
      '<!doctype html><html><head><title>Second</title></head><body><p>Beta marker</p></body></html>',
  })

  // Act
  let result: { readonly fileCount: number; readonly found: readonly string[] }
  try {
    result = await findInBuild(page, build.dir, ['Alpha marker', 'Beta marker'])
  } finally {
    build.cleanup()
  }

  // Assert
  expect(result.fileCount).toBe(2)
  expect(result.found.toSorted()).toEqual([
    'note#first.html: Alpha marker',
    'note#second.html: Beta marker',
  ])
})

test('collects CSS rules loaded through @import on the home page and separates noscript-only rules from scripted rules', async ({
  page,
}) => {
  // Arrange
  const build = makeTempBuild({
    'imported.css': '.imported-home-marker { color: red; }\n',
    'main.css': '@import url("/imported.css");\n',
    'index.html': [
      '<!doctype html><html><head><title>Home</title>',
      '<link rel="stylesheet" href="/main.css">',
      '<noscript><style>.noscript-only-marker { display: block; }</style></noscript>',
      '</head><body class="imported-home-marker"><p>Hello</p></body></html>',
    ].join(''),
  })

  // Act
  let rules: Awaited<ReturnType<typeof classRulesIn>>
  try {
    rules = await classRulesIn(page, build.dir, [
      'imported-home-marker',
      'noscript-only-marker',
    ])
  } finally {
    build.cleanup()
  }

  // Assert
  expect(rules.homeClass).toBe('imported-home-marker')
  expect(rules.ruled.get('imported-home-marker')).toEqual([
    'index.html',
    'imported.css',
  ])
  expect(rules.ruled.get('noscript-only-marker')).toEqual(['index.html'])
  expect(rules.ruledWithScripts.has('noscript-only-marker')).toBe(false)
})

test('parses media types without failing on charset parameters such as text/plain; charset=utf-8', () => {
  // Arrange
  const headers = [
    'text/plain; charset=utf-8',
    'TEXT/PLAIN; charset=UTF-8',
    'text/plain',
    undefined,
  ]

  // Act
  const parsed = headers.map((header) => mediaTypeOf(header))

  // Assert
  expect(parsed).toEqual(['text/plain', 'text/plain', 'text/plain', ''])
})

test('generates machine-folder needles with and without trailing slashes and scans sitemap.xml, og/ and AI catalog files', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('../..', import.meta.url))
  const needles = machineFolderNeedles(projectRoot)
  const build = makeTempBuild({
    'sitemap.xml':
      '<urlset><url><loc>https://example.test/leaked-token</loc></url></urlset>',
    'og/leaked-token.png': 'PNG-placeholder',
    '.well-known/ai-catalog.json': '{"entries":[{"id":"leaked-token"}]}',
  })

  // Act
  let synthetic: {
    readonly fileCount: number
    readonly found: readonly string[]
  }
  try {
    synthetic = findInBuiltFiles(build.dir, ['leaked-token'])
  } finally {
    build.cleanup()
  }

  // Assert
  expect(
    needles.some((needle) => !needle.endsWith('/') && !needle.endsWith('\\')),
  ).toBe(true)
  expect(needles.some((needle) => needle.endsWith('/'))).toBe(true)
  expect(synthetic.found.toSorted()).toEqual([
    '.well-known/ai-catalog.json: leaked-token',
    'og/leaked-token.png: leaked-token',
    'sitemap.xml: leaked-token',
  ])
})

// A card: protects = the cut of a build's scan into parts, which must leave no file out and scan none twice;
// fails_when = a file stands in no part or in two, or a part's findings name a file of another part; no_claim = how the
// parts share the time, which the tests' times show.
test("a build's files scanned in three parts are each scanned once: the parts' findings are the whole scan's, with no file in two parts", () => {
  // Arrange
  const build = makeTempBuild({
    'a.html': '<p>leaked-token</p>',
    'b.json': '{"leaked":"leaked-token"}',
    'c.txt': 'leaked-token',
    'd/e.md': 'leaked-token',
    'og/leaked-token.png': 'PNG-placeholder',
  })

  // Act
  let parts: { readonly fileCount: number; readonly found: readonly string[] }[]
  try {
    parts = [1, 2, 3].map((index) =>
      findInBuiltFiles(build.dir, ['leaked-token'], { index, count: 3 }),
    )
  } finally {
    build.cleanup()
  }

  // Assert
  expect(parts.map((part) => part.fileCount)).toEqual([2, 2, 1])
  expect(parts.flatMap((part) => part.found).toSorted()).toEqual([
    'a.html: leaked-token',
    'b.json: leaked-token',
    'c.txt: leaked-token',
    'd/e.md: leaked-token',
    'og/leaked-token.png: leaked-token',
  ])
})

/**
 * How many parts each build's scan for the checkout's folder is cut into, each a test of its own. The two builds whole in
 * one test took 54 to 66 s on CI's runners, past its 30 s, and its body never let the time run out (#1061); a part
 * holds an eighth of that work, some 8 s on the slowest runner.
 */
const SCAN_PARTS = 4

// Each build, the production one and the hosted one (which alone writes a sitemap and the social cards)
for (const [build, output] of [
  ['production build', PRODUCTION_OUTPUT],
  ['hosted build', HOSTED_OUTPUT],
] as const) {
  // Each part of the build's files, a test of its own
  for (let part = 1; part <= SCAN_PARTS; part += 1) {
    test(`no file of part ${String(part)} of ${String(SCAN_PARTS)} of the ${build} holds the checkout's folder, with or without a trailing slash`, () => {
      // Arrange
      const needles = machineFolderNeedles(
        fileURLToPath(new URL('../..', import.meta.url)),
      )

      // Act
      const scan = findInBuiltFiles(output, needles, {
        index: part,
        count: SCAN_PARTS,
      })

      // Assert
      expect(scan.fileCount).toBeGreaterThan(0)
      expect(scan.found).toEqual([])
    })
  }
}
