import { useEffect, useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { countWords } from '../../lib/count-words.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'

import { ArticleCard } from './ArticleCard.tsx'
import {
  CHECK_LABEL_CLASS,
  CONTROLS_CLASS,
  CONTROL_BUTTON_CLASS,
  END_NOTE_CLASS,
  ERROR_NOTE_CLASS,
  FEED_CLASS,
  LAYOUT_CLASS,
  SCROLLER_CLASS,
  SKELETON_ROW_CLASS,
} from './class-names.ts'
import {
  ARTICLES,
  FEED_NAME,
  LOAD_MS,
  actionForKey,
  feedReducer,
  hasMore,
  initialFeedState,
  phaseOf,
  reportOf,
  setSizeOf,
} from './feed-model.ts'
import type { FeedState } from './feed-model.ts'
import { AttributesPanel, StatusPanel } from './FeedPanels.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Gives the focus to the first control inside a box: the first control after the feed, or before it.
 *
 * @param box - The element that holds the controls.
 */
function focusFirstControl(box: HTMLElement | null): void {
  box?.querySelector<HTMLElement>('button, input')?.focus()
}

/**
 * Names the button that asks for more articles: it is one button in one place, so that the focus stays on it from
 * Retry to the load that follows.
 *
 * @param state - The feed's state.
 * @returns Retry after a failure, a word of waiting while a load is on its way, else the plain request.
 */
function loadButtonName(state: FeedState): string {
  // After a failed load the same button says Retry
  if (state.hasFailed) {
    return 'Retry'
  }
  return state.isLoading ? 'Loading more…' : 'Load more articles'
}

/**
 * Feed: a made-up bulletin of articles inside an element with the `feed` role. Each article takes the focus and carries
 * its position and the size of the feed. Page Down and Page Up move between articles, Control+End and Control+Home leave
 * the feed for the control after it and before it, and Page Down on the last article loads more, which turns the feed
 * busy until they arrive. While more can load the size is -1; once the feed has ended it is the number of articles. A
 * check box makes the next load fail, so that the error and Retry show. A strip names what a screen reader would say.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `feed--articles`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the feed, its report and its key.
 *
 * @example
 * ```tsx
 * <Feed />
 * ```
 */
export default function Feed(): ReactElement {
  const [state, dispatch] = useReducer(feedReducer, undefined, initialFeedState)
  const beforeRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const feedRef = useRef<HTMLDivElement>(null)
  const afterRef = useRef<HTMLDivElement>(null)
  const report = reportOf(state)
  const setSize = setSizeOf(state)

  // A load takes a moment: when it is over, the articles come in, or the load fails once if the check box asked for it
  useEffect(() => {
    // Nothing is loading: there is no timer to start
    if (!state.isLoading) {
      return undefined
    }
    // The placeholder rows stand under the last article: bring them into view, so that the wait can be seen
    const scroller = scrollerRef.current
    // Only a scroller that exists can be moved
    if (scroller !== null) {
      scroller.scrollTop = scroller.scrollHeight
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'load-finished' })
    }, LOAD_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.isLoading])

  // The page is asked to give the focus to an article: a key moved to it, or the articles that Page Down asked for came
  useEffect(() => {
    // No article is asked for
    if (state.focusRequest === null) {
      return
    }
    const article = feedRef.current?.children.item(state.focusRequest)
    // Only an HTML element has a focus() to call
    if (article instanceof HTMLElement) {
      // A key moved the focus, so the article shows its ring and its bar whatever held the focus before: Firefox gives a
      // plain focus() the mark of a press that came first (issue #885)
      handFocus(article, { preventScroll: true })
      // The box brings the article whole into view, clear of its foot fade: the 64px scroll padding of every scroller
      // counts, where Firefox's own focus scroll left an article that showed in part under the fade (issue #885)
      article.scrollIntoView({ block: 'nearest' })
    }
  }, [state.focusRequest, state.loaded])

  /** Turns a key on an article into the feed's action, and moves the focus out of the feed where the action asks. */
  function handleKey(event: KeyboardEvent<HTMLElement>, index: number): void {
    const action = actionForKey(event.key, event.ctrlKey, index, state)
    // A key the feed does not take stays the browser's: a Tab, an arrow key that scrolls
    if (action === null) {
      return
    }
    event.preventDefault()
    dispatch(action)
    // Control+End and Control+Home hand the focus to a control outside the feed
    if (action.type === 'leave') {
      focusFirstControl(
        action.direction === 'after' ? afterRef.current : beforeRef.current,
      )
    }
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Feed</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            A feed loads more articles as you go. Tab to an article, then press
            Page Down to move through them.
          </p>
        </header>
        <StatusPanel
          announcement={report.announcement}
          message={state.message}
          phase={phaseOf(state)}
        />
        <div className={LAYOUT_CLASS}>
          <div className="grid min-w-0 gap-3">
            <h2
              className="text-base font-semibold text-neutral-50"
              id="feed-heading"
            >
              {FEED_NAME}
            </h2>
            <div ref={beforeRef}>
              <label className={CHECK_LABEL_CLASS}>
                <input
                  checked={state.failNext}
                  className="size-5 accent-sky-300"
                  onChange={() => {
                    dispatch({ type: 'toggle-fail' })
                  }}
                  type="checkbox"
                />
                Make the next load fail
              </label>
            </div>
            {/* The box scrolls, and Firefox makes a box that scrolls a Tab stop of its own: the Tab key goes to its
                articles instead (issue #885) */}
            <div className={SCROLLER_CLASS} ref={scrollerRef} tabIndex={-1}>
              <div
                aria-busy={state.isLoading}
                aria-labelledby="feed-heading"
                className={FEED_CLASS}
                ref={feedRef}
                role="feed"
              >
                {ARTICLES.slice(0, state.loaded).map((article, index) => (
                  <ArticleCard
                    article={article}
                    index={index}
                    key={article.id}
                    onBlurred={() => {
                      dispatch({ type: 'blurred' })
                    }}
                    onFocused={(focused) => {
                      dispatch({ type: 'focused', index: focused })
                    }}
                    onKey={handleKey}
                    setSize={setSize}
                  />
                ))}
              </div>
              {state.isLoading ? (
                <div aria-hidden="true">
                  <div className={SKELETON_ROW_CLASS} />
                  <div className={SKELETON_ROW_CLASS} />
                  <div className={SKELETON_ROW_CLASS} />
                </div>
              ) : null}
              {hasMore(state) ? null : (
                <p className={END_NOTE_CLASS}>
                  End of the bulletin:{' '}
                  {countWords(state.loaded, 'article', 'articles')}.
                </p>
              )}
            </div>
            <div className={CONTROLS_CLASS} ref={afterRef}>
              {hasMore(state) ? (
                <button
                  aria-disabled={state.isLoading}
                  className={CONTROL_BUTTON_CLASS}
                  onClick={() => {
                    dispatch({ type: 'load', isFocusFollowing: false })
                  }}
                  type="button"
                >
                  {loadButtonName(state)}
                </button>
              ) : null}
              <button
                className={CONTROL_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'start-over' })
                }}
                type="button"
              >
                Start over
              </button>
              {state.hasFailed ? (
                <p className={ERROR_NOTE_CLASS} role="alert">
                  Could not load more articles.
                </p>
              ) : null}
            </div>
          </div>
          <AttributesPanel report={report} />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
