import { expect, test, vi } from 'vitest'

vi.mock('blume:data', () => ({
  default: {
    config: { title: 'Design World', site: 'https://design-world.example' },
    ui: { notFound: { title: 'Page not found' } },
  },
}))

test("hands the site's parts the snapshot Blume serves as blume:data, as it is", async () => {
  // Arrange
  const { blumeData } = await import('./blume-data.ts')

  // Act
  const snapshot = JSON.parse(JSON.stringify(blumeData))

  // Assert
  expect(snapshot).toEqual({
    config: { title: 'Design World', site: 'https://design-world.example' },
    ui: { notFound: { title: 'Page not found' } },
  })
})
