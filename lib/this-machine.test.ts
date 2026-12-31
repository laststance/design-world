import { expect, test } from 'vitest'

import { thisMachineAddress } from './this-machine.ts'

test('gives a check the address of a server on this machine from its port', () => {
  // Arrange
  const port = '8824'

  // Act
  const address = thisMachineAddress(port)

  // Assert
  expect(address).toBe('http://127.0.0.1:8824')
})

test.each([
  'https://site.example',
  '80@site.example',
  '8824/@site.example',
  '',
  ' 8824',
])(
  'stops a check that is given "%s" in place of a port, before it can ask another host for a page',
  (given) => {
    // Arrange
    const ask = () => thisMachineAddress(given)

    // Act and assert
    expect(ask).toThrow('is no port of this machine')
  },
)
