import { expect, test } from 'vitest'

import { exhibitionContents } from './exhibition-contents.ts'

test('lists the sections of the article in order, then In the Atlas and Read, which every exhibition ends with', () => {
  // Arrange
  const article =
    '<p>Intro.</p><h2 id="layers"><a href="#layers">Layers</a></h2><p>Text.</p><h2 id="pulled-apart">Pulled apart</h2>'

  // Act
  const sections = exhibitionContents(article)

  // Assert
  expect(sections).toEqual([
    { id: 'layers', titleHtml: 'Layers' },
    { id: 'pulled-apart', titleHtml: 'Pulled apart' },
    { id: 'in-the-atlas', titleHtml: 'In the Atlas' },
    { id: 'read', titleHtml: 'Read' },
  ])
})

test('lists only the closing sections for an article with no heading', () => {
  // Arrange
  const article = '<p>No heading.</p>'

  // Act
  const ids = exhibitionContents(article).map((section) => section.id)

  // Assert
  expect(ids).toEqual(['in-the-atlas', 'read'])
})
