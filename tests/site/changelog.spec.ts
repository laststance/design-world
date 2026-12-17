import { expect, test } from '@playwright/test'
import { createJiti } from 'jiti'

import type { Changelog, ChangelogVersion } from '../../lib/changelog.ts'

/** The four reviews every version row shows, hard-coded so a missing review in `lib/changelog.ts` fails this spec. */
const FOUR_REVIEWS = [
  { id: 'design-review', label: '/design-review' },
  { id: 'visual-lint', label: '/visual-lint' },
  { id: 'web-designer', label: 'web-designer agent' },
  {
    id: 'make-interfaces-feel-better',
    label: '/make-interfaces-feel-better',
  },
] as const

/** The slice of `lib/changelog.ts` this spec reads at runtime through jiti. */
interface ChangelogModule {
  readonly readChangelog: () => Changelog
}

/** Loader that lets Playwright's Node process import `lib/changelog.ts`, whose catalog error import reaches `blume`'s `.ts` files under `node_modules`. */
const jiti = createJiti(import.meta.url)

/** Cached promise for `lib/changelog.ts` so each worker loads the module once. */
let loadedChangelogModule: Promise<ChangelogModule> | undefined

/**
 * Loads `lib/changelog.ts` through jiti once per worker.
 *
 * @returns The changelog reader from `lib/changelog.ts`.
 */
async function changelogModule(): Promise<ChangelogModule> {
  loadedChangelogModule ??= jiti.import<ChangelogModule>(
    '../../lib/changelog.ts',
  )
  return loadedChangelogModule
}

/**
 * Formats a count with its singular or plural noun, matching how `/changelog` renders row headings and summaries.
 *
 * @param count - The whole number.
 * @param one - The singular noun.
 * @param many - The plural noun.
 * @returns The count and noun.
 */
function plural(count: number, one: string, many: string): string {
  // Singular for 1, plural for every other count
  return `${count} ${count === 1 ? one : many}`
}

/**
 * Formats an ISO calendar day (`YYYY-MM-DD`) in UTC medium style (`Dec 9, 2026`), matching `/changelog`.
 *
 * @param date - The day from `CHANGELOG.md`.
 * @returns The formatted day label.
 */
function dayLabel(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

/**
 * Reads the newest numbered version from `CHANGELOG.md` so the spec holds any version record without editing tests.
 *
 * @returns The newest version entry in `CHANGELOG.md`.
 */
async function newestVersion(): Promise<ChangelogVersion> {
  const { readChangelog } = await changelogModule()
  const [newest] = readChangelog().versions
  // A released changelog always lists a version above Baseline
  if (newest === undefined || newest.label === 'Baseline') {
    throw new Error('CHANGELOG.md lists no version above Baseline.')
  }
  return newest
}

/**
 * Counts how many added names and versions in `CHANGELOG.md` match a case-insensitive query, matching the filter status.
 *
 * @param query - The substring typed into the Name filter.
 * @returns The expected status text (`Showing N name(s) in M version(s).`).
 */
async function expectedFilterStatus(query: string): Promise<string> {
  const { readChangelog } = await changelogModule()
  const needle = query.toLowerCase()
  let names = 0
  let versions = 0
  // Count matches across every version recorded in CHANGELOG.md
  for (const version of readChangelog().versions) {
    const matched = version.added
      .flatMap((group) => group.names)
      .filter((name) => name.toLowerCase().includes(needle)).length
    // Only versions with at least one matching name count toward the shown versions
    if (matched > 0) {
      names += matched
      versions += 1
    }
  }
  return `Showing ${plural(names, 'name', 'names')} in ${plural(versions, 'version', 'versions')}.`
}

test('the Changelog page shows the newest version from CHANGELOG.md with its counts, date, commit and four reviews', async ({
  page,
}) => {
  // Arrange
  const newest = await newestVersion()
  const addedCount = newest.added.reduce(
    (total, { names }) => total + names.length,
    0,
  )
  const expectedSummary = [
    plural(newest.variantCount, 'variant', 'variants'),
    `${newest.liveAreaCount} of ${newest.areaCount} areas`,
    `${plural(addedCount, 'name', 'names')} added`,
  ].join(' · ')
  const expectedReviews = FOUR_REVIEWS.map(
    ({ id, label }) => `${label} ${newest.findings[id]}`,
  )
  await page.goto('/changelog')
  const row = page.locator(`[data-version="${newest.label.toLowerCase()}"]`)

  // Act
  const reviews = await row.locator('dl > div').allInnerTexts()

  // Assert
  await expect(
    row.getByRole('heading', {
      level: 2,
      name: `${newest.label}: ${plural(newest.entryCount, 'entry', 'entries')}`,
    }),
  ).toBeVisible()
  await expect(row.getByText(expectedSummary)).toBeVisible()
  await expect(row.getByText(dayLabel(newest.date))).toBeVisible()
  expect(reviews.map((review) => review.replaceAll(/\s+/gu, ' '))).toEqual(
    expectedReviews,
  )
  await expect(
    row.getByRole('link', { name: `Commit ${newest.commit}` }),
  ).toHaveAttribute(
    'href',
    `https://github.com/laststance/design-world/commit/${newest.commit}`,
  )
})

test('the Changelog page shows the baseline the goal records as a row: main at 35b1790 with 2 entries, 4 variants and 1 of 12 areas, and the four reviews as not run', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  const baseline = page.locator('[data-version="baseline"]')

  // Act
  const reviews = await baseline.locator('dl > div').allInnerTexts()

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Changelog' }),
  ).toBeVisible()
  await expect(
    baseline.getByRole('heading', { level: 2, name: 'Baseline: 2 entries' }),
  ).toBeVisible()
  await expect(
    baseline.getByText('4 variants · 1 of 12 areas · 2 names added'),
  ).toBeVisible()
  await expect(baseline.getByText('Dec 3, 2026')).toBeVisible()
  expect(reviews.map((review) => review.replaceAll(/\s+/gu, ' '))).toEqual([
    '/design-review not run',
    '/visual-lint not run',
    'web-designer agent not run',
    '/make-interfaces-feel-better not run',
  ])
  await expect(
    baseline.getByRole('link', { name: 'Commit 35b1790' }),
  ).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world/commit/35b1790',
  )
})

test('a row opens its entries by area and the names it added with the keyboard, and each name leads to its entry', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  const baseline = page.locator('[data-version="baseline"]')
  const summary = baseline.getByText('Entries and names added')
  await expect(
    baseline.getByRole('link', { name: 'Drawer', exact: true }),
  ).toBeHidden()

  // Act
  await summary.focus()
  await page.keyboard.press('Enter')

  // Assert
  await expect(
    baseline.getByRole('link', { name: 'Drawer', exact: true }),
  ).toHaveAttribute('href', '/atlas/components/drawer')
  await expect(
    baseline.getByRole('link', { name: 'Modal', exact: true }),
  ).toHaveAttribute('href', '/atlas/components/modal')
  await expect(baseline.getByText('Components: 2')).toBeVisible()
})

test('the filter by area and by the words of a name shows the versions and names that match, opens their names, says how much is shown, and "Clear filters" shows everything again', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  const baseline = page.locator('[data-version="baseline"]')
  const status = page.locator('[data-changelog-status]')
  const nameField = page.getByRole('searchbox', { name: 'Name' })
  await expect(nameField).toBeVisible()

  // Act
  await nameField.fill('dra')

  // Assert
  await expect(status).toHaveText(await expectedFilterStatus('dra'))
  await expect(
    baseline.getByRole('link', { name: 'Drawer', exact: true }),
  ).toBeVisible()
  await expect(
    page
      .locator('[data-version="v1"]')
      .getByRole('link', { name: 'Drag & drop', exact: true }),
  ).toBeVisible()
  await expect(
    baseline.getByRole('link', { name: 'Modal', exact: true }),
  ).toBeHidden()

  // Act
  await nameField.fill('zzz')

  // Assert
  await expect(status).toHaveText('Showing 0 names in 0 versions.')
  await expect(
    page.getByText('No version added a name that matches.'),
  ).toBeVisible()
  await expect(baseline).toBeHidden()

  // Act
  await page.getByRole('button', { name: 'Clear filters' }).click()

  // Assert
  await expect(baseline).toBeVisible()
  await expect(nameField).toHaveValue('')
  await expect(status).toHaveText('')
  await expect(page.getByRole('button', { name: 'All areas' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    baseline.getByRole('link', { name: 'Drawer', exact: true }),
  ).toBeHidden()
})

test('an area pill is pressed by the keyboard, shows the names of that area only, and marks itself pressed', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  const components = page.getByRole('button', {
    name: 'Components',
    exact: true,
  })
  await expect(components).toBeVisible()

  // Act
  await components.focus()
  await page.keyboard.press('Enter')

  // Assert
  await expect(components).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'All areas' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.locator('[data-changelog-status]')).toHaveText(
    /^Showing \d+ names? in \d+ versions?\.$/u,
  )
  await expect(
    page
      .locator('[data-version="baseline"]')
      .getByRole('link', { name: 'Modal', exact: true }),
  ).toBeVisible()
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('a tap on a row’s summary and a tap on an area pill open the names and work the filter, and the controls are 44 px high', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/changelog')
    const components = page.getByRole('button', {
      name: 'Components',
      exact: true,
    })
    await expect(components).toBeVisible()
    const baseline = page.locator('[data-version="baseline"]')

    // Act
    await baseline.getByText('Entries and names added').tap()
    await components.tap()

    // Assert
    await expect(components).toHaveAttribute('aria-pressed', 'true')
    await expect(
      baseline.getByRole('link', { name: 'Drawer', exact: true }),
    ).toBeVisible()
    // The layout's height, which no transform scales: the tapped pill eases back from its press's scale(0.96) a while (#983)
    const heights = await page
      .locator('[data-changelog-filters] button, [data-changelog-query]')
      .evaluateAll((controls) =>
        controls.map((control) =>
          control instanceof HTMLElement ? control.offsetHeight : 0,
        ),
      )
    expect(heights.every((height) => height >= 44)).toBe(true)
  })
})

test('the changelog gives agents its Markdown copy with the newest version, the baseline, their four reviews and their names as links, and the list is no component tag', async ({
  request,
}) => {
  // Arrange
  const newest = await newestVersion()
  const markdownPath = '/changelog.md'
  const heading = `## ${newest.label} (${newest.date})`

  // Act
  const markdown = await (await request.get(markdownPath)).text()
  const start = markdown.indexOf(heading)
  const nextHeading = markdown.indexOf('\n## ', start + heading.length)
  // Scope newest-version assertions to its own section so an older version cannot satisfy them
  const newestSection =
    start === -1
      ? ''
      : nextHeading === -1
        ? markdown.slice(start)
        : markdown.slice(start, nextHeading)

  // Assert
  expect(start).toBeGreaterThanOrEqual(0)
  expect(newestSection).toContain(
    `[Commit ${newest.commit}](https://github.com/laststance/design-world/commit/${newest.commit})`,
  )
  // Every review count of the newest version stands in its own Markdown section
  for (const { id, label } of FOUR_REVIEWS) {
    expect(newestSection).toContain(`- ${label}: ${newest.findings[id]}\n`)
  }
  expect(markdown).toContain('## Baseline (2026-12-03)')
  expect(markdown).toContain('- /design-review: not run\n')
  expect(markdown).toContain(
    '- Components: [Drawer](/atlas/components/drawer), [Modal](/atlas/components/modal)',
  )
  expect(markdown).not.toContain('<Changelog')
})

test('at 1280px the right-column Commit link aligns cleanly with the version date baseline instead of sitting 12px lower', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/changelog')

  // Act
  const offsets = await page
    .locator('[data-version="baseline"]')
    .evaluate((row) => {
      const meta = row.querySelector('.version-meta time')
      const commit = row.querySelector('.version-actions a')
      // Both date and commit link stand on the first line of the row
      if (!meta || !commit) {
        return null
      }
      return {
        metaTop: Math.round(meta.getBoundingClientRect().top),
        commitTop: Math.round(commit.getBoundingClientRect().top),
      }
    })

  // Assert
  expect(offsets).not.toBeNull()
  expect(
    Math.abs((offsets?.commitTop ?? 0) - (offsets?.metaTop ?? 0)),
  ).toBeLessThanOrEqual(2)
})
