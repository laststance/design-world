import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { filesNotInEnglishFirst } from '../../../lib/english-first-scan.ts'
import { findingsWithoutCoverage } from '../../../lib/findings-without-coverage.ts'
import { projectFiles } from '../code/git-files.ts'

/** The module of the scan, which the test of every page and variant file runs in a worker thread. */
const SCAN = new URL('../../../lib/english-first-scan.ts', import.meta.url)

/** Words of a page in English, more than the scan needs to judge a text by its function words. */
const ENGLISH_BODY =
  'A drawer is a panel that slides in from the edge of the screen. It holds the navigation of the app, and it closes when the reader presses Escape or taps the ground outside it, so that the page behind it comes back as it was.'

test('writes the pages and the variants in English first: no letter of another script but in an entry’s Japanese descriptions (describedAsJa), its Japanese names (namesJa) and its derived search keywords, and English function words in at least 15% of the words of each page and variant file', async () => {
  // Arrange
  const writtenFiles = projectFiles().filter(
    (file) =>
      /^content\/.+\.mdx?$/u.test(file) ||
      /^variants\/[^/]+\/[^/]+\.json$/u.test(file),
  )

  // Act
  // Each file is read here and its frontmatter parsed in the scan's thread, once, since both rules judge the same words
  const found = await findingsWithoutCoverage(SCAN, 'filesNotInEnglishFirst', [
    writtenFiles.map((file) => ({ file, text: readFileSync(file, 'utf8') })),
  ])

  // Assert
  // A scan that found no page and no variant would pass on nothing
  expect(writtenFiles).toContain('content/licence.mdx')
  expect(writtenFiles).toContain('variants/drawer/drawer--overlay.json')
  expect(found).toEqual([])
})

test('the scan names a page with a letter of another script outside its Japanese keys, a page in another language and a variant with a Cyrillic word, and passes Japanese in describedAsJa, namesJa and search, and a short text, in a worker thread as in the test’s own', async () => {
  // Arrange
  const files = [
    {
      file: 'content/atlas/components/han-in-title.mdx',
      text: `---\ntitle: 引き出し\n---\n${ENGLISH_BODY}\n`,
    },
    {
      file: 'content/atlas/components/japanese-keys.mdx',
      text: `---\ntitle: Drawer\ndescribedAsJa:\n  - 横から出てくるパネル\nnamesJa:\n  - name: ドロワー\n    url: https://example.com/a\nsearch:\n  keywords:\n    - ドロワー\n---\n${ENGLISH_BODY}\n`,
    },
    {
      file: 'content/atlas/components/in-another-language.mdx',
      text: `---\ntitle: Tiroir\n---\n${'Le tiroir glisse depuis le bord gauche et montre la navigation principale du site entier. '.repeat(3)}\n`,
    },
    {
      file: 'content/atlas/components/short.mdx',
      text: '---\ntitle: Drawer\n---\nA drawer.\n',
    },
    {
      file: 'variants/drawer/cyrillic.json',
      text: JSON.stringify({ id: 'cyrillic', title: 'Ящик', position: 1 }),
    },
  ]

  // Act
  const foundInTheTestsThread = filesNotInEnglishFirst(files)
  const foundInTheScansThread = await findingsWithoutCoverage(
    SCAN,
    'filesNotInEnglishFirst',
    [files],
  )

  // Assert
  expect(foundInTheTestsThread).toEqual([
    'content/atlas/components/han-in-title.mdx: a letter of another script',
    'content/atlas/components/in-another-language.mdx: too few English function words',
    'variants/drawer/cyrillic.json: a letter of another script',
  ])
  expect(foundInTheScansThread).toEqual(foundInTheTestsThread)
})
