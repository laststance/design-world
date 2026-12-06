import { expect, test } from 'vitest'

import {
  CALENDARS,
  EVENTS,
  FIRST_HOUR,
  LAST_HOUR,
  blockOf,
  calendarOf,
  describeEvent,
  formatTime,
  initialSchedulerState,
  rangeOf,
  schedulerReducer,
  showsTime,
  titleLinesOf,
  titleOf,
  visibleEvents,
} from './scheduler-model.ts'

/**
 * Works out the contrast ratio of two six-digit hex colours, as WCAG 2 defines it. The test keeps its own copy, so that a
 * change in the model's colours is judged by arithmetic the model does not share.
 *
 * @param foreground - A hex colour.
 * @param background - A hex colour.
 * @returns The ratio, from 1 to 21.
 */
function contrastOf(foreground: string, background: string): number {
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((start) => {
      const share = Number.parseInt(hex.slice(start, start + 2), 16) / 255
      return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
    })
    return (
      0.2126 * (channels[0] ?? 0) +
      0.7152 * (channels[1] ?? 0) +
      0.0722 * (channels[2] ?? 0)
    )
  }
  const lighter = Math.max(luminance(foreground), luminance(background))
  const darker = Math.min(luminance(foreground), luminance(background))
  return (lighter + 0.05) / (darker + 0.05)
}

test('every calendar has an ink that reads on its fill at 4.5 to 1 or better, so that the title of a block is legible', () => {
  // Arrange (the calendars are the model's own)
  // Act
  const lowest = Math.min(
    ...CALENDARS.map((calendar) => contrastOf(calendar.ink, calendar.fill)),
  )

  // Assert
  expect(lowest).toBeGreaterThanOrEqual(4.5)
})

test('no two events of one day overlap, so that every block has the whole width of its column', () => {
  // Arrange
  const overlaps = EVENTS.filter((event) =>
    EVENTS.some(
      (other) =>
        other.id !== event.id &&
        other.day === event.day &&
        other.start < event.end &&
        event.start < other.end,
    ),
  )

  // Act
  const ids = overlaps.map((event) => event.id)

  // Assert
  expect(ids).toEqual([])
})

test('every event stands inside the hours of the grid', () => {
  // Arrange
  const outside = EVENTS.filter(
    (event) => event.start < FIRST_HOUR * 60 || event.end > LAST_HOUR * 60,
  )

  // Act
  const ids = outside.map((event) => event.id)

  // Assert
  expect(ids).toEqual([])
})

test('places a block by its start and gives it the height of its length, both in hours', () => {
  // Arrange
  const roadmap = EVENTS.find((event) => event.id === 'wed-roadmap')
  const standUp = EVENTS.find((event) => event.id === 'wed-standup')

  // Act
  const roadmapBlock = roadmap === undefined ? null : blockOf(roadmap)
  const standUpBlock = standUp === undefined ? null : blockOf(standUp)

  // Assert
  expect(roadmapBlock).toEqual({ top: 1.5, height: 1.5 })
  expect(standUpBlock).toEqual({ top: 0.5, height: 0.5 })
})

test('shows the time under the title only for an event of an hour or more', () => {
  // Arrange
  const halfHour = EVENTS.find((event) => event.id === 'wed-standup')
  const ninetyMinutes = EVENTS.find((event) => event.id === 'wed-roadmap')

  // Act
  const results = [halfHour, ninetyMinutes].map((event) =>
    event === undefined ? null : showsTime(event),
  )

  // Assert
  expect(results).toEqual([false, true])
})

test('writes an event as its title, calendar, day and times, so that colour is never the only word for the calendar', () => {
  // Arrange
  const roadmap = EVENTS.find((event) => event.id === 'wed-roadmap')

  // Act
  const sentence = roadmap === undefined ? '' : describeEvent(roadmap)

  // Assert
  expect(sentence).toBe(
    'Roadmap, Studio calendar, Wednesday 11 June, 09:30 to 11:00.',
  )
  expect(formatTime(1020)).toBe('17:00')
  expect(calendarOf('club').name).toBe('Garden club')
})

test('starts on the day view on a phone and the week view elsewhere, on today, with the card as asked', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const phone = initialSchedulerState(true, true)
  const laptop = initialSchedulerState(false, false)

  // Assert
  expect(phone.view).toBe('day')
  expect(phone.suggestion).toBe('offered')
  expect(laptop.view).toBe('week')
  expect(laptop.suggestion).toBe('dismissed')
  expect(laptop.dayIndex).toBe(2)
})

test('hiding a calendar takes its events off the grid and says how many are left', () => {
  // Arrange
  const first = initialSchedulerState(false, false)

  // Act
  const state = schedulerReducer(first, {
    type: 'toggle-calendar',
    calendar: 'studio',
  })

  // Assert
  expect(state.hidden).toEqual(['studio'])
  expect(visibleEvents(state.hidden)).toHaveLength(10)
  expect(state.message).toBe('Studio hidden: 10 events on the grid.')
})

test('showing a calendar again brings its events back', () => {
  // Arrange
  const hiddenState = schedulerReducer(initialSchedulerState(false, false), {
    type: 'toggle-calendar',
    calendar: 'studio',
  })

  // Act
  const state = schedulerReducer(hiddenState, {
    type: 'toggle-calendar',
    calendar: 'studio',
  })

  // Assert
  expect(state.hidden).toEqual([])
  expect(state.message).toBe('Studio shown: 17 events on the grid.')
})

test('hiding the calendar of the open event closes the event, so that nothing open is off the grid', () => {
  // Arrange
  const opened = schedulerReducer(initialSchedulerState(false, false), {
    type: 'select',
    eventId: 'wed-roadmap',
  })

  // Act
  const state = schedulerReducer(opened, {
    type: 'toggle-calendar',
    calendar: 'studio',
  })

  // Assert
  expect(opened.selectedId).toBe('wed-roadmap')
  expect(state.selectedId).toBeNull()
})

test('pressing an event opens it and says it, and pressing it again closes it', () => {
  // Arrange
  const first = initialSchedulerState(false, false)

  // Act
  const opened = schedulerReducer(first, {
    type: 'select',
    eventId: 'wed-roadmap',
  })
  const closed = schedulerReducer(opened, {
    type: 'select',
    eventId: 'wed-roadmap',
  })

  // Assert
  expect(opened.message).toBe(
    'Roadmap, Studio calendar, Wednesday 11 June, 09:30 to 11:00.',
  )
  expect(closed.selectedId).toBeNull()
})

test('the day view steps from day to day and stops at the ends of the week', () => {
  // Arrange
  let state = schedulerReducer(initialSchedulerState(true, false), {
    type: 'view',
    view: 'day',
  })

  // Act
  for (let press = 0; press < 9; press += 1) {
    state = schedulerReducer(state, { type: 'step', by: 1 })
  }
  const atTheEnd = state.dayIndex
  state = schedulerReducer(state, { type: 'today' })

  // Assert
  expect(atTheEnd).toBe(6)
  expect(state.dayIndex).toBe(2)
  expect(titleOf(state)).toBe('Wednesday 11 June')
})

test('the week view is titled with the whole week', () => {
  // Arrange
  const state = initialSchedulerState(false, false)

  // Act
  const title = titleOf(state)

  // Assert
  expect(title).toBe('9 to 15 June')
})

test('answering Yes accepts the suggestion, No or the close button puts it away, and it can be offered again', () => {
  // Arrange
  const offered = initialSchedulerState(false, true)

  // Act
  const accepted = schedulerReducer(offered, { type: 'answer-yes' })
  const dismissed = schedulerReducer(offered, { type: 'dismiss' })
  const again = schedulerReducer(dismissed, { type: 'offer' })

  // Assert
  expect(accepted.suggestion).toBe('accepted')
  expect(dismissed.suggestion).toBe('dismissed')
  expect(again.suggestion).toBe('offered')
})

test('writes the times of a block with a dash and no space, so that a line never breaks inside them', () => {
  // Arrange
  const roadmap = EVENTS.find((event) => event.id === 'wed-roadmap')

  // Act
  const range = roadmap === undefined ? '' : rangeOf(roadmap)

  // Assert
  expect(range).toBe('09:30–11:00')
})

test('gives two lines of title to an event of an hour and one line to a half hour, so that "Choir practice" is not cut in a block that has room for two lines', () => {
  // Arrange
  const choir = EVENTS.find((event) => event.id === 'tue-choir')
  const standUp = EVENTS.find((event) => event.id === 'mon-standup')

  // Act
  const lines = [choir, standUp].map((event) =>
    event === undefined ? null : titleLinesOf(event),
  )

  // Assert
  expect(lines).toEqual([2, 1])
})
