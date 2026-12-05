import { expect, test } from 'vitest'

import { readSpecimenAddress } from './specimen-state.ts'

test("starts a specimen in its variant's still state when its address names none", () => {
  // Arrange
  const search = ''

  // Act
  const address = readSpecimenAddress(search, 'open')

  // Assert
  expect(address).toEqual({ state: 'open', token: null, isFramed: false })
})

test('starts a specimen in the state its address forces, for the still script', () => {
  // Arrange
  const search = '?state=closed'

  // Act
  const address = readSpecimenAddress(search, 'open')

  // Assert
  expect(address).toEqual({ state: 'closed', token: null, isFramed: false })
})

test("reads the token the stage gave the specimen's frame", () => {
  // Arrange
  const search = `?${new URLSearchParams({ token: '9f86d081' }).toString()}`

  // Act
  const address = readSpecimenAddress(search, 'open')

  // Assert
  expect(address).toEqual({ state: 'open', token: '9f86d081', isFramed: true })
})

test('draws the page as the stage frames it when its address says `framed`, with no token, for the recording of the stills', () => {
  // Arrange
  const search = '?state=open&framed=1'

  // Act
  const address = readSpecimenAddress(search, 'open')

  // Assert
  expect(address).toEqual({ state: 'open', token: null, isFramed: true })
})

test('ignores a state no specimen knows, in the address or in the variant, and starts open', () => {
  // Arrange
  const cases = [
    { search: '?state=half-open', stillState: 'closed' },
    { search: '', stillState: 'spinning' },
  ]

  // Act
  const states = cases.map(
    ({ search, stillState }) => readSpecimenAddress(search, stillState).state,
  )

  // Assert
  expect(states).toEqual(['closed', 'open'])
})
