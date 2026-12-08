import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { entryStates } from './content-state.ts'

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

test('the Markdown copy of Drawer says what it is used for, after its near entry and before its variants', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).toContain(
    [
      '- [Modal](/atlas/components/modal): always blocks the page; a drawer need not',
      '## Used for',
      'A list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. Because the page remains usable, a drawer fits a quick look better than a decision that must be answered first.',
      '## Variants',
    ].join('\n\n'),
  )
})

test('the Markdown copy of Drawer carries each variant with its title, address, JSON file, credit and reason', async ({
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

test('the Markdown copy of Drawer carries the sources with what to look for and the checks', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).toContain(
    [
      '## Read',
      [
        `- [Side sheets](https://m3.material.io/components/side-sheets/overview) (Material Design 3, Guidelines). Look for: the difference between a standard and a modal side sheet.`,
        `- [Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) (W3C APG, Pattern). Look for: what changes for focus when the page behind stays usable.`,
        `- [The Dialog element](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) (MDN, Reference). Look for: show() against showModal().`,
      ].join('\n'),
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

test('the Markdown copy of Drawer holds no component tag and never the words "Say" or "Prompt"', async ({
  request,
}) => {
  // Arrange
  const copyPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(copyPath)).text()

  // Assert
  expect(markdown).not.toMatch(COMPONENT_TAG)
  expect(markdown).not.toMatch(/\bsay\b/iu)
  expect(markdown).not.toMatch(/prompt/iu)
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
    `## Atlas\n\nChoose an area to find a pattern. On an entry page, read what the thing is used for and its checks.\n\n- [Components](/atlas/components), ${count} entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.`,
  )
  // The home page's copy leads on to the decisions, as the page does
  expect(markdowns[0]).toContain(
    '## Decisions\n\nNot sure which variant to use? Each decision compares them and says when to choose which.\n\n- [A drawer over the page or beside it?](/decisions/drawer-over-or-beside)',
  )
  expect(markdowns[1]).toContain(
    `- [Components](/atlas/components), ${count} entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.`,
  )
  expect(markdowns[1]).toContain('[Browse all entries](/atlas/a-z)')
  expect(markdowns[1]).toContain(
    '- [A drawer over the page or beside it?](/decisions/drawer-over-or-beside)',
  )
  expect(markdowns[2]).toContain(
    '- [Modal](/atlas/components/modal): A modal is a dialog that takes over the screen and blocks the page behind it until the reader answers or closes it.',
  )
})

test('the Decisions, Variants and A to Z indexes have Markdown copies without component tags', async ({
  request,
}) => {
  // Arrange
  const copyPaths = ['/decisions.md', '/variants.md', '/atlas/a-z.md']

  // Act
  const copies = await Promise.all(
    copyPaths.map(async (copyPath) => (await request.get(copyPath)).text()),
  )
  const [decisions, variants, aToZ] = copies

  // Assert
  expect(copies.map((copy) => COMPONENT_TAG.test(copy))).toEqual([
    false,
    false,
    false,
  ])
  expect(decisions).toContain('2026-12-03')
  expect(decisions).toContain(
    'Question: Does the page behind the drawer stay usable while the drawer is open?',
  )
  expect(variants).toContain('JSON index: [/variants.json](/variants.json)')
  expect(variants).toContain(
    '- [Drawer · Push](/atlas/components/drawer?variant=drawer--push): Components, original, web. Data: /variants/drawer--push.json',
  )
  expect(aToZ).toContain('## D\n\n')
  expect(aToZ).toContain('- [Drawer](/atlas/components/drawer) (Components)')
  expect(aToZ).toContain('- side panel -> [Drawer](/atlas/components/drawer)')
})

// protects=the copy action has one name on every page of the site, "Copy page"; fails_when=Blume's own word "Copy as
// Markdown" comes back on any page of the build, for example when the i18n block that words it is dropped or renamed in
// an upgrade; no_claim=the page's address reaches the clipboard through Blume's script, which a click test would hold
test('no page of the build calls the copy action "Copy as Markdown": its one name is "Copy page", on a documentation page, the licence and an entry alike', async ({
  page,
}) => {
  // Arrange
  const buildFolder = new URL('../../dist/', import.meta.url)
  const pageFiles = readdirSync(buildFolder, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.html'))

  // Act
  // The build's own pages are read as files, so that no page can say the old words unseen
  const pagesWithTheOldName = pageFiles.filter((file) =>
    readFileSync(new URL(file, buildFolder), 'utf8').includes(
      'Copy as Markdown',
    ),
  )
  const labels: Record<string, string> = {}
  // Three kinds of page that draw Blume's own page actions, and the entry page that draws its own
  for (const address of [
    '/atlas/components',
    '/licence',
    '/about',
    '/atlas/components/drawer',
  ]) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(address)
    labels[address] =
      (await page
        .locator('[data-blume-copy-page]:visible')
        .first()
        .innerText()) ?? ''
  }

  // Assert
  expect(pageFiles.length).toBeGreaterThan(100)
  expect(pagesWithTheOldName).toEqual([])
  expect(labels).toEqual({
    '/atlas/components': 'Copy page',
    '/licence': 'Copy page',
    '/about': 'Copy page',
    '/atlas/components/drawer': 'Copy page',
  })
})
