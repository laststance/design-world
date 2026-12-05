import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { homePartsView } from './home-parts-view.ts'

/** An entry of the Components area as its file reads, with a definition of its own. */
function entryFile(
  id: string,
  title: string,
  description: string,
): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/components/${id}.mdx`,
    frontmatter: {
      title,
      description,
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

/** The six entries the stage names, as the catalog has them. */
const SIX_PART_FILES: readonly ContentFile[] = [
  entryFile('segmented-control', 'Segmented control', 'A bar of buttons.'),
  entryFile('stepper', 'Stepper', 'A pair of buttons round a number.'),
  entryFile('slider', 'Slider', 'A thumb on a track.'),
  entryFile('switch', 'Switch', 'A control that is on or off.'),
  entryFile('checkbox', 'Checkbox', 'A box that is checked or not.'),
  entryFile('progress-bar', 'Progress bar', 'A bar that fills as a task goes.'),
]

test('draws the six parts in the form’s order, each named, defined and addressed by its Atlas entry and labelled by the made-up form', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, ...SIX_PART_FILES],
    variantFiles: [],
  })

  // Act
  const view = homePartsView(catalog)

  // Assert
  expect(view.parts).toEqual([
    {
      id: 'segmented-control',
      label: 'Packet size',
      name: 'Segmented control',
      definition: 'A bar of buttons.',
      address: '/atlas/components/segmented-control',
    },
    {
      id: 'stepper',
      label: 'How many',
      name: 'Stepper',
      definition: 'A pair of buttons round a number.',
      address: '/atlas/components/stepper',
    },
    {
      id: 'slider',
      label: 'Water per week',
      name: 'Slider',
      definition: 'A thumb on a track.',
      address: '/atlas/components/slider',
    },
    {
      id: 'switch',
      label: 'Reminders',
      name: 'Switch',
      definition: 'A control that is on or off.',
      address: '/atlas/components/switch',
    },
    {
      id: 'checkbox',
      label: 'Gift note',
      name: 'Checkbox',
      definition: 'A box that is checked or not.',
      address: '/atlas/components/checkbox',
    },
    {
      id: 'progress-bar',
      label: '0 of 5 parts tried',
      name: 'Progress bar',
      definition: 'A bar that fills as a task goes.',
      address: '/atlas/components/progress-bar',
    },
  ])
  expect(view.countable).toBe(5)
})

test('leaves out a part whose entry is not published, and counts only the parts that are drawn', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('segmented-control', 'Segmented control', 'A bar of buttons.'),
      entryFile('slider', 'Slider', 'A thumb on a track.'),
      entryFile('progress-bar', 'Progress bar', 'A bar that fills.'),
    ],
    variantFiles: [],
  })

  // Act
  const view = homePartsView(catalog)

  // Assert
  expect(view.parts.map((part) => part.name)).toEqual([
    'Segmented control',
    'Slider',
    'Progress bar',
  ])
  expect(view.parts.at(-1)?.label).toBe('0 of 2 parts tried')
  expect(view.byId.stepper).toBeUndefined()
  expect(view.countable).toBe(2)
})

test('draws no Progress bar while no other part is published, since it would have nothing to count', () => {
  // Arrange
  const withASwitch = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('switch', 'Switch', 'A control that is on or off.'),
      entryFile('progress-bar', 'Progress bar', 'A bar that fills.'),
    ],
    variantFiles: [],
  })
  const withTheBarAlone = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('progress-bar', 'Progress bar', 'A bar that fills.'),
    ],
    variantFiles: [],
  })

  // Act
  const viewWithASwitch = homePartsView(withASwitch)
  const viewWithTheBarAlone = homePartsView(withTheBarAlone)

  // Assert
  expect(viewWithASwitch.parts.map((part) => part.name)).toEqual([
    'Switch',
    'Progress bar',
  ])
  expect(viewWithTheBarAlone.parts).toEqual([])
})

test('draws no stage while none of the parts is published, whatever else the Atlas holds', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'A panel at the edge.'),
    ],
    variantFiles: [],
  })

  // Act
  const view = homePartsView(catalog)

  // Assert
  expect(view).toEqual({ parts: [], byId: {}, countable: 0 })
})
