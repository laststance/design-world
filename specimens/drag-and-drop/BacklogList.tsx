import { useRef } from 'react'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { GHOST_CLASS, LIST_CLASS, ROW_TITLE_CLASS } from './class-names.ts'
import { GripDots } from './GripDots.tsx'
import { focusGrip } from './list-dom.ts'
import { keyActionFor, titleOf } from './list-model.ts'
import type { ListAction, ListState } from './list-model.ts'
import { TaskRow } from './TaskRow.tsx'
import type { RowStatus } from './TaskRow.tsx'
import { useRowDrag } from './use-row-drag.ts'

/** What {@link BacklogList} draws. */
interface BacklogListProps {
  /** The page's state: the order, the task in hand and the one just moved. */
  readonly state: ListState
  /** The page's dispatch. */
  readonly dispatch: Dispatch<ListAction>
}

/**
 * Tells what a task is in: in hand, just moved by the last drop, or at rest.
 *
 * @param state - The page's state.
 * @param id - The task's id.
 * @returns The task's status.
 */
function statusOf(state: ListState, id: string): RowStatus {
  // The task in hand is in the middle of a drag or a pick up
  if (state.held?.id === id) {
    return 'held'
  }
  return state.droppedId === id ? 'dropped' : 'rest'
}

/**
 * The list of tasks that a mouse, a finger and the keyboard reorder. A mouse or a finger drags a task by its grip: the
 * task stays in its place as a dashed slot, a copy follows the pointer, and a blue line shows where it would land. The
 * keyboard reaches each grip with Tab; Space picks the task up, the arrows move the line, Space drops it and Escape puts it
 * back. The grip is a button named after its task, so that a screen reader says what it does.
 *
 * While a task is in hand the list says it is open (`data-open` on a `data-specimen-overlay`), so that an Escape puts the
 * task back and does not leave the specimen.
 *
 * The specimen draws it under its lead, in the panel the live part stands in.
 *
 * @param props - The state and the dispatch of the page.
 * @returns The list, and the copy that follows the pointer while a task is dragged.
 *
 * @example
 * ```tsx
 * <BacklogList dispatch={dispatch} state={state} />
 * ```
 */
export function BacklogList({
  state,
  dispatch,
}: BacklogListProps): ReactElement {
  const listRef = useRef<HTMLUListElement>(null)
  const held = state.held
  const drag = useRowDrag(listRef, dispatch, held === null)
  // The tasks that are not in hand, in the order they stand: the landing line lies against one of them
  const others = state.order.filter((id) => id !== held?.id)
  const landsBeforeId =
    held === null ? null : (others[held.targetIndex] ?? null)
  const lastOtherId = others.at(-1)

  const pressKey = (event: KeyboardEvent<HTMLElement>, id: string): void => {
    const action = keyActionFor(event.key, held, id, state.order.length)
    // A key that is not the list's is left to the browser
    if (action === null) {
      return
    }
    event.preventDefault()
    // A drop moves the row in the page, which makes the browser drop the focus: it goes back to the grip
    if (action.type === 'drop') {
      flushSync(() => {
        dispatch(action)
      })
      focusGrip(listRef.current, id)
      return
    }
    dispatch(action)
  }

  /**
   * Tells where the landing line lies against a task's slot.
   *
   * @param id - The task's id.
   * @returns Above the slot, under it, or nowhere.
   */
  const lineAt = (id: string): 'before' | 'after' | null => {
    // With nothing in hand there is no line
    if (held === null) {
      return null
    }
    // The item in hand would land just before this task
    if (landsBeforeId === id) {
      return 'before'
    }
    return landsBeforeId === null && lastOtherId === id ? 'after' : null
  }

  return (
    <>
      <ul
        className={`${LIST_CLASS} -mb-2`}
        data-open={held === null ? undefined : ''}
        data-specimen-overlay=""
        ref={listRef}
      >
        {state.order.map((id, index) => (
          <TaskRow
            id={id}
            isFirst={index === 0}
            key={id}
            line={lineAt(id)}
            onBlur={() => {
              // A task lifted by the keyboard goes back when the focus leaves its grip: nothing is left in hand unseen
              if (held?.by === 'keyboard' && held.id === id) {
                dispatch({ type: 'cancel' })
              }
            }}
            onKeyDown={(event) => {
              pressKey(event, id)
            }}
            onPointerDown={(event) => {
              drag.beginPress(event, id)
            }}
            status={statusOf(state, id)}
          />
        ))}
      </ul>
      {drag.ghost === null ? null : (
        <div
          aria-hidden="true"
          className={GHOST_CLASS}
          data-ghost=""
          style={{
            height: drag.ghost.height,
            transform: `translate(${String(drag.ghost.left)}px, ${String(drag.ghost.top)}px) rotate(-2deg)`,
            width: drag.ghost.width,
          }}
        >
          <span className="flex size-10 shrink-0 items-center justify-center text-neutral-50">
            <GripDots />
          </span>
          <span className={ROW_TITLE_CLASS}>{titleOf(drag.ghost.id)}</span>
        </div>
      )}
    </>
  )
}
