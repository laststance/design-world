import { expect, test } from 'vitest'

import {
  framedSpecimenAddress,
  isMessageFrom,
  readSpecimenMessage,
  specimenMessage,
  trustedMessage,
} from './specimen-messages.ts'

test('writes a ready message with its source, variant and token', () => {
  // Arrange
  const token = 'a1b2'

  // Act
  const message = specimenMessage('ready', 'drawer--push', token)

  // Assert
  expect(message).toEqual({
    source: 'design-world-specimen',
    type: 'ready',
    variantId: 'drawer--push',
    token: 'a1b2',
  })
})

test('reads back a message of the protocol that crossed postMessage', () => {
  // Arrange
  const posted = structuredClone(specimenMessage('exit', 'drawer--push', 'a1'))

  // Act
  const message = readSpecimenMessage(posted)

  // Assert
  expect(message).toEqual({
    source: 'design-world-specimen',
    type: 'exit',
    variantId: 'drawer--push',
    token: 'a1',
  })
})

test('ignores messages that are not the protocol: text, another source, an unknown type, a missing token', () => {
  // Arrange
  const others: unknown[] = [
    'ready',
    null,
    { source: 'some-extension', type: 'ready', variantId: 'x', token: 'a' },
    {
      source: 'design-world-specimen',
      type: 'reload',
      variantId: 'x',
      token: 'a',
    },
    { source: 'design-world-specimen', type: 'ready', variantId: 'x' },
  ]

  // Act
  const messages = others.map(readSpecimenMessage)

  // Assert
  expect(messages).toEqual([null, null, null, null, null])
})

test('trusts a message only from the expected window on the expected origin', () => {
  // Arrange
  const frameWindow = { name: 'frame' }
  const otherWindow = { name: 'other' }
  const events = [
    { origin: 'http://127.0.0.1:8822', source: frameWindow },
    { origin: 'https://elsewhere.example', source: frameWindow },
    { origin: 'http://127.0.0.1:8822', source: otherWindow },
  ]

  // Act
  const trusted = events.map((event) =>
    isMessageFrom(event, frameWindow, 'http://127.0.0.1:8822'),
  )

  // Assert
  expect(trusted).toEqual([true, false, false])
})

test('trusts no message while the stage has no frame to expect it from', () => {
  // Arrange
  const event = { origin: 'http://127.0.0.1:8822', source: null }

  // Act
  const trusted = isMessageFrom(event, null, 'http://127.0.0.1:8822')

  // Assert
  expect(trusted).toBe(false)
})

test("gives a frame the specimen page's address with the frame's token as its one parameter", () => {
  // Arrange
  const frameToken = '9f86d081884c7d65'

  // Act
  const address = new URL(
    framedSpecimenAddress('/specimens/drawer--push', frameToken),
    'http://127.0.0.1:8822',
  )

  // Assert
  expect([address.pathname, [...address.searchParams]]).toEqual([
    '/specimens/drawer--push',
    [['token', '9f86d081884c7d65']],
  ])
})

test("reads a message of the protocol from the stage's own frame", () => {
  // Arrange
  const frameWindow = { name: 'frame' }
  const event = {
    origin: 'http://127.0.0.1:8822',
    source: frameWindow,
    data: specimenMessage('ready', 'drawer--push', 'a1'),
  }

  // Act
  const message = trustedMessage(event, frameWindow, 'http://127.0.0.1:8822')

  // Assert
  expect(message).toEqual({
    source: 'design-world-specimen',
    type: 'ready',
    variantId: 'drawer--push',
    token: 'a1',
  })
})

test('reads nothing from another window, even a message of the protocol', () => {
  // Arrange
  const frameWindow = { name: 'frame' }
  const event = {
    origin: 'http://127.0.0.1:8822',
    source: { name: 'other' },
    data: specimenMessage('ready', 'drawer--push', 'a1'),
  }

  // Act
  const message = trustedMessage(event, frameWindow, 'http://127.0.0.1:8822')

  // Assert
  expect(message).toBeNull()
})
