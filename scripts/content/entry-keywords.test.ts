import { format, resolveConfig } from 'prettier'
import { expect, test } from 'vitest'

import { withDerivedKeywords } from './entry-keywords.ts'

test('writes the keywords an entry’s names and descriptions derive under search.keywords and leaves its body as it is', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'title: Drawer',
    'otherNames:',
    '  - side panel',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    '---',
    '',
    'The body.',
    '',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written).toBe(
    [
      '---',
      'type: term',
      'title: Drawer',
      'otherNames:',
      '  - side panel',
      'describedAs:',
      '  - panel that slides in',
      '  - opens beside a list',
      'describedAsJa:',
      '  - 横から出るパネル',
      '  - 一覧の横に開く',
      'search:',
      '  keywords:',
      '    - side panel',
      '    - slides',
      '    - opens',
      '    - list',
      '    - 横から出るパネル',
      '    - 一覧の横に開く',
      '---',
      '',
      'The body.',
      '',
    ].join('\n'),
  )
})

test('writes the kinds of an entry among its keywords, right after its other names, so a search for a kind still finds the entry that no longer calls it another name', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'title: Blend mode',
    'otherNames:',
    '  - Layer blending',
    'kinds:',
    '  - Multiply',
    '  - Screen',
    'describedAs:',
    '  - layers that mix their colours',
    '  - darkens where two pictures meet',
    'describedAsJa:',
    '  - 重ねた色が混ざる',
    '  - 二枚の絵が重なると暗くなる',
    '---',
    '',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written).toContain(
    [
      'search:',
      '  keywords:',
      '    - layer blending',
      '    - multiply',
      '    - screen',
      '    - layers',
      '    - mix',
      '    - their',
      '    - colours',
      '    - darkens',
      '    - two',
      '    - pictures',
      '    - meet',
      '    - 重ねた色が混ざる',
      '    - 二枚の絵が重なると暗くなる',
      '---',
    ].join('\n'),
  )
})

test('writes the Japanese names of an entry among its keywords, right after its other names, and keeps the names as written', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'title: Drawer',
    'otherNames:',
    '  - side panel',
    'namesJa:',
    '  - name: ドロワー',
    '    url: https://example.com/ja/drawer',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    '---',
    '',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written).toBe(
    [
      '---',
      'type: term',
      'title: Drawer',
      'otherNames:',
      '  - side panel',
      'namesJa:',
      '  - name: ドロワー',
      '    url: https://example.com/ja/drawer',
      'describedAs:',
      '  - panel that slides in',
      '  - opens beside a list',
      'describedAsJa:',
      '  - 横から出るパネル',
      '  - 一覧の横に開く',
      'search:',
      '  keywords:',
      '    - side panel',
      '    - ドロワー',
      '    - slides',
      '    - opens',
      '    - list',
      '    - 横から出るパネル',
      '    - 一覧の横に開く',
      '---',
      '',
    ].join('\n'),
  )
})

test('replaces keywords that differ from the derived ones, where the entry has them', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'otherNames:',
    '  - side panel',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    'search:',
    '  keywords:',
    '    - stale',
    '---',
    '',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written).toBe(
    [
      '---',
      'type: term',
      'otherNames:',
      '  - side panel',
      'describedAs:',
      '  - panel that slides in',
      '  - opens beside a list',
      'describedAsJa:',
      '  - 横から出るパネル',
      '  - 一覧の横に開く',
      'search:',
      '  keywords:',
      '    - side panel',
      '    - slides',
      '    - opens',
      '    - list',
      '    - 横から出るパネル',
      '    - 一覧の横に開く',
      '---',
      '',
    ].join('\n'),
  )
})

test('gives the file back as it is when its keywords are the derived ones already', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'otherNames:',
    '  - side panel',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    'search:',
    '  keywords:',
    '    - side panel',
    '    - slides',
    '    - opens',
    '    - list',
    '    - 横から出るパネル',
    '    - 一覧の横に開く',
    '---',
    '',
    'The body.',
    '',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written).toBe(file)
})

test('writes numeric keywords with single quotes that match Prettier, so a second run and format:check change nothing', async () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'title: RGB',
    'otherNames:',
    "  - 'rgb()'",
    'describedAs:',
    '  - three numbers up to 255 like 128 and 0',
    '  - color channels between 0 and 255',
    'describedAsJa:',
    '  - 255と128と0の三つの数字',
    '  - 0から255までの色の値',
    '---',
    '',
    '<EntryPage />',
    '',
  ].join('\n')
  const filepath = 'content/atlas/color/rgb-color.mdx'

  // Act
  const written = withDerivedKeywords(file)
  const secondRun = withDerivedKeywords(written)
  const prettierConfig = await resolveConfig(filepath)
  const formatted = await format(written, { ...prettierConfig, filepath })

  // Assert
  expect(written).toContain("    - '255'\n")
  expect(written).toContain("    - '128'\n")
  expect(written).toContain("    - '0'\n")
  expect(written).not.toContain('    - "255"')
  expect(secondRun).toBe(written)
  expect(formatted).toBe(written)
})

test('keeps the comments of the frontmatter', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    '# Names people search by',
    'otherNames:',
    '  - side panel',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    '---',
    '',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written.split('\n').slice(0, 5)).toEqual([
    '---',
    'type: term',
    '# Names people search by',
    'otherNames:',
    '  - side panel',
  ])
})

test('writes the frontmatter of a file with Windows line ends and keeps the line ends of its body', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'otherNames:',
    '  - side panel',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    '---',
    'The body.',
    '',
  ].join('\r\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written.endsWith('\n---\r\nThe body.\r\n')).toBe(true)
  expect(written.slice(0, written.indexOf('---\r\n'))).not.toContain('\r')
  expect(written).toContain('search:\n  keywords:\n    - side panel\n')
})

test('writes the keywords of a file that ends at its closing dashes, with no body', () => {
  // Arrange
  const file = [
    '---',
    'type: term',
    'otherNames: []',
    'describedAs:',
    '  - panel that slides in',
    '  - opens beside a list',
    'describedAsJa:',
    '  - 横から出るパネル',
    '  - 一覧の横に開く',
    '---',
  ].join('\n')

  // Act
  const written = withDerivedKeywords(file)

  // Assert
  expect(written.split('\n').slice(-9)).toEqual([
    'search:',
    '  keywords:',
    '    - panel',
    '    - slides',
    '    - opens',
    '    - list',
    '    - 横から出るパネル',
    '    - 一覧の横に開く',
    '---',
  ])
  expect(written.endsWith('\n---')).toBe(true)
})

// Each file is no entry the schema takes, so that its keywords are left to the catalog's report
for (const { title, lines } of [
  { title: 'a file with no frontmatter', lines: ['Just text.', ''] },
  {
    title: 'a file whose frontmatter is never closed',
    lines: ['---', 'type: term', 'otherNames: []', ''],
  },
  {
    title: 'a page that is no entry',
    lines: [
      '---',
      'type: decision',
      'otherNames: []',
      'describedAs:',
      '  - panel that slides in',
      '  - opens beside a list',
      'describedAsJa:',
      '  - 横から出るパネル',
      '  - 一覧の横に開く',
      '---',
      '',
    ],
  },
  {
    title: 'an entry whose other names are no list',
    lines: [
      '---',
      'type: term',
      'otherNames: side panel',
      'describedAs:',
      '  - panel that slides in',
      '  - opens beside a list',
      'describedAsJa:',
      '  - 横から出るパネル',
      '  - 一覧の横に開く',
      '---',
      '',
    ],
  },
  {
    title: 'an entry with one description, where the schema wants two at least',
    lines: [
      '---',
      'type: term',
      'otherNames: []',
      'describedAs:',
      '  - panel that slides in',
      'describedAsJa:',
      '  - 横から出るパネル',
      '  - 一覧の横に開く',
      '---',
      '',
    ],
  },
  {
    title: 'an entry whose Japanese descriptions hold no Japanese character',
    lines: [
      '---',
      'type: term',
      'otherNames: []',
      'describedAs:',
      '  - panel that slides in',
      '  - opens beside a list',
      'describedAsJa:',
      '  - side panel',
      '  - list panel',
      '---',
      '',
    ],
  },
]) {
  test(`gives ${title} back unchanged`, () => {
    // Arrange
    const file = lines.join('\n')

    // Act
    const written = withDerivedKeywords(file)

    // Assert
    expect(written).toBe(file)
  })
}
