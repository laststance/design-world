import { useEffect, useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import { DocsArticle } from './docs-article.tsx'
import {
  ARTICLE_SCROLLER_CLASS,
  ASSISTANT_BUTTON_CLASS,
  OPEN_PANEL_SCRIM_CLASS,
} from './docs-class-names.ts'
import {
  activeHeadingOf,
  docsReducer,
  initialDocsState,
  OUTLINE_HEADINGS,
} from './docs-model.ts'
import { DocsHeader, DocsOutline, DocsTree } from './docs-parts.tsx'
import { DOCS_STATES } from './docs-states.tsx'

/** The room kept under the top of the scroller when the outline scrolls the article to a heading, in pixels. */
const JUMP_MARGIN_PX = 16

/**
 * Holy grail layout, Docs page with tree, article and outline: a made-up manual. The header runs across the top, and
 * three jobs stand in three columns under it: the tree at the start shows where the page is in the whole manual, the
 * article in the middle is set at a reading width with two callouts of different weight (a quiet note and a warning with
 * an icon and a label), and the outline at the end lists only this page's headings and follows the scroll. The article
 * comes first in the source order of the three. Below 896 px the tree and the outline fold into two buttons under the
 * header and open as panels over the article; Escape puts a panel away. A floating button for an assistant stays at the
 * foot of the scroller, clear of the text. Links to other pages only say what they would open.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `holy-grail-layout--docs-three-column`. The state a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <DocsThreeColumn />
 * ```
 */
export default function DocsThreeColumn(): ReactElement {
  const [state, dispatch] = useReducer(docsReducer, undefined, initialDocsState)
  const articleRef = useRef<HTMLDivElement>(null)
  // The outline follows the article: a scroll of the screen's one scroller moves the heading being read
  useEffect(() => {
    const scroller = articleRef.current?.closest('main')
    // The scroller is there once the screen is drawn
    if (scroller === null || scroller === undefined) {
      return undefined
    }
    const follow = (): void => {
      const origin = scroller.getBoundingClientRect().top
      const isAtEnd =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
      dispatch({
        type: 'read',
        headingId: activeHeadingOf(
          OUTLINE_HEADINGS.map((heading) => ({
            id: heading.id,
            top:
              (document.getElementById(heading.id)?.getBoundingClientRect()
                .top ?? 0) - origin,
          })),
          isAtEnd,
        ),
      })
    }
    scroller.addEventListener('scroll', follow, { passive: true })
    return (): void => {
      scroller.removeEventListener('scroll', follow)
    }
  }, [])
  const jump = (headingId: string): void => {
    const scroller = articleRef.current?.closest('main')
    const heading = document.getElementById(headingId)
    // Both ends of the jump are on the page once it is drawn
    if (scroller !== null && scroller !== undefined && heading !== null) {
      const distance =
        heading.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top
      scroller.scrollTo({ top: scroller.scrollTop + distance - JUMP_MARGIN_PX })
    }
    dispatch({ type: 'close-panel' })
  }
  const putAway = (event: KeyboardEvent<HTMLElement>): void => {
    // Escape puts a panel that lies over the article away
    if (event.key === 'Escape' && state.panel !== null) {
      dispatch({ type: 'close-panel' })
    }
  }
  const part = { state, dispatch, onEscape: putAway }
  return (
    <>
      <AppScreen
        aside={<DocsOutline {...part} onJump={jump} />}
        hasRail={false}
        mainClassName={`${ARTICLE_SCROLLER_CLASS} ${state.panel === null ? '' : OPEN_PANEL_SCRIM_CLASS}`}
        start={<DocsTree {...part} />}
        top={<DocsHeader {...part} />}
      >
        <div ref={articleRef}>
          <DocsArticle dispatch={dispatch} message={state.message} />
        </div>
        <div className="sticky bottom-3 z-10 mt-auto flex justify-end px-2 pb-1">
          <div className="relative">
            {state.isAssistantOpen ? (
              <p
                className="absolute right-0 bottom-full mb-2 w-64 rounded-xl border border-white/15 bg-slate-900 p-3 text-sm text-slate-200 shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
                id="docs-assistant-note"
                role="status"
              >
                The guide would answer from this page only. Nothing is sent.
              </p>
            ) : null}
            <button
              aria-controls="docs-assistant-note"
              aria-expanded={state.isAssistantOpen}
              aria-label="Ask the guide"
              className={ASSISTANT_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'toggle-assistant' })
              }}
              type="button"
            >
              <ScreenIcon className="size-5" name="sparkle" />
            </button>
          </div>
        </div>
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the docs layout, held still and named. The live screen above is the real thing: open a group of the tree, scroll the article, press a heading of the outline, or narrow the window."
          states={DOCS_STATES}
        />
      </div>
    </>
  )
}
