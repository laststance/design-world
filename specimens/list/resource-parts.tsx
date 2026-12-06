import { Menu } from '@base-ui/react/menu'
import type { Dispatch, ReactElement } from 'react'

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
  QUIET_BUTTON_CLASS,
  ROW_ACTIONS_CLASS,
  ROW_CLASS,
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
  /** The drawing. */
  readonly icon: ScreenIconName
  /** The button's accessible name: the job and the row it acts on. */
  readonly label: string
  /** The words of the tooltip: the job and the list it acts on. */
  readonly tip: string
  /** What a press does. */
  readonly onPress: () => void
}

/**
 * An icon button of a row with its tooltip: the tooltip is a picture of words that shows under the pointer and the
 * keyboard's focus and names the list the button acts on; the button's own name says the row as well.
 *
 * Every row draws three of them.
 *
 * @param props - The drawing, the name, the tooltip's words and the press handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <IconButton icon="trash" label="Remove Notes from Reading" onPress={remove} tip="Remove from Reading" />
 * ```
 */
function IconButton({
  icon,
  label,
  tip,
  onPress,
}: IconButtonProps): ReactElement {
  return (
    <button
      aria-label={label}
      className={ICON_BUTTON_CLASS}
      onClick={onPress}
      type="button"
    >
      <ScreenIcon className="size-5" name={icon} />
      <span aria-hidden="true" className={TOOLTIP_CLASS}>
        {tip}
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
}

/**
 * One row of a section: a drawn tile for its kind, its name (a fake link that says what it would open), its kind and note
 * in grey, and at its end three icon buttons (send, edit, remove) that show under the pointer, with the keyboard's focus,
 * and always on a touch screen and a phone. Remove acts at once.
 *
 * The page draws one for each resource.
 *
 * @param props - The resource, its section's title, the dispatcher and the edit handler.
 * @returns The row's list item.
 *
 * @example
 * ```tsx
 * <ResourceRow dispatch={dispatch} onEdit={edit} resource={resource} sectionTitle="Reading" />
 * ```
 */
function ResourceRow({
  resource,
  sectionTitle,
  dispatch,
  onEdit,
}: ResourceRowProps): ReactElement {
  return (
    <li className={ROW_CLASS}>
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-stone-200"
      >
        <ScreenIcon className="size-5" name={KIND_ICONS[resource.kind]} />
      </span>
      <a
        className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
          label={`Send ${resource.title} to another board`}
          onPress={() => {
            dispatch({
              type: 'announce',
              message: `${resource.title} would be sent to another board.`,
            })
          }}
          tip={`Send from ${sectionTitle}`}
        />
        <IconButton
          icon="pencil"
          label={`Edit ${resource.title}`}
          onPress={() => {
            onEdit(resource.id)
          }}
          tip={`Edit in ${sectionTitle}`}
        />
        <IconButton
          icon="trash"
          label={`Remove ${resource.title} from ${sectionTitle}`}
          onPress={() => {
            dispatch({ type: 'remove-resource', id: resource.id })
          }}
          tip={`Remove from ${sectionTitle}`}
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
}

/**
 * A section: its title with a three-dot menu of its own (add a note here, delete the section), then its rows, or a dashed
 * zone with a sentence when it has none.
 *
 * The page draws one for each section of the board.
 *
 * @param props - The section, the dispatcher, the edit handler and where to draw the menu.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <SectionBlock dispatch={dispatch} onEdit={edit} popupHost={host} section={section} />
 * ```
 */
export function SectionBlock({
  section,
  dispatch,
  onEdit,
  popupHost,
}: SectionBlockProps): ReactElement {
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
            className="grid size-11 cursor-pointer place-items-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[0.82] data-popup-open:bg-white/10"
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
      {section.resources.length === 0 ? (
        <p className={EMPTY_SECTION_CLASS}>
          Nothing in {section.title} yet. Add a resource, or use the section
          menu to add a note.
        </p>
      ) : (
        <ul>
          {section.resources.map((resource) => (
            <ResourceRow
              dispatch={dispatch}
              key={resource.id}
              onEdit={onEdit}
              resource={resource}
              sectionTitle={section.title}
            />
          ))}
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
