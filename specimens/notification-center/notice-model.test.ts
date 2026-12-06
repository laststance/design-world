import { expect, test } from 'vitest'

import {
  bellName,
  canPanelTakeEscape,
  INITIAL_NOTICE_STATE,
  listSlots,
  noticeReducer,
  slotIndexOf,
  unreadCount,
  visibleNotices,
} from './notice-model.ts'

test('the list starts with three unread notices, so that the bell has something to count', () => {
  // Arrange
  const state = INITIAL_NOTICE_STATE

  // Act
  const count = unreadCount(state)

  // Assert
  expect(count).toBe(3)
  expect(bellName(count)).toBe('Notifications, 3 unread')
})

test('opening a notice reads it, and the count falls by one', () => {
  // Arrange
  const state = INITIAL_NOTICE_STATE

  // Act
  const opened = noticeReducer(state, { type: 'open', id: 'launch' })

  // Assert
  expect(unreadCount(opened)).toBe(2)
  expect(opened.note).toBe(
    'Opened: New comment on Launch plan. A real page shows it here.',
  )
})

test('marking all as read clears the count and the bell name loses its number', () => {
  // Arrange
  const state = INITIAL_NOTICE_STATE

  // Act
  const read = noticeReducer(state, { type: 'mark-all-read' })

  // Assert
  expect(unreadCount(read)).toBe(0)
  expect(bellName(unreadCount(read))).toBe('Notifications')
})

test('removing a notice takes it out of the list and says which', () => {
  // Arrange
  const state = INITIAL_NOTICE_STATE

  // Act
  const removed = noticeReducer(state, { type: 'dismiss', id: 'export' })

  // Assert
  expect(removed.notices).toHaveLength(7)
  expect(removed.note).toBe('Removed: Export to CSV finished.')
})

test('choosing not to hear comments takes them out of the list and out of the count', () => {
  // Arrange
  const state = INITIAL_NOTICE_STATE

  // Act
  const saved = noticeReducer(state, {
    type: 'save-settings',
    hearsTasks: true,
    hearsComments: false,
  })

  // Assert
  expect(visibleNotices(saved)).toHaveLength(5)
  expect(unreadCount(saved)).toBe(2)
})

test('restoring the samples brings every notice back and keeps what the reader chose to hear', () => {
  // Arrange
  const emptied = {
    ...noticeReducer(INITIAL_NOTICE_STATE, {
      type: 'save-settings',
      hearsTasks: true,
      hearsComments: false,
    }),
    notices: [],
  }

  // Act
  const restored = noticeReducer(emptied, { type: 'restore-samples' })

  // Assert
  expect(restored.notices).toHaveLength(8)
  expect(restored.hearsComments).toBe(false)
})

test('Escape closes the panel only when no tooltip is showing and the settings dialog is not over it', () => {
  // Arrange
  const cases = [
    { isEscape: true, isSettingsOpen: false, isTooltipShowing: false },
    { isEscape: true, isSettingsOpen: false, isTooltipShowing: true },
    { isEscape: true, isSettingsOpen: true, isTooltipShowing: false },
    { isEscape: false, isSettingsOpen: false, isTooltipShowing: false },
  ]

  // Act
  const answers = cases.map((press) => canPanelTakeEscape(press))

  // Assert
  expect(answers).toEqual([true, false, false, false])
})

test('a row removed by a press leaves its room at the same place, so that the rows after it stay where they were', () => {
  // Arrange
  const rest = visibleNotices(INITIAL_NOTICE_STATE).slice(1)

  // Act
  const slots = listSlots(rest, [{ id: 'summary', index: 0, height: 56 }])

  // Assert
  expect(slots.slice(0, 3).map((slot) => slot.type)).toEqual([
    'room',
    'notice',
    'notice',
  ])
  expect(slots).toHaveLength(8)
})

test('two rooms held in turn stand at the two places that were pressed, the upper one first', () => {
  // Arrange
  const rest = visibleNotices(INITIAL_NOTICE_STATE).slice(2)

  // Act
  const slots = listSlots(rest, [
    { id: 'launch', index: 1, height: 56 },
    { id: 'summary', index: 0, height: 56 },
  ])

  // Assert
  expect(slots.slice(0, 3).map((slot) => slot.type)).toEqual([
    'room',
    'room',
    'notice',
  ])
})

test('the place of a row counts the rooms above it, so that a later removal leaves its room where the row stood', () => {
  // Arrange
  const slots = listSlots(visibleNotices(INITIAL_NOTICE_STATE).slice(1), [
    { id: 'summary', index: 0, height: 56 },
  ])

  // Act
  const index = slotIndexOf(slots, 'launch')

  // Assert
  expect(index).toBe(1)
  expect(slotIndexOf(slots, 'summary')).toBe(-1)
})
