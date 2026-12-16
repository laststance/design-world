import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocusWherePressed } from '../shared/hand-focus.ts'
import { NextLevelIcon, PreviousLevelIcon } from '../shared/popup-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { CalendarList } from './CalendarList.tsx'
import {
  SCHEDULER_BOARD_CLASS,
  SCHEDULER_BUTTON_CLASS,
  SCHEDULER_GRID_CLASS,
  SCHEDULER_KEY_ROOM_CLASS,
  SCHEDULER_LAYOUT_CLASS,
  SCHEDULER_NEAR_RIDGE_CLASS,
  SCHEDULER_RAIL_CLASS,
  SCHEDULER_RIDGE_CLASS,
  SCHEDULER_SCENE_CLASS,
  SCHEDULER_SKY_CLASS,
  SCHEDULER_TOOLBAR_CLASS,
} from './class-names.ts'
import { DayColumn, HoursColumn } from './DayColumn.tsx'
import {
  DAYS,
  initialSchedulerState,
  schedulerReducer,
  titleOf,
  visibleEvents,
} from './scheduler-model.ts'
import type { ViewId } from './scheduler-model.ts'
import { SchedulerKey } from './SchedulerKey.tsx'
import { SuggestionCard } from './SuggestionCard.tsx'

/** The window below which the specimen starts on the day view: seven columns do not fit a phone. */
const NARROW_WINDOW_QUERY = '(max-width: 40rem)'

/** The two views the switch offers. */
const VIEW_CHOICES: readonly {
  readonly value: ViewId
  readonly label: string
}[] = [
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
]

/**
 * Scheduler, week grid with a suggestion card: a week of made-up events as blocks in a grid of days across and hours down,
 * each in the colour of its calendar and named with it in words. A list of calendars shows or hides each one, a switch
 * changes between the week and one day (a phone opens on the day), and a small glass card at the lower right offers to play
 * some music with a Yes, a No, a close button and Escape. The panels are glass over a drawn landscape and turn solid where
 * the browser cannot blur or the reader asks for less transparency. A key under the board names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `scheduler--week-grid-with-suggestion`.
 *
 * @param props - The state the specimen starts in: `open` has the suggestion card on the screen.
 * @returns The fake application with its board, its calendars, its card and its key.
 *
 * @example
 * ```tsx
 * <WeekGrid initialState="open" />
 * ```
 */
export default function WeekGrid({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(schedulerReducer, undefined, () =>
    initialSchedulerState(
      window.matchMedia(NARROW_WINDOW_QUERY).matches,
      initialState === 'open',
    ),
  )
  // Where focus goes when the card that held it is put away
  const todayButton = useRef<HTMLButtonElement>(null)
  const events = visibleEvents(state.hidden)
  const shownDays =
    state.view === 'week' ? DAYS.map((_, index) => index) : [state.dayIndex]

  /** Puts the suggestion card away and keeps the keyboard where the page can use it. */
  function putCardAway(): void {
    dispatch({ type: 'dismiss' })
    handFocusWherePressed(todayButton.current)
  }

  return (
    <AppScreen>
      <div className={SCHEDULER_SCENE_CLASS}>
        <span aria-hidden="true" className={SCHEDULER_SKY_CLASS} />
        <span aria-hidden="true" className={SCHEDULER_RIDGE_CLASS} />
        <span aria-hidden="true" className={SCHEDULER_NEAR_RIDGE_CLASS} />
        <div
          className={`${SCHEDULER_LAYOUT_CLASS} ${state.suggestion === 'dismissed' ? '' : 'max-sm:pb-44'}`}
        >
          <aside aria-label="Calendars" className={SCHEDULER_RAIL_CLASS}>
            <h1 className="px-2 text-lg font-semibold">Calendar</h1>
            <CalendarList
              hidden={state.hidden}
              onToggle={(calendar) => {
                dispatch({ type: 'toggle-calendar', calendar })
              }}
            />
            <p
              className="px-2 text-sm leading-snug"
              data-scheduler-message=""
              role="status"
            >
              {state.message}
            </p>
            {/* Once the card is away, a button brings it back so that it can be tried again */}
            {state.suggestion === 'dismissed' ? (
              <button
                className={`${SCHEDULER_BUTTON_CLASS} whitespace-nowrap`}
                onClick={() => {
                  // The button goes as the card comes: the focus goes to the card's first answer, never to the page body
                  flushSync(() => {
                    dispatch({ type: 'offer' })
                  })
                  handFocusWherePressed(
                    document.querySelector<HTMLElement>(
                      '[data-suggestion] [data-suggestion-answer]',
                    ),
                  )
                }}
                type="button"
              >
                <span>Show the suggestion again</span>
              </button>
            ) : null}
          </aside>
          <section aria-label="Calendar grid" className={SCHEDULER_BOARD_CLASS}>
            <div className={SCHEDULER_TOOLBAR_CLASS}>
              <button
                className={SCHEDULER_BUTTON_CLASS}
                data-specimen-start=""
                onClick={() => {
                  dispatch({ type: 'today' })
                }}
                ref={todayButton}
                type="button"
              >
                <span>Today</span>
              </button>
              <div className="max-sm:ml-auto sm:order-last">
                <RadioRow
                  choices={VIEW_CHOICES}
                  isCompact
                  label="View"
                  onChange={(view) => {
                    dispatch({ type: 'view', view })
                  }}
                  value={state.view}
                />
              </div>
              <div className="flex flex-1 basis-full items-center gap-2 sm:basis-auto">
                {/* The arrows step the day view; the week view shows every day, so it has nothing to step */}
                {state.view === 'day' ? (
                  <>
                    <button
                      aria-label="Previous day"
                      className={SCHEDULER_BUTTON_CLASS}
                      disabled={state.dayIndex === 0}
                      onClick={() => {
                        dispatch({ type: 'step', by: -1 })
                      }}
                      type="button"
                    >
                      <PreviousLevelIcon className="size-5" />
                    </button>
                    <button
                      aria-label="Next day"
                      className={SCHEDULER_BUTTON_CLASS}
                      disabled={state.dayIndex === DAYS.length - 1}
                      onClick={() => {
                        dispatch({ type: 'step', by: 1 })
                      }}
                      type="button"
                    >
                      <NextLevelIcon className="size-5" />
                    </button>
                  </>
                ) : null}
                <h2 className="mr-auto text-lg font-semibold">
                  {titleOf(state)}
                </h2>
              </div>
            </div>
            <div className={SCHEDULER_GRID_CLASS} data-scheduler-grid="">
              <HoursColumn />
              {shownDays.map((day) => (
                <DayColumn
                  day={day}
                  events={events.filter((event) => event.day === day)}
                  key={day}
                  onPress={(eventId) => {
                    dispatch({ type: 'select', eventId })
                  }}
                  openId={state.selectedId}
                />
              ))}
            </div>
          </section>
        </div>
      </div>
      {/* The card stands beside the scene and not inside it: the scene is a backdrop root, so a card inside it blurs only the landscape and the States key scrolling under it would show through crisp */}
      <SuggestionCard
        onPutAway={putCardAway}
        onYes={() => {
          dispatch({ type: 'answer-yes' })
        }}
        phase={state.suggestion}
      />
      {/* While the card stands, the key keeps room under its last state, so that the card lies over no state at the end */}
      <div
        className={`bg-neutral-950 px-4 pt-5 ${state.suggestion === 'dismissed' ? 'pb-5' : SCHEDULER_KEY_ROOM_CLASS}`}
      >
        <SchedulerKey />
      </div>
    </AppScreen>
  )
}
