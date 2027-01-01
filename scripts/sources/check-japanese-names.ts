/**
 * The check of the Japanese names: opens the address of every `namesJa` of the catalog and fails on a name that its page
 * does not give the thing, so that no name is one that nobody wrote. A page gives a name when the name stands in its
 * title, its first heading, its lead or the section the address's fragment names, and the page is no redirect and no
 * list of meanings ({@link verdictOf}, #513).
 *
 * Run it with `pnpm names:check` after a pull request adds or changes names, and the weekly Source links workflow
 * (`.github/workflows/source-links.yml`) runs it after the link check: it asks the web, so it is no part of
 * `pnpm verify` (a page that is down for a minute would fail a build). It asks one page at a time with a pause between
 * two (`scripts/sources/fetch-slowly.ts`), each address once. `--cache <folder>` keeps each page it fetched in a folder outside
 * the repository and reads it from there the next time, so that a run made again asks no site twice. It prints the
 * entry, the name, the address and the fault of each name that fails, and never a word of a page. It changes no file
 * of the repository.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

import { loadCatalog } from '../../lib/catalog.ts'
import { namesToCheck, verdictOf } from '../../lib/japanese-name-check.ts'
import type { NamePlace, ServedPage } from '../../lib/japanese-name-check.ts'

import { pauseBetweenPages, servedTextOf } from './fetch-slowly.ts'

/** How many times a page that does not answer is asked again. */
const RETRIES = 2

/**
 * Names the file of the cache that keeps the page at an address.
 *
 * @param folder - The cache's folder.
 * @param address - The address, without its fragment.
 * @returns The file's path.
 */
function cacheFileOf(folder: string, address: string): string {
  return join(
    folder,
    `${createHash('sha256').update(address).digest('hex').slice(0, 32)}.json`,
  )
}

/**
 * Asks one address for its page, again when it fails, and pauses after each request.
 *
 * @param address - The address, without its fragment.
 * @returns The page as it was served; the empty page when it never answered 200.
 */
async function servedPageAt(address: string): Promise<ServedPage> {
  // A page that fails once may answer the next time
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const { text, served } = await servedTextOf(address)
      await pauseBetweenPages()
      return { html: text, served }
    } catch {
      // The next attempt asks again, after the pause
      await pauseBetweenPages()
    }
  }
  return { html: '', served: address }
}

/**
 * Reads the page at an address from the cache, or asks for it and keeps what answered.
 *
 * @param address - The address, without its fragment.
 * @param folder - The cache's folder; `undefined` when the run keeps nothing.
 * @returns The page as it was served.
 */
async function pageOf(
  address: string,
  folder: string | undefined,
): Promise<ServedPage> {
  // A run without a cache asks the site every time
  if (folder === undefined) {
    return servedPageAt(address)
  }
  const file = cacheFileOf(folder, address)
  // A page fetched before is read from the folder
  if (existsSync(file)) {
    const kept: ServedPage = JSON.parse(readFileSync(file, 'utf8'))
    return kept
  }
  const page = await servedPageAt(address)
  // Only a page that answered is kept, so that the next run asks again for one that did not
  if (page.html !== '') {
    writeFileSync(file, JSON.stringify(page))
  }
  return page
}

const { values } = parseArgs({ options: { cache: { type: 'string' } } })
// The cache's folder is made the first time
if (values.cache !== undefined) {
  mkdirSync(values.cache, { recursive: true })
}
const items = namesToCheck(loadCatalog().entries)
const pages = new Map<string, ServedPage>()
const problems: string[] = []
const places = new Map<NamePlace, number>()
// One name after another; each address is asked once, whatever its fragment
for (const item of items) {
  const address = item.url.split('#')[0] ?? item.url
  const page = pages.get(address) ?? (await pageOf(address, values.cache))
  pages.set(address, page)
  const verdict = await verdictOf(item, page)
  // A name its page gives is counted by its place; any other is a problem
  if (verdict.holds) {
    places.set(verdict.place, (places.get(verdict.place) ?? 0) + 1)
  } else {
    problems.push(
      `${item.entry}: "${item.name}" on ${item.url}: ${page.html === '' ? 'no answer' : verdict.fault}`,
    )
  }
}
console.log(
  problems.length === 0
    ? `All ${items.length} Japanese names stand on their pages (${[...places].map(([place, count]) => `${place} ${count}`).join(', ')}).`
    : `${problems.join('\n')}\n${problems.length} of ${items.length} Japanese names fail.`,
)
process.exit(problems.length === 0 ? 0 : 1)
