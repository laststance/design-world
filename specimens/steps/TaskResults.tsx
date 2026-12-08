import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_NOTE_CLASS,
  STATUS_PAGE_CLASS,
} from '../shared/status-class-names.ts'
import { StatusButton } from '../shared/StatusButton.tsx'

import {
  CARD_CLASS,
  CONTROLS_CLASS,
  HEADER_CLASS,
  PILL_CLASS,
  PILL_TONE,
  ROWS_CLASS,
  TASK_SENTENCE_CLASS,
} from './task-results-class-names.ts'
import {
  INITIAL_TASK_STATE,
  TASK_ROWS,
  headerOf,
  isRunning,
  kindOf,
  statusOf,
  taskReducer,
} from './task-results-model.ts'
import { TaskResultsKey } from './TaskResultsKey.tsx'
import { TaskRowView } from './TaskRowView.tsx'

/**
 * Task steps with live results: a card that reports what an assistant did for a task, one row for each step. Every row
 * has a status glyph (a check, a ring that turns, a dashed empty circle), a sentence with a chip for the place it works
 * in, and a result figure on the right instead of a time: grey for finished work, an accent fraction for the running row
 * and a plain word for the next one. The header's pill changes from Running to Done.
 *
 * Advance ends the running step and starts the next; Fail stops the task at the running step; Start over begins again.
 * A polite live region says each change once. The ring is the only thing that moves, and it stands still for a reader
 * who asked for less motion.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `steps--task-steps-with-results`.
 * The state a specimen starts in makes no difference to a card that starts part of the way, so it takes no props.
 *
 * @returns The page with the card, its controls and the key of states.
 *
 * @example
 * ```tsx
 * <TaskResults />
 * ```
 */
export default function TaskResults(): ReactElement {
  const [state, dispatch] = useReducer(taskReducer, INITIAL_TASK_STATE)
  const pill = headerOf(state)
  const canWork = isRunning(state)
  return (
    <AppScreen>
      {/* `relative`: the hidden status line (`sr-only` is absolute) lies against this box inside the scrolling area, and never grows the page past the window */}
      <div className={`relative ${STATUS_PAGE_CLASS}`}>
        <section aria-labelledby="task-title" className={CARD_CLASS}>
          <header className={HEADER_CLASS}>
            <svg
              aria-hidden="true"
              fill="none"
              height="20"
              stroke="#0f766e"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              viewBox="0 0 20 20"
              width="20"
            >
              <rect height="11" rx="2" width="14" x="3" y="3" />
              <path d="M7 17h6" />
            </svg>
            <h1 className="text-base font-semibold" id="task-title">
              Studio
            </h1>
            <p className="text-base text-neutral-600">Fabric review</p>
            <p className={`${PILL_CLASS} ${PILL_TONE[pill.tone]}`}>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-current"
              />
              {pill.words}
            </p>
          </header>
          <p className={TASK_SENTENCE_CLASS}>
            Compare three fabric suppliers, fill the price sheet, build a short
            summary and send the highlights to the studio.
          </p>
          <ol className={ROWS_CLASS} role="list">
            {TASK_ROWS.map((row, place) => (
              <li key={row.id}>
                <TaskRowView
                  kind={kindOf(state, place)}
                  reserveTwoLines
                  row={row}
                />
              </li>
            ))}
          </ol>
        </section>
        <div className={CONTROLS_CLASS}>
          <StatusButton
            isDimmed={!canWork}
            isStart
            onPress={() => {
              dispatch({ type: 'advance' })
            }}
          >
            Advance
          </StatusButton>
          <StatusButton
            isDimmed={!canWork}
            onPress={() => {
              dispatch({ type: 'fail' })
            }}
          >
            Fail this step
          </StatusButton>
          <StatusButton
            onPress={() => {
              dispatch({ type: 'reset' })
            }}
          >
            Start over
          </StatusButton>
        </div>
        <p className={STATUS_NOTE_CLASS}>
          Advance moves the task one step along. The right column names each
          state, and a screen reader hears it before each sentence.
        </p>
        <p className="sr-only" role="status">
          {statusOf(state)}
        </p>
        <TaskResultsKey />
      </div>
    </AppScreen>
  )
}
