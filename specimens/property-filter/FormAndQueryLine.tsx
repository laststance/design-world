import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocusWherePressed } from '../shared/hand-focus.ts'

import { AppliedFilters } from './AppliedFilters.tsx'
import { FilterGroups } from './FilterGroups.tsx'
import { QueryLine } from './QueryLine.tsx'
import { focusAfterChipRemoval } from './search-dom.ts'
import {
  canClear,
  initialSearchState,
  keyOf,
  searchReducer,
  viewOf,
} from './search-state.ts'
import { SearchResults } from './SearchResults.tsx'
import { StateKey } from './StateKey.tsx'
import { StatusPanel } from './StatusPanel.tsx'
import { useLineStill } from './use-line-still.ts'
import { useIsNarrow, useIsSideBySide } from './use-media.ts'
import { useSettle } from './use-settle.ts'

/**
 * Advanced search, Form and query line: a fake application's search over forty invented posts, built two ways at once.
 * A form asks for all of these words, an exact phrase, any of these words, none of these words, tags, a language, the
 * account a post is from, to and mentions, a minimum of replies, likes and shares, and a range of days; the query line
 * above it writes the same search as one line of code as the form is filled in, and the form follows when the line is
 * edited. The applied filters are chips that each have a Remove button, with Clear all beside them. A field whose text
 * cannot be applied (a negative count, a To date before the From date) says why next to it and is left out. The search
 * settles after the form has held still, and the live region then says how many posts matched. On a phone the form's
 * groups are disclosures. A key under the results names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `property-filter--form-and-query-line`. The state a specimen starts in makes no difference here, so it takes no
 * props.
 *
 * @returns The fake application with its query line, its chips, its form, its results and its key.
 *
 * @example
 * ```tsx
 * <FormAndQueryLine />
 * ```
 */
export default function FormAndQueryLine(): ReactElement {
  const [state, dispatch] = useReducer(
    searchReducer,
    undefined,
    initialSearchState,
  )
  const view = viewOf(state)
  const isNarrow = useIsNarrow()
  const isSideBySide = useIsSideBySide()
  const lineRef = useRef<HTMLTextAreaElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  useSettle(keyOf(state.form), state.settled, dispatch)
  useLineStill(state.line, state.lineError !== state.lineErrorSaid, dispatch)

  return (
    // Beside the form the results stick 20px under the main area's top (`lg:top-5`), so its top scroll padding is no more
    // than that: under the document's 64px Chromium and WebKit scrolled the form back to bring the focused results out of
    // the padding (#959). The class needs `!`, since the document's rule stands outside Tailwind's layers.
    <AppScreen mainClassName="lg:scroll-pt-5!">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Search the design notes
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Nothing is sent: forty invented posts are searched in this page.
          </p>
        </header>
        <QueryLine
          error={state.lineErrorSaid}
          fieldRef={lineRef}
          onCaret={(caret) => {
            dispatch({ type: 'caret', caret })
          }}
          onChange={(text, caret) => {
            dispatch({ type: 'line', text, caret })
          }}
          onExample={() => {
            dispatch({ type: 'example' })
          }}
          onLeave={() => {
            dispatch({ type: 'line-left' })
          }}
          value={state.line}
        />
        <div ref={chipsRef}>
          <AppliedFilters
            canClear={canClear(state)}
            chips={view.chips}
            onClear={() => {
              // Focus moves to the line first, because the button that holds it is about to be disabled
              handFocusWherePressed(lineRef.current)
              dispatch({ type: 'cleared' })
            }}
            onRemove={(chip, index) => {
              // The chip is gone from the page before focus goes to the one that took its place
              flushSync(() => {
                dispatch({ type: 'chip-removed', chip })
              })
              focusAfterChipRemoval(chipsRef.current, index, lineRef.current)
            }}
          />
        </div>
        <StatusPanel message={view.message} phase={view.phase} />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <section aria-labelledby="filters-heading" className="min-w-0">
            <h2
              className="mb-3 text-base font-semibold text-neutral-50"
              id="filters-heading"
            >
              Filters
            </h2>
            <FilterGroups
              chips={view.chips}
              form={state.form}
              isNarrow={isNarrow}
              onChange={(name, value) => {
                dispatch({ type: 'field', name, value })
              }}
              onOpenChange={(open) => {
                dispatch({ type: 'sections', open })
              }}
              open={state.open}
              problems={view.problems}
            />
          </section>
          <SearchResults
            isSideBySide={isSideBySide}
            phase={view.phase}
            posts={view.posts}
            query={view.query}
          />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
