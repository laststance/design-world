import { Button } from '@base-ui/react/button'
import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocusWherePressed } from '../shared/hand-focus.ts'
import { neighbourOf } from '../shared/list-neighbour.ts'
import {
  BUTTON_WORDS_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  HOLD_BOX_CLASS,
  HOLD_ROW_CLASS,
  TOAST_SLOT_CLASS,
} from './toast-class-names.ts'
import {
  EMPTY_NOTE_CLASS,
  HEADING_ROW_CLASS,
  LIST_CLASS,
  PLACE_CLASS,
  PLACE_SPACER_CLASS,
  ROW_CLASS,
  TRASH_CLASS,
  TRASH_HEADING_CLASS,
  TRASH_LIST_CLASS,
  TRASH_RESERVE_CLASS,
  UNDO_LIVE_BOX_CLASS,
} from './undo-class-names.ts'
import {
  initialUndoState,
  MOVED_DURATION_MS,
  RESTORED_DURATION_MS,
  trashedWorkspaces,
  undoReducer,
  visibleWorkspaces,
  workspacePlaces,
} from './undo-model.ts'
import { UndoKey } from './UndoKey.tsx'
import { UndoToastCard } from './UndoToastCard.tsx'
import { useToastLayers } from './use-toast-layers.ts'
import { useToastLifetime } from './use-toast-lifetime.ts'

/**
 * Toast, Undo toast with two follow-ups: a made-up list of workspaces, each with a Move to trash button. The move does
 * not ask first: the workspace leaves the list at once, and a toast says it is done and offers two follow-ups on a row of
 * their own, Go to trash (focus goes to the trash's heading) and Restore (the workspace returns to its own place in the
 * list). The workspace leaves its place standing, empty and dashed, so that no other row slides under the pointer that
 * pressed the button: a second press there removes nothing. The toast fades and rises in and fades and sinks out in 200ms
 * (at once for a reader who asked for less motion). The time is ten seconds, waits while the pointer is over the toast or
 * the focus is inside it, and a box turns it off. The trash under the list keeps a Put back button for every workspace,
 * so that the way back outlives the toast. Focus never falls to the page body: it goes to the neighbour of the row that
 * left, to the restored row, or to a heading. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `toast--undo-with-links`. The state
 * a specimen starts in decides whether one workspace starts in the trash with its toast on screen, held.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its list, its trash, its toast and its key.
 *
 * @example
 * ```tsx
 * <UndoLinks initialState="open" />
 * ```
 */
export default function UndoLinks({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    undoReducer,
    initialState,
    initialUndoState,
  )
  const listHeading = useRef<HTMLHeadingElement>(null)
  const trashHeading = useRef<HTMLHeadingElement>(null)
  // The id of the element that takes the focus once the next draw has put it on the page
  const pendingFocusId = useRef<string | null>(null)
  const { toast } = state
  const { isPaused, holdProps } = useToastLifetime({
    isShown: toast !== null,
    durationMs:
      toast?.kind === 'restored' ? RESTORED_DURATION_MS : MOVED_DURATION_MS,
    isHeld: state.isHeld,
    restartKey: toast?.serial,
    onExpire: () => {
      dispatch({ type: 'close' })
    },
  })
  const visible = visibleWorkspaces(state)
  const places = workspacePlaces(state)
  const trashed = trashedWorkspaces(state)
  const layers = useToastLayers(toast, useReducedMotion())

  // A control that left the page hands the focus on, once its replacement is there
  useEffect(() => {
    const id = pendingFocusId.current
    pendingFocusId.current = null
    // Only a draw that follows a request moves the focus
    if (id !== null) {
      handFocusWherePressed(document.getElementById(id))
    }
  })

  /**
   * Brings a workspace back and asks for the focus to go to its row.
   *
   * @param id - The workspace's id.
   */
  function restore(id: string): void {
    pendingFocusId.current = `move-${id}`
    dispatch({ type: 'restore', id })
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={HEADING_ROW_CLASS}>
          <h1
            className={PAGE_HEADING_CLASS}
            id="workspaces-heading"
            ref={listHeading}
            tabIndex={-1}
          >
            Workspaces
          </h1>
          {/* An empty list says so in the line of its heading, where it adds no height */}
          {visible.length === 0 ? (
            <p className={EMPTY_NOTE_CLASS}>All are in the trash.</p>
          ) : null}
        </div>
        {/* Every workspace has its place: one that is in the trash leaves its place standing, empty, so that no row slides under the pointer that pressed the row before it */}
        <ul className={LIST_CLASS}>
          {places.map(({ workspace, isHere }) =>
            isHere ? (
              <li className={ROW_CLASS} key={workspace.id}>
                <span className="font-medium">{workspace.name}</span>
                <Button
                  aria-label={`Move to trash: ${workspace.name}`}
                  className={QUIET_BUTTON_CLASS}
                  data-specimen-start={
                    workspace.id === visible[0]?.id ? '' : undefined
                  }
                  id={`move-${workspace.id}`}
                  onClick={() => {
                    // The row is leaving: the focus goes to its neighbour, or to the heading when none is left
                    const next = neighbourOf(
                      visible.map((item) => item.id),
                      workspace.id,
                    )
                    pendingFocusId.current =
                      next === null ? 'workspaces-heading' : `move-${next}`
                    dispatch({ type: 'trash', id: workspace.id })
                  }}
                >
                  <span className={BUTTON_WORDS_CLASS}>Move to trash</span>
                </Button>
              </li>
            ) : (
              <li
                aria-hidden="true"
                className={PLACE_CLASS}
                data-place={workspace.id}
                key={workspace.id}
              >
                <span className={PLACE_SPACER_CLASS} />
              </li>
            ),
          )}
        </ul>
        <div className={TOAST_SLOT_CLASS}>
          <div
            className={UNDO_LIVE_BOX_CLASS}
            data-open-by-design="the entry is the toast itself: the page arrives with one workspace in the trash and its toast on screen"
            role="status"
          >
            {/* A toast that goes out stays under the one that comes, until its move is over */}
            {layers.map(({ toast: shownToast, phase }) => (
              <UndoToastCard
                holdProps={holdProps}
                isPaused={isPaused}
                key={shownToast.serial}
                onClose={() => {
                  dispatch({ type: 'close' })
                  // The toast is leaving: the focus goes to the heading of the list, never to the page's body
                  handFocusWherePressed(listHeading.current)
                }}
                onGoToTrash={() => {
                  trashHeading.current?.focus()
                }}
                onRestore={() => {
                  restore(shownToast.workspaceId)
                }}
                phase={phase}
                toast={shownToast}
              />
            ))}
          </div>
        </div>
        <label className={HOLD_ROW_CLASS}>
          <input
            checked={state.isHeld}
            className={HOLD_BOX_CLASS}
            onChange={(event) => {
              dispatch({ type: 'hold', isHeld: event.target.checked })
            }}
            type="checkbox"
          />
          Keep messages until I close them
        </label>
        <section
          aria-labelledby="trash-heading"
          className="flex flex-col gap-2"
        >
          <div className={HEADING_ROW_CLASS}>
            <h2
              className={TRASH_HEADING_CLASS}
              id="trash-heading"
              ref={trashHeading}
              tabIndex={-1}
            >
              Trash ({trashed.length})
            </h2>
            {/* An empty trash says so in the line of its heading, where it adds no height */}
            {trashed.length === 0 ? (
              <p className={EMPTY_NOTE_CLASS}>The trash is empty.</p>
            ) : null}
          </div>
          <div className={TRASH_CLASS}>
            {/* An invisible copy of four places gives the trash the height of four rows, so that a row that comes or goes moves nothing */}
            <ul aria-hidden="true" className={TRASH_RESERVE_CLASS}>
              {places.map(({ workspace }) => (
                <li className={PLACE_CLASS} key={workspace.id}>
                  <span className={PLACE_SPACER_CLASS} />
                </li>
              ))}
            </ul>
            <ul className={TRASH_LIST_CLASS}>
              {trashed.map((workspace) => (
                <li className={ROW_CLASS} key={workspace.id}>
                  <span className="font-medium">{workspace.name}</span>
                  <Button
                    aria-label={`Put back: ${workspace.name}`}
                    className={QUIET_BUTTON_CLASS}
                    onClick={() => {
                      restore(workspace.id)
                    }}
                  >
                    <span className={BUTTON_WORDS_CLASS}>Put back</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <UndoKey />
      </div>
    </AppScreen>
  )
}
