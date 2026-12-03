import { expect, test } from 'vitest'

import { noTerminalError, ReviewError } from './review-errors.ts'

test('the error of a helper started with no terminal says that publishing needs the owner at a terminal, that nothing was changed, not to retry, and which command needs none, with its code', () => {
  // Arrange
  const error = noTerminalError()

  // Act
  const said = [error.name, error.code, error.message]

  // Assert
  expect(said).toEqual([
    'ReviewError',
    'DW2001',
    'review: publishing needs the owner at a terminal, and none is attached. Nothing was changed. Do not retry: ask the owner to run `pnpm review` in a terminal. The summary of what waits needs no terminal: run `pnpm review:summary`. (DW2001) ERRORS.md#dw2001',
  ])
})

test('an error of the review helper ends with its code and where ERRORS.md explains it', () => {
  // Arrange
  const error = new ReviewError(
    'DW2003',
    'no variant "drawer--dimmed" exists: a variant id is the name of its file under variants/<entry-id>/.',
  )

  // Act
  const message = error.message

  // Assert
  expect(message).toBe(
    'review: no variant "drawer--dimmed" exists: a variant id is the name of its file under variants/<entry-id>/. (DW2003) ERRORS.md#dw2003',
  )
})
