import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus, handFocusWherePressed } from '../shared/hand-focus.ts'

import {
  BUTTON_CLASS,
  COLUMN_CLASS,
  DEMO_BOX_CLASS,
  FIELD_CLASS,
  FOOTER_CLASS,
  FOOTER_LINK_CLASS,
  PAGE_CLASS,
  SCROLLER_CLASS,
  STATUS_PANEL_CLASS,
  SWITCH_BOX_CLASS,
  SWITCH_LABEL_CLASS,
} from './class-names.ts'
import {
  LOAD_MS,
  hasMore,
  initialListState,
  listReducer,
  stateNameOf,
} from './list-model.ts'
import { ListBody } from './ListBody.tsx'
import { StateKey } from './StateKey.tsx'
import { useEndInView } from './use-end-in-view.ts'

/**
 * Says whether a button inside the scroller holds the focus: the Load more button, the Try again button or Clear search.
 *
 * It is how a load by view tells the reader who scrolls from the reader whose Tab key has just brought the focus to a
 * button at the list's end. The browser scrolls a focused button into view, which brings the end into view with it; a
 * load that then started by itself would take the button away and the focus with it.
 *
 * Called by the observer's callback in {@link LoadMore}, each time the end comes into view.
 *
 * @param scroller - The scrolling box that holds the list, `null` before it is on the page.
 * @returns Whether the focused element is a button of the scroller.
 *
 * @example
 * ```ts
 * isButtonOfListFocused(scrollerRef.current) // => true while Load more has the focus
 * ```
 */
function isButtonOfListFocused(scroller: HTMLElement | null): boolean {
  const focused = document.activeElement
  return (
    scroller !== null &&
    focused instanceof HTMLButtonElement &&
    scroller.contains(focused)
  )
}

/**
 * Infinite scroll, Load more: a list of made-up field notes in a scroller that loads its next batch by itself when its
 * end comes into view (an `IntersectionObserver`), with a visible Load more button as the keyboard's way and the
 * fallback. A load shows placeholder rows that keep the room; a failed load keeps what is on the page and offers Try
 * again; a search that matches nothing says so; the end of the results is a line of words. A live region says how many
 * notes are on the page after each change, a press of Load more hands the focus to the list it loads into while the
 * placeholders stand and then to the first new note, Clear search hands it to the search field it cleared, each with the
 * keyboard's ring only after a key, and the footer stands outside the scroller, with a link that skips to it. Switches
 * make the failure and the end-of-view loading happen on request, and a key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `infinite-scroll--load-more`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its list, its switches and its key.
 *
 * @example
 * ```tsx
 * <LoadMore />
 * ```
 */
export default function LoadMore(): ReactElement {
  const [state, dispatch] = useReducer(listReducer, undefined, initialListState)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // A load on its way holds one timer, which ends it after the wait a real request would take
  useEffect(() => {
    // At rest there is no load to end
    if (state.phase !== 'loading') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'settle' })
    }, LOAD_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.phase])

  // After a load the reader asked for by button, focus goes to the first new note
  useEffect(() => {
    // A load by view, or no load, leaves focus where it is
    if (state.focusId === null) {
      return
    }
    // The first new note stands where the press was, so a press's hand-over scrolls nothing; a key's brings it into view
    handFocusWherePressed(
      scrollerRef.current?.querySelector<HTMLElement>(
        `[data-item-id="${state.focusId}"]`,
      ),
    )
    dispatch({ type: 'focused' })
  }, [state.focusId])

  useEndInView(
    scrollerRef,
    sentinelRef,
    state.isAutoLoad && state.phase === 'idle' && hasMore(state),
    () => {
      // A reader whose focus is on a button of the list asked for its way (the keyboard's), and a load by view would
      // take that button away: the press loads the next batch, as it always does
      if (isButtonOfListFocused(scrollerRef.current)) {
        return
      }
      dispatch({ type: 'load', source: 'view' })
    },
  )

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={COLUMN_CLASS}>
          <h1 className="text-xl font-semibold text-neutral-50">Field notes</h1>
          <div>
            <label
              className="mb-1 block text-sm font-medium text-neutral-200"
              htmlFor="notes-search"
            >
              Search the notes
            </label>
            <input
              autoComplete="off"
              className={FIELD_CLASS}
              id="notes-search"
              onChange={(event) => {
                dispatch({ type: 'query', query: event.target.value })
              }}
              placeholder="Try map, survey or zzz"
              ref={searchRef}
              type="search"
              value={state.query}
            />
          </div>
          <div className={DEMO_BOX_CLASS}>
            <label className={SWITCH_LABEL_CLASS}>
              <input
                checked={state.isAutoLoad}
                className={SWITCH_BOX_CLASS}
                onChange={() => {
                  dispatch({ type: 'toggle-auto' })
                }}
                type="checkbox"
              />
              Load when the end comes into view
            </label>
            <label className={SWITCH_LABEL_CLASS}>
              <input
                checked={state.failNext}
                className={SWITCH_BOX_CLASS}
                onChange={() => {
                  dispatch({ type: 'toggle-failure' })
                }}
                type="checkbox"
              />
              Make the next load fail
            </label>
            <button
              className={BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'restart' })
                scrollerRef.current?.scrollTo({ top: 0 })
              }}
              type="button"
            >
              Start over
            </button>
            <button
              className={BUTTON_CLASS}
              data-scrolls-by-design="the button takes the reader past the list to the footer"
              onClick={() => {
                footerRef.current?.focus()
              }}
              type="button"
            >
              Skip to the footer
            </button>
          </div>
          <div className={STATUS_PANEL_CLASS}>
            <p className="text-neutral-300">
              State:{' '}
              <strong className="text-neutral-50">{stateNameOf(state)}</strong>
            </p>
            <p
              aria-live="polite"
              className="mt-1 text-neutral-100"
              role="status"
            >
              {state.announcement}
            </p>
          </div>
          <div
            aria-label="Field notes, loads more as you scroll"
            className={SCROLLER_CLASS}
            ref={scrollerRef}
            role="region"
            tabIndex={0}
          >
            <ListBody
              onClearSearch={() => {
                flushSync(() => {
                  dispatch({ type: 'query', query: '' })
                })
                // Clear search goes with the empty result it clears: the search field takes the focus, never the page
                // body (issue #626)
                handFocus(searchRef.current)
              }}
              onLoadByButton={() => {
                dispatch({ type: 'load', source: 'button' })
                // The button goes with its press while the placeholders stand: the list it loads into holds the focus until
                // the first new note takes it, never the page body
                handFocus(scrollerRef.current, { preventScroll: true })
              }}
              sentinelRef={sentinelRef}
              state={state}
            />
          </div>
          <footer
            aria-label="Page footer"
            className={FOOTER_CLASS}
            ref={footerRef}
            tabIndex={-1}
          >
            <span>Field notes, a made-up archive.</span>
            <a
              className={FOOTER_LINK_CLASS}
              data-scrolls-by-design="the link takes the reader back up to the search field"
              href="#notes-search"
            >
              Back to the search
            </a>
          </footer>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
