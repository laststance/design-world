import { useEffect, useId, useRef } from 'react'
import type { ReactElement } from 'react'

import { handFocusWherePressed } from '../shared/hand-focus.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import {
  DISCLOSURE_BUTTON_CLASS,
  TASK_CARD_CLASS,
  TASK_LIST_CLASS,
  TASK_PANEL_CLASS,
} from './class-names.ts'
import { REQUIREMENTS } from './parcel-desk.ts'

/** What {@link TaskCard} draws and what it reports. */
interface TaskCardProps {
  /** Whether the panel with the four requirements is open. */
  readonly isOpen: boolean
  /** Called when the reader presses the button. */
  readonly onToggle: () => void
}

/**
 * The task card: a disclosure button, "Show the task", and the panel it opens with the four requirements. The reader
 * opens it again to look at a detail they did not hold in mind, and the model counts each such opening as a look back.
 *
 * The working view draws it above the counts, and it takes the focus when it appears, since reading the task is what the
 * reader does first. The button keeps its name and says its state with `aria-expanded`.
 *
 * @param props - Whether the panel is open and the toggle handler.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <TaskCard isOpen={run.taskOpen} onToggle={toggleTask} />
 * ```
 */
export function TaskCard({ isOpen, onToggle }: TaskCardProps): ReactElement {
  const panelId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // A run has just started: the focus goes to the task, which is what the reader reads first
  useEffect(() => {
    handFocusWherePressed(buttonRef.current)
  }, [])
  return (
    <div className={TASK_CARD_CLASS}>
      <button
        aria-controls={panelId}
        aria-expanded={isOpen}
        className={DISCLOSURE_BUTTON_CLASS}
        data-load-task-button=""
        onClick={onToggle}
        ref={buttonRef}
        type="button"
      >
        <span>Show the task</span>
        <span
          aria-hidden="true"
          className={
            isOpen ? '' : '-rotate-90 motion-safe:transition-transform'
          }
        >
          <ChevronDownIcon className="size-4" />
        </span>
      </button>
      <div
        className={TASK_PANEL_CLASS}
        data-load-task-panel=""
        hidden={!isOpen}
        id={panelId}
      >
        <ol className={TASK_LIST_CLASS}>
          {REQUIREMENTS.map((requirement) => (
            <li key={requirement.id}>{requirement.sentence}</li>
          ))}
        </ol>
      </div>
    </div>
  )
}
