import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { homePageList, homePartsList } from './home-markdown.ts'

/** An entry of the Components area as its file reads. */
function entryFile(id: string, title: string): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/components/${id}.mdx`,
    frontmatter: {
      title,
      description: `A ${title.toLowerCase()} is a part of an interface.`,
      type: 'term',
      mode: 'wide',
      area: 'components',
      otherNames: [],
      describedAs,
      describedAsJa,
      notTheSameAs: [],
      usedFor:
        'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      checks: ['One.', 'Two.', 'Three.'],
      read: [],
      see: [],
      search: {
        keywords: deriveSearchKeywords([], describedAs, describedAsJa),
      },
    },
  }
}

/** The index pages the Components area needs. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** The entries of the six parts of the stage, each with the definition its file gives. */
const PART_FILES: readonly ContentFile[] = [
  entryFile('segmented-control', 'Segmented control'),
  entryFile('stepper', 'Stepper'),
  entryFile('slider', 'Slider'),
  entryFile('switch', 'Switch'),
  entryFile('checkbox', 'Checkbox'),
  entryFile('progress-bar', 'Progress bar'),
]

test("writes the home page as it is shown: the counts, the pills, the stage's parts with their definitions, the Atlas with one paragraph of directions and a sentence for each area, and the panel for agents", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, ...PART_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = homePageList(catalog)

  // Assert
  expect(markdown).toBe(
    [
      '6 entries in 1 area · 0 variants',
      '- [Browse the Atlas](/atlas)',
      [
        'Try the parts:',
        '',
        '- [Segmented control](/atlas/components/segmented-control): A segmented control is a part of an interface.',
        '- [Stepper](/atlas/components/stepper): A stepper is a part of an interface.',
        '- [Slider](/atlas/components/slider): A slider is a part of an interface.',
        '- [Switch](/atlas/components/switch): A switch is a part of an interface.',
        '- [Checkbox](/atlas/components/checkbox): A checkbox is a part of an interface.',
        '- [Progress bar](/atlas/components/progress-bar): A progress bar is a part of an interface.',
      ].join('\n'),
      '## Atlas\n\nChoose an area to find a pattern. On an entry page, read what the thing is used for and its checks.\n\n- [Components](/atlas/components), 6 entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
      '## For agents\n\nA coding agent can read any page as Markdown, the whole site as plain text and each variant as JSON, with no key and no account.\n\n- [For agents](/agents)',
    ].join('\n\n'),
  )
})

test('writes the worked example under the pills, as the page shows it: its label, the description in quotes and the name linked to the entry on the variant whose still the page shows', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [
      {
        path: 'variants/drawer/drawer--overlay.json',
        hasStill: true,
        data: {
          id: 'drawer--overlay',
          entry: 'drawer',
          title: 'Overlay',
          origin: 'original',
          credit: 'Made for this site, November 2026',
          added: '2026-12-02',
          keptBecause: 'The page stays in view but dimmed.',
          platform: 'web',
          movesByItself: false,
          stillState: 'open',
          specimen: 'drawer/Overlay.tsx',
        },
      },
    ],
  })

  // Act
  const blocks = homePageList(catalog).split('\n\n')

  // Assert
  expect(blocks.slice(0, 3)).toEqual([
    '1 entry in 1 area · 1 variant',
    '- [Browse the Atlas](/atlas)\n- [See every variant](/variants)',
    'For example, "Drawer in plain words": [Drawer](/atlas/components/drawer?variant=drawer--overlay)',
  ])
})

test('lists only the parts whose entries are published, and no stage at all while none is', () => {
  // Arrange
  const withTwoParts = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('slider', 'Slider'),
      entryFile('switch', 'Switch'),
      entryFile('drawer', 'Drawer'),
    ],
    variantFiles: [],
  })
  const withNoPart = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [],
  })

  // Act
  const listWithTwoParts = homePartsList(withTwoParts)
  const listWithNoPart = homePartsList(withNoPart)

  // Assert
  expect(listWithTwoParts).toBe(
    [
      'Try the parts:',
      '',
      '- [Slider](/atlas/components/slider): A slider is a part of an interface.',
      '- [Switch](/atlas/components/switch): A switch is a part of an interface.',
    ].join('\n'),
  )
  expect(listWithNoPart).toBe('')
})

test('writes the empty state alone under the Atlas heading while the site has no entry, with no counts, pills, example, parts or directions, and keeps the panel for agents', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = homePageList(catalog)

  // Assert
  expect(markdown).toBe(
    [
      '## Atlas\n\nNothing is published yet.',
      '## For agents\n\nA coding agent can read any page as Markdown, the whole site as plain text and each variant as JSON, with no key and no account.\n\n- [For agents](/agents)',
    ].join('\n\n'),
  )
})

test('once the site has a base address every link of the home page is absolute', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('slider', 'Slider')],
    variantFiles: [],
  })

  // Act
  const markdown = homePageList(catalog, 'https://design-world.example')

  // Assert
  expect(markdown).toContain(
    '[Browse the Atlas](https://design-world.example/atlas)',
  )
  expect(markdown).toContain(
    '[Slider](https://design-world.example/atlas/components/slider)',
  )
  expect(markdown).toContain(
    '[For agents](https://design-world.example/agents)',
  )
  expect(markdown).not.toMatch(/\]\(\//u)
})
