import { expect, test } from 'vitest'

import { nextOpenId, TERMS, termOf } from './tips.ts'

test('pressing the open term closes its tip, and pressing it again opens it', () => {
  // Arrange
  const opened = nextOpenId(null, 'anchor')

  // Act
  const closed = nextOpenId(opened, 'anchor')
  const reopened = nextOpenId(closed, 'anchor')

  // Assert
  expect([opened, closed, reopened]).toEqual(['anchor', null, 'anchor'])
})

test('pressing another term closes the open tip and opens that term tip, so that one tip is open at a time', () => {
  // Arrange
  const openId = 'anchor'

  // Act
  const next = nextOpenId(openId, 'collision')

  // Assert
  expect(next).toBe('collision')
})

test('every term has its own id and a tip of plain words', () => {
  // Arrange
  const ids = TERMS.map((term) => term.id)

  // Act
  const hasMarkup = TERMS.some((term) => /[<>]/u.test(term.tip))

  // Assert
  expect(new Set(ids).size).toBe(3)
  expect(hasMarkup).toBe(false)
})

test('a term that the page does not have is a mistake that says which one', () => {
  // Arrange
  const lookUp = (): unknown => termOf('margin')

  // Act
  const outcome = (): unknown => lookUp()

  // Assert
  expect(outcome).toThrow('The page has no term with the id margin.')
})
