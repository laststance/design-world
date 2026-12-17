import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { SHIMMER_STYLES } from '../shared/shimmer-styles.ts'
import {
  STATUS_NOTE_CLASS,
  STATUS_PAGE_CLASS,
} from '../shared/status-class-names.ts'
import { usePendingTask } from '../shared/use-pending-task.ts'

import { PillButton, PillFace } from './PillFace.tsx'
import { GHOST_BAR_CLASS, WORKSPACE_CLASS } from './working-pill-class-names.ts'
import { PILL_WORDS, STOPPING_MS, pillReducer } from './working-pill-model.ts'
import { WORKING_PILL_STYLES } from './working-pill-styles.ts'
import { WorkingPillKey } from './WorkingPillKey.tsx'

/**
 * Agent working pill: a floating pill that says an assistant is using the computer. An orb glows at its start, the
 * two-line label ends in dots that count up from none to three while a band of light crosses its words, and a Stop
 * button stays at its end in one place. The pill keeps one width whatever it says. Stop starts a short "Stopping", then
 * the pill settles on "stopped" and the same button becomes Resume. A polite live region says each change once; the
 * dots and the light are decoration. For a reader who asked for less motion the dots stand still, the orb is steady and
 * the words stay plain grey.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `live-activity--agent-working-pill`. The state a specimen starts in makes no difference to a pill that moves by
 * itself, so it takes no props.
 *
 * @returns The page with the workspace, the pill and the key of states.
 *
 * @example
 * ```tsx
 * <WorkingPill />
 * ```
 */
export default function WorkingPill(): ReactElement {
  const [phase, dispatch] = useReducer(pillReducer, 'working')
  const words = PILL_WORDS[phase]
  // The stop goes through once, a moment after the press; a press while it is on its way changes nothing
  usePendingTask(
    phase === 'stopping',
    () => {
      dispatch({ type: 'settle' })
    },
    STOPPING_MS,
  )
  return (
    <AppScreen>
      <div className={STATUS_PAGE_CLASS}>
        <h1 className="sr-only">Agent working pill</h1>
        <style>{`${SHIMMER_STYLES}${WORKING_PILL_STYLES}`}</style>
        <section aria-label="Workspace" className={WORKSPACE_CLASS}>
          <div aria-hidden="true" className="grid gap-3">
            <span className={`${GHOST_BAR_CLASS} w-1/2`} />
            <span className={`${GHOST_BAR_CLASS} w-3/4`} />
            <span className={`${GHOST_BAR_CLASS} w-2/5`} />
          </div>
          <div aria-label="Tarnquoll status" role="group">
            <PillFace
              control={
                <PillButton
                  onPress={() => {
                    dispatch({ type: 'press' })
                  }}
                  phase={phase}
                />
              }
              isMoving={words.isMoving}
              phase={phase}
            />
          </div>
        </section>
        <p className={STATUS_NOTE_CLASS}>
          Press Stop and the pill says "Stopping", then settles on "stopped".
          Resume starts the work again.
        </p>
        <p className="sr-only" role="status">
          {words.status}
        </p>
        <WorkingPillKey />
      </div>
    </AppScreen>
  )
}
