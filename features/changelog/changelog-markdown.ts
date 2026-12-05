import { absoluteAddress, entryTitled, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { readChangelog, REVIEWS } from '../../lib/changelog.ts'
import type { Changelog } from '../../lib/changelog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { AREA_LABELS } from '../../lib/schemas.ts'
import { REPOSITORY_URL, siteUrlFrom } from '../../lib/site.ts'

import { plural } from './changelog-view.ts'

/**
 * Writes the changelog as Markdown, a version after a version, newest first: its heading, one line of what it holds,
 * its four reviews, its entries by area and the names it added, each name linked while an entry carries it.
 *
 * {@link changelogMarkdown} calls it for the changelog page's Markdown copy; tests call it with plain values.
 *
 * @param changelog - The changelog read from `CHANGELOG.md`.
 * @param catalog - The catalog, which says which names are entries to link.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown; a line saying so while the file has no version.
 *
 * @example
 * ```ts
 * changelogList(changelog, catalog).split('\n')[0] // => '## Baseline (2026-12-03)'
 * ```
 */
export function changelogList(
  changelog: Changelog,
  catalog: Catalog,
  siteUrl?: string,
): string {
  // A file with no version says so, as the page does
  if (changelog.versions.length === 0) {
    return 'No version has been made yet.'
  }
  return changelog.versions
    .map((version) => {
      const findings = REVIEWS.map(
        ({ id, label }) => `- ${label}: ${version.findings[id]}`,
      )
      const entriesByArea = version.entriesByArea.map(
        ({ area, count }) => `- ${AREA_LABELS[area]}: ${count}`,
      )
      const added = version.added.map(({ area, names }) => {
        const links = names.map((name) => {
          const entry = entryTitled(catalog, name)
          // A name that an entry carries is linked; one that none does stands as words
          return entry === undefined
            ? name
            : markdownLink(name, absoluteAddress(entry.address, siteUrl))
        })
        return `- ${AREA_LABELS[area]}: ${links.join(', ')}`
      })
      return [
        `## ${version.label} (${version.date})`,
        '',
        `${plural(version.entryCount, 'entry', 'entries')}, ${plural(version.variantCount, 'variant', 'variants')}, ${version.liveAreaCount} of ${version.areaCount} areas. ${markdownLink(`Commit ${version.commit}`, `${REPOSITORY_URL}/commit/${version.commit}`)}.`,
        '',
        'Findings of the four reviews:',
        '',
        ...findings,
        '',
        'Entries by area:',
        '',
        ...entriesByArea,
        '',
        'Names added:',
        '',
        ...added,
      ].join('\n')
    })
    .join('\n\n')
}

/**
 * Writes the changelog page's list of versions as Markdown, for the page's Markdown copy, which carries the versions
 * and no component tag.
 *
 * Blume calls it as the serializer of the {@link Changelog} tag (`agents.markdownComponents` in `blume.config.ts`) for
 * `changelog.md`, `llms-full.txt` and the search index.
 *
 * @returns The versions as {@link changelogList} writes them, from `CHANGELOG.md` and the catalog on disk.
 *
 * @example
 * ```ts
 * changelogMarkdown().startsWith('## ') // => true
 * ```
 */
export function changelogMarkdown(): string {
  return changelogList(readChangelog(), loadCatalog(), siteUrlFrom(process.env))
}
