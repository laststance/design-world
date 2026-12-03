import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { recordedBuildMoment } from '../../lib/build-moment.ts'
import { linkState } from '../../lib/link-state.ts'
import { entryStates } from '../production/content-state.ts'

/** The review build's runtime folder, where the build records the moment it judged the sources from. */
const REVIEW_RUNTIME = fileURLToPath(
  new URL('../../.blume-review/', import.meta.url),
)

test('the Drawer page shows its name and its one-sentence definition', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
  await expect(
    page.getByText(
      'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.',
      { exact: true },
    ),
  ).toBeVisible()
})

test('the Drawer page lists its other names as plain text under "Also called"', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const otherNames = page
    .locator('dt', { hasText: 'Also called' })
    .locator('+ dd')

  // Assert
  await expect(otherNames).toBeVisible()
  await expect(otherNames).toHaveText('side panel, slide-over, side sheet')
  await expect(otherNames.locator('a, button')).toHaveCount(0)
})

test('"Not the same as" on the Drawer page names Modal with the difference, and its link opens Modal', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  const nearEntries = page
    .locator('dt', { hasText: 'Not the same as' })
    .locator('+ dd')

  // Act
  await expect(nearEntries).toHaveText(
    'Modal: always blocks the page; a drawer need not',
  )
  await nearEntries.getByRole('link', { name: 'Modal' }).click()

  // Assert
  await expect(page).toHaveURL('/atlas/components/modal')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Modal' }),
  ).toBeVisible()
})

test('the Drawer page lists its three variants below the first screen, in its order, with their credit, reason and Prompt', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const variants = page.getByRole('region', { name: 'Variants', exact: true })

  // Assert
  await expect(variants.getByRole('heading', { level: 3 })).toHaveText([
    'Overlay',
    'Push',
    'Inline',
  ])
  await expect(
    variants.getByText(
      "The page stays in view but dimmed, so the drawer has the reader's whole attention.",
    ),
  ).toBeVisible()
  await expect(
    variants.getByText(
      'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Where the window is narrower than 768px, open it under the list instead, no taller than 60% of the window. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
    ),
  ).toBeVisible()
})

test('each row of the Variants section links the Drawer page on that variant', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  const variants = page.getByRole('region', { name: 'Variants', exact: true })

  // Act
  const hrefs = await variants
    .getByRole('heading', { level: 3 })
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))

  // Assert
  expect(hrefs).toEqual([
    '/atlas/components/drawer?variant=drawer--overlay',
    '/atlas/components/drawer?variant=drawer--push',
    '/atlas/components/drawer?variant=drawer--inline',
  ])
})

test('each small Copy of the Drawer page has a name of its own that starts with the word it shows', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  const variants = page.getByRole('region', { name: 'Variants', exact: true })
  const promptSection = page.getByRole('region', {
    name: 'Prompt',
    exact: true,
  })

  // Act
  const overlayCopy = variants.getByRole('button', {
    name: 'Copy the Prompt for Overlay',
    exact: true,
  })
  const pushCopy = variants.getByRole('button', {
    name: 'Copy the Prompt for Push',
    exact: true,
  })
  const inlineCopy = variants.getByRole('button', {
    name: 'Copy the Prompt for Inline',
    exact: true,
  })
  const entryCopy = promptSection.getByRole('button', {
    name: "Copy the entry's Prompt",
    exact: true,
  })

  // Assert
  await expect(overlayCopy).toBeVisible()
  await expect(pushCopy).toBeVisible()
  await expect(inlineCopy).toBeVisible()
  await expect(entryCopy).toBeVisible()
})

test("the Copy of a row of the Variants section copies that variant's one Prompt", async ({
  page,
  context,
}) => {
  // Arrange
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/atlas/components/drawer')
  const pushRow = page.locator('#drawer--push')
  await expect(pushRow.locator('astro-island')).not.toHaveAttribute(
    'ssr',
    /.*/u,
  )

  // Act
  await pushRow.getByRole('button', { name: 'Copy' }).click()
  await expect(pushRow.getByRole('button', { name: 'Copied' })).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied).toBe(
    'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Where the window is narrower than 768px, open it under the list instead, no taller than 60% of the window. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
  )
})

test("the Copy beside the Drawer's own Prompt copies that one Prompt", async ({
  page,
  context,
}) => {
  // Arrange
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/atlas/components/drawer')
  const promptSection = page.getByRole('region', {
    name: 'Prompt',
    exact: true,
  })
  await expect(promptSection.locator('astro-island')).not.toHaveAttribute(
    'ssr',
    /.*/u,
  )

  // Act
  await promptSection.getByRole('button', { name: 'Copy' }).click()
  await expect(
    promptSection.getByRole('button', { name: 'Copied' }),
  ).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied).toBe(
    'Open the details in a drawer anchored to the right edge. Keep the page behind it in view, close it with Escape and with a visible close button, and return focus to the control that opened it.',
  )
})

test('the Drawer page lists its three sources to read, each with what to look for and its state', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'
  const drawerSources =
    entryStates().find(({ address }) => address === drawerPath)?.sources ?? []
  // Where each source stands with the owner as its record has it, judged from the moment the build took: not yet
  // opened until the owner writes a day
  const buildMoment = recordedBuildMoment(REVIEW_RUNTIME)
  const statesByRecord = drawerSources.map(
    (source) => linkState(source, buildMoment).words,
  )

  // Act
  await page.goto(drawerPath)
  const read = page.getByRole('region', { name: 'Read', exact: true })
  const statesShown = await read.locator('.entry-state').allInnerTexts()
  const statesThatDiffer = statesByRecord.flatMap((words, index) =>
    statesShown[index]?.trim() === words
      ? []
      : [
          `source ${index + 1} shows "${statesShown[index]}", its record gives "${words}"`,
        ],
  )

  // Assert
  await expect(read.getByRole('link')).toHaveText([
    'Side sheets ↗',
    'Dialog (Modal) Pattern ↗',
    'The Dialog element ↗',
  ])
  await expect(read.getByRole('link', { name: 'Side sheets' })).toHaveAttribute(
    'href',
    'https://m3.material.io/components/side-sheets/overview',
  )
  await expect(
    read.getByText('the difference between a standard and a modal side sheet'),
  ).toBeVisible()
  await expect(read.locator('.entry-state')).toHaveCount(3)
  expect(statesThatDiffer).toEqual([])
})

test('the Drawer page leaves the See section out while it has no place to see', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)

  // Assert
  await expect(
    page.getByRole('heading', { level: 2, name: 'Read' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 2, name: 'See' }),
  ).toHaveCount(0)
})

test('the Drawer page shows its own Prompt', async ({ page }) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const prompt = page.getByRole('region', { name: 'Prompt', exact: true })

  // Assert
  await expect(
    prompt.getByText(
      'Open the details in a drawer anchored to the right edge. Keep the page behind it in view, close it with Escape and with a visible close button, and return focus to the control that opened it.',
    ),
  ).toBeVisible()
})

test('the Drawer page lists its four checks', async ({ page }) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const checks = page
    .getByRole('region', { name: 'Check', exact: true })
    .getByRole('listitem')

  // Assert
  await expect(checks).toHaveText([
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
    'Everything in the drawer can be reached and left with the keyboard alone.',
  ])
})

test('the Drawer page offers "Copy page" and a "Report a problem" link that opens a GitHub issue about it', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)

  // Assert
  await expect(page.getByRole('button', { name: 'Copy page' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Report a problem' }),
  ).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Drawer&body=Page%3A%20%2Fatlas%2Fcomponents%2Fdrawer%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('"Copy page" copies the Markdown copy of the Drawer page', async ({
  page,
  context,
}) => {
  // Arrange
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/atlas/components/drawer')
  const markdownCopy = await (
    await page.request.get('/atlas/components/drawer.md')
  ).text()

  // Act
  await page.getByRole('button', { name: 'Copy page' }).click()
  await expect(page.getByRole('button', { name: 'Copied!' })).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied.startsWith('---\ntitle: Drawer\n')).toBe(true)
  expect(copied.trimEnd()).toBe(markdownCopy.trimEnd())
})
