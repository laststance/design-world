/**
 * The check of the Japanese names: opens the address of every `namesJa` of the catalog and fails on a name that its page
 * does not hold, so that no name is one that nobody wrote.
 *
 * Run it with `pnpm names:check` after a pull request adds or changes names, and the weekly Source links workflow
 * (`.github/workflows/source-links.yml`) runs it after the link check: it asks the web, so it is no part of
 * `pnpm verify` (a page that is down for a minute would fail a build). It changes no file.
 */
import { loadCatalog } from '../lib/catalog.ts'
import { namesToCheck, pageHoldsName } from '../lib/japanese-name-check.ts'
import type { NameToCheck } from '../lib/japanese-name-check.ts'

/** How many pages are asked at once. */
const AT_ONCE = 4

/** How many times a page that does not answer is asked again. */
const RETRIES = 2

/**
 * Asks one address for its page, again when it fails.
 *
 * @param url - The address.
 * @returns The page as it is served, or the empty string when it never answered.
 */
async function pageAt(url: string): Promise<string> {
  // A page that fails once may answer the next time
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'Mozilla/5.0 (a check of names)' },
        signal: AbortSignal.timeout(30_000),
      })
      // A page that answers is read; any other answer is asked again
      if (response.ok) {
        return await response.text()
      }
    } catch {
      // The next attempt asks again
    }
  }
  return ''
}

/**
 * Checks one name against its page.
 *
 * @param item - The name, its entry and its address.
 * @returns A line that says what is wrong; `undefined` when the page holds the name.
 */
async function problemOf(item: NameToCheck): Promise<string | undefined> {
  const page = await pageAt(item.url)
  return pageHoldsName(page, item.name)
    ? undefined
    : `${item.entry}: "${item.name}" is not on ${item.url}`
}

const items = namesToCheck(loadCatalog().entries)
const problems: string[] = []
// A few pages at a time, each in its own turn, so that a site is never asked many times at once
for (let start = 0; start < items.length; start += AT_ONCE) {
  const answers = await Promise.all(
    items.slice(start, start + AT_ONCE).map(problemOf),
  )
  problems.push(...answers.filter((answer) => answer !== undefined))
}
console.log(
  problems.length === 0
    ? `All ${items.length} Japanese names are on their pages.`
    : problems.join('\n'),
)
process.exit(problems.length === 0 ? 0 : 1)
