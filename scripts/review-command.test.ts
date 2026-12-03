import { expect, test } from 'vitest'

import { ReviewError } from '../lib/review-errors.ts'

import { browserOpener, localDay, reviewCommand } from './review-command.ts'

test('started bare at a terminal the helper reviews; with --summary it prints the summary alone; with --take-down and an id it takes that variant down', () => {
  // Arrange
  const starts = [[], ['--summary'], ['--take-down', 'drawer--push']]

  // Act
  const commands = starts.map((args) =>
    reviewCommand({ args, hasTerminal: true }),
  )

  // Assert
  expect(commands).toEqual([
    { kind: 'review' },
    { kind: 'summary' },
    { kind: 'take-down', variantId: 'drawer--push' },
  ])
})

test('started without a terminal the helper does not wait: a review and a take-down stop at once with DW2001, saying that nothing was changed, not to retry, and that the summary needs no terminal', () => {
  // Arrange
  const starts = [[], ['--take-down', 'drawer--push']]

  // Act
  const failures = starts.map((args) => {
    try {
      return reviewCommand({ args, hasTerminal: false })
    } catch (error) {
      return error instanceof ReviewError ? error.message : null
    }
  })

  // Assert
  expect(failures).toEqual([
    'review: publishing needs the owner at a terminal, and none is attached. Nothing was changed. Do not retry: ask the owner to run `pnpm review` in a terminal. The summary of what waits needs no terminal: run `pnpm review:summary`. (DW2001) ERRORS.md#dw2001',
    'review: publishing needs the owner at a terminal, and none is attached. Nothing was changed. Do not retry: ask the owner to run `pnpm review` in a terminal. The summary of what waits needs no terminal: run `pnpm review:summary`. (DW2001) ERRORS.md#dw2001',
  ])
})

test('the summary runs without a terminal: an agent or a script can ask what waits', () => {
  // Arrange
  const args = ['--summary']

  // Act
  const command = reviewCommand({ args, hasTerminal: false })

  // Assert
  expect(command).toEqual({ kind: 'summary' })
})

test('an argument the helper does not know stops it with DW2002, quoting what was given and naming the three ways to start it', () => {
  // Arrange
  const starts = [
    ['--publish'],
    ['--take-down'],
    ['--take-down', 'drawer--push', 'drawer--overlay'],
    ['--summary', 'now'],
  ]

  // Act
  const failures = starts.map((args) => {
    try {
      return reviewCommand({ args, hasTerminal: true })
    } catch (error) {
      return error instanceof ReviewError ? error.message : null
    }
  })

  // Assert
  expect(failures).toEqual([
    'review: does not know what to do with "--publish". Nothing was changed. Run `pnpm review` to review what waits, `pnpm review:summary` for the summary alone, or `pnpm review --take-down <variant-id>` to take a published variant down. (DW2002) ERRORS.md#dw2002',
    'review: does not know what to do with "--take-down". Nothing was changed. Run `pnpm review` to review what waits, `pnpm review:summary` for the summary alone, or `pnpm review --take-down <variant-id>` to take a published variant down. (DW2002) ERRORS.md#dw2002',
    'review: does not know what to do with "--take-down drawer--push drawer--overlay". Nothing was changed. Run `pnpm review` to review what waits, `pnpm review:summary` for the summary alone, or `pnpm review --take-down <variant-id>` to take a published variant down. (DW2002) ERRORS.md#dw2002',
    'review: does not know what to do with "--summary now". Nothing was changed. Run `pnpm review` to review what waits, `pnpm review:summary` for the summary alone, or `pnpm review --take-down <variant-id>` to take a published variant down. (DW2002) ERRORS.md#dw2002',
  ])
})

test('the day a yes writes is the day on the owner’s clock, with a month and a day of two digits', () => {
  // Arrange
  const moments = [new Date(2026, 11, 3, 23, 30), new Date(2027, 0, 9, 0, 5)]

  // Act
  const days = moments.map((moment) => localDay(moment))

  // Assert
  expect(days).toEqual(['2026-12-03', '2027-01-09'])
})

test('opens an address with the program each platform has for it', () => {
  // Arrange
  const platforms = ['darwin', 'linux', 'win32']

  // Act
  const openers = platforms.map((platform) =>
    browserOpener(platform, 'https://example.org/a?b=1'),
  )

  // Assert
  expect(openers).toEqual([
    { program: 'open', args: ['https://example.org/a?b=1'] },
    { program: 'xdg-open', args: ['https://example.org/a?b=1'] },
    { program: 'cmd', args: ['/c', 'start', '', 'https://example.org/a?b=1'] },
  ])
})
