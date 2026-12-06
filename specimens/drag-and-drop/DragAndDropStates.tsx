import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { ReservedNote } from '../shared/ReservedNote.tsx'

import { BacklogList } from './BacklogList.tsx'
import {
  initialListState,
  listReducer,
  possibleMessages,
} from './list-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { HELP_ID } from './TaskRow.tsx'

/** Every sentence the status line can say, as it reads on the page. */
const SENTENCES = possibleMessages()

/**
 * Drag and drop, States: a backlog of four tasks that a mouse, a finger and the keyboard reorder, with every moment of the
 * gesture named in a key under it. A mouse or a finger drags a task by its grip, and the task stays in its place as a
 * dashed slot while a copy follows the pointer and a blue line shows where it would land. The keyboard reaches each grip
 * with Tab: Space picks the task up, the Up and Down arrows move the line, Space drops it and Escape puts it back. A drop
 * says where the task went in the line under the list and offers Undo. Nothing is saved.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drag-and-drop--states`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the list, its status line and the key of states.
 *
 * @example
 * ```tsx
 * <DragAndDropStates />
 * ```
 */
export default function DragAndDropStates(): ReactElement {
  const [state, dispatch] = useReducer(listReducer, undefined, initialListState)
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Drag a task by its grip with a mouse or a finger, or Tab to a grip and use the keys. Nothing is saved: the line under the list says where each task went."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Backlog"
      >
        <p className="text-sm text-neutral-300" id={HELP_ID}>
          Drag the grip. Or press Space on it to pick the task up, the Up and
          Down arrows to move it, Space to drop it and Escape to put it back.
        </p>
        <BacklogList dispatch={dispatch} state={state} />
        {/* The line keeps the room of its longest sentence from the start, so that a drop moves nothing under it */}
        <ReservedNote sentences={SENTENCES} words={state.message} />
        <button
          aria-disabled={state.before === null}
          className={`${QUIET_BUTTON_CLASS} self-start aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent`}
          onClick={() => {
            // With nothing to undo the button only stays on the Tab path
            if (state.before !== null) {
              dispatch({ type: 'undo' })
            }
          }}
          type="button"
        >
          Undo move
        </button>
      </PopupDemoPage>
    </AppScreen>
  )
}
