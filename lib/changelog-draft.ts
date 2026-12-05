import type { Entry } from './catalog.ts'
import { NOT_RUN } from './changelog.ts'
import type { Changelog, ChangelogVersion } from './changelog.ts'
import { AREA_IDS } from './schemas.ts'

/** What the draft counts in the catalog of the commit the version stands on: its entries and its variants. */
interface DraftCatalog {
  readonly entries: readonly Pick<Entry, 'area' | 'file' | 'title'>[]
  readonly variants: readonly unknown[]
}

/** What the next version is made from besides the catalog. */
interface DraftInput {
  /** The catalog of the commit the version stands on. */
  readonly catalog: DraftCatalog
  /** The changelog as it stands, whose newest version the next one follows. */
  readonly changelog: Changelog
  /**
   * The files of the entries added since the last tag, as paths from the project's root (`git diff` names them); a file
   * that is no entry of the catalog, such as an area's index page, adds no name.
   */
  readonly addedFiles: readonly string[]
  /** The day of the version, `YYYY-MM-DD`. */
  readonly date: string
  /** The commit the version stands on. */
  readonly commit: string
}

/**
 * Names the version that follows the newest one of the changelog: `v1` after the Baseline or in an empty changelog,
 * otherwise the next number.
 *
 * @param changelog - The changelog.
 * @returns The next version's label.
 *
 * @example
 * ```ts
 * nextVersionLabel({ versions: [{ label: 'v2' }, { label: 'v1' }] }) // => 'v3'
 * nextVersionLabel({ versions: [{ label: 'Baseline' }] }) // => 'v1'
 * ```
 */
export function nextVersionLabel(changelog: Changelog): string {
  const newest = changelog.versions[0]?.label ?? 'Baseline'
  // Only a numbered version has a number to go on from; the Baseline and an empty file start at 1
  return newest === 'Baseline' ? 'v1' : `v${Number(newest.slice(1)) + 1}`
}

/**
 * Makes the section of the next version from the catalog and from what git says was added: how many entries and
 * variants there are, how many entries each area has, which names were added to each area since the last tag, and the
 * four reviews as "not run", for the person who runs them to replace with their counts.
 *
 * `pnpm changelog:draft` calls it, with the files `git diff` lists; tests call it with plain catalogs.
 *
 * @param input - The catalog, the changelog, the added files, the day and the commit.
 * @returns The version, ready for {@link formatVersion}. Areas stand in the Atlas's order and names by title.
 *
 * @example
 * ```ts
 * draftVersion({ catalog, changelog, addedFiles: ['content/atlas/components/toast.mdx'], date: '2026-12-06', commit: '1a2b3c4' })
 * // => { label: 'v1', entryCount: 3, added: [{ area: 'components', names: ['Toast'] }], … }
 * ```
 */
export function draftVersion(input: DraftInput): ChangelogVersion {
  const { catalog, changelog, addedFiles, date, commit } = input
  const entriesByArea = AREA_IDS.map((area) => ({
    area,
    count: catalog.entries.filter((entry) => entry.area === area).length,
  })).filter(({ count }) => count > 0)
  const added = AREA_IDS.map((area) => ({
    area,
    names: catalog.entries
      .filter((entry) => entry.area === area && addedFiles.includes(entry.file))
      .map((entry) => entry.title)
      .toSorted((first, second) => first.localeCompare(second, 'en')),
  })).filter(({ names }) => names.length > 0)
  return {
    label: nextVersionLabel(changelog),
    date,
    commit,
    entryCount: catalog.entries.length,
    variantCount: catalog.variants.length,
    liveAreaCount: entriesByArea.length,
    areaCount: AREA_IDS.length,
    findings: {
      'design-review': NOT_RUN,
      'visual-lint': NOT_RUN,
      'web-designer': NOT_RUN,
      'make-interfaces-feel-better': NOT_RUN,
    },
    entriesByArea,
    added,
  }
}
