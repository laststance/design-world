import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROLS_CLASS,
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
  STATUS_PANEL_CLASS,
} from '../shared/transport-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BADGE_IDS,
  habitReducer,
  progressOf,
  startingHabitState,
  statusOf,
} from './badge-model.ts'
import { BadgeCard } from './BadgeCard.tsx'
import { BADGE_LIST_CLASS, COUNTS_CLASS } from './class-names.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Achievement badge: a made-up habit log. Pressing "Log a walk" or "Write a note" does a real action, and each one fills
 * the progress bar of the badge it feeds. A badge unlocks when its bar is full: the strip under the buttons says so in
 * words (a live region, in the page and not a toast), the badge takes a ring, a New tag and, when motion is allowed, one
 * band of light, and the next action turns it into a plain unlocked badge. One badge is hidden until earned. "Reset"
 * locks everything again. A key under the badges names the five statuses.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `achievement-badge--habits`.
 *
 * @param props - The state the specimen starts in: `open` starts with some progress made, `closed` with none.
 * @returns The fake application with its buttons, its badges and its key.
 *
 * @example
 * ```tsx
 * <Habits initialState="closed" />
 * ```
 */
export default function Habits({ initialState }: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    habitReducer,
    initialState === 'open',
    startingHabitState,
  )
  const unlockedCount = state.unlocked.length

  return (
    <AppScreen>
      <div className={PAGE_COLUMN_CLASS}>
        <header>
          <p className={EYEBROW_CLASS}>Habit log</p>
          <h1 className="text-2xl font-semibold text-neutral-50">Badges</h1>
          <p
            data-specimen-intro
            className="mt-2 max-w-[572px] text-sm text-neutral-300"
          >
            Do something real and a badge fills. Log walks and write notes: each
            press moves a bar, and a full bar unlocks its badge.
          </p>
        </header>
        <section aria-label="Actions" className="flex flex-col gap-3">
          <div className={CONTROLS_CLASS}>
            <button
              className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'log', habit: 'walk' })
              }}
              type="button"
            >
              Log a walk
            </button>
            <button
              className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`}
              onClick={() => {
                dispatch({ type: 'log', habit: 'note' })
              }}
              type="button"
            >
              Write a note
            </button>
            <button
              className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`}
              onClick={() => {
                dispatch({ type: 'reset' })
              }}
              type="button"
            >
              Reset
            </button>
          </div>
          <p className={COUNTS_CLASS}>
            <span>
              Walks logged:{' '}
              <strong className="tabular-nums" data-count="walks">
                {state.walks}
              </strong>
            </span>
            <span>
              Notes written:{' '}
              <strong className="tabular-nums" data-count="notes">
                {state.notes}
              </strong>
            </span>
          </p>
        </section>
        <EffectStatus
          detail={`Walks ${String(state.walks)}, notes ${String(state.notes)}`}
          message={state.message}
          panelClassName={`${STATUS_PANEL_CLASS} tabular-nums`}
          phaseName={`${String(unlockedCount)} of ${String(BADGE_IDS.length)} badges unlocked`}
        />
        <section aria-labelledby="badges-heading">
          <h2
            className="mb-3 text-base font-semibold text-neutral-50"
            id="badges-heading"
          >
            Your badges
          </h2>
          <ul className={BADGE_LIST_CLASS}>
            {BADGE_IDS.map((id) => (
              <BadgeCard
                id={id}
                key={id}
                progress={progressOf(state, id)}
                status={statusOf(state, id)}
              />
            ))}
          </ul>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
