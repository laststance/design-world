import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'

import {
  currentSearch,
  subscribeToFilters,
  writeFilters,
} from './variants-address.ts'
import {
  markFiltersFromSearch,
  unmarkFiltersFromAddress,
} from './variants-filter-line.ts'
import {
  countLine,
  facetCounts,
  filtersOfSearch,
  isFiltered,
  keptTiles,
  NO_FILTERS,
  searchOfFilters,
  withFilter,
} from './variants-filters.ts'
import type {
  Facet,
  FacetOption,
  FacetOptions,
  TileFacets,
} from './variants-filters.ts'
import { showKeptTiles } from './variants-tiles.ts'
import {
  firstTileAfterWindow,
  TILE_WINDOW,
  windowedTiles,
} from './variants-window.ts'

/** What the filter island is given: the page's facts, which the server worked out from the catalog. */
export interface VariantFiltersProps {
  /** Each tile's value in each facet, in the order of the tiles the page lists. */
  readonly facets: readonly TileFacets[]
  /** The values each facet offers. */
  readonly options: FacetOptions
  /** How many entries the variants belong to. */
  readonly entryCount: number
  /** The path of the page, which the address must still be at when the filters are written into it. */
  readonly indexPath: string
}

/** The words that name each facet's control. */
const FACET_LABELS: Readonly<Record<Facet, string>> = {
  origin: 'Origin',
  platform: 'Platform',
  area: 'Area',
}

/** Subscribes the island's store to the address of the page on screen. */
const subscribe = (onChange: () => void): (() => void) =>
  subscribeToFilters(window, onChange)

/** Reads the address's query on the page. */
const readSearch = (): string => currentSearch(window)

/** What the server renders and the island hydrates with: an address that names no filter. */
const readServerSearch = (): string => ''

/** The place under the tiles where "Show more" stands (`VariantsIndex.astro`): the tiles are the page's, not the island's. */
const MORE_PLACE = '[data-variants-more]'

/**
 * Subscribes a store to the moment the parser has read the whole page. `client:load` can start the island, which stands
 * above the tiles, while the parser is still in the list of a long page (#710).
 */
const subscribeToParse = (onChange: () => void): (() => void) => {
  document.addEventListener('DOMContentLoaded', onChange)
  return (): void => {
    document.removeEventListener('DOMContentLoaded', onChange)
  }
}

/** Whether the parser has read the whole page, so that every tile and the place under them are in it. */
const readIsPageWhole = (): boolean => document.readyState !== 'loading'

/** What the server renders and the island hydrates with: a page not yet read, so that no tile is touched. */
const readServerIsPageWhole = (): boolean => false

/** Finds the place under the tiles on the page, which is there once the parser has read past the tiles. */
const readMorePlace = (): Element | null => document.querySelector(MORE_PLACE)

/** What the server renders and the island hydrates with: no place yet, so no "Show more" in the server's HTML. */
const readServerMorePlace = (): Element | null => null

/** Subscribes to nothing: whether the island renders in the browser never changes once it does. */
const subscribeToNothing = (): (() => void) => () => undefined

/** Whether the island renders in the browser, with the address's filters: always, once it has hydrated. */
const readIsLive = (): boolean => true

/** What the server renders and the island hydrates with: the server's controls, which say "All". */
const readServerIsLive = (): boolean => false

/**
 * Adds up what a facet's values count: the number of variants the facet's "All" gives with the other facets as the
 * reader has them.
 *
 * @param counts - The count of each value of the facet.
 * @returns The sum of the counts.
 */
function sumOf(counts: ReadonlyMap<string, number>): number {
  return [...counts.values()].reduce((sum, count) => sum + count, 0)
}

/**
 * One value of a facet as a toggle: a pill that says how many variants it shows and whether it is the one chosen. It
 * carries the query of the address it asks for, which the inline line after the island reads to keep a press made
 * before the island has come (#882). The widest count it can show holds its room, unseen, in the words' cell, so that a
 * count of fewer digits leaves the pill as wide as it was: a press on one pill changes the counts of the others, and a
 * pill that narrowed slid every pill after it on its line, the one under the pointer too (#1037).
 *
 * {@link FacetChips} renders one for "All" and one for each value.
 *
 * @param props - What the toggle shows and does; `search`: the query of the address a press on it asks for; `widest`:
 *   the count it shows while no other facet is chosen, the most it can show.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <Chip count={12} isPressed={false} search="?origin=trial" widest={45} onPress={choose}>Trial</Chip>
 * ```
 */
function Chip({
  children,
  count,
  isPressed,
  search,
  widest,
  onPress,
}: {
  readonly children: ReactNode
  readonly count: number
  readonly isPressed: boolean
  readonly search: string
  readonly widest: number
  readonly onPress: () => void
}): ReactElement {
  return (
    <button
      aria-pressed={isPressed}
      className="pill variants-chip"
      data-filter-search={search}
      type="button"
      onClick={onPress}
    >
      <span className="variants-chip-room">
        <span className="variants-chip-label">
          {children} <span className="variants-chip-count">{count}</span>
        </span>
        <span
          aria-hidden="true"
          className="variants-chip-label variants-chip-widest"
        >
          {children} <span className="variants-chip-count">{widest}</span>
        </span>
      </span>
    </button>
  )
}

/**
 * A facet with few values (where a variant came from, what it runs on) as a row of toggles: "All" and one for each
 * value, the chosen one pressed. Each carries the number of variants it would show.
 *
 * {@link VariantFilters} renders one for each such facet.
 *
 * @param props - The facet, its values, their counts, what is chosen, and the query of the address each value asks for;
 *   `widestCounts`: each value's count while no other facet is chosen, the most each can show.
 * @returns The labelled group of toggles.
 *
 * @example
 * ```tsx
 * <FacetChips chosen={null} counts={counts} facet="origin" options={options.origin} searchOf={searchOf} widestCounts={widest} onChoose={choose} />
 * ```
 */
function FacetChips({
  chosen,
  counts,
  facet,
  options,
  searchOf,
  widestCounts,
  onChoose,
}: {
  readonly chosen: string | null
  readonly counts: ReadonlyMap<string, number>
  readonly facet: Facet
  readonly options: readonly FacetOption[]
  readonly searchOf: (value: string | null) => string
  readonly widestCounts: ReadonlyMap<string, number>
  readonly onChoose: (value: string | null) => void
}): ReactElement {
  const labelId = `variants-${facet}-label`
  return (
    <div aria-labelledby={labelId} className="variants-facet" role="group">
      <span className="variants-facet-label" id={labelId}>
        {FACET_LABELS[facet]}
      </span>
      <div className="variants-chips" data-chip-count={options.length + 1}>
        <Chip
          count={sumOf(counts)}
          isPressed={chosen === null}
          search={searchOf(null)}
          widest={sumOf(widestCounts)}
          onPress={() => {
            onChoose(null)
          }}
        >
          All
        </Chip>
        {options.map((option) => (
          <Chip
            key={option.value}
            count={counts.get(option.value) ?? 0}
            isPressed={chosen === option.value}
            search={searchOf(option.value)}
            widest={widestCounts.get(option.value) ?? 0}
            onPress={() => {
              onChoose(option.value)
            }}
          >
            {option.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}

/**
 * "Show more" under a long list, in the page's place for it (`[data-variants-more]`, under the tiles, which are the page's
 * own HTML), once the parser has read past the tiles and while the window holds fewer tiles than the filters keep.
 *
 * {@link VariantFilters} renders it.
 *
 * @param props - `isWanted`: the filters keep more tiles than the window shows; `onPress`: shows the next window.
 * @returns The pill in its place, or nothing.
 *
 * @example
 * ```tsx
 * <ShowMore isWanted={keptCount > shown} onPress={showMore} />
 * ```
 */
function ShowMore({
  isWanted,
  onPress,
}: {
  readonly isWanted: boolean
  readonly onPress: () => void
}): ReactNode {
  const morePlace = useSyncExternalStore(
    subscribeToParse,
    readMorePlace,
    readServerMorePlace,
  )
  // No place yet, or no tile past the window: no pill
  if (morePlace === null || !isWanted) {
    return null
  }
  return createPortal(
    <button
      className="pill variants-more-button"
      type="button"
      onClick={onPress}
    >
      Show more
    </button>,
    morePlace,
  )
}

/**
 * The Variants index's controls: where a variant came from and what it runs on as toggles, the area of its entry as a
 * list to pick from (a dozen values do not fit a row, and a phone's own picker does the picking), the number of
 * variants that show, and "Clear filters" while anything is chosen. It keeps what is chosen in the page's address
 * (`?origin=trial&area=components`) and hides the tiles that do not match, so that a filtered address reloads to the
 * same list, and Back from an entry that a tile opened returns to it. A long list shows its first {@link TILE_WINDOW}
 * tiles and a "Show more" pill under them (in the page's place for it, `[data-variants-more]`), which shows as many
 * more and moves the keyboard's focus to the first of them; other filters start the window anew.
 *
 * The tiles are the page's own HTML, not this island's: with no script the page lists every variant, and the line
 * above the controls ({@link VariantFiltersProps}) says that they will not answer. The island takes the tiles over only
 * once the parser has read the whole list: until then the marks on `<html>` hide the tiles the address rules out, also
 * those the parser has still to read, and the island writes each press into them ({@link markFiltersFromSearch}). Until
 * it renders the address's filters its controls are the server's, and the page's style hides them where the address
 * names a filter ({@link FILTERS_LIVE_MARK}).
 *
 * `VariantsIndex.astro` renders it with `client:load`.
 *
 * @param props - The page's facts.
 * @returns The controls.
 *
 * @example
 * ```tsx
 * <VariantFilters entryCount={117} facets={facets} indexPath="/variants" options={options} />
 * ```
 */
export function VariantFilters({
  entryCount,
  facets,
  indexPath,
  options,
}: VariantFiltersProps): ReactElement {
  const search = useSyncExternalStore(subscribe, readSearch, readServerSearch)
  const filters = useMemo(
    () => filtersOfSearch(search, options),
    [search, options],
  )
  const kept = useMemo(() => keptTiles(facets, filters), [facets, filters])
  const keptCount = kept.filter(Boolean).length
  const isChosen = isFiltered(filters)
  const [shown, setShown] = useState(TILE_WINDOW)
  const [windowSearch, setWindowSearch] = useState(search)
  // Other filters start the window anew, from the first tile they keep
  if (windowSearch !== search) {
    setWindowSearch(search)
    setShown(TILE_WINDOW)
  }
  const onScreen = useMemo(() => windowedTiles(kept, shown), [kept, shown])
  const isPageWhole = useSyncExternalStore(
    subscribeToParse,
    readIsPageWhole,
    readServerIsPageWhole,
  )
  // The search and this flip together, from the server's to the browser's, so live controls show the address's filters
  const isLive = useSyncExternalStore(
    subscribeToNothing,
    readIsLive,
    readServerIsLive,
  )
  const tileToFocus = useRef(-1)
  // The tiles are the page's HTML, outside React: after each render they follow what the address asks for
  useEffect(() => {
    keepTilesInStep(document, isPageWhole, onScreen, tileToFocus)
  }, [isPageWhole, onScreen])
  const showMore = (): void => {
    tileToFocus.current = firstTileAfterWindow(kept, shown)
    setShown(shown + TILE_WINDOW)
  }
  const choose = (facet: Facet, value: string | null): void => {
    writeFilters(window, withFilter(filters, facet, value), indexPath)
  }
  // The query of the address a value of a facet asks for, with the other facets as the reader has them
  const searchOf = (facet: Facet, value: string | null): string =>
    searchOfFilters(withFilter(filters, facet, value))
  const areaCounts = facetCounts(facets, filters, 'area')
  // The counts with no facet chosen are the most each pill can show, and hold each pill's width (#1037)
  const widestOrigin = facetCounts(facets, NO_FILTERS, 'origin')
  const widestPlatform = facetCounts(facets, NO_FILTERS, 'platform')
  return (
    <div
      className="variants-filters"
      data-variants-filters
      data-filters-live={isLive ? '' : undefined}
    >
      <p className="island-failed" role="status">
        Part of this page did not load: the filters may not answer. Load the
        page again.
      </p>
      <div className="variants-facets">
        <FacetChips
          chosen={filters.origin}
          counts={facetCounts(facets, filters, 'origin')}
          facet="origin"
          options={options.origin}
          searchOf={(value) => searchOf('origin', value)}
          widestCounts={widestOrigin}
          onChoose={(value) => {
            choose('origin', value)
          }}
        />
        <FacetChips
          chosen={filters.platform}
          counts={facetCounts(facets, filters, 'platform')}
          facet="platform"
          options={options.platform}
          searchOf={(value) => searchOf('platform', value)}
          widestCounts={widestPlatform}
          onChoose={(value) => {
            choose('platform', value)
          }}
        />
        <div className="variants-facet variants-facet-area">
          <label className="variants-facet-label" htmlFor="variants-area">
            {FACET_LABELS.area}
          </label>
          <select
            className="pill variants-select"
            id="variants-area"
            value={filters.area ?? ''}
            onChange={(event) => {
              choose('area', event.currentTarget.value || null)
            }}
          >
            <option data-filter-search={searchOf('area', null)} value="">
              {`All areas (${sumOf(areaCounts)})`}
            </option>
            {options.area.map((option) => (
              <option
                key={option.value}
                data-filter-search={searchOf('area', option.value)}
                value={option.value}
              >
                {`${option.label} (${areaCounts.get(option.value) ?? 0})`}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="variants-status">
        <p className="variants-count" role="status">
          {countLine(keptCount, facets.length, entryCount, isChosen)}
        </p>
        {isChosen && (
          <button
            className="pill variants-clear"
            type="button"
            onClick={() => {
              writeFilters(window, NO_FILTERS, indexPath)
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {keptCount === 0 && (
        <p className="variants-none">No variant matches these filters.</p>
      )}
      <ShowMore isWanted={keptCount > shown} onPress={showMore} />
    </div>
  )
}

/**
 * Keeps the page's tiles in step with what the address asks for and the window holds, after each render of
 * {@link VariantFilters}. Until the parser has read the whole list the marks on `<html>` hide the tiles: the island would
 * hide only the tiles read so far, and the rest would come in after the marks were gone, every one of them on screen, so
 * the island writes the address's filters into the marks instead, and a press shows at once on every tile, those still to
 * come too (#730). Once the list is whole the island hides the tiles itself, takes the head line's marks away, and after
 * "Show more" gives the keyboard's focus to the first tile it brought.
 *
 * @param page - The page's document.
 * @param isPageWhole - Whether the parser has read the whole list.
 * @param onScreen - For each tile in the page's order, whether it shows.
 * @param tileToFocus - The place of the tile that takes the focus after "Show more", or -1; it is reset once used.
 *
 * @example
 * ```ts
 * keepTilesInStep(document, true, [true, false, true], { current: -1 })
 * ```
 */
function keepTilesInStep(
  page: Document,
  isPageWhole: boolean,
  onScreen: readonly boolean[],
  tileToFocus: { current: number },
): void {
  // While the list is arriving the marks hide the tiles, and they follow each press
  if (!isPageWhole) {
    markFiltersFromSearch(page)
    return
  }
  showKeptTiles(page, onScreen)
  unmarkFiltersFromAddress(page)
  const tile = page.querySelectorAll('[data-variant-tile]')[tileToFocus.current]
  tileToFocus.current = -1
  // After "Show more" the keyboard's focus goes to the first tile it brought, where the list goes on
  if (tile !== undefined) {
    tile.querySelector<HTMLElement>('a')?.focus()
  }
}
