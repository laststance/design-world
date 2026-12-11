import { useReducer, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  SIDEBAR_PLACE_CLASS,
  SIDEBAR_SLOT_CLASS,
} from '../shared/screen-class-names.ts'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import { useMediaMatch } from '../shared/use-media-match.ts'

import {
  SIDEBAR_CLASS,
  STRIP_CLASS,
  TOGGLE_CLASS,
} from './grouped-sidebar-class-names.ts'
import {
  findPage,
  initialSidebarState,
  sidebarReducer,
} from './grouped-sidebar-model.ts'
import { GroupedSidebarPage } from './grouped-sidebar-page.tsx'
import {
  Breadcrumb,
  SidebarSections,
  WorkspaceSwitcher,
} from './grouped-sidebar-parts.tsx'
import { GROUPED_SIDEBAR_STATES } from './grouped-sidebar-states.tsx'

/** The window width under which the sidebar lies over the page: the width where {@link AppScreen}'s rail goes too. */
const NARROW_QUERY = '(max-width: 47.99rem)'

/**
 * Sidebar layout, Grouped sidebar: a made-up build tool's screen. The sidebar opens with a workspace switcher (a menu of
 * three workspaces), then groups its links under small section labels. A group opens in place with its pages on a guide
 * line, and several can stand open at once. The top strip pairs a button that hides and shows the sidebar with a
 * breadcrumb whose first level brings the sidebar back to the page. Below 768 px the sidebar lies over the page and starts
 * shut; Escape and choosing a page put it away. Nothing is saved.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `sidebar-layout--grouped-collapsible-sidebar`. The state a specimen starts in makes no difference to it, so it
 * takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <GroupedSidebar />
 * ```
 */
export default function GroupedSidebar(): ReactElement {
  const isNarrow = useMediaMatch(NARROW_QUERY)
  const [state, dispatch] = useReducer(
    sidebarReducer,
    isNarrow,
    initialSidebarState,
  )
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const found = findPage(state.currentId)
  const putAway = (event: KeyboardEvent<HTMLElement>): void => {
    // Escape puts a sidebar that lies over the page away, and the focus goes back to the toggle that opened it
    if (
      event.key === 'Escape' &&
      isNarrow &&
      state.isSidebarOpen &&
      !event.defaultPrevented
    ) {
      dispatch({ type: 'close-sidebar' })
      toggleRef.current?.focus()
    }
  }
  return (
    <>
      <AppScreen
        hasRail={false}
        // Every control stands in the sidebar and the top bar: the main area's words scroll in a phone's window, by the keyboard too
        isMainTabStop
        start={
          <div className={`${SIDEBAR_SLOT_CLASS} [--top-height:3rem]`}>
            <nav
              aria-label="Workspace"
              className={`${state.isSidebarOpen ? 'flex' : 'hidden'} ${SIDEBAR_PLACE_CLASS} ${SIDEBAR_CLASS}`}
              data-open={isNarrow && state.isSidebarOpen ? '' : undefined}
              data-specimen-overlay=""
              id="workspace-sidebar"
              onKeyDown={putAway}
            >
              <WorkspaceSwitcher
                dispatch={dispatch}
                popupHost={popupHost}
                workspaceId={state.workspaceId}
              />
              <SidebarSections
                dispatch={dispatch}
                isNarrow={isNarrow}
                state={state}
              />
            </nav>
          </div>
        }
        top={
          // The strip stands across the whole screen, above the sidebar's column, so that hiding or showing the sidebar
          // moves nothing in it: in the main area the toggle and the breadcrumb went 256px to the side, off the pointer
          // (#657)
          <header className={STRIP_CLASS}>
            <button
              aria-controls="workspace-sidebar"
              aria-expanded={state.isSidebarOpen}
              aria-label={state.isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              className={TOGGLE_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'toggle-sidebar' })
              }}
              ref={toggleRef}
              type="button"
            >
              <ScreenIcon className="size-5" name="sidebar" />
            </button>
            <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/15" />
            <Breadcrumb currentId={state.currentId} dispatch={dispatch} />
          </header>
        }
      >
        <div className="flex flex-col gap-4 p-4">
          <div>
            <h1 className="text-xl font-semibold text-white">
              {found?.page.label}
            </h1>
            <p className="mt-1 text-sm text-neutral-400" role="status">
              {state.message}
            </p>
          </div>
          <GroupedSidebarPage
            isSidebarShut={isNarrow && !state.isSidebarOpen}
          />
        </div>
        <div ref={setPopupHost} />
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the sidebar, held still and named. The live screen above is the real thing: press a group, choose a page, hide the sidebar or open the switcher."
          states={GROUPED_SIDEBAR_STATES}
        />
      </div>
    </>
  )
}
