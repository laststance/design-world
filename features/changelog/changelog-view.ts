import { entryTitled } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { REVIEWS } from '../../lib/changelog.ts'
import type { Changelog, ChangelogVersion } from '../../lib/changelog.ts'
import { AREA_IDS, AREA_LABELS } from '../../lib/schemas.ts'
import type { AreaId } from '../../lib/schemas.ts'
import { REPOSITORY_URL } from '../../lib/site.ts'

/** One name a version added, with the address of its entry while the catalog has an entry of that name. */
interface NameView {
  readonly name: string
  /** The entry's page; none for a name that no entry carries now (it was renamed or taken out later). */
  readonly address?: string
}

/** The names a version added to one area. */
interface AreaNamesView {
  readonly area: AreaId
  readonly label: string
  readonly names: readonly NameView[]
}

/** One version as a row of the page shows it. */
interface VersionRowView {
  /** The version's label in lowercase (`v1`, `baseline`): a stable name for the row. */
  readonly id: string
  readonly label: string
  /** The day, `YYYY-MM-DD`, for the `datetime` of the row's time. */
  readonly date: string
  /** The day as a reader reads it, `Dec 3, 2026`. */
  readonly dateLabel: string
  /** The row's heading: the version and how many entries it holds. */
  readonly title: string
  /** The line under the heading: variants, areas and names added. */
  readonly summary: string
  /** Each review with its count of findings, or "not run". */
  readonly findings: readonly {
    readonly label: string
    readonly value: string
  }[]
  /** The entries of each area, in the Atlas's order. */
  readonly entriesByArea: readonly {
    readonly label: string
    readonly count: number
  }[]
  /** The names added, area by area. */
  readonly added: readonly AreaNamesView[]
  /** How many names the version added in all. */
  readonly addedCount: number
  /** The commit the version stands on, as a link's words. */
  readonly commitLabel: string
  /** The commit's page on the repository's host. */
  readonly commitAddress: string
}

/** What the changelog page shows: the rows, newest first, and the areas the filter offers. */
interface ChangelogView {
  readonly rows: readonly VersionRowView[]
  /** The areas some version added a name to, in the Atlas's order: an area no version added to would filter to nothing. */
  readonly areaFilters: readonly {
    readonly id: AreaId
    readonly label: string
  }[]
}

/**
 * Writes a count with its noun, one or many.
 *
 * @param count - The number.
 * @param one - The noun for exactly 1.
 * @param many - The noun for any other number.
 * @returns The count and the noun.
 *
 * @example
 * ```ts
 * plural(1, 'entry', 'entries') // => '1 entry'
 * plural(400, 'entry', 'entries') // => '400 entries'
 * ```
 */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/**
 * Writes a day as a reader reads it: month, day and year, in the reader's own calendar day whatever the machine's
 * time zone.
 *
 * @param date - The day, `YYYY-MM-DD`.
 * @returns The day, such as `Dec 3, 2026`.
 *
 * @example
 * ```ts
 * dayLabel('2026-12-03') // => 'Dec 3, 2026'
 * ```
 */
export function dayLabel(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

/**
 * Turns one version of the file into the row the page shows.
 *
 * @param version - The version.
 * @param catalog - The catalog, which says which names are entries to link.
 * @returns The row.
 */
function rowOf(version: ChangelogVersion, catalog: Catalog): VersionRowView {
  const addedCount = version.added.reduce(
    (total, { names }) => total + names.length,
    0,
  )
  return {
    id: version.label.toLowerCase(),
    label: version.label,
    date: version.date,
    dateLabel: dayLabel(version.date),
    title: `${version.label}: ${plural(version.entryCount, 'entry', 'entries')}`,
    summary: [
      plural(version.variantCount, 'variant', 'variants'),
      `${version.liveAreaCount} of ${version.areaCount} areas`,
      `${plural(addedCount, 'name', 'names')} added`,
    ].join(' · '),
    findings: REVIEWS.map(({ id, label }) => ({
      label,
      value: String(version.findings[id]),
    })),
    entriesByArea: version.entriesByArea.map(({ area, count }) => ({
      label: AREA_LABELS[area],
      count,
    })),
    added: version.added.map(({ area, names }) => ({
      area,
      label: AREA_LABELS[area],
      names: names.map((name) => ({
        name,
        address: entryTitled(catalog, name)?.address,
      })),
    })),
    addedCount,
    commitLabel: `Commit ${version.commit}`,
    commitAddress: `${REPOSITORY_URL}/commit/${version.commit}`,
  }
}

/**
 * Works out what the changelog page shows from the file and the catalog: a row for each version, newest first, and
 * the areas the filter offers.
 *
 * `Changelog.astro` calls it while the page renders at build time.
 *
 * @param changelog - The changelog read from `CHANGELOG.md`.
 * @param catalog - The catalog, which says which names are entries to link.
 * @returns The rows and the filter's areas.
 *
 * @example
 * ```ts
 * changelogView(changelog, catalog).rows[0]?.title // => 'Baseline: 2 entries'
 * ```
 */
export function changelogView(
  changelog: Changelog,
  catalog: Catalog,
): ChangelogView {
  const areasWithNames = new Set(
    changelog.versions.flatMap((version) =>
      version.added.map(({ area }) => area),
    ),
  )
  return {
    rows: changelog.versions.map((version) => rowOf(version, catalog)),
    areaFilters: AREA_IDS.filter((area) => areasWithNames.has(area)).map(
      (area) => ({ id: area, label: AREA_LABELS[area] }),
    ),
  }
}
