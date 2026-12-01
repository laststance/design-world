import { expect, test } from 'vitest'

import {
  pageTitleStyles,
  sharedTitleName,
  sharedTitleStyle,
} from './shared-transitions.ts'

test("names an entry's title and an area's title apart, so that a page never carries one name twice", () => {
  // Arrange
  const sameId = 'forms'

  // Act
  const names = [
    sharedTitleName('entry', sameId),
    sharedTitleName('area', sameId),
  ]

  // Assert
  expect(names).toEqual(['entry-title-forms', 'area-title-forms'])
})

test("writes a row's shared title as a name and the shared class", () => {
  // Arrange
  const name = 'entry-title-drawer'

  // Act
  const style = sharedTitleStyle(name)

  // Assert
  expect(style).toBe(
    'view-transition-name: entry-title-drawer; view-transition-class: site-shared',
  )
})

test("names a page's own title, fits it to its words and keeps it out of the arrival of the page's blocks", () => {
  // Arrange
  const name = 'entry-title-drawer'

  // Act
  const styles = pageTitleStyles(name)

  // Assert
  expect(styles).toBe(
    '#blume-content article > h1 { width: fit-content; animation: none; view-transition-name: entry-title-drawer; view-transition-class: site-shared; }',
  )
})
