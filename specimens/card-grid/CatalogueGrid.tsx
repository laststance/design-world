import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  GRID_CLASS,
  GRID_SCROLLER_CLASS,
  SEARCH_FIELD_CLASS,
} from './catalogue-class-names.ts'
import {
  catalogueReducer,
  catalogueStatus,
  filterConnectors,
  initialCatalogueState,
  pageCountOf,
  pageOf,
  widestStatuses,
} from './catalogue-model.ts'
import { CategoryRail, ConnectorCard, Pager } from './catalogue-parts.tsx'
import { CATALOGUE_STATES } from './catalogue-states.tsx'

/** The widest sentences the status can say, each laid out invisible under it, so that no press makes the line taller. */
const RESERVED_STATUSES = widestStatuses()

/**
 * Card grid, Catalogue with category rail and pager: a made-up shelf of connectors. A rail of categories stands at the
 * start (a row of chips on a phone), the heading, the search field and the pager stay where they are, and only the grid
 * between them scrolls. Every card is as tall as the next, because the description is clamped to three lines, and a page holds 24 of them, so that at a laptop's width the grid is taller than its window and is the one box that scrolls. Choosing a
 * category or typing in the search narrows the catalogue and goes back to page one; the count is said in a live region
 * beside the heading and an empty result says so. Pressing a card only says which one it was, in the same line, which
 * keeps the room of its widest sentence from the first frame and forgets the press when the cards on screen change.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `card-grid--catalogue-with-category-rail`. The state a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <CatalogueGrid />
 * ```
 */
export default function CatalogueGrid(): ReactElement {
  const [state, dispatch] = useReducer(
    catalogueReducer,
    undefined,
    initialCatalogueState,
  )
  const scrollerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const matches = filterConnectors(state.categoryId, state.query)
  const pageCount = pageCountOf(matches.length)
  // A new page, a new category or a new search starts the grid at its top
  useEffect(() => {
    // The scroller exists once the first page is drawn
    if (scrollerRef.current !== null) {
      scrollerRef.current.scrollTop = 0
    }
  }, [state.page, state.categoryId, state.query])
  return (
    <>
      <AppScreen
        hasRail={false}
        mainClassName="bg-neutral-50 text-neutral-900"
        start={
          <CategoryRail categoryId={state.categoryId} dispatch={dispatch} />
        }
      >
        <div className="flex shrink-0 flex-col gap-2 border-b border-neutral-200 bg-white p-4 pb-3">
          {/* The count follows the heading (under it on a phone), and its held room stretches after its words, never before them */}
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-x-4">
            <h1 className="text-xl font-semibold">Connectors</h1>
            <div className="grid sm:mt-1">
              {/* One invisible copy of each widest sentence, broken into lines as the live paragraph is: the cell is as tall as the tallest of them */}
              {RESERVED_STATUSES.map((sentence) => (
                <span
                  aria-hidden="true"
                  className="invisible col-start-1 row-start-1 text-sm tabular-nums [text-wrap-style:pretty] before:content-[attr(data-sentence)]"
                  data-sentence={sentence}
                  key={sentence}
                />
              ))}
              <p
                className="col-start-1 row-start-1 text-sm text-neutral-600 tabular-nums"
                role="status"
              >
                {catalogueStatus(state)}
              </p>
            </div>
          </div>
          <div className="relative">
            <ScreenIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-600"
              name="search"
            />
            <input
              aria-label="Search connectors"
              className={SEARCH_FIELD_CLASS}
              data-specimen-start=""
              onChange={(event) => {
                dispatch({ type: 'search', query: event.target.value })
              }}
              placeholder="Search connectors"
              ref={searchRef}
              type="search"
              value={state.query}
            />
          </div>
        </div>
        <div
          aria-label="Connector results"
          className={GRID_SCROLLER_CLASS}
          ref={scrollerRef}
          role="region"
          tabIndex={0}
        >
          {matches.length === 0 ? (
            <div className="grid place-items-center gap-3 p-8 text-center text-sm text-neutral-700">
              <p>No connector matches &quot;{state.query}&quot;.</p>
              <button
                className="min-h-11 rounded-lg border border-neutral-300 bg-white px-4 font-medium text-neutral-900 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 active:brightness-[0.82]"
                onClick={() => {
                  dispatch({ type: 'search', query: '' })
                  // The button goes with the empty result: the focus goes to the search field it cleared, never to the page body
                  searchRef.current?.focus()
                }}
                type="button"
              >
                Clear search
              </button>
            </div>
          ) : (
            <ul className={GRID_CLASS}>
              {pageOf(state).map((item) => (
                <ConnectorCard
                  item={item}
                  key={item.id}
                  onOpen={(id) => {
                    dispatch({ type: 'press', id })
                  }}
                />
              ))}
            </ul>
          )}
        </div>
        <Pager dispatch={dispatch} page={state.page} pageCount={pageCount} />
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the catalogue, held still and named. The live screen above is the real thing: choose a category, type in the search, step the pager or press a card."
          states={CATALOGUE_STATES}
        />
      </div>
    </>
  )
}
