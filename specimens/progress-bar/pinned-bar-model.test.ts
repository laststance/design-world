import { expect, test } from 'vitest'

import {
  BAR_CELLS,
  UPGRADE_SCRIPT,
  announcedPercentOf,
  barTextOf,
  delayOf,
  initialUpgradeState,
  isFinished,
  logRowsOf,
  percentOf,
  statusOf,
  upgradeReducer,
} from './pinned-bar-model.ts'

test('the upgrade arrives running at 73 percent for a reader who allows motion, and paused there for one who asked for less', () => {
  // Arrange
  const allowed = initialUpgradeState(false)
  const reduced = initialUpgradeState(true)

  // Act
  const percents = [percentOf(allowed.tick), percentOf(reduced.tick)]

  // Assert
  expect(allowed).toEqual({ tick: 14, isPlaying: true, isReducedMotion: false })
  expect(reduced).toEqual({ tick: 14, isPlaying: false, isReducedMotion: true })
  expect(percents).toEqual([73, 73])
})

test('the bar never moves backwards while the lines print', () => {
  // Arrange
  const percents = UPGRADE_SCRIPT.map((line) => line.percent)

  // Act
  const goesBack = percents.some(
    (percent, place) => place > 0 && percent < (percents[place - 1] ?? 0),
  )

  // Assert
  expect(goesBack).toBe(false)
})

test('the bar stands still at 90 percent through the whole slow step while its lines keep printing', () => {
  // Arrange
  const slowLines = UPGRADE_SCRIPT.filter((line) =>
    line.text.startsWith('update-index'),
  )

  // Act
  const percents = new Set(slowLines.map((line) => line.percent))

  // Assert
  expect(slowLines).toHaveLength(9)
  expect([...percents]).toEqual([90])
})

test('a tick prints the next line, and the last line stops the clock so that the bar is erased', () => {
  // Arrange
  const lastBut = {
    tick: UPGRADE_SCRIPT.length - 1,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const next = upgradeReducer(lastBut, { type: 'tick' })

  // Assert
  expect(next.tick).toBe(40)
  expect(next.isPlaying).toBe(false)
  expect(isFinished(next)).toBe(true)
  expect(delayOf(next)).toBeNull()
})

test('a paused upgrade has no line coming and Play gives it one again', () => {
  // Arrange
  const paused = initialUpgradeState(true)

  // Act
  const playing = upgradeReducer(paused, { type: 'toggle' })

  // Assert
  expect(delayOf(paused)).toBeNull()
  expect(delayOf(playing)).toBe(220)
})

test('the control that plays and pauses runs the upgrade again once it has finished, from the line the specimen arrives at', () => {
  // Arrange
  const finished = {
    tick: UPGRADE_SCRIPT.length,
    isPlaying: false,
    isReducedMotion: false,
  }

  // Act
  const again = upgradeReducer(finished, { type: 'toggle' })

  // Assert
  expect(again).toEqual({
    tick: 14,
    isPlaying: true,
    isReducedMotion: false,
  })
})

test('asking for less motion while the upgrade runs pauses it where it stands, and a setting that already holds changes nothing', () => {
  // Arrange
  const running = initialUpgradeState(false)

  // Act
  const reduced = upgradeReducer(running, {
    type: 'reduced-motion',
    isOn: true,
  })
  const same = upgradeReducer(running, { type: 'reduced-motion', isOn: false })

  // Assert
  expect(reduced.isPlaying).toBe(false)
  expect(same).toBe(running)
})

test('the log shows the last thirteen lines, the oldest scrolled off the top, and the summary once the upgrade has finished', () => {
  // Arrange
  const running = initialUpgradeState(false)
  const finished = {
    tick: UPGRADE_SCRIPT.length,
    isPlaying: false,
    isReducedMotion: false,
  }

  // Act
  const runningRows = logRowsOf(running)
  const finishedRows = logRowsOf(finished)

  // Assert
  expect(runningRows).toHaveLength(13)
  expect(runningRows.at(-1)?.text).toBe('Extracting hazel-net (2.4.1) ...')
  expect(finishedRows.at(-1)?.text).toBe('cedar-db, fennel-ui.')
  expect(finishedRows.some((row) => row.text.startsWith('Upgrade: ['))).toBe(
    false,
  )
})

test('no line of the script is longer than 35 characters, so none wraps in a narrow terminal', () => {
  // Arrange
  const lengths = UPGRADE_SCRIPT.map((line) => line.text.length)

  // Act
  const longest = Math.max(...lengths)

  // Assert
  expect(longest).toBeLessThanOrEqual(35)
})

test('the bar row is a label with the share and a bracketed run of hash marks and dots', () => {
  // Arrange
  const percent = 50

  // Act
  const text = barTextOf(percent, 8)

  // Assert
  expect(text).toEqual({ label: 'Upgrade: [ 50%]', bar: '[####....]' })
  expect(barTextOf(99, BAR_CELLS.narrow).bar).toBe('[################]')
})

test('the live region speaks once for every ten percent and says the end in one sentence', () => {
  // Arrange
  const at64 = { tick: 0, isPlaying: true, isReducedMotion: false }
  const at66 = { tick: 4, isPlaying: true, isReducedMotion: false }
  const finished = {
    tick: UPGRADE_SCRIPT.length,
    isPlaying: false,
    isReducedMotion: false,
  }

  // Act
  const words = [at64, at66, finished].map((state) => statusOf(state))

  // Assert
  expect(announcedPercentOf(68)).toBe(60)
  expect(words[0]).toBe('Upgrade at 60\u00a0percent.')
  expect(words[1]).toBe('Upgrade at 60\u00a0percent.')
  expect(words[2]).toBe(
    'Upgrade finished with two warnings. A restart is needed.',
  )
})
