import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  COUNT_CHIP_CLASS,
  LAUNCHER_SIDEBAR_CLASS,
  NAV_CHILDREN_CLASS,
  NAV_ROW_CLASS,
  SIDEBAR_SEARCH_CLASS,
} from './launcher-class-names.ts'
import { NAV_ROWS } from './launcher-model.ts'
import type { LauncherAction, LauncherState } from './launcher-model.ts'

/** What {@link LauncherSidebar} draws. */
interface LauncherSidebarProps {
  /** What the launcher remembers. */
  readonly state: LauncherState
  /** What a press does. */
  readonly dispatch: Dispatch<LauncherAction>
  /** Classes that place the sidebar: over the page on a phone, a column from 768 px. */
  readonly placeClassName: string
  /** What Escape does while the sidebar lies over the page. */
  readonly onEscape: (event: KeyboardEvent<HTMLElement>) => void
}

/**
 * The launcher's sidebar: the brand, a search field, a navigation whose groups open in place and carry counts in chips,
 * and at its foot a Settings row and the signed-in person's row with a plan chip. The Home row is the current page.
 * Every link only says what it would open.
 *
 * The launcher puts it in the screen's start column, where it lies over the page below 768 px.
 *
 * @param props - The state, the dispatcher, the placing classes and the Escape handler.
 * @returns The sidebar's `nav`.
 *
 * @example
 * ```tsx
 * <LauncherSidebar dispatch={dispatch} onEscape={putAway} placeClassName="md:w-64" state={state} />
 * ```
 */
export function LauncherSidebar({
  state,
  dispatch,
  placeClassName,
  onEscape,
}: LauncherSidebarProps): ReactElement {
  return (
    <nav
      aria-label="Main"
      className={`${state.isSidebarOpen ? 'flex' : 'hidden'} ${placeClassName} ${LAUNCHER_SIDEBAR_CLASS}`}
      data-open={state.isSidebarOpen ? '' : undefined}
      data-specimen-overlay=""
      id="launcher-sidebar"
      onKeyDown={onEscape}
    >
      <div className="flex items-center gap-3 px-1 pb-2">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-xl bg-violet-700 text-base font-bold text-white"
        >
          F
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-base font-semibold">Foldwork</span>
          <span className="text-xs text-neutral-600">Studio suite</span>
        </span>
      </div>
      <div className="relative pb-2">
        <ScreenIcon
          className="pointer-events-none absolute top-[calc(50%-0.25rem)] left-3 size-4 -translate-y-1/2 text-neutral-600"
          name="search"
        />
        <input
          aria-label="Search the suite"
          className={SIDEBAR_SEARCH_CLASS}
          placeholder="Search"
          type="search"
        />
      </div>
      <ul className="flex flex-col gap-0.5">
        {NAV_ROWS.map((row) => {
          const isOpen = state.openNavIds.includes(row.id)
          // A row with children is a button that opens them; a row without is the page's own link
          if (row.children === undefined) {
            return (
              <li key={row.id}>
                <a
                  aria-current="page"
                  className={NAV_ROW_CLASS}
                  href="#home"
                  onClick={(event) => {
                    event.preventDefault()
                    dispatch({ type: 'announce', message: 'You are on Home.' })
                  }}
                >
                  <ScreenIcon className="size-5 shrink-0" name={row.icon} />
                  <span className="flex-1">{row.label}</span>
                </a>
              </li>
            )
          }
          return (
            <li key={row.id}>
              <button
                aria-controls={`launcher-nav-${row.id}`}
                aria-expanded={isOpen}
                className={NAV_ROW_CLASS}
                onClick={() => {
                  dispatch({ type: 'toggle-nav', id: row.id })
                }}
                type="button"
              >
                <ScreenIcon className="size-5 shrink-0" name={row.icon} />
                <span className="flex-1">{row.label}</span>
                {row.count === undefined ? null : (
                  <span className={COUNT_CHIP_CLASS}>{row.count}</span>
                )}
                <ScreenIcon
                  className="size-4 shrink-0 text-neutral-600"
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                />
              </button>
              <ul
                className={NAV_CHILDREN_CLASS}
                hidden={!isOpen}
                id={`launcher-nav-${row.id}`}
              >
                {row.children.map((child) => (
                  <li key={child}>
                    <a
                      className={`${NAV_ROW_CLASS} font-normal`}
                      href={`#${child.toLowerCase().replaceAll(' ', '-')}`}
                      onClick={(event) => {
                        event.preventDefault()
                        dispatch({
                          type: 'announce',
                          message: `${child} would open here.`,
                        })
                      }}
                    >
                      {child}
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      <div className="mt-auto flex flex-col gap-0.5 border-t border-neutral-200 pt-2">
        <a
          className={NAV_ROW_CLASS}
          href="#settings"
          onClick={(event) => {
            event.preventDefault()
            dispatch({ type: 'announce', message: 'Settings would open here.' })
          }}
        >
          <ScreenIcon className="size-5 shrink-0" name="sliders" />
          Settings
        </a>
        <div className="flex min-h-11 items-center gap-3 px-3 text-sm font-medium">
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-full bg-neutral-200 text-xs font-semibold"
          >
            W
          </span>
          <span className="flex-1">Wren</span>
          <span className={COUNT_CHIP_CLASS}>Plus</span>
        </div>
      </div>
    </nav>
  )
}
