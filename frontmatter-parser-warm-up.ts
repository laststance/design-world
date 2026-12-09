import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/**
 * Why this file exists. V8's block coverage, which every shard of CI measures, counts each block of each function that
 * V8 compiles after the coverage starts, and a function compiled before it starts runs without the counts. Every test
 * file that reads the catalog parses the frontmatter of all 512 pages with js-yaml, which Blume's frontmatter reader
 * (`blume/core/frontmatter.ts`) calls: under the counts the parse took 263 ms on a laptop against 41 ms without them, and
 * half of a catalog read, so the first test of each such file took 1.1 to 1.9 s in CI. No report reads js-yaml's
 * counts: the coverage is for the project's own files. So Vitest loads this module in each test process before the
 * coverage starts (`execArgv` in `vitest.config.ts`), and it parses a short document that holds each kind of node the
 * pages hold, so that js-yaml's functions are compiled before the counts start. The project's own files are loaded
 * after, and are counted as before.
 */

/**
 * Finds the file of js-yaml that Blume's frontmatter reader imports: the build that js-yaml's `import` condition names,
 * in the copy of js-yaml that Blume depends on. Vitest loads it from there, as Node does, so this module and the tests
 * share one copy of it.
 *
 * Called once, when this module is loaded at the start of a test process.
 *
 * @returns The file's address.
 * @throws When Blume's frontmatter reader or js-yaml's `import` build is not there.
 *
 * @example
 * ```ts
 * frontmatterParserAddress() // => 'file:///…/node_modules/.pnpm/js-yaml@5.5.0/node_modules/js-yaml/dist/js-yaml.mjs'
 * ```
 */
export function frontmatterParserAddress(): string {
  const reader = fileURLToPath(import.meta.resolve('blume/core/frontmatter.ts'))
  const manifestFile = createRequire(reader).resolve('js-yaml/package.json')
  const manifest: { exports: { '.': { import: string } } } = JSON.parse(
    readFileSync(manifestFile, 'utf8'),
  )
  return pathToFileURL(
    join(dirname(manifestFile), manifest.exports['.'].import),
  ).href
}

/** A document with each kind of node a page's frontmatter holds: quotes of both kinds, lists, maps, a day and blocks. */
const EVERY_KIND_OF_NODE = `title: A page
description: 'It''s a page: with "marks"'
count: 3
share: 0.5
draft: false
nothing: null
day: 2026-12-10
names:
  - plain words
  - 'single quoted'
  - "double \\"quoted\\""
read:
  - title: ドロワー
    url: https://example.com/a?b=c
    lookFor: what changes
search:
  keywords:
    - one
    - two
  boost: 0.5
folded: >-
  folded
  lines
kept: |
  kept
  lines
pair: [a, b]
map: { a: 1 }
# a comment
`

/** The parts of js-yaml that make Blume's schema and parse a document with it. */
interface FrontmatterParser {
  readonly load: (
    text: string,
    options: { readonly schema: unknown },
  ) => unknown
  readonly CORE_SCHEMA: { readonly withTags: (...tags: unknown[]) => unknown }
  readonly timestampTag: unknown
  readonly mergeTag: unknown
  readonly binaryTag: unknown
  readonly omapTag: unknown
  readonly pairsTag: unknown
  readonly setTag: unknown
}

const yaml: FrontmatterParser = await import(frontmatterParserAddress())
// The schema Blume's reader parses with (its `YAML_SCHEMA`): the core schema and the tags js-yaml 4 had by default
yaml.load(EVERY_KIND_OF_NODE, {
  schema: yaml.CORE_SCHEMA.withTags(
    yaml.timestampTag,
    yaml.mergeTag,
    yaml.binaryTag,
    yaml.omapTag,
    yaml.pairsTag,
    yaml.setTag,
  ),
})
