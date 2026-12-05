import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { homePageList } from './home-markdown.ts'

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

/** A variant of the image cropper, one of the three the home page's picture names. */
const CROPPER_VARIANT: VariantFile = {
  path: 'variants/image-cropper/image-cropper--crop-box.json',
  hasStill: true,
  data: {
    id: 'image-cropper--crop-box',
    entry: 'image-cropper',
    title: 'Crop box',
    origin: 'original',
    credit: 'Made for this site, December 2026',
    keptBecause: 'It shows the crop box and its handles.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'image-cropper/CropBox.tsx',
  },
}

test('writes the home page as it is shown: the counts, the pills, the stills, the directions and the library with a sentence for each area', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('image-cropper', 'Image cropper')],
    variantFiles: [CROPPER_VARIANT],
  })

  // Act
  const markdown = homePageList(catalog)

  // Assert
  expect(markdown).toBe(
    [
      '1 entry in 1 area · 1 variant',
      '- [Browse the Atlas](/atlas)\n- [See every variant](/variants)',
      'Parts that run on this site:\n\n- [Image cropper · Crop box](/atlas/components/image-cropper?variant=image-cropper--crop-box) (Components · original · web)',
      'On an entry page, read what the thing is used for and its checks.',
      '## Pattern library\n\nChoose an area to find a pattern.\n\n- [Components](/atlas/components), 1 entry: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
    ].join('\n\n'),
  )
})

test('writes the empty state alone under the library while the site has no entry, with no counts, pills, stills or directions', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = homePageList(catalog)

  // Assert
  expect(markdown).toBe('## Pattern library\n\nNothing is published yet.')
})

test('once the site has a base address every link of the home page is absolute', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('image-cropper', 'Image cropper')],
    variantFiles: [CROPPER_VARIANT],
  })

  // Act
  const markdown = homePageList(catalog, 'https://design-world.example')

  // Assert
  expect(markdown).toContain(
    '[Browse the Atlas](https://design-world.example/atlas)',
  )
  expect(markdown).not.toMatch(/\]\(\//u)
})
