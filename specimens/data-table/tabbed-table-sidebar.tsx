import type { Dispatch, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { ScreenIconName } from '../shared/screen-icons.tsx'

import {
  PHONE_STRIP_CLASS,
  QUICK_ADD_CLASS,
  TABLE_NAV_ROW_CLASS,
  TABLE_SIDEBAR_CLASS,
} from './tabbed-table-class-names.ts'
import type { TableAction } from './tabbed-table-model.ts'

/** One row of the sidebar. */
interface SidebarRow {
  /** The row's name. */
  readonly label: string
  /** The drawing at its start. */
  readonly icon: ScreenIconName
}

/** The made-up main navigation. */
const MAIN_ROWS: readonly SidebarRow[] = [
  { label: 'Overview', icon: 'home' },
  { label: 'Plans', icon: 'layers' },
  { label: 'Reports', icon: 'chart' },
  { label: 'Projects', icon: 'folder' },
  { label: 'People', icon: 'users' },
]

/** The made-up library rows. */
const LIBRARY_ROWS: readonly SidebarRow[] = [
  { label: 'Files', icon: 'file' },
  { label: 'Templates', icon: 'book' },
  { label: 'Help', icon: 'chat' },
]

/**
 * Draws a list of the sidebar's rows as fake links: each says what it would open and goes nowhere.
 *
 * @param props - The rows, the current one's name and the dispatcher.
 * @returns The list.
 */
function RowList({
  rows,
  current,
  dispatch,
}: {
  readonly rows: readonly SidebarRow[]
  readonly current?: string
  readonly dispatch: Dispatch<TableAction>
}): ReactElement {
  return (
    <ul className="flex flex-col gap-0.5">
      {rows.map((row) => (
        <li key={row.label}>
          <a
            aria-current={row.label === current ? 'page' : undefined}
            className={TABLE_NAV_ROW_CLASS}
            href={`#${row.label.toLowerCase()}`}
            onClick={(event) => {
              event.preventDefault()
              dispatch({
                type: 'announce',
                message: `${row.label} would open here.`,
              })
            }}
          >
            <ScreenIcon className="size-5 shrink-0" name={row.icon} />
            {row.label}
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * The sidebar of the made-up planner: the brand, a filled Quick add button beside a small mail button, the main rows and a
 * labelled group of library rows. It stands from 768 px; a phone gets {@link PhoneStrip} in its place. The rows only say
 * what they would open.
 *
 * The tabbed table puts it in the screen's start column.
 *
 * @param props - The dispatcher.
 * @returns The sidebar's `nav`.
 *
 * @example
 * ```tsx
 * <TableSidebar dispatch={dispatch} />
 * ```
 */
export function TableSidebar({
  dispatch,
}: {
  readonly dispatch: Dispatch<TableAction>
}): ReactElement {
  return (
    <nav aria-label="Planner" className={TABLE_SIDEBAR_CLASS}>
      <p className="flex items-center gap-2 px-2 pb-2 text-base font-semibold">
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full border-2 border-white text-xs"
        >
          P
        </span>
        Pinewood
      </p>
      <div className="flex gap-2 pb-2">
        <button
          className={QUICK_ADD_CLASS}
          onClick={() => {
            dispatch({ type: 'add' })
          }}
          type="button"
        >
          <ScreenIcon className="size-4" name="plus" />
          Quick add
        </button>
      </div>
      <RowList current="Plans" dispatch={dispatch} rows={MAIN_ROWS} />
      <p className="px-3 pt-4 pb-1 text-xs font-medium text-neutral-400">
        Library
      </p>
      <RowList dispatch={dispatch} rows={LIBRARY_ROWS} />
    </nav>
  )
}

/**
 * The strip a phone shows in place of the sidebar: the brand and a Quick add button, so that the screen keeps its one
 * filled action where the sidebar is not drawn.
 *
 * The tabbed table puts it above the page's heading; it is hidden from 768 px.
 *
 * @param props - The dispatcher.
 * @returns The strip.
 *
 * @example
 * ```tsx
 * <PhoneStrip dispatch={dispatch} />
 * ```
 */
export function PhoneStrip({
  dispatch,
}: {
  readonly dispatch: Dispatch<TableAction>
}): ReactElement {
  return (
    <div className={PHONE_STRIP_CLASS}>
      <span className="flex-1 px-2 text-base font-semibold text-white">
        Pinewood
      </span>
      <button
        className={`${QUICK_ADD_CLASS} flex-none`}
        onClick={() => {
          dispatch({ type: 'add' })
        }}
        type="button"
      >
        <ScreenIcon className="size-4" name="plus" />
        Quick add
      </button>
    </div>
  )
}
