import { Tabs } from '@base-ui/react/tabs'
import { useReducer, useRef } from 'react'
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
  BELL_COUNT_CLASS,
  LAUNCHER_STRIP_CLASS,
  MAIN_BUTTON_CLASS,
  OUTLINE_BUTTON_CLASS,
  STRIP_BUTTON_CLASS,
  TAB_CLASS,
  TAB_TRACK_CLASS,
} from './launcher-class-names.ts'
import {
  initialLauncherState,
  launcherReducer,
  TABS,
  visibleSections,
} from './launcher-model.ts'
import { LauncherBody } from './launcher-sections.tsx'
import { LauncherSidebar } from './launcher-sidebar.tsx'
import { LAUNCHER_STATES } from './launcher-states.tsx'

/** The window width under which the sidebar lies over the page. */
const NARROW_QUERY = '(max-width: 47.99rem)'

/**
 * Dashboard, Launcher-style home: a made-up creative suite's home page. A sidebar holds the brand, a search field and a
 * navigation whose rows open in place and carry counts; a strip across the top pairs the sidebar toggle with the title and
 * three icon buttons (the bell carries a count); segmented tabs choose what the page shows; a wide banner with two actions
 * leads, then the recent apps as cards with a star toggle and a full-width Open button, then the recent files and the
 * active projects side by side. Open and the other links only say what they would start. Below 768 px the sidebar lies
 * over the page and starts shut.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `dashboard--launcher-home`. The state
 * a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <LauncherHome />
 * ```
 */
export default function LauncherHome(): ReactElement {
  const isNarrow = useMediaMatch(NARROW_QUERY)
  const [state, dispatch] = useReducer(
    launcherReducer,
    isNarrow,
    initialLauncherState,
  )
  const toggleRef = useRef<HTMLButtonElement>(null)
  const putAway = (event: KeyboardEvent<HTMLElement>): void => {
    // Escape puts a sidebar that lies over the page away, and the focus goes back to the toggle
    if (event.key === 'Escape' && isNarrow && state.isSidebarOpen) {
      dispatch({ type: 'close-sidebar' })
      toggleRef.current?.focus()
    }
  }
  const announce = (message: string): void => {
    dispatch({ type: 'announce', message })
  }
  return (
    <>
      <AppScreen
        hasRail={false}
        mainClassName="bg-neutral-100 text-neutral-900"
        start={
          <div className={`${SIDEBAR_SLOT_CLASS} [--top-height:3.5rem]`}>
            <LauncherSidebar
              dispatch={dispatch}
              onEscape={putAway}
              placeClassName={SIDEBAR_PLACE_CLASS}
              state={state}
            />
          </div>
        }
        top={
          // The strip stands across the whole screen, above the sidebar's column, so that hiding the sidebar moves
          // nothing in it: in the main area the toggle went 256px to the side with the page, off the pointer (#657)
          <header className={LAUNCHER_STRIP_CLASS}>
            <button
              aria-controls="launcher-sidebar"
              aria-expanded={state.isSidebarOpen}
              aria-label={state.isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              className={STRIP_BUTTON_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'toggle-sidebar' })
              }}
              ref={toggleRef}
              type="button"
            >
              <ScreenIcon className="size-5" name="sidebar" />
            </button>
            <h1 className="min-w-0 flex-1 truncate px-2 text-lg font-semibold text-neutral-950">
              Weftquoll Studio
            </h1>
            <button
              aria-label="Sync status"
              className={STRIP_BUTTON_CLASS}
              onClick={() => {
                announce('Everything is saved.')
              }}
              type="button"
            >
              <ScreenIcon className="size-5" name="cloud" />
            </button>
            <button
              aria-label="Messages"
              className={`${STRIP_BUTTON_CLASS} max-sm:hidden`}
              onClick={() => {
                announce('Messages would open here.')
              }}
              type="button"
            >
              <ScreenIcon className="size-5" name="chat" />
            </button>
            <button
              aria-label="Notifications, 5 new"
              className={STRIP_BUTTON_CLASS}
              onClick={() => {
                announce('Notifications would open here.')
              }}
              type="button"
            >
              <ScreenIcon className="size-5" name="bell" />
              <span aria-hidden="true" className={BELL_COUNT_CLASS}>
                5
              </span>
            </button>
          </header>
        }
      >
        <Tabs.Root
          className="flex min-w-0 flex-col gap-4 p-4 md:p-6"
          onValueChange={(value) => {
            dispatch({ type: 'tab', id: String(value) })
          }}
          value={state.tabId}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* The track scrolls sideways on a phone, and Firefox makes a box that scrolls a Tab stop of its own before
                the tabs in it: the chosen tab is the track's one stop (#1102) */}
            <Tabs.List
              aria-label="Home sections"
              className={TAB_TRACK_CLASS}
              tabIndex={-1}
            >
              {TABS.map((tab) => (
                <Tabs.Tab className={TAB_CLASS} key={tab.id} value={tab.id}>
                  {tab.label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
            <div className="flex gap-2">
              <button
                className={OUTLINE_BUTTON_CLASS}
                onClick={() => {
                  announce('The installer would start here.')
                }}
                type="button"
              >
                Install app
              </button>
              <button
                className={MAIN_BUTTON_CLASS}
                onClick={() => {
                  announce('A new project would start here.')
                }}
                type="button"
              >
                <ScreenIcon className="size-4" name="plus" />
                New project
              </button>
            </div>
          </div>
          <p
            aria-live="polite"
            className="min-h-5 text-sm text-neutral-700"
            role="status"
          >
            {state.message}
          </p>
          {TABS.map((tab) => (
            <Tabs.Panel
              className="min-w-0"
              key={tab.id}
              tabIndex={-1}
              value={tab.id}
            >
              {/* Base UI keeps the panels it does not show, so only the one on screen holds the page, and no id stands twice */}
              {tab.id === state.tabId ? (
                <LauncherBody
                  dispatch={dispatch}
                  sections={visibleSections(tab.id)}
                  starredIds={state.starredIds}
                />
              ) : null}
            </Tabs.Panel>
          ))}
        </Tabs.Root>
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the launcher home, held still and named. The live screen above is the real thing: star an app, open a group of the navigation, choose a tab or hide the sidebar."
          states={LAUNCHER_STATES}
        />
      </div>
    </>
  )
}
