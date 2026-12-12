import { useEffect, useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { neighbourOf } from '../shared/list-neighbour.ts'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import { useHeldRooms } from '../shared/use-held-rooms.ts'

import { AddPopover } from './resource-add.tsx'
import {
  BOARD_BUTTON_CLASS,
  BOARD_RAIL_CLASS,
  LIST_SCROLLER_CLASS,
} from './resource-class-names.ts'
import { EditDialog } from './resource-edit.tsx'
import {
  currentBoardOf,
  initialResourceState,
  resourceReducer,
} from './resource-model.ts'
import type { Resource, ResourceSection } from './resource-model.ts'
import { SectionBlock, ToastSlot } from './resource-parts.tsx'
import { RESOURCE_STATES } from './resource-states.tsx'

/** How long a removal's message waits for Undo before it goes, in milliseconds; a hover or the focus holds it. */
const TOAST_MS = 8000

/**
 * List, Resource list with row actions and Undo: a made-up board of saved resources in titled sections. Hovering a row, or
 * reaching it with the keyboard, shows three icon buttons (send, edit, remove) whose tooltips name the list they act on;
 * on a phone and a touch screen they are always shown. Remove asks no question: the row goes at once and a message under
 * the list offers Undo for eight seconds, held while it is hovered or focused, and Undo puts the row back in its place. A
 * row that a press removes leaves its room standing, empty and dashed, until the pointer leaves the list (a finger's: until
 * its next press outside the list), so that the Remove button of the next row never slides under the point that was
 * pressed; the focus goes to the next row's Remove button and the window scrolls nowhere.
 * Edit opens a small dialog with the focus in the note, each section has a menu of its own (add a note, delete the section,
 * which Undo brings back too), Add resource opens a popover with sources at its start and results at its end, and an empty
 * section is a dashed zone. Nothing is sent or saved.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `list--resource-list-with-undo`. The
 * state a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <ResourceList />
 * ```
 */
export default function ResourceList(): ReactElement {
  const [state, dispatch] = useReducer(
    resourceReducer,
    undefined,
    initialResourceState,
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isHeld, setIsHeld] = useState(false)
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const previousRemoval = useRef(state.removal)
  // The id of the control that takes the focus once the next draw has put it on the page
  const pendingFocusId = useRef<string | null>(null)
  const { rooms, holdRoom, boxProps } = useHeldRooms()
  const board = currentBoardOf(state)
  const editing =
    board.sections
      .flatMap((section) => section.resources)
      .find((resource) => resource.id === editingId) ?? null
  // The message waits for Undo, and the clock stops while the reader is on it
  useEffect(() => {
    // Nothing is waiting, or the reader holds it
    if (state.removal === null || isHeld) {
      return undefined
    }
    const clock = window.setTimeout(() => {
      dispatch({ type: 'dismiss' })
    }, TOAST_MS)
    return (): void => {
      window.clearTimeout(clock)
    }
  }, [state.removal, isHeld])
  // A message that went takes its hold with it
  useEffect(() => {
    // The hover or the focus ended with the message
    if (state.removal === null) {
      setIsHeld(false)
    }
  }, [state.removal])
  // A control that left the page hands the focus on, once its neighbour is there; it scrolls nothing
  useEffect(() => {
    const id = pendingFocusId.current
    pendingFocusId.current = null
    // Only a draw that follows a removal moves the focus
    if (id !== null) {
      document.getElementById(id)?.focus({ preventScroll: true })
    }
  })
  // The focus never falls to the page: when the message went while the focus was on it, it goes to the restored row or to
  // the list
  useEffect(() => {
    const before = previousRemoval.current
    previousRemoval.current = state.removal
    // The message went while the focus was on it, so that nothing the reader can use has the focus any more
    if (
      before !== null &&
      state.removal === null &&
      document.activeElement === document.body
    ) {
      const restoredId = before.kind === 'resource' ? before.resource.id : ''
      const restored = document.querySelector<HTMLElement>(
        `a[href="#${restoredId}"]`,
      )
      ;(restored ?? scrollerRef.current)?.focus({ preventScroll: true })
    }
  }, [state.removal])

  /**
   * Removes a row: the focus goes to the Remove button of its neighbour in the section (or to the list when none is left),
   * and a row that a press removes leaves its room.
   *
   * @param resource - The row that goes.
   * @param section - The section it stands in.
   * @param removal - How the button was pressed, how tall the row was and the place it stood at.
   */
  function removeRow(
    resource: Resource,
    section: ResourceSection,
    removal: { isPress: boolean; heightPx: number; index: number },
  ): void {
    const neighbour = neighbourOf(
      section.resources.map((item) => item.id),
      resource.id,
    )
    pendingFocusId.current =
      neighbour === null ? 'resources-list' : `remove-${neighbour}`
    // A press keeps the row's room; the keyboard's focus has moved to the neighbour, and Enter there removes that one
    if (removal.isPress) {
      holdRoom({
        id: resource.id,
        listId: section.id,
        index: removal.index,
        heightPx: removal.heightPx,
      })
    }
    dispatch({ type: 'remove-resource', id: resource.id })
  }

  return (
    <>
      <AppScreen
        hasRail={false}
        start={
          <nav aria-label="Boards" className={BOARD_RAIL_CLASS}>
            <ul className="flex gap-1 overflow-x-auto md:flex-col">
              {state.boards.map((item) => (
                <li key={item.id}>
                  <button
                    aria-current={
                      item.id === state.boardId ? 'page' : undefined
                    }
                    className={BOARD_BUTTON_CLASS}
                    onClick={() => {
                      dispatch({ type: 'board', id: item.id })
                    }}
                    type="button"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        }
      >
        <div className="contents" ref={setPopupHost}>
          <div className="flex shrink-0 items-center justify-between gap-3 px-3 py-3 md:px-6">
            <h1 className="text-xl font-semibold text-white">{board.label}</h1>
            <AddPopover
              dispatch={dispatch}
              popupHost={popupHost}
              sectionId={board.sections[0]?.id ?? ''}
            />
          </div>
          <div
            aria-label="Resources"
            className={LIST_SCROLLER_CLASS}
            id="resources-list"
            ref={scrollerRef}
            role="region"
            tabIndex={0}
            {...boxProps}
          >
            {board.sections.map((section) => (
              <SectionBlock
                dispatch={dispatch}
                key={section.id}
                onEdit={setEditingId}
                onRemove={(resource, removal) => {
                  removeRow(resource, section, removal)
                }}
                popupHost={popupHost}
                rooms={rooms}
                section={section}
              />
            ))}
          </div>
          <ToastSlot
            dispatch={dispatch}
            onHold={setIsHeld}
            removal={state.removal}
          />
          <p aria-live="polite" className="sr-only" role="status">
            {state.message}
          </p>
        </div>
      </AppScreen>
      <EditDialog
        onClose={() => {
          setEditingId(null)
        }}
        onSave={(title, note) => {
          dispatch({ type: 'edit', id: editingId ?? '', title, note })
          setEditingId(null)
        }}
        resource={editing}
      />
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the resource list, held still and named. The live screen above is the real thing: point at a row or Tab to it, remove one and press Undo, edit one, open a section's menu or Add resource."
          states={RESOURCE_STATES}
        />
      </div>
    </>
  )
}
