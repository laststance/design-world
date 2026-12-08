import { Menu } from '@base-ui/react/menu'
import type { Dispatch, MouseEvent, ReactElement } from 'react'

import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import type { HeldRoom } from '../shared/held-rooms.ts'
import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { ScreenIconName } from '../shared/screen-icons.tsx'

import {
  EMPTY_SECTION_CLASS,
  ICON_BUTTON_CLASS,
  ROOM_CLASS,
  QUIET_BUTTON_CLASS,
  ROW_ACTIONS_CLASS,
  ROW_CLASS,
  ROW_LINK_CLASS,
  SECTION_MENU_BUTTON_CLASS,
  TOAST_CLASS,
  TOAST_SLOT_CLASS,
  TOOLTIP_CLASS,
  UNDO_BUTTON_CLASS,
} from './resource-class-names.ts'
import { KIND_ICONS } from './resource-model.ts'
import type {
  Removal,
  Resource,
  ResourceAction,
  ResourceSection,
} from './resource-model.ts'

/** What {@link IconButton} draws. */
interface IconButtonProps {
  /** The id of the button, for the control that hands the focus to it; none by default. */
  readonly id?: string
  /** The drawing. */
  readonly icon: ScreenIconName
  /** The button's accessible name and the words of its tooltip: the job, the row and the list it acts on. */
  readonly label: string
  /** What a press does, with the press itself so that a button can tell a pointer's from the keyboard's. */
  readonly onPress: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * An icon button of a row with its tooltip: the tooltip is a picture of words that shows under the pointer and the
 * keyboard's focus and says the button's own name, which names the row and the list the button acts on, so that the words
 * the button shows are in its name.
 *
 * Every row draws three of them.
 *
 * @param props - The drawing, the name (which is also the tooltip's words) and the press handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <IconButton icon="trash" label="Remove Notes from Reading" onPress={remove} />
 * ```
 */
function IconButton({
  id,
  icon,
  label,
  onPress,
}: IconButtonProps): ReactElement {
  return (
    <button
      aria-label={label}
      className={ICON_BUTTON_CLASS}
      id={id}
      onClick={onPress}
      type="button"
    >
      <ScreenIcon className="size-5" name={icon} />
      <span aria-hidden="true" className={TOOLTIP_CLASS}>
        {label}
      </span>
    </button>
  )
}

/** What {@link ResourceRow} draws. */
interface ResourceRowProps {
  /** The row's resource. */
  readonly resource: Resource
  /** The title of the section it stands in, which the tooltips name. */
  readonly sectionTitle: string
  /** What a press does. */
  readonly dispatch: Dispatch<ResourceAction>
  /** What the Edit button does: it opens the edit dialog for this row. */
  readonly onEdit: (id: string) => void
  /** What the Remove button does: the row goes, with how the button was pressed and how tall the row was. */
  readonly onRemove: (removal: RowRemoval) => void
}

/** How a Remove button was pressed: what the section needs to leave the room of the row, or none. */
interface RowRemoval {
  /** Whether a pointer pressed it (a mouse, a pen or a finger) and not the keyboard, whose focus moves to the neighbour. */
  readonly isPress: boolean
  /** The height of the row that goes, in pixels. */
  readonly heightPx: number
}

/**
 * One row of a section: a drawn tile for its kind, its name (a fake link that says what it would open), its kind and note
 * in grey, and at its end three icon buttons (send, edit, remove) that show under the pointer, with the keyboard's focus,
 * and always on a touch screen and a phone. Remove acts at once.
 *
 * The page draws one for each resource.
 *
 * @param props - The resource, its section's title, the dispatcher and the edit and remove handlers.
 * @returns The row's list item.
 *
 * @example
 * ```tsx
 * <ResourceRow dispatch={dispatch} onEdit={edit} onRemove={remove} resource={resource} sectionTitle="Reading" />
 * ```
 */
function ResourceRow({
  resource,
  sectionTitle,
  dispatch,
  onEdit,
  onRemove,
}: ResourceRowProps): ReactElement {
  return (
    // The row is the place its title's link leads to, so that the link points at a place that is on the page
    <li className={ROW_CLASS} id={resource.id}>
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded bg-white/10 text-stone-200"
      >
        <ScreenIcon className="size-5" name={KIND_ICONS[resource.kind]} />
      </span>
      <a
        className={ROW_LINK_CLASS}
        href={`#${resource.id}`}
        onClick={(event) => {
          event.preventDefault()
          dispatch({
            type: 'announce',
            message: `${resource.title} would open here.`,
          })
        }}
      >
        <span className="truncate text-sm font-medium text-stone-100">
          {resource.title}
        </span>
        <span className="truncate text-xs text-stone-400">
          {resource.kind}
          {resource.note === '' ? '' : `, ${resource.note}`}
        </span>
      </a>
      <div className={ROW_ACTIONS_CLASS}>
        <IconButton
          icon="send"
          label={`Send ${resource.title} from ${sectionTitle} to another board`}
          onPress={() => {
            dispatch({
              type: 'announce',
              message: `${resource.title} would be sent to another board.`,
            })
          }}
        />
        <IconButton
          icon="pencil"
          label={`Edit ${resource.title} in ${sectionTitle}`}
          onPress={() => {
            onEdit(resource.id)
          }}
        />
        <IconButton
          icon="trash"
          id={`remove-${resource.id}`}
          label={`Remove ${resource.title} from ${sectionTitle}`}
          onPress={(event) => {
            // A press (detail above 0) is a pointer's; the keyboard's has none
            onRemove({
              isPress: event.detail > 0,
              heightPx:
                event.currentTarget.closest('li')?.getBoundingClientRect()
                  .height ?? 0,
            })
          }}
        />
      </div>
    </li>
  )
}

/** What {@link SectionBlock} draws. */
interface SectionBlockProps {
  /** The section. */
  readonly section: ResourceSection
  /** What a press does. */
  readonly dispatch: Dispatch<ResourceAction>
  /** What the Edit button of a row does. */
  readonly onEdit: (id: string) => void
  /** Where the section menu's popup is drawn. */
  readonly popupHost: HTMLElement | null
  /** The rooms that rows a press has just removed still hold, of every section; the section draws its own. */
  readonly rooms: readonly HeldRoom[]
  /** What the Remove button of a row does: the row, how the button was pressed and the place the row stood at. */
  readonly onRemove: (
    resource: Resource,
    removal: RowRemoval & { readonly index: number },
  ) => void
}

/**
 * A section: its title with a three-dot menu of its own (add a note here, delete the section), then its rows, or a dashed
 * zone with a sentence when it has none.
 *
 * A row removed by a press leaves its room standing, empty and dashed, so that the Remove button of the next row does not
 * slide under the point that was pressed ({@link listSlotsOf}).
 *
 * The page draws one for each section of the board.
 *
 * @param props - The section, the dispatcher, the edit and remove handlers, where to draw the menu and the rooms held.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <SectionBlock dispatch={dispatch} onEdit={edit} onRemove={remove} popupHost={host} rooms={[]} section={section} />
 * ```
 */
export function SectionBlock({
  section,
  dispatch,
  onEdit,
  onRemove,
  popupHost,
  rooms,
}: SectionBlockProps): ReactElement {
  const slots = listSlotsOf(
    section.resources,
    rooms.filter((room) => room.listId === section.id),
  )
  return (
    <section aria-labelledby={`section-${section.id}`} className="mt-4">
      <div className="mb-1 flex items-center justify-between px-2">
        <h2
          className="text-sm font-semibold tracking-wide text-stone-300 uppercase"
          id={`section-${section.id}`}
        >
          {section.title}
        </h2>
        <Menu.Root>
          <Menu.Trigger
            aria-label={`Actions for the section ${section.title}`}
            className={SECTION_MENU_BUTTON_CLASS}
          >
            <ScreenIcon className="size-5" name="kebab" />
          </Menu.Trigger>
          <Menu.Portal container={popupHost}>
            <Menu.Positioner align="end" className="z-40" sideOffset={4}>
              <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
                <Menu.Item
                  className={MENU_ITEM_CLASS}
                  onClick={() => {
                    dispatch({
                      type: 'add',
                      sectionId: section.id,
                      title: 'Untitled note',
                      kind: 'Note',
                    })
                  }}
                >
                  Add a note here
                </Menu.Item>
                <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                <Menu.Item
                  className={MENU_DESTRUCTIVE_ITEM_CLASS}
                  onClick={() => {
                    dispatch({ type: 'delete-section', id: section.id })
                  }}
                >
                  Delete section
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      {slots.length === 0 ? (
        <p className={EMPTY_SECTION_CLASS}>
          Nothing in {section.title} yet. Add a resource, or use the section
          menu to add a note.
        </p>
      ) : (
        <ul>
          {slots.map((slot) =>
            // A room stands where a removed row stood, as tall as the row was
            slot.type === 'room' ? (
              <li
                aria-hidden="true"
                className={ROOM_CLASS}
                data-room={slot.id}
                key={slot.id}
                style={{ height: slot.heightPx }}
              />
            ) : (
              <ResourceRow
                dispatch={dispatch}
                key={slot.item.id}
                onEdit={onEdit}
                onRemove={(removal) => {
                  onRemove(slot.item, {
                    ...removal,
                    index: slotIndexOf(slots, slot.item.id),
                  })
                }}
                resource={slot.item}
                sectionTitle={section.title}
              />
            ),
          )}
        </ul>
      )}
    </section>
  )
}

/** What {@link ToastSlot} draws. */
interface ToastSlotProps {
  /** The last removal, or `null`. */
  readonly removal: Removal | null
  /** What a press does. */
  readonly dispatch: Dispatch<ResourceAction>
  /** What hovering or focusing the toast does: it holds the clock while the reader is on it. */
  readonly onHold: (isHeld: boolean) => void
}

/**
 * The slot under the list where the toast stands. It keeps its height whether or not a toast is in it, so that nothing
 * above it moves when one comes or goes, and it is a live region, so that the removal is said in words. The toast holds
 * what was removed in words and an Undo button, and a plain Dismiss for a reader who is done with it.
 *
 * The page draws it under the scroller.
 *
 * @param props - The removal, the dispatcher and the hold handler.
 * @returns The slot.
 *
 * @example
 * ```tsx
 * <ToastSlot dispatch={dispatch} onHold={hold} removal={null} />
 * ```
 */
export function ToastSlot({
  removal,
  dispatch,
  onHold,
}: ToastSlotProps): ReactElement {
  const name =
    removal === null
      ? ''
      : removal.kind === 'section'
        ? removal.section.title
        : removal.resource.title
  return (
    <div aria-live="polite" className={TOAST_SLOT_CLASS} role="status">
      {removal === null ? (
        <p className="text-sm text-stone-400">
          A removed row waits here, with Undo, for a few seconds.
        </p>
      ) : (
        <div
          className={TOAST_CLASS}
          onBlur={() => {
            onHold(false)
          }}
          onFocus={() => {
            onHold(true)
          }}
          onMouseEnter={() => {
            onHold(true)
          }}
          onMouseLeave={() => {
            onHold(false)
          }}
        >
          <span className="min-w-0 flex-1 truncate">Removed {name}</span>
          <button
            className={UNDO_BUTTON_CLASS}
            data-specimen-start=""
            onClick={() => {
              dispatch({ type: 'undo' })
            }}
            type="button"
          >
            <ScreenIcon className="size-4" name="undo" />
            Undo
          </button>
          <button
            aria-label="Dismiss the message"
            className={`${QUIET_BUTTON_CLASS} size-11 border-transparent bg-transparent p-0`}
            onClick={() => {
              dispatch({ type: 'dismiss' })
            }}
            type="button"
          >
            <ScreenIcon className="size-4" name="close" />
          </button>
        </div>
      )}
    </div>
  )
}
