import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { recordedBuildMoment } from '../../lib/build-moment.ts'
import { linkState } from '../../lib/link-state.ts'
import { entryStates } from '../production/content-state.ts'

/** The review build's runtime folder, where the build records the moment it judged the sources from. */
const REVIEW_RUNTIME = fileURLToPath(
  new URL('../../.blume-review/', import.meta.url),
)

/** A JSX component tag as MDX writes one: `<` and a capital letter (`<EntryPage />`, `<Callout>`). */
const COMPONENT_TAG = /<\/?[A-Z][A-Za-z0-9]*[\s/>]/u

test('the Markdown copy of Drawer carries its definition, other names and near entry with a link', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).toContain(
    '\n\nA drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.\n\n',
  )
  expect(markdown).toContain('Also called: side panel, slide-over, side sheet.')
  expect(markdown).toContain(
    'Not the same as:\n\n- [Modal](/atlas/components/modal): always blocks the page; a drawer need not',
  )
})

test('the Markdown copy of Drawer carries each variant with its title, address, JSON file and Prompt', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).toContain(
    [
      '### Overlay',
      'Address: /atlas/components/drawer?variant=drawer--overlay',
      'Data: /variants/drawer--overlay.json',
      'Credit: Made for this site, November 2026',
      "Kept because: The page stays in view but dimmed, so the drawer has the reader's whole attention.",
      'Prompt:',
      '> Open the details in a drawer from the right that covers part of the page and dims the rest. Make the page behind it inert while the drawer is open, close it on Escape, on its close button and on a click outside, and return focus to the row that opened it.',
    ].join('\n\n'),
  )
  expect(markdown).toContain(
    [
      '### Push',
      'Address: /atlas/components/drawer?variant=drawer--push',
      'Data: /variants/drawer--push.json',
    ].join('\n\n'),
  )
  expect(markdown).toContain(
    [
      '### Inline',
      'Address: /atlas/components/drawer?variant=drawer--inline',
      'Data: /variants/drawer--inline.json',
    ].join('\n\n'),
  )
})

test('the Markdown copy of Drawer carries the sources with what to look for, the Prompt and the checks', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'
  // Where each source stands with the owner, as its record has it, judged from the moment the build took: not yet
  // opened until the owner writes a day
  const [
    sideSheetsState = '',
    dialogPatternState = '',
    dialogElementState = '',
  ] = (
    entryStates().find(({ address }) => address === '/atlas/components/drawer')
      ?.sources ?? []
  ).map(
    (source) => linkState(source, recordedBuildMoment(REVIEW_RUNTIME)).words,
  )

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).toContain(
    [
      '## Read',
      [
        `- [Side sheets](https://m3.material.io/components/side-sheets/overview) (Material Design 3, Guidelines). Look for: the difference between a standard and a modal side sheet. ${sideSheetsState}.`,
        `- [Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) (W3C APG, Pattern). Look for: what changes for focus when the page behind stays usable. ${dialogPatternState}.`,
        `- [The Dialog element](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) (MDN, Reference). Look for: show() against showModal(). ${dialogElementState}.`,
      ].join('\n'),
      '## Prompt',
      '> Open the details in a drawer anchored to the right edge. Keep the page behind it in view, close it with Escape and with a visible close button, and return focus to the control that opened it.',
      '## Check',
      [
        '- Escape closes the drawer.',
        '- Focus returns to the control that opened the drawer.',
        '- The drawer has a visible close button with an accessible name.',
        '- Everything in the drawer can be reached and left with the keyboard alone.',
      ].join('\n'),
    ].join('\n\n'),
  )
})

test('the Markdown copy of Drawer holds no component tag and never the word "Say"', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).not.toMatch(COMPONENT_TAG)
  expect(markdown).not.toMatch(/\bsay\b/iu)
})

test('the Markdown copies of the home page and the indexes list what is live, the home page under the words that send the reader to an area, without component tags', async ({
  request,
}) => {
  // Arrange
  const copyPaths = ['/index.md', '/atlas.md', '/atlas/components.md']

  // Act
  const markdowns = await Promise.all(
    copyPaths.map(async (copyPath) => (await request.get(copyPath)).text()),
  )

  // Assert
  expect(markdowns.map((markdown) => COMPONENT_TAG.test(markdown))).toEqual([
    false,
    false,
    false,
  ])
  const count = entryStates().filter(({ area }) => area === 'components').length
  expect(count).toBeGreaterThan(1)
  // The home page's copy sends the reader to an area first, as the page does
  expect(markdowns[0]).toContain(
    `## Browse the patterns\n\nChoose an area to find a pattern.\n\n- [Components](/atlas/components), in the Atlas: ${count} entries`,
  )
  expect(markdowns[1]).toContain(
    `- [Components](/atlas/components): ${count} entries`,
  )
  expect(markdowns[2]).toContain(
    '- [Modal](/atlas/components/modal): A modal is a dialog that takes over the screen and blocks the page behind it until the reader answers or closes it.',
  )
})
