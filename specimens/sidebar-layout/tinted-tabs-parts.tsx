import { useState } from 'react'
import type { Dispatch, FormEvent, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  ADDRESS_FIELD_CLASS,
  EMPTY_SLOT_CLASS,
  FOLDER_TABS_CLASS,
  PINNED_TILE_CLASS,
  SPACE_DOTS_CLASS,
  SPACE_LABEL_CLASS,
  SPACE_TINT,
  TAB_ROW_CLASS,
} from './tinted-tabs-class-names.ts'
import { SPACES } from './tinted-tabs-model.ts'
import type {
  BrowserSpace,
  BrowserTab,
  TabsAction,
  TabsState,
} from './tinted-tabs-model.ts'

/** What {@link AddressField} draws. */
interface AddressFieldProps {
  /** What a typed address does: it opens a tab. */
  readonly dispatch: Dispatch<TabsAction>
}

/**
 * The address field at the head of the sidebar: a search field that opens a tab with what is typed when Enter is pressed,
 * and empties itself. Nothing is loaded; the new tab only shows its title.
 *
 * The sidebar draws it under its top row.
 *
 * @param props - The dispatcher.
 * @returns The field's form.
 *
 * @example
 * ```tsx
 * <AddressField dispatch={dispatch} />
 * ```
 */
export function AddressField({ dispatch }: AddressFieldProps): ReactElement {
  const [address, setAddress] = useState('')
  const open = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    dispatch({ type: 'open-tab', title: address })
    setAddress('')
  }
  return (
    <form onSubmit={open} role="search">
      <label className="sr-only" htmlFor="tinted-address">
        Address
      </label>
      <input
        autoComplete="off"
        className={ADDRESS_FIELD_CLASS}
        id="tinted-address"
        onChange={(event) => {
          setAddress(event.target.value)
        }}
        placeholder="Search or enter address"
        type="text"
        value={address}
      />
    </form>
  )
}

/** What {@link TabList} draws. */
interface TabListProps {
  /** The space shown. */
  readonly space: BrowserSpace
  /** The browser's state. */
  readonly state: TabsState
  /** What a press does. */
  readonly dispatch: Dispatch<TabsAction>
}

/**
 * One row of a tab, as a button that says whether its page is on screen (`aria-current`).
 *
 * @param props - The tab, whether it is current and what pressing it does.
 * @returns The row.
 */
function TabRow({
  tab,
  isCurrent,
  dispatch,
}: {
  readonly tab: BrowserTab
  readonly isCurrent: boolean
  readonly dispatch: Dispatch<TabsAction>
}): ReactElement {
  return (
    <li>
      <button
        aria-current={isCurrent ? 'true' : undefined}
        className={TAB_ROW_CLASS}
        onClick={() => {
          dispatch({ type: 'select-tab', id: tab.id })
        }}
        type="button"
      >
        <ScreenIcon className="size-4 shrink-0" name={tab.icon} />
        <span className="truncate">{tab.title}</span>
      </button>
    </li>
  )
}

/**
 * The pinned tiles, the space's name and its tabs: the folders as disclosure rows with their tabs on a guide line, then
 * the loose tabs, the ones the reader opened and a New tab row.
 *
 * The sidebar draws it between the address field and the space dots.
 *
 * @param props - The space, the state and the dispatcher.
 * @returns The tiles and the list.
 *
 * @example
 * ```tsx
 * <TabList dispatch={dispatch} space={space} state={state} />
 * ```
 */
export function TabList({
  space,
  state,
  dispatch,
}: TabListProps): ReactElement {
  const opened = state.openedTabs[space.id] ?? []
  return (
    <>
      <ul className="grid grid-cols-2 gap-2" aria-label="Pinned tabs">
        {space.pinned.map((tab, index) => (
          <li key={tab?.id ?? `empty-${String(index)}`}>
            {tab === null ? (
              <div aria-hidden="true" className={EMPTY_SLOT_CLASS} />
            ) : (
              <button
                aria-current={state.activeId === tab.id ? 'true' : undefined}
                aria-label={`${tab.title}, pinned`}
                className={PINNED_TILE_CLASS}
                onClick={() => {
                  dispatch({ type: 'select-tab', id: tab.id })
                }}
                type="button"
              >
                <ScreenIcon className="size-5" name={tab.icon} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className={SPACE_LABEL_CLASS}>
        <span
          aria-hidden="true"
          className={`size-2 rounded-full ${SPACE_TINT[space.id].dot}`}
        />
        {space.label}
      </p>
      <ul
        aria-label={`Tabs in ${space.label}`}
        className="flex flex-col gap-0.5"
      >
        {space.folders.map((folder) => {
          const isOpen = state.openFolderIds.includes(folder.id)
          return (
            <li key={folder.id}>
              <button
                aria-controls={`folder-${folder.id}`}
                aria-expanded={isOpen}
                className={TAB_ROW_CLASS}
                onClick={() => {
                  dispatch({ type: 'toggle-folder', id: folder.id })
                }}
                type="button"
              >
                <ScreenIcon className="size-4 shrink-0" name="folder" />
                <span className="flex-1 truncate font-medium">
                  {folder.title}
                </span>
                <ScreenIcon
                  className="size-4 shrink-0"
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                />
              </button>
              <ul
                className={FOLDER_TABS_CLASS}
                hidden={!isOpen}
                id={`folder-${folder.id}`}
              >
                {folder.tabs.map((tab) => (
                  <TabRow
                    dispatch={dispatch}
                    isCurrent={state.activeId === tab.id}
                    key={tab.id}
                    tab={tab}
                  />
                ))}
              </ul>
            </li>
          )
        })}
        <li>
          <button
            className={TAB_ROW_CLASS}
            onClick={() => {
              dispatch({ type: 'open-tab', title: 'New tab' })
            }}
            type="button"
          >
            <ScreenIcon className="size-4 shrink-0" name="plus" />
            <span>New tab</span>
          </button>
        </li>
        {[...space.looseTabs, ...opened].map((tab) => (
          <TabRow
            dispatch={dispatch}
            isCurrent={state.activeId === tab.id}
            key={tab.id}
            tab={tab}
          />
        ))}
      </ul>
    </>
  )
}

/** What {@link SpaceDots} draws. */
interface SpaceDotsProps {
  /** The id of the space shown. */
  readonly spaceId: BrowserSpace['id']
  /** What a choice does. */
  readonly dispatch: Dispatch<TabsAction>
}

/**
 * The row of dots at the foot of the sidebar, one for each space: a group of radio buttons, so that the arrow keys move
 * between spaces and the one chosen is bigger and white. Choosing a space changes the sidebar's tint and its tabs.
 *
 * The sidebar draws it last.
 *
 * @param props - The space shown and the dispatcher.
 * @returns The group of dots.
 *
 * @example
 * ```tsx
 * <SpaceDots dispatch={dispatch} spaceId="work" />
 * ```
 */
export function SpaceDots({ spaceId, dispatch }: SpaceDotsProps): ReactElement {
  return (
    <fieldset className={SPACE_DOTS_CLASS}>
      <legend className="sr-only">Spaces</legend>
      {SPACES.map((space) => (
        <label
          className="relative grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/15 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150"
          key={space.id}
        >
          <input
            checked={space.id === spaceId}
            className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            name="space"
            onChange={() => {
              dispatch({ type: 'set-space', id: space.id })
            }}
            type="radio"
            value={space.id}
          />
          <span className="size-3 rounded-full bg-white/50 peer-checked:bg-white peer-checked:shadow-[0_0_0_3px_rgb(255_255_255/0.35)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-white" />
          <span className="sr-only">{space.label}</span>
        </label>
      ))}
    </fieldset>
  )
}
