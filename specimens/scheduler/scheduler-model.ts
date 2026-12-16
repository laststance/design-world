import { countWords } from '../../lib/count-words.ts'

/** The id of one of the four calendars. */
export type CalendarId = 'studio' | 'club' | 'home' | 'choir'

/** A calendar: its name, the colour of its events and the ink that reads on that colour. */
interface CalendarInfo {
  readonly id: CalendarId
  readonly name: string
  /** The fill of an event block and of the dot in the list. */
  readonly fill: string
  /** The text colour on {@link CalendarInfo.fill}, chosen so that the two read at 4.5 to 1 or better. */
  readonly ink: string
}

/** The four calendars, in the order the list shows them. */
export const CALENDARS: readonly CalendarInfo[] = [
  { id: 'studio', name: 'Studio', fill: '#2f5fe0', ink: '#ffffff' },
  { id: 'club', name: 'Garden club', fill: '#46b878', ink: '#10241a' },
  { id: 'home', name: 'Home', fill: '#f0b43c', ink: '#1b1405' },
  { id: 'choir', name: 'Choir', fill: '#c4357a', ink: '#ffffff' },
]

/** One event of the week: where it stands in the grid and which calendar owns it. */
export interface SchedulerEvent {
  readonly id: string
  readonly title: string
  readonly calendar: CalendarId
  /** The day of the week, 0 for Monday to 6 for Sunday. */
  readonly day: number
  /** The start, in minutes after midnight. */
  readonly start: number
  /** The end, in minutes after midnight. */
  readonly end: number
}

/** The days of the made-up week, Monday to Sunday: the short name, the full name and the date. */
export const DAYS = [
  { short: 'Mon', full: 'Monday 9 June', date: 9 },
  { short: 'Tue', full: 'Tuesday 10 June', date: 10 },
  { short: 'Wed', full: 'Wednesday 11 June', date: 11 },
  { short: 'Thu', full: 'Thursday 12 June', date: 12 },
  { short: 'Fri', full: 'Friday 13 June', date: 13 },
  { short: 'Sat', full: 'Saturday 14 June', date: 14 },
  { short: 'Sun', full: 'Sunday 15 June', date: 15 },
] as const

/** The day that is today: Wednesday. */
export const TODAY_INDEX = 2

/** The hour the grid starts at. */
export const FIRST_HOUR = 8

/** The hour the grid ends at. */
export const LAST_HOUR = 18

/** The events of the week. Within a day none overlaps another, so that each block has the whole width of its column. */
export const EVENTS: readonly SchedulerEvent[] = [
  {
    id: 'mon-standup',
    title: 'Stand-up',
    calendar: 'studio',
    day: 0,
    start: 510,
    end: 540,
  },
  {
    id: 'mon-seeds',
    title: 'Seed swap',
    calendar: 'club',
    day: 0,
    start: 720,
    end: 810,
  },
  {
    id: 'tue-review',
    title: 'Design review',
    calendar: 'studio',
    day: 1,
    start: 600,
    end: 690,
  },
  {
    id: 'tue-choir',
    title: 'Choir practice',
    calendar: 'choir',
    day: 1,
    start: 1020,
    end: 1080,
  },
  {
    id: 'wed-standup',
    title: 'Stand-up',
    calendar: 'studio',
    day: 2,
    start: 510,
    end: 540,
  },
  {
    id: 'wed-roadmap',
    title: 'Roadmap',
    calendar: 'studio',
    day: 2,
    start: 570,
    end: 660,
  },
  {
    id: 'wed-walk',
    title: 'Lunch walk',
    calendar: 'home',
    day: 2,
    start: 750,
    end: 810,
  },
  {
    id: 'wed-pruning',
    title: 'Pruning talk',
    calendar: 'club',
    day: 2,
    start: 900,
    end: 990,
  },
  {
    id: 'thu-dentist',
    title: 'Dentist',
    calendar: 'home',
    day: 3,
    start: 540,
    end: 600,
  },
  {
    id: 'thu-demo',
    title: 'Client demo',
    calendar: 'studio',
    day: 3,
    start: 660,
    end: 750,
  },
  {
    id: 'thu-plants',
    title: 'Plant sale',
    calendar: 'club',
    day: 3,
    start: 840,
    end: 960,
  },
  {
    id: 'fri-standup',
    title: 'Stand-up',
    calendar: 'studio',
    day: 4,
    start: 510,
    end: 540,
  },
  {
    id: 'fri-retro',
    title: 'Retro',
    calendar: 'studio',
    day: 4,
    start: 810,
    end: 870,
  },
  {
    id: 'fri-concert',
    title: 'Choir concert',
    calendar: 'choir',
    day: 4,
    start: 990,
    end: 1080,
  },
  {
    id: 'sat-market',
    title: 'Market stall',
    calendar: 'club',
    day: 5,
    start: 540,
    end: 720,
  },
  {
    id: 'sat-lunch',
    title: 'Family lunch',
    calendar: 'home',
    day: 5,
    start: 750,
    end: 870,
  },
  {
    id: 'sun-walk',
    title: 'Long walk',
    calendar: 'home',
    day: 6,
    start: 600,
    end: 720,
  },
]

/** The view of the grid: the whole week, or one day. */
export type ViewId = 'week' | 'day'

/** Where the suggestion card is: offered, answered with Yes, or put away. */
export type SuggestionPhase = 'offered' | 'accepted' | 'dismissed'

/** Everything the specimen knows. */
interface SchedulerState {
  /** The view the grid is in. */
  readonly view: ViewId
  /** The day the day view shows, 0 for Monday. */
  readonly dayIndex: number
  /** The calendars the reader has hidden. */
  readonly hidden: readonly CalendarId[]
  /** The id of the event the reader opened, or `null`. */
  readonly selectedId: string | null
  /** Where the suggestion card is. */
  readonly suggestion: SuggestionPhase
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/** What happens to the scheduler. */
type SchedulerAction =
  | { readonly type: 'view'; readonly view: ViewId }
  | { readonly type: 'today' }
  | { readonly type: 'step'; readonly by: -1 | 1 }
  | { readonly type: 'toggle-calendar'; readonly calendar: CalendarId }
  | { readonly type: 'select'; readonly eventId: string }
  | { readonly type: 'answer-yes' }
  | { readonly type: 'dismiss' }
  | { readonly type: 'offer' }

/** The sentence the live region holds before anything is pressed. */
const FIRST_MESSAGE = 'Press an event to read its details.'

/**
 * Makes the state the specimen first appears in: today, nothing hidden, no event open, and the suggestion card either
 * offered or already put away.
 *
 * The specimen calls it once, as the reducer's starting state.
 *
 * @param isNarrow - Whether the window is a phone's: it starts on the day view then, since seven columns do not fit.
 * @param isSuggestionOffered - Whether the card is on the screen at the start.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialSchedulerState(true, true).view // => 'day'
 * ```
 */
export function initialSchedulerState(
  isNarrow: boolean,
  isSuggestionOffered: boolean,
): SchedulerState {
  return {
    view: isNarrow ? 'day' : 'week',
    dayIndex: TODAY_INDEX,
    hidden: [],
    selectedId: null,
    suggestion: isSuggestionOffered ? 'offered' : 'dismissed',
    message: FIRST_MESSAGE,
  }
}

/**
 * Finds a calendar by its id.
 *
 * @param id - The calendar's id.
 * @returns The calendar.
 * @throws When no calendar has the id, which a slip in this file would cause: the ids are the type's own.
 *
 * @example
 * ```ts
 * calendarOf('club').name // => 'Garden club'
 * ```
 */
export function calendarOf(id: CalendarId): CalendarInfo {
  const found = CALENDARS.find((calendar) => calendar.id === id)
  // The ids are the type's own, so a missing one is a slip in this file
  if (found === undefined) {
    throw new Error(`No calendar has the id ${id}.`)
  }
  return found
}

/**
 * Lists the events the grid shows: those of the calendars that are not hidden.
 *
 * @param hidden - The calendars the reader has hidden.
 * @returns The events, in the order of the week.
 *
 * @example
 * ```ts
 * visibleEvents(['studio']).some((event) => event.calendar === 'studio') // => false
 * ```
 */
export function visibleEvents(
  hidden: readonly CalendarId[],
): readonly SchedulerEvent[] {
  return EVENTS.filter((event) => !hidden.includes(event.calendar))
}

/**
 * Formats minutes after midnight as a clock time.
 *
 * @param minutes - Minutes after midnight.
 * @returns The time as `HH:MM`.
 *
 * @example
 * ```ts
 * formatTime(570) // => '09:30'
 * ```
 */
export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

/**
 * Works out where an event's block stands in its column, in hours: the page multiplies them by the height of an hour, which
 * is a length of the style sheet (a touch screen draws an hour taller, so that a half hour still holds a finger).
 *
 * @param event - The event.
 * @returns Its distance from the top of the grid and its height, each in hours.
 *
 * @example
 * ```ts
 * blockOf({ id: 'a', title: 'A', calendar: 'home', day: 0, start: 540, end: 600 }) // => { top: 1, height: 1 }
 * ```
 */
export function blockOf(event: SchedulerEvent): {
  readonly top: number
  readonly height: number
} {
  return {
    top: (event.start - FIRST_HOUR * 60) / 60,
    height: (event.end - event.start) / 60,
  }
}

/**
 * Tells whether a block is tall enough to show its time under its title: a half hour holds the title alone.
 *
 * @param event - The event.
 * @returns Whether the event lasts an hour or more.
 *
 * @example
 * ```ts
 * showsTime({ id: 'a', title: 'A', calendar: 'home', day: 0, start: 510, end: 540 }) // => false
 * ```
 */
export function showsTime(event: SchedulerEvent): boolean {
  return event.end - event.start >= 60
}

/**
 * Writes an event's times as the block shows them: start, a dash and end, with no space that a line could break at.
 *
 * {@link DayColumn} puts it under the title of a block of an hour or more.
 *
 * @param event - The event.
 * @returns The range, such as `09:30–11:00`.
 *
 * @example
 * ```ts
 * rangeOf({ id: 'a', title: 'A', calendar: 'home', day: 0, start: 570, end: 660 }) // => '09:30–11:00'
 * ```
 */
export function rangeOf(event: SchedulerEvent): string {
  return `${formatTime(event.start)}–${formatTime(event.end)}`
}

/**
 * Tells how many lines of title a block can hold: an event of an hour or more is as tall as two lines of title and its
 * time (82px of the mouse's 84px hour), and a half hour holds a single line and cuts what does not fit. The review of
 * #223 found "Choir prac..." cut in a block with room for two lines, when an hour held one.
 *
 * {@link DayColumn} sets the title of each block with it.
 *
 * @param event - The event.
 * @returns 2 for an event of 60 minutes or more, else 1.
 *
 * @example
 * ```ts
 * titleLinesOf({ id: 'a', title: 'A', calendar: 'home', day: 0, start: 600, end: 660 }) // => 2
 * ```
 */
export function titleLinesOf(event: SchedulerEvent): 1 | 2 {
  return event.end - event.start >= 60 ? 2 : 1
}

/**
 * Writes what an event is in words: its title, its calendar, its day and its times. The reader's live region says it when
 * an event is opened, and a block's accessible name holds the same facts.
 *
 * @param event - The event.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * describeEvent(EVENTS[5]) // => 'Roadmap, Studio calendar, Wednesday 11 June, 09:30 to 11:00.'
 * ```
 */
export function describeEvent(event: SchedulerEvent): string {
  const day = DAYS[event.day]?.full ?? ''
  return `${event.title}, ${calendarOf(event.calendar).name} calendar, ${day}, ${formatTime(event.start)} to ${formatTime(event.end)}.`
}

/**
 * Writes the title of the toolbar: the day the day view shows, or the week.
 *
 * @param state - The scheduler's state.
 * @returns The title.
 *
 * @example
 * ```ts
 * titleOf({ ...initialSchedulerState(false, false) }) // => '9 to 15 June'
 * ```
 */
export function titleOf(state: SchedulerState): string {
  // The day view names its day; the week view names the whole week
  if (state.view === 'day') {
    return DAYS[state.dayIndex]?.full ?? ''
  }
  return '9 to 15 June'
}

/**
 * The rules of the specimen: the view, the day, the calendars shown, the event opened and the suggestion card.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * schedulerReducer(initialSchedulerState(false, true), { type: 'dismiss' }).suggestion // => 'dismissed'
 * ```
 */
export function schedulerReducer(
  state: SchedulerState,
  action: SchedulerAction,
): SchedulerState {
  // Each action changes its own part of the state, and says so
  switch (action.type) {
    case 'view':
      return {
        ...state,
        view: action.view,
        message: `${action.view === 'day' ? 'Day' : 'Week'} view.`,
      }
    case 'today':
      return {
        ...state,
        dayIndex: TODAY_INDEX,
        message: `Today is ${DAYS[TODAY_INDEX]?.full ?? ''}.`,
      }
    case 'step': {
      const dayIndex = Math.min(
        DAYS.length - 1,
        Math.max(0, state.dayIndex + action.by),
      )
      return {
        ...state,
        dayIndex,
        message: `${DAYS[dayIndex]?.full ?? ''}.`,
      }
    }
    case 'toggle-calendar': {
      const isHidden = state.hidden.includes(action.calendar)
      const hidden = isHidden
        ? state.hidden.filter((id) => id !== action.calendar)
        : [...state.hidden, action.calendar]
      const name = calendarOf(action.calendar).name
      return {
        ...state,
        hidden,
        // An event of a calendar that has gone is no longer open
        selectedId:
          state.selectedId !== null &&
          visibleEvents(hidden).some((event) => event.id === state.selectedId)
            ? state.selectedId
            : null,
        message: `${name} ${isHidden ? 'shown' : 'hidden'}: ${countWords(visibleEvents(hidden).length, 'event', 'events')} on the grid.`,
      }
    }
    case 'select': {
      const event = EVENTS.find((candidate) => candidate.id === action.eventId)
      // A press on an event that is open closes it again
      if (event === undefined || state.selectedId === action.eventId) {
        return { ...state, selectedId: null, message: FIRST_MESSAGE }
      }
      return {
        ...state,
        selectedId: event.id,
        message: describeEvent(event),
      }
    }
    case 'answer-yes':
      return {
        ...state,
        suggestion: 'accepted',
        message: 'Playing the Quiet afternoon playlist.',
      }
    case 'dismiss':
      return {
        ...state,
        suggestion: 'dismissed',
        message: 'Suggestion put away.',
      }
    case 'offer':
      return {
        ...state,
        suggestion: 'offered',
        message: 'A suggestion is offered at the lower right.',
      }
  }
}
