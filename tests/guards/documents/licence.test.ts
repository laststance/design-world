import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readCatalogFiles } from '../../../lib/catalog.ts'

test('the code is under the MIT licence of Laststance.io, in the file LICENSE', () => {
  // Arrange
  const licencePath = 'LICENSE'

  // Act
  const licence = readFileSync(licencePath, 'utf8')

  // Assert
  expect(licence.split('\n').slice(0, 3)).toEqual([
    'MIT License',
    '',
    'Copyright (c) 2026 Laststance.io',
  ])
  expect(licence).toContain(
    'Permission is hereby granted, free of charge, to any person obtaining a copy',
  )
})

test('the content is under Creative Commons Attribution 4.0 International, in the file LICENSE-CONTENT', () => {
  // Arrange
  const licencePath = 'LICENSE-CONTENT'

  // Act
  const licence = readFileSync(licencePath, 'utf8')

  // Assert
  expect(licence.split('\n')[0]).toBe('Attribution 4.0 International')
  expect(licence).toContain(
    'Creative Commons Attribution 4.0 International Public License',
  )
})

test('the licence page is published with no draft key, so that the production site says which licence covers what', () => {
  // Arrange
  const { contentFiles } = readCatalogFiles(process.cwd())

  // Act
  const licencePage = contentFiles.find(
    (file) => file.path === 'content/licence.mdx',
  )

  // Assert
  expect(licencePage).toBeDefined()
  expect(licencePage?.frontmatter.draft).toBeUndefined()
})

test('the licence page gives the text CC BY 4.0 and the code MIT, and lists the links to both licences', () => {
  // Arrange
  const pagePath = 'content/licence.mdx'

  // Act
  const page = readFileSync(pagePath, 'utf8')

  // Assert
  expect(page).toContain('free to copy and adapt with credit, under CC BY 4.0')
  expect(page).toContain('free to use in your own work, under the MIT licence')
  expect(page).toContain('\n<LicenceLinks />\n')
})

test('the licence page names the models of the search’s two tables and their MIT licences, and the notices of their makers and the corpus and datasets their cards name are the text file that the page links', () => {
  // Arrange
  const page = readFileSync('content/licence.mdx', 'utf8')
  const notice = readFileSync(
    'features/search-meaning/data/LICENSE-MODEL.txt',
    'utf8',
  )
  const japaneseNotice = readFileSync(
    'features/search-meaning/data-ja/LICENSE-MODEL.txt',
    'utf8',
  )

  // Act
  const named = {
    pageNamesTheModel: page.includes('`potion-multilingual-128M` of MinishLab'),
    pageNamesTheMakers: page.includes('BGE-M3 of BAAI'),
    pageNamesTheJapaneseModel: page.includes(
      '`static-embedding-japanese` of hotchpotch',
    ),
    pageNamesTheLicence: page.includes('all three are under the MIT licence'),
    pageSaysWhereTheNoticesAre: page.includes(
      'are in the text file that the list at the foot of this page links',
    ),
    noticeHoldsModel2Vec: notice.includes(
      'Copyright (c) 2024 Thomas van Dongen',
    ),
    noticeHoldsBgeM3: notice.includes('Copyright (c) 2022 staoxiao'),
    noticeHoldsTheGrant: notice.includes(
      'Permission is hereby granted, free of charge, to any person obtaining a copy',
    ),
    noticeNamesTheCorpus:
      notice.includes('allenai/c4') && notice.includes('ODC-BY 1.0'),
    japaneseNoticeHoldsTheModel: japaneseNotice.includes(
      'Copyright (c) 2025 hotchpotch (https://huggingface.co/hotchpotch)',
    ),
    japaneseNoticeHoldsTheGrant: japaneseNotice.includes(
      'Permission is hereby granted, free of charge, to any person obtaining a copy',
    ),
    japaneseNoticeNamesTheDatasets: japaneseNotice.includes(
      'hotchpotch/sentence_transformer_japanese',
    ),
  }

  // Assert
  expect(named).toEqual({
    pageNamesTheModel: true,
    pageNamesTheMakers: true,
    pageNamesTheJapaneseModel: true,
    pageNamesTheLicence: true,
    pageSaysWhereTheNoticesAre: true,
    noticeHoldsModel2Vec: true,
    noticeHoldsBgeM3: true,
    noticeHoldsTheGrant: true,
    noticeNamesTheCorpus: true,
    japaneseNoticeHoldsTheModel: true,
    japaneseNoticeHoldsTheGrant: true,
    japaneseNoticeNamesTheDatasets: true,
  })
})

test('package.json names both licences as one SPDX expression', () => {
  // Arrange
  const packagePath = 'package.json'

  // Act
  const packageFile: unknown = JSON.parse(readFileSync(packagePath, 'utf8'))

  // Assert
  expect(packageFile).toMatchObject({ license: 'MIT AND CC-BY-4.0' })
})

test('the README names both licences, their files and the licence page', () => {
  // Arrange
  const readmePath = 'README.md'

  // Act
  const readme = readFileSync(readmePath, 'utf8')
  const licenceSection = readme.slice(readme.indexOf('\n## Licence\n'))

  // Assert
  expect(licenceSection).toContain('[MIT licence](LICENSE)')
  expect(licenceSection).toContain('[CC BY 4.0](LICENSE-CONTENT)')
  expect(licenceSection).toContain('content/licence.mdx')
})
