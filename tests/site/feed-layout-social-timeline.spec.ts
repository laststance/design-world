import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The social timeline's end shows one state at a time, as a feed does (the design review of the pull request of #1038,
 * #1039, #1041 and #1045, #1055): "Loading more" and "You are all caught up" stood under the posts at once. For you is
 * still loading more, Following has shown its last post, and a note under them says how each end is reached.
 */

/** The specimen page of the social timeline. */
const SOCIAL_TIMELINE = '/specimens/feed-layout--social-timeline'

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the timeline's For you feed ends in Loading more alone, and its note says Following is where the feed is all caught up, at ${String(width)}px (#1055)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, SOCIAL_TIMELINE)
    const timeline = page
      .locator('section.cell')
      .filter({ has: page.getByRole('heading', { name: 'The timeline' }) })

    // Act
    await timeline.locator('label.pick', { hasText: 'For you' }).click()

    // Assert
    await expect(
      timeline.getByText('Loading more', { exact: true }),
    ).toBeVisible()
    await expect(
      timeline.getByText('You are all caught up. Check back later.', {
        exact: true,
      }),
    ).toBeHidden()
    await expect(
      timeline.getByText(
        'For you is still loading more. Following has no more to load, so its end says you are all caught up.',
      ),
    ).toBeVisible()
  })

  test(`the timeline's Following feed ends in You are all caught up alone, with no Loading more under it, at ${String(width)}px (#1055)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, SOCIAL_TIMELINE)
    const timeline = page
      .locator('section.cell')
      .filter({ has: page.getByRole('heading', { name: 'The timeline' }) })

    // Act
    await timeline.locator('label.pick', { hasText: 'Following' }).click()

    // Assert
    await expect(
      timeline.getByText('You are all caught up. Check back later.', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(
      timeline.getByText('Loading more', { exact: true }),
    ).toBeHidden()
  })
}
