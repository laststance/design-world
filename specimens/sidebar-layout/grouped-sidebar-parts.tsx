import { Menu } from '@base-ui/react/menu'
import type { Dispatch, ReactElement } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  CRUMB_BUTTON_CLASS,
  CRUMB_CURRENT_CLASS,
  GROUP_ROW_CLASS,
  PAGE_LIST_CLASS,
  PAGE_ROW_CLASS,
  SECTION_LABEL_CLASS,
  SWITCHER_CLASS,
  TILE_CLASS,
} from './grouped-sidebar-class-names.ts'
import {
  findPage,
  PLATFORM_GROUPS,
  PROJECT_ROWS,
  PROJECTS_LABEL,
  WORKSPACES,
} from './grouped-sidebar-model.ts'
import type { SidebarAction, SidebarState } from './grouped-sidebar-model.ts'

/** What {@link WorkspaceSwitcher} draws. */
interface WorkspaceSwitcherProps {
  /** The id of the workspace the switcher shows. */
  readonly workspaceId: string
  /** Where the menu's popup is drawn: an element of the page's main area. */
  readonly popupHost: HTMLElement | null
  /** What the reader's choice does. */
  readonly dispatch: Dispatch<SidebarAction>
}

/**
 * The workspace switcher at the head of the sidebar: a button with the workspace's tile, its name over its plan and the
 * up-and-down chevrons, which opens a menu of the workspaces. Choosing one changes the name and the plan the button shows.
 *
 * The sidebar draws it once, above its first section.
 *
 * @param props - The workspace shown, the element the popup is drawn in, and the dispatcher.
 * @returns The switcher.
 *
 * @example
 * ```tsx
 * <WorkspaceSwitcher dispatch={dispatch} popupHost={host} workspaceId="brindle" />
 * ```
 */
export function WorkspaceSwitcher({
  workspaceId,
  popupHost,
  dispatch,
}: WorkspaceSwitcherProps): ReactElement {
  const workspace =
    WORKSPACES.find((candidate) => candidate.id === workspaceId) ??
    WORKSPACES[0]
  return (
    <Menu.Root>
      <Menu.Trigger className={SWITCHER_CLASS}>
        <span aria-hidden="true" className={TILE_CLASS}>
          {workspace?.initials}
        </span>
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate font-medium text-white">
            {workspace?.name}
          </span>
          <span className="truncate text-xs text-neutral-400">
            {workspace?.plan}
          </span>
        </span>
        <ScreenIcon
          className="size-4 shrink-0 text-neutral-400"
          name="chevrons-updown"
        />
      </Menu.Trigger>
      <Menu.Portal container={popupHost}>
        <Menu.Positioner align="start" className="z-40" sideOffset={6}>
          <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
            <Menu.RadioGroup
              onValueChange={(value) => {
                dispatch({ type: 'switch-workspace', id: String(value) })
              }}
              value={workspaceId}
            >
              {WORKSPACES.map((item) => (
                <Menu.RadioItem
                  className={MENU_ITEM_CLASS}
                  key={item.id}
                  value={item.id}
                >
                  <span className="flex-1">{item.name}</span>
                  <Menu.RadioItemIndicator>
                    <ScreenIcon className="size-4" name="check" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** What {@link SidebarSections} draws. */
interface SidebarSectionsProps {
  /** What the sidebar remembers. */
  readonly state: SidebarState
  /** What a press does. */
  readonly dispatch: Dispatch<SidebarAction>
  /** Whether the sidebar lies over the page, so that choosing a page puts it away. */
  readonly isNarrow: boolean
}

/**
 * The sections of the sidebar: "Platform", whose groups open in place with their pages on a guide line, and "Projects",
 * whose rows are pages of their own. A group's row is a button that says whether its pages show (`aria-expanded`); a page
 * is a link whose current one says `aria-current="page"`.
 *
 * The sidebar draws it under the switcher.
 *
 * @param props - The state, the dispatcher and whether the window is narrow.
 * @returns The two sections.
 *
 * @example
 * ```tsx
 * <SidebarSections dispatch={dispatch} isNarrow={false} state={state} />
 * ```
 */
export function SidebarSections({
  state,
  dispatch,
  isNarrow,
}: SidebarSectionsProps): ReactElement {
  const choose = (id: string): void => {
    dispatch({ type: 'select', id, closesSidebar: isNarrow })
  }
  return (
    <>
      <p className={SECTION_LABEL_CLASS} id="platform-label">
        Platform
      </p>
      <ul aria-labelledby="platform-label" className="flex flex-col gap-0.5">
        {PLATFORM_GROUPS.map((group) => {
          const isOpen = state.openGroupIds.includes(group.id)
          return (
            <li key={group.id}>
              <button
                aria-controls={`pages-${group.id}`}
                aria-expanded={isOpen}
                className={GROUP_ROW_CLASS}
                onClick={() => {
                  dispatch({ type: 'toggle-group', id: group.id })
                }}
                type="button"
              >
                <ScreenIcon className="size-4 shrink-0" name={group.icon} />
                <span className="flex-1">{group.label}</span>
                <ScreenIcon
                  className="size-4 shrink-0 text-neutral-400"
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                />
              </button>
              <ul
                className={PAGE_LIST_CLASS}
                hidden={!isOpen}
                id={`pages-${group.id}`}
              >
                {group.pages.map((page) => (
                  <li key={page.id}>
                    <a
                      aria-current={
                        state.currentId === page.id ? 'page' : undefined
                      }
                      className={PAGE_ROW_CLASS}
                      href={`#${page.id}`}
                      onClick={(event) => {
                        event.preventDefault()
                        choose(page.id)
                      }}
                    >
                      {page.label}
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      <p className={SECTION_LABEL_CLASS} id="projects-label">
        {PROJECTS_LABEL}
      </p>
      <ul aria-labelledby="projects-label" className="flex flex-col gap-0.5">
        {PROJECT_ROWS.map((row) => (
          <li key={row.id}>
            <a
              aria-current={state.currentId === row.id ? 'page' : undefined}
              className={`${PAGE_ROW_CLASS} px-2`}
              href={`#${row.id}`}
              onClick={(event) => {
                event.preventDefault()
                choose(row.id)
              }}
            >
              <ScreenIcon className="size-4 shrink-0" name={row.icon} />
              {row.label}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

/** What {@link Breadcrumb} draws. */
interface BreadcrumbProps {
  /** The id of the page that is open. */
  readonly currentId: string
  /** What the first level does: shows the sidebar at that level. */
  readonly dispatch: Dispatch<SidebarAction>
}

/**
 * The breadcrumb of the top strip: the level above the page, as a button that shows the sidebar at that level, then the
 * page's own name in white, marked `aria-current="page"`.
 *
 * The page's top strip draws it beside the sidebar toggle.
 *
 * @param props - The open page and the dispatcher.
 * @returns The breadcrumb's `nav`.
 *
 * @example
 * ```tsx
 * <Breadcrumb currentId="schedules" dispatch={dispatch} />
 * ```
 */
export function Breadcrumb({
  currentId,
  dispatch,
}: BreadcrumbProps): ReactElement {
  const found = findPage(currentId)
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center">
        <li className="flex min-w-0 items-center">
          <button
            className={CRUMB_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'reveal-parent', id: found?.parentId ?? '' })
            }}
            type="button"
          >
            {found?.parentLabel}
          </button>
          <ScreenIcon
            className="size-4 shrink-0 text-neutral-500"
            name="chevron-right"
          />
        </li>
        <li className="min-w-0">
          <span aria-current="page" className={CRUMB_CURRENT_CLASS}>
            {found?.page.label}
          </span>
        </li>
      </ol>
    </nav>
  )
}
