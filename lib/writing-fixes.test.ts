import { expect, test } from 'vitest'

import { fixedPage, fixedVariant } from './writing-fixes.ts'

test('writes the title in sentence case without touching any other line of the frontmatter', () => {
  // Arrange
  const source = [
    '---',
    'title: Bar Chart',
    'type: term',
    'otherNames:',
    '  - column chart',
    '---',
    '',
    '<EntryPage />',
    '',
  ].join('\n')

  // Act
  const { source: fixed, fixes } = fixedPage(source)

  // Assert
  expect(fixed).toBe(
    [
      '---',
      'title: Bar chart',
      'type: term',
      'otherNames:',
      '  - column chart',
      '---',
      '',
      '<EntryPage />',
      '',
    ].join('\n'),
  )
  expect(fixes).toEqual([
    { key: 'title', before: 'Bar Chart', after: 'Bar chart' },
  ])
})

test('keeps the quoting of each scalar while it writes the straight marks and the British spelling', () => {
  // Arrange
  const source = [
    '---',
    'type: term',
    'title: Badge',
    "description: 'A person’s badge in a color.'",
    'checks:',
    '  - "The “badge” has the color."',
    '  - The user’s color stays.',
    '---',
    '',
  ].join('\n')

  // Act
  const { source: fixed } = fixedPage(source)

  // Assert
  expect(fixed).toBe(
    [
      '---',
      'type: term',
      'title: Badge',
      'description: "A person\'s badge in a colour."',
      'checks:',
      '  - "The \\"badge\\" has the colour."',
      "  - The user's colour stays.",
      '---',
      '',
    ].join('\n'),
  )
})

test('writes a text that starts with a quotation mark as a quoted scalar, so that the YAML stays valid', () => {
  // Arrange
  const source =
    '---\ntype: term\ntitle: Quotes\nusedFor: “Thinking” shows while it waits.\n---\n'

  // Act
  const { source: fixed } = fixedPage(source)

  // Assert
  expect(fixed).toBe(
    '---\ntype: term\ntitle: Quotes\nusedFor: \'"Thinking" shows while it waits.\'\n---\n',
  )
})

test('writes the fixes of a body by line and leaves its code, its tags and its addresses', () => {
  // Arrange
  const source =
    '---\ntitle: Over or beside?\ntype: decision\n---\nThe reader’s color.\n\n```css\ncolor: red;\n```\n\n<Note color="red" />\n'

  // Act
  const { source: fixed, fixes } = fixedPage(source)

  // Assert
  expect(fixed).toBe(
    '---\ntitle: Over or beside?\ntype: decision\n---\nThe reader\'s colour.\n\n```css\ncolor: red;\n```\n\n<Note color="red" />\n',
  )
  expect(fixes).toEqual([
    { key: 'body, line 1', before: '’', after: "'" },
    { key: 'body, line 1', before: 'color', after: 'colour' },
  ])
})

test('leaves the spelling of a title, a source title and an address, and writes the sentences around them', () => {
  // Arrange
  const source = [
    '---',
    'type: term',
    'title: Accent color',
    'description: An accent color is one color.',
    'read:',
    '  - title: Color and contrast',
    '    url: https://example.test/color',
    '    lookFor: the heading "Use of Color" and its color examples',
    '---',
    '',
  ].join('\n')

  // Act
  const { source: fixed } = fixedPage(source)

  // Assert
  expect(fixed).toBe(
    [
      '---',
      'type: term',
      'title: Accent color',
      'description: An accent colour is one colour.',
      'read:',
      '  - title: Color and contrast',
      '    url: https://example.test/color',
      '    lookFor: the heading "Use of Color" and its colour examples',
      '---',
      '',
    ].join('\n'),
  )
})

test('changes nothing in a file that follows the rules, so that running the fix twice writes nothing the second time', () => {
  // Arrange
  const source =
    '---\ntype: term\ntitle: Bar Chart\nchecks:\n  - The color is "gray".\n---\nThe user’s color.\n'
  const once = fixedPage(source).source

  // Act
  const twice = fixedPage(once)

  // Assert
  expect(twice).toEqual({ source: once, fixes: [], unfixed: [] })
})

test('names a block scalar it cannot rewrite and leaves the file as it is', () => {
  // Arrange
  const source =
    '---\ntype: term\ntitle: Badge\ndescription: >-\n  A color\n  here.\n---\n'

  // Act
  const { source: fixed, unfixed } = fixedPage(source)

  // Assert
  expect(fixed).toBe(source)
  expect(unfixed).toEqual([
    'description: a block scalar (write the fix by hand)',
  ])
})

test('leaves a file whose frontmatter is no YAML to the catalog, which names the error', () => {
  // Arrange
  const source = '---\ntitle: [unclosed\n---\nText.\n'

  // Act
  const { source: fixed, fixes } = fixedPage(source)

  // Assert
  expect(fixed).toBe(source)
  expect(fixes).toEqual([])
})

test('writes the fixes of a file with no frontmatter into its body', () => {
  // Arrange
  const source = 'The user’s color.\n'

  // Act
  const { source: fixed } = fixedPage(source)

  // Assert
  expect(fixed).toBe("The user's colour.\n")
})

test('writes the straight marks and the British spelling into a variant file and keeps every other character', () => {
  // Arrange
  const source =
    '{\n  "id": "icon--states",\n  "title": "Color well states",\n  "keptBecause": "The icon’s three colors.",\n  "position": 1\n}\n'

  // Act
  const { source: fixed, fixes } = fixedVariant(source)

  // Assert
  expect(fixed).toBe(
    '{\n  "id": "icon--states",\n  "title": "Colour well states",\n  "keptBecause": "The icon\'s three colours.",\n  "position": 1\n}\n',
  )
  expect(fixes).toEqual([
    { key: 'title', before: 'Color well states', after: 'Colour well states' },
    {
      key: 'keptBecause',
      before: 'The icon’s three colors.',
      after: "The icon's three colours.",
    },
  ])
})

test('names a variant text it cannot find as JSON writes it', () => {
  // Arrange
  const source = '{"keptBecause": "The \\u0063olor and the icon’s"}'

  // Act
  const { unfixed } = fixedVariant(source)

  // Assert
  expect(unfixed).toEqual([
    'keptBecause: not written as JSON writes it (write the fix by hand)',
  ])
})
