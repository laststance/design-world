import { expect, test } from 'vitest'

import { reportProblemAddress } from './report-problem.ts'

test('opens a new issue that names the page and carries its address', () => {
  // Arrange
  const page = { title: 'Drawer', address: '/atlas/components/drawer' }

  // Act
  const address = reportProblemAddress(page)

  // Assert
  expect(address).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Drawer&body=Page%3A%20%2Fatlas%2Fcomponents%2Fdrawer%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('encodes an absolute page address, so that its query cannot leak into the issue address', () => {
  // Arrange
  const page = {
    title: 'Drawer',
    address:
      'https://design-world.example/atlas/components/drawer?variant=drawer--push&x=1',
  }

  // Act
  const address = reportProblemAddress(page)

  // Assert
  expect(address).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Drawer&body=Page%3A%20https%3A%2F%2Fdesign-world.example%2Fatlas%2Fcomponents%2Fdrawer%3Fvariant%3Ddrawer--push%26x%3D1%0A%0AWhat%20is%20wrong%3A%0A',
  )
})
