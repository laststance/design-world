import { useEffect, useLayoutEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  BROWSER_ICON_BUTTON_CLASS,
  BROWSER_PAGE_CLASS,
  BROWSER_SIDEBAR_CLASS,
  SPACE_TINT,
} from './tinted-tabs-class-names.ts'
import {
  activeTitleOf,
  initialTabsState,
  spaceOf,
  tabsReducer,
} from './tinted-tabs-model.ts'
import { AddressField, SpaceDots, TabList } from './tinted-tabs-parts.tsx'
import { TINTED_TABS_STATES } from './tinted-tabs-states.tsx'

/** The room under the tab on screen, above the sidebar's foot, when the sidebar brings it up on arrival: its padding. */
const SIDEBAR_FOOT_ROOM_PX = 12

/**
 * Sidebar layout, Tinted tab sidebar: a made-up browser whose tabs live in a translucent sidebar instead of a strip. The
 * address field is on top, then two pinned tiles, then the space's folders (rows that open in place) and loose tabs, then
 * a row of dots, one for each space. Choosing a space re-tints the sidebar and brings its tabs; the toggle at the top hides
 * the sidebar and leaves a button on the page to bring it back. The page behind is drawn blurred. Typing an address and
 * pressing Enter opens a tab with that title; nothing is loaded.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `sidebar-layout--tinted-tab-sidebar`. The state a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <TintedTabs />
 * ```
 */
export default function TintedTabs(): ReactElement {
  const [state, dispatch] = useReducer(tabsReducer, undefined, initialTabsState)
  const hideRef = useRef<HTMLButtonElement>(null)
  const showRef = useRef<HTMLButtonElement>(null)
  const hasToggled = useRef(false)
  const space = spaceOf(state.spaceId)
  const tint = SPACE_TINT[space.id]
  // A toggle that takes itself away hands the focus to the one that replaces it, so that it never falls to the page
  useEffect(() => {
    // Nothing moves on arrival
    if (!hasToggled.current) {
      return
    }
    ;(state.isSidebarOpen ? hideRef : showRef).current?.focus()
  }, [state.isSidebarOpen])
  const sidebarRef = useRef<HTMLElement>(null)
  // On arrival the sidebar shows the tab on screen whole: in a short window (a phone's stage, 342 by 576) the tab stood
  // under the sidebar's foot, where the page card begins, and only its top edge showed (#771)
  useLayoutEffect(() => {
    const sidebar = sidebarRef.current
    const current = sidebar?.querySelector<HTMLElement>('[aria-current="true"]')
    // A sidebar with no tab on screen has nothing to show
    if (
      sidebar === null ||
      sidebar === undefined ||
      current === null ||
      current === undefined
    ) {
      return
    }
    const hiddenPx =
      current.getBoundingClientRect().bottom -
      (sidebar.getBoundingClientRect().bottom - SIDEBAR_FOOT_ROOM_PX)
    // Only a tab that the sidebar's foot cuts is brought up, by what it lacks
    if (hiddenPx > 0) {
      sidebar.scrollTop += hiddenPx
    }
  }, [])
  const toggle = (): void => {
    hasToggled.current = true
    dispatch({ type: 'toggle-sidebar' })
  }
  return (
    <>
      <AppScreen
        hasRail={false}
        start={
          <aside
            aria-label="Browser sidebar"
            id="browser-sidebar"
            ref={sidebarRef}
            className={`${state.isSidebarOpen ? 'flex' : 'hidden'} ${BROWSER_SIDEBAR_CLASS} ${tint.sidebar}`}
          >
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="flex gap-1.5 px-1">
                <span className="size-3 rounded-full bg-white/30" />
                <span className="size-3 rounded-full bg-white/30" />
                <span className="size-3 rounded-full bg-white/30" />
              </span>
              <button
                aria-controls="browser-sidebar"
                aria-expanded="true"
                aria-label="Hide sidebar"
                className={`${BROWSER_ICON_BUTTON_CLASS} ml-auto`}
                data-specimen-start=""
                onClick={toggle}
                ref={hideRef}
                type="button"
              >
                <ScreenIcon className="size-5" name="sidebar" />
              </button>
            </div>
            <AddressField dispatch={dispatch} />
            <TabList dispatch={dispatch} space={space} state={state} />
            <SpaceDots dispatch={dispatch} spaceId={space.id} />
          </aside>
        }
      >
        <div className={BROWSER_PAGE_CLASS} id="browser-page">
          <div
            aria-hidden="true"
            className={`absolute -inset-12 -z-10 bg-linear-to-br blur-3xl ${tint.page} motion-safe:transition-opacity`}
          />
          <div
            aria-hidden="true"
            className="absolute top-1/3 -right-8 -z-10 size-56 rounded-full bg-white/15 blur-3xl"
          />
          {state.isSidebarOpen ? null : (
            <button
              aria-controls="browser-sidebar"
              aria-expanded="false"
              aria-label="Show sidebar"
              className={`${BROWSER_ICON_BUTTON_CLASS} absolute top-3 left-3 bg-neutral-950/70`}
              data-specimen-start=""
              onClick={toggle}
              ref={showRef}
              type="button"
            >
              <ScreenIcon className="size-5" name="sidebar" />
            </button>
          )}
          <div className="m-auto max-w-xs rounded-2xl bg-neutral-950/75 px-5 py-4 text-center">
            <h1 className="text-lg font-semibold text-white">
              {activeTitleOf(state)}
            </h1>
            <p className="mt-1 text-sm text-neutral-300" role="status">
              {state.message} The page is drawn blurred, and the sidebar takes
              the space's tint.
            </p>
          </div>
        </div>
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the tab sidebar, held still and named. The live screen above is the real thing: choose a tab, open a folder, press a dot, hide the sidebar or type an address."
          states={TINTED_TABS_STATES}
        />
      </div>
    </>
  )
}
