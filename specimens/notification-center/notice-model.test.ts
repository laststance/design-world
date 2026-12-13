import { expect, test } from 'vitest'

import {
  bellName,
  canPanelTakeEscape,
  INITIAL_NOTICE_STATE,
  isOpeningOnHandedBackFocus,
  noticeReducer,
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

test('the focus the settings dialog hands back opens no tooltip, while a Tab and a hover still do (#946)', () => {
  // Arrange
  const handedBack = Object.assign(new Event('focus'), { relatedTarget: null })
  const tabbed = Object.assign(new Event('focus'), {
    relatedTarget: new EventTarget(),
  })
  const hovered = new Event('pointerenter')
  const cases = [
    { isOpening: true, reason: 'trigger-focus', event: handedBack },
    { isOpening: true, reason: 'trigger-focus', event: tabbed },
    { isOpening: true, reason: 'trigger-hover', event: hovered },
    { isOpening: false, reason: 'trigger-focus', event: handedBack },
  ]

  // Act
  const answers = cases.map((opening) => isOpeningOnHandedBackFocus(opening))

  // Assert
  expect(answers).toEqual([true, false, false, false])
})
