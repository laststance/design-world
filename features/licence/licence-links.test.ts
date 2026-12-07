import { expect, test } from 'vitest'

import {
  LICENCE_LINKS,
  licenceLinkRows,
  licenceLinksMarkdown,
} from './licence-links.ts'

test('the licence page links each licence in short and in full, and the place to report a picture that is not ours', () => {
  // Arrange
  const links = LICENCE_LINKS

  // Act
  const titlesAndAddresses = links.map(({ title, address }) => [title, address])

  // Assert
  expect(titlesAndAddresses).toEqual([
    ['CC BY 4.0, in short', 'https://creativecommons.org/licenses/by/4.0/'],
    [
      'CC BY 4.0, in full',
      'https://github.com/laststance/design-world/blob/main/LICENSE-CONTENT',
    ],
    [
      'MIT licence',
      'https://github.com/laststance/design-world/blob/main/LICENSE',
    ],
    ["Notices of the search's models", '/search-meaning-licence.txt'],
    [
      'Report a picture that is not ours',
      'https://github.com/laststance/design-world/issues/new',
    ],
  ])
})

test('each link of the licence page is a row of its own, with a line under it and no name shared with another page', () => {
  // Arrange
  const expectedFirstRow = {
    title: 'CC BY 4.0, in short',
    address: 'https://creativecommons.org/licenses/by/4.0/',
    note: 'What the licence of the text lets you do, at creativecommons.org',
    titleStyle: '',
  }

  // Act
  const rows = licenceLinkRows()

  // Assert
  expect(rows).toHaveLength(5)
  expect(rows[0]).toEqual(expectedFirstRow)
  expect(rows.map(({ titleStyle }) => titleStyle)).toEqual(['', '', '', '', ''])
  expect(rows.map(({ isFile }) => isFile === true)).toEqual([
    false,
    false,
    false,
    true,
    false,
  ])
})

test('the Markdown copy of the licence page lists the same links, each with its line', () => {
  // Arrange
  const expectedList = [
    '- [CC BY 4.0, in short](https://creativecommons.org/licenses/by/4.0/): What the licence of the text lets you do, at creativecommons.org',
    '- [CC BY 4.0, in full](https://github.com/laststance/design-world/blob/main/LICENSE-CONTENT): The licence of the text, as the repository holds it in LICENSE-CONTENT',
    '- [MIT licence](https://github.com/laststance/design-world/blob/main/LICENSE): The licence of the code, as the repository holds it in LICENSE',
    "- [Notices of the search's models](/search-meaning-licence.txt): The MIT notices of the models the search's two tables are cut from, and the corpus and datasets their cards name, as plain text",
    '- [Report a picture that is not ours](https://github.com/laststance/design-world/issues/new): A new issue on GitHub',
  ].join('\n')

  // Act
  const markdown = licenceLinksMarkdown()

  // Assert
  expect(markdown).toBe(expectedList)
})
