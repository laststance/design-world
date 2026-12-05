import { expect, test } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

// A laptop with a touch screen: its primary pointer is fine (a trackpad) and a coarse one is there beside it (the
// screen). Chromium takes both from the Blink settings it is launched with, so that the page matches
// `(pointer: fine)` and `(any-pointer: coarse)` at once
test.use({
  launchOptions: {
    args: [
      '--blink-settings=availablePointerTypes=6,primaryPointerType=4,availableHoverTypes=6,primaryHoverType=4',
    ],
  },
})

test('on a laptop with a touch screen the label that lets the reader into the specimen always shows, in a strip above the specimen, which the stage still scales to its width', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  const label = operate.locator('.stage-pill')

  // Act
  const pointers = await page.evaluate(() => [
    matchMedia('(pointer: fine)').matches,
    matchMedia('(any-pointer: coarse)').matches,
  ])
  const view = await page.locator('.stage-view').boundingBox()
  const labelBox = await label.boundingBox()
  const specimen = await page.locator('iframe.stage-frame').boundingBox()
  const operateBox = await operate.boundingBox()

  // Assert
  expect(pointers).toEqual([true, true])
  // Shown with neither the pointer over the stage nor focus on it
  await expect(label).toBeVisible()
  await expect(label).toHaveCSS('opacity', '1')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-layout',
    'scaled',
  )
  // Where the label, the scaled specimen and the button that takes the press stand, from the view's top
  expect(
    view && labelBox && specimen && operateBox
      ? [
          Math.round(labelBox.y - view.y),
          Math.round(labelBox.y + labelBox.height - view.y),
          Math.round(specimen.y - view.y),
          Math.round(specimen.width),
          Math.round(specimen.height),
          Math.round(operateBox.y - view.y),
          Math.round(operateBox.height - view.height),
          // A difference a hair under 0 rounds to -0, which toEqual tells from 0: adding 0 makes it 0
        ].map((px) => px + 0)
      : null,
  ).toEqual([8, 52, 60, 615, 346, 0, 0])
})

test('on a laptop with a touch screen the strip offers "Leave the specimen" while the reader is inside the specimen, a target at least 44 px each way in the place of the label, which leaves the specimen with focus on "Operate the specimen"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await operate.click()
  await expect(view).toHaveAttribute('data-entered', '')
  const leave = page.getByRole('button', { name: 'Leave the specimen' })
  await expect(leave).toBeVisible()
  const viewBox = await view.boundingBox()
  const leaveBox = await leave.boundingBox()
  const labelBox = await leave.locator('.stage-pill').boundingBox()

  // Act
  await leave.click()

  // Assert
  // Where the button, the whole strip above the specimen, and its label stand from the view's top, and whether the
  // button is 44 px wide or more
  expect(
    viewBox && leaveBox && labelBox
      ? [
          Math.round(leaveBox.y - viewBox.y),
          Math.round(leaveBox.y + leaveBox.height - viewBox.y),
          Math.round(labelBox.y - viewBox.y),
          Math.round(labelBox.y + labelBox.height - viewBox.y),
          leaveBox.width >= 44,
        ]
      : null,
  ).toEqual([0, 60, 8, 52, true])
  await expect(operate).toBeFocused()
  await expect(view).not.toHaveAttribute('data-entered')
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('on a laptop with a touch screen a press on "Leave the specimen" that is dragged off and released without its click leaves the reader inside the specimen, which still takes a press', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(view).toHaveAttribute('data-entered', '')
  const leave = page.getByRole('button', { name: 'Leave the specimen' })
  const specimen = page.locator('iframe.stage-frame').contentFrame()
  // The notes of the drawer open in the specimen, which take the focus once a press reaches them
  const notes = specimen.getByRole('textbox', { name: 'Notes' })

  // Act
  // The pointer goes down on the button and stays there while the specimen hears of any blur, which it takes in a task
  // of its own, then moves off onto the specimen and comes up there, so that no click comes
  await leave.hover()
  await page.mouse.down()
  await specimen.locator('html').evaluate(
    async () =>
      new Promise((resolve) => {
        setTimeout(resolve, 0)
      }),
  )
  // Onto the notes and onto them again, wherever the pointer lands, as a reader's press would: an inert specimen would
  // keep Playwright waiting for them to take it
  await notes.hover({ force: true })
  await page.mouse.up()
  await notes.click({ force: true })

  // Assert
  // The stage still says the reader is inside, and the specimen agrees: its page is within reach, and its notes took
  // the press
  await expect(view).toHaveAttribute('data-entered', '')
  await expect(page.locator('iframe.stage-frame')).not.toHaveAttribute('inert')
  await expect(specimen.locator('html')).not.toHaveAttribute('inert')
  await expect(notes).toBeFocused()
})

test('on a laptop with a touch screen a press on "Leave the specimen" leaves the focus in the specimen until its click, which leaves the specimen with focus on "Operate the specimen", as a click always has', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await operate.click()
  await expect(view).toHaveAttribute('data-entered', '')
  const leave = page.getByRole('button', { name: 'Leave the specimen' })

  // Act
  await leave.hover()
  await page.mouse.down()
  // Where the focus is while the pointer is down on the button
  const focusWhilePressed = await page.evaluate(
    () => document.activeElement?.className,
  )
  await page.mouse.up()

  // Assert
  expect(focusWhilePressed).toBe('stage-frame')
  await expect(operate).toBeFocused()
  await expect(view).not.toHaveAttribute('data-entered')
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('on a laptop with a touch screen "Leave the specimen" answers the press as every button does: while the pointer is down on it its face darkens', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(view).toHaveAttribute('data-entered', '')
  const leave = page.getByRole('button', { name: 'Leave the specimen' })

  // Act
  await leave.hover()
  await page.mouse.down()
  const faceWhilePressed = await leave.evaluate(
    (control) => getComputedStyle(control).filter,
  )
  await page.mouse.up()

  // Assert
  expect(faceWhilePressed).toBe('brightness(0.82)')
})

test('on a laptop with a touch screen a script that puts the focus on "Leave the specimen" cannot: the control takes no focus, the specimen keeps it, and the reader stays inside', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(view).toHaveAttribute('data-entered', '')
  const leave = page.getByRole('button', { name: 'Leave the specimen' })

  // Act
  // What a script asks of the control, as assistive technology that moves the focus where it reads might too
  await leave.evaluate((control) => {
    control.focus()
  })
  const focusAfter = await page.evaluate(
    () => document.activeElement?.className,
  )

  // Assert
  expect(focusAfter).toBe('stage-frame')
  await expect(view).toHaveAttribute('data-entered', '')
  await expect(
    page.locator('iframe.stage-frame').contentFrame().locator('html'),
  ).not.toHaveAttribute('inert')
})

test('on a laptop with a touch screen the Tab key passes "Leave the specimen" by, as on a desktop: Tab from the specimen\'s last control goes on to the first link under Variants and leaves the specimen, and Shift+Tab from there comes back to "Operate the specimen"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  // The Inline variant: its panel keeps no focus in, so the Tab key can leave the specimen
  await page.goto('/atlas/components/drawer?variant=drawer--inline')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await operate.focus()
  await page.keyboard.press('Enter')
  await expect(view).toHaveAttribute('data-entered', '')
  await expect(
    page.getByRole('button', { name: 'Leave the specimen' }),
  ).toBeVisible()
  // The specimen's last control: the notes in its panel
  await page.frameLocator('iframe.stage-frame').getByRole('textbox').focus()
  const nextLink = page
    .getByRole('region', { name: 'Variants', exact: true })
    .getByRole('link', { name: 'Overlay' })

  // Act
  await page.keyboard.press('Tab')
  const afterTab = [
    await nextLink.evaluate((element) => element === document.activeElement),
    await view.evaluate((element) => element.hasAttribute('data-entered')),
  ]
  await page.keyboard.press('Shift+Tab')
  const afterShiftTab = [
    await operate.evaluate((element) => element === document.activeElement),
    await view.evaluate((element) => element.hasAttribute('data-entered')),
  ]

  // Assert
  // Whether focus is on the first link under Variants, then on "Operate the specimen", and whether the reader is still inside
  expect([afterTab, afterShiftTab]).toEqual([
    [true, false],
    [true, false],
  ])
})

test('the Drawer page on a laptop with a touch screen, with the reader inside the specimen and its strip offering "Leave the specimen", has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(
    page.getByRole('button', { name: 'Leave the specimen' }),
  ).toBeVisible()
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
        // transition on an element that is not shown, and the test ran out of time
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.target?.checkVisibility() === true,
        )
        .map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('on a laptop with a touch screen at 1280 by 837 the definition, the whole stage with its strip and the start of Used for are in the first screen', async ({
  page,
}) => {
  // Arrange
  // Without motion the page's blocks stand in their places from the start
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 837 })

  // Act
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const boxes = await page.evaluate(() => {
    const box = (selector: string): { top: number; bottom: number } => {
      const rect = document.querySelector(selector)?.getBoundingClientRect()
      return { top: rect?.top ?? -1, bottom: rect?.bottom ?? 9999 }
    }
    return {
      definition: box('#blume-content article > h1 + p'),
      bar: box('.stage-bar'),
      view: box('.stage-view'),
      usedFor: box('.first-screen-side .entry-used-for'),
    }
  })

  // Assert
  expect({
    definitionInView:
      boxes.definition.top >= 0 && boxes.definition.bottom <= 837,
    barInView: boxes.bar.top >= 0 && boxes.bar.bottom <= 837,
    viewInView: boxes.view.top >= 0 && boxes.view.bottom <= 837,
    usedForStartsInView: boxes.usedFor.top >= 0 && boxes.usedFor.top < 837,
  }).toEqual({
    definitionInView: true,
    barInView: true,
    viewInView: true,
    usedForStartsInView: true,
  })
})

test("on a laptop with a touch screen a wide, short window still shows the whole stage under the title and the definition, the label's strip and the picture under it", async ({
  page,
}) => {
  // Arrange
  // Without motion the page's blocks stand in their places from the start
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const windowSizes = [
    { width: 1600, height: 860 },
    { width: 1920, height: 900 },
  ]
  const overflowsPx: number[] = []

  // Act
  // Each window in turn: how far the stage's view reaches below the first screen
  for (const windowSize of windowSizes) {
    await page.setViewportSize(windowSize)
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-layout',
      'scaled',
    )
    const view = await page.locator('.stage-view').boundingBox()
    overflowsPx.push(
      Math.max(
        0,
        Math.round((view?.y ?? 0) + (view?.height ?? 9999) - windowSize.height),
      ),
    )
  }

  // Assert
  expect(overflowsPx).toEqual([0, 0])
})
