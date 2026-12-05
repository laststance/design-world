import { expect, test } from '@playwright/test'

import { hitAreaOf } from './hit-area.ts'

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

// A phone: a mobile browser whose one pointer is the screen
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  launchOptions: TOUCH_SCREEN,
})

test('on a phone every pill of a system page’s floating navigation and of its opening takes a press of a finger over 44 by 44 px', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems/primer')
  const pills = [
    ...(await page
      .getByRole('navigation', { name: 'Sections of this page' })
      .getByRole('link')
      .all()),
    ...(await page.locator('.system-opening-links').getByRole('link').all()),
  ]

  // Act
  const areas = []
  // Each pill is measured where a finger lands on it
  for (const pill of pills) {
    areas.push(await hitAreaOf(pill))
  }

  // Assert
  expect(areas).toHaveLength(8)
  expect(areas.filter((area) => area === null || !area.isEnough)).toEqual([])
})

test('on a phone a tap on a pill of the floating navigation brings its section into the window', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems/primer')
  const navigation = page.getByRole('navigation', {
    name: 'Sections of this page',
  })

  // Act
  await navigation.getByRole('link', { name: 'Tokens' }).tap()
  await page.waitForFunction(() => {
    const top = document.querySelector('#tokens')?.getBoundingClientRect().top
    return top !== undefined && top > 0 && top < 300
  })

  // Assert
  await expect(page).toHaveURL(/#tokens$/u)
  await expect(page.locator('#tokens')).toBeInViewport()
})
