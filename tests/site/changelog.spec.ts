import { expect, test } from '@playwright/test'

test('the Changelog page shows v1 as the newest row with 464 entries, 634 variants, 13 of 14 areas, 462 names added and the four review counts', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  const v1 = page.locator('[data-version="v1"]')

  // Act
  const reviews = await v1.locator('dl > div').allInnerTexts()

  // Assert
  await expect(
    v1.getByRole('heading', { level: 2, name: 'v1: 464 entries' }),
  ).toBeVisible()
  await expect(
    v1.getByText('634 variants · 13 of 14 areas · 462 names added'),
  ).toBeVisible()
  await expect(v1.getByText('Dec 9, 2026')).toBeVisible()
  expect(reviews.map((review) => review.replaceAll(/\s+/gu, ' '))).toEqual([
    '/design-review 12',
    '/visual-lint 10',
    'web-designer agent 15',
    '/make-interfaces-feel-better 14',
  ])
  await expect(
    v1.getByRole('link', { name: 'Commit 6237512' }),
  ).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world/commit/6237512',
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
  await expect(status).toHaveText('Showing 2 names in 2 versions.')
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

test('the changelog gives agents its Markdown copy with the baseline, its four reviews and its names as links, and the list is no component tag', async ({
  request,
}) => {
  // Arrange
  const markdownPath = '/changelog.md'

  // Act
  const markdown = await (await request.get(markdownPath)).text()

  // Assert
  expect(markdown).toContain('## v1 (2026-12-09)')
  expect(markdown).toContain('- /design-review: 12\n')
  expect(markdown).toContain('- /visual-lint: 10\n')
  expect(markdown).toContain('- web-designer agent: 15\n')
  expect(markdown).toContain('- /make-interfaces-feel-better: 14\n')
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
