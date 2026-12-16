import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { pageHasAnswered } from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The five specimens this file operates: the tooltip, the dropdown menu, the pull-down button, the account menu and the chip. */
const TOOLTIP_PAGE = '/specimens/tooltip--toolbar'
const DROPDOWN_PAGE = '/specimens/dropdown-menu--file-actions'
const PULL_DOWN_PAGE = '/specimens/pull-down-button--new-menu'
const ACCOUNT_PAGE = '/specimens/account-menu--top-bar'
const CHIP_PAGE = '/specimens/chip--recipe-chips'

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/** A phone as a test uses it: the browser it launched and its page, which the test closes with {@link Phone.close}. */
interface Phone {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the phone's browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen (so `any-pointer: coarse` holds, which
 * the specimens' 44 px sizes answer to), a mobile browser and a narrow window. It launches a browser of its own,
 * because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @returns The phone.
 */
async function openOnPhone(
  baseURL: string | undefined,
  address: string,
): Promise<Phone> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

/**
 * Reads where an element stands on the page.
 *
 * @param target - The element.
 * @returns Its box in CSS pixels.
 * @throws When the element has no box: it is not on the page, which a test that asks for its place cannot go on from.
 */
async function boxOf(
  target: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await target.boundingBox()
  // An element with no box is not there to be measured
  if (box === null) {
    throw new Error('The element has no box on the page.')
  }
  return box
}

/**
 * Reads the status line of a specimen, which says what the last press did.
 *
 * @param page - The page.
 * @returns The locator of the live region.
 */
function statusLine(page: Page): Locator {
  return page.getByRole('status')
}

// The window of each width holds every specimen without a sideways scroll
for (const address of [
  TOOLTIP_PAGE,
  DROPDOWN_PAGE,
  PULL_DOWN_PAGE,
  ACCOUNT_PAGE,
  CHIP_PAGE,
]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await page.evaluate(() => {
        const scroller = document.querySelector('main')
        return Math.max(
          document.documentElement.scrollWidth - window.innerWidth,
          (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
        )
      })

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
    })
  }
}

test('hovering a toolbar button shows its tooltip after a short rest, and moving away hides it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TOOLTIP_PAGE)
  const tooltip = page.getByRole('tooltip')

  // Act
  await page.getByRole('button', { name: 'Bold' }).hover()

  // Assert
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toHaveText('Bold (Ctrl+B)')
  await page.mouse.move(0, 0)
  await expect(tooltip).toBeHidden()
})

test('tabbing to a toolbar button shows its tooltip at once, and Escape hides it while the focus stays', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TOOLTIP_PAGE)
  const bold = page.getByRole('button', { name: 'Bold' })

  // Act
  await pressTabToControl(page)

  // Assert
  await expect(bold).toBeFocused()
  await expect(page.getByRole('tooltip')).toHaveText('Bold (Ctrl+B)')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toBeHidden()
  await expect(bold).toBeFocused()
})

test('Share is focusable while it is off, and its tooltip says why; saving the note changes the words', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TOOLTIP_PAGE)
  const share = page.getByRole('button', { name: 'Share' })

  // Act
  // Bold is the first control (Firefox stops at the scrolling area before it)
  await pressTabToControl(page)
  // Italic, Add link, then Share: the keyboard reaches a button that is off
  for (let tab = 1; tab < 4; tab++) {
    await pressTab(page)
  }

  // Assert
  // The tooltips of the buttons passed on the way are still fading out in a slow browser: the open one is the one named
  const openTooltip = page.locator('[role="tooltip"][data-open]')
  await expect(share).toBeFocused()
  await expect(share).toHaveAttribute('aria-disabled', 'true')
  await expect(openTooltip).toHaveText('Share is off until the note is saved')
  await page.getByRole('button', { name: 'Save note' }).click()
  await share.hover()
  await expect(openTooltip).toHaveText('Share (Ctrl+Shift+S)')
})

test('the tooltip of a button at the top edge of the box opens below it, and the one at the bottom edge opens above it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TOOLTIP_PAGE)
  const archive = page.getByRole('button', { name: 'Archive' })
  const trash = page.getByRole('button', { name: 'Trash' })

  // Act
  await archive.hover()
  const archiveTooltip = await boxOf(page.getByRole('tooltip'))
  const archiveBox = await boxOf(archive)
  await page.mouse.move(0, 0)
  await expect(page.getByRole('tooltip')).toBeHidden()
  await trash.hover()
  const trashTooltip = await boxOf(page.getByRole('tooltip'))
  const trashBox = await boxOf(trash)

  // Assert
  expect(archiveTooltip.y).toBeGreaterThanOrEqual(
    archiveBox.y + archiveBox.height,
  )
  expect(trashTooltip.y + trashTooltip.height).toBeLessThanOrEqual(trashBox.y)
})

// Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) and (hover: none) checks
test(
  'a tap on a toolbar button does its job, shows no tooltip, and the status line says what it did',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, TOOLTIP_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Bold' }).tap()

    // Assert
    await expect(page.getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await expect(statusLine(page)).toContainText('Bold is on.')
    await phone.close()
  },
)

test('Options opens by mouse, a letter jumps to the item that starts with it, and choosing an item closes the menu', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, DROPDOWN_PAGE)
  const options = page.getByRole('button', { name: 'Options' })

  // Act
  await options.click()
  await expect(page.getByRole('menu')).toBeVisible()
  // A press opens the menu with the focus on the menu itself, a frame after it shows: the letter waits for it
  await expect(page.getByRole('menu')).toBeFocused()
  await page.keyboard.press('d')
  await expect(
    page.getByRole('menuitem', { name: /^Duplicate/u }),
  ).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(options).toBeFocused()
  await expect(statusLine(page)).toContainText('Chose Duplicate.')
})

test('the Down arrow opens the menu, the arrows stop on the item that is off, and Escape closes it with the focus back on the button', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, DROPDOWN_PAGE)
  const options = page.getByRole('button', { name: 'Options' })
  await options.focus()

  // Act
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: /^Rename/u })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('menuitem', { name: /^Duplicate/u }),
  ).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const moveTo = page.getByRole('menuitem', { name: 'Move to' })
  await expect(moveTo).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  await expect(moveTo).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(statusLine(page)).toContainText('Nothing chosen yet.')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(options).toBeFocused()
})

test('a checkbox item and a radio item change the list and keep the menu open', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, DROPDOWN_PAGE)
  await page.getByRole('button', { name: 'Options' }).click()

  // Act
  await page
    .getByRole('menuitemcheckbox', { name: 'Show hidden files' })
    .click()
  await page.getByRole('menuitemradio', { name: 'Date modified' }).click()

  // Assert
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(
    page.getByRole('menuitemcheckbox', { name: 'Show hidden files' }),
  ).toHaveAttribute('aria-checked', 'true')
  await expect(
    page.getByRole('menuitemradio', { name: 'Date modified' }),
  ).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await expect(
    page
      .getByRole('list', { name: 'Files in Trip photos' })
      .getByRole('listitem'),
  ).toHaveText([
    /Packing list/u,
    /Trip notes/u,
    /\.draft-ideas/u,
    /Budget plan/u,
  ])
})

// Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px menuitem checks
test(
  'a tap on Options opens the menu, every item is at least 44 px tall, and choosing Delete closes it',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, DROPDOWN_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Options' }).tap()
    // The menu is drawn a moment after the tap: its items are measured once it stands on the page, never before
    await expect(page.getByRole('menu')).toBeVisible()
    const heights = await page
      .getByRole('menuitem')
      .evaluateAll((items) =>
        items.map((item) =>
          item instanceof HTMLElement ? item.offsetHeight : 0,
        ),
      )
    await page.getByRole('menuitem', { name: 'Delete' }).tap()

    // Assert
    expect(heights.length).toBeGreaterThan(0)
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(FINGER_PX)
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(statusLine(page)).toContainText('Chose Delete.')
    await phone.close()
  },
)

test('running New Folder from the pull-down button makes the folder and the button still says New', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, PULL_DOWN_PAGE)
  const button = page.getByRole('button', { name: 'New', exact: true })

  // Act
  await button.click()
  await page.getByRole('menuitem', { name: /^New Folder/u }).click()

  // Assert
  await expect(button).toHaveText('New')
  await expect(
    page.getByRole('list', { name: 'Items in Projects' }).getByRole('listitem'),
  ).toHaveText(['Untitled folder 1'])
  await expect(statusLine(page)).toContainText('The button still says New.')
})

test('the pull-down button opens with the keyboard, the arrows stop on the command that is off, and Escape closes it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, PULL_DOWN_PAGE)
  const button = page.getByRole('button', { name: 'New', exact: true })
  await button.focus()

  // Act
  // The first press opens the menu on New File; three more reach Import, which is off
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: /^New File/u })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('menuitem', { name: /^New Folder/u }),
  ).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('menuitem', { name: /^New Window/u }),
  ).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const importCommand = page.getByRole('menuitem', { name: 'Import' })
  await expect(importCommand).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  await expect(importCommand).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(statusLine(page)).toContainText('No command has run yet.')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('locking the folder turns the New button off, and unlocking turns it on', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, PULL_DOWN_PAGE)
  const button = page.getByRole('button', { name: 'New', exact: true })
  const lock = page.getByRole('button', { name: 'Lock folder' })

  // Act
  await lock.click()
  const isOffWhileLocked = await button.isDisabled()
  await lock.click()

  // Assert
  expect(isOffWhileLocked).toBe(true)
  await expect(button).toBeEnabled()
})

// Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) checks
test(
  'a tap on the pull-down button opens the menu and a tap on New File makes a file',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, PULL_DOWN_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'New', exact: true }).tap()
    await page.getByRole('menuitem', { name: /^New File/u }).tap()

    // Assert
    await expect(
      page
        .getByRole('list', { name: 'Items in Projects' })
        .getByRole('listitem'),
    ).toHaveText(['Untitled file 1'])
    await phone.close()
  },
)

test('hovering the avatar opens nothing, and a click opens a panel with the name, three places and Sign out last', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCOUNT_PAGE)
  const avatar = page.getByRole('button', {
    name: 'Riley Example, account menu',
  })

  // Act
  await avatar.hover()
  // The read waits for the page's answer to the hover: a menu, were the hover to open one (#1081)
  await pageHasAnswered(page)
  const wasOpenOnHover = await page.getByRole('menu').count()
  await avatar.click()

  // Assert
  expect(wasOpenOnHover).toBe(0)
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(avatar).toHaveAttribute('data-popup-open', '')
  await expect(page.getByRole('menu')).toContainText('riley@example.com')
  await expect(page.getByRole('menuitem')).toHaveText([
    'Profile',
    'Settings',
    'Help centre',
    'Sign out',
  ])
})

test('Enter on the avatar opens the panel, the header is skipped by the arrows, and Escape closes it with the focus back', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCOUNT_PAGE)
  const avatar = page.getByRole('button', {
    name: 'Riley Example, account menu',
  })
  await avatar.focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('menuitem', { name: 'Profile' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(avatar).toBeFocused()
})

test('Sign out replaces the avatar with Sign in, and Sign in brings the avatar back', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCOUNT_PAGE)
  await page
    .getByRole('button', { name: 'Riley Example, account menu' })
    .click()

  // Act
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  const signIn = page.getByRole('button', { name: 'Sign in' })
  await expect(signIn).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Riley Example, account menu' }),
  ).toHaveCount(0)
  await signIn.click()

  // Assert
  await expect(
    page.getByRole('button', { name: 'Riley Example, account menu' }),
  ).toBeVisible()
})

// Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px target checks
test(
  'a tap on the avatar opens the panel, its avatar target is 44 px, and a tap on Settings closes it',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, ACCOUNT_PAGE)
    const { page } = phone
    const avatar = page.getByRole('button', {
      name: 'Riley Example, account menu',
    })

    // Act
    const box = await avatar.boundingBox()
    await avatar.tap()
    await page.getByRole('menuitem', { name: 'Settings' }).tap()

    // Assert
    expect(box?.width).toBeGreaterThanOrEqual(FINGER_PX)
    expect(box?.height).toBeGreaterThanOrEqual(FINGER_PX)
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(statusLine(page)).toContainText('Settings would open here.')
    await phone.close()
  },
)

test('pressing a filter chip turns it on with a check mark and narrows the dishes, and Clear filters brings them all back', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHIP_PAGE)
  const spicy = page.getByRole('button', { name: 'Spicy', exact: true })
  const dishes = page
    .getByRole('list', { name: 'Dishes' })
    .getByRole('listitem')

  // Act
  await spicy.click()

  // Assert
  await expect(spicy).toHaveAttribute('aria-pressed', 'true')
  await expect(spicy.locator('svg')).toBeVisible()
  await expect(dishes).toHaveText(['Chili noodles', 'Pepper chicken'])
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(dishes).toHaveCount(6)
  await expect(spicy).toHaveAttribute('aria-pressed', 'false')
})

test('typing an ingredient and pressing Enter adds an input chip, and Backspace in the empty box takes it off', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHIP_PAGE)
  const field = page.getByRole('textbox', { name: 'Add an ingredient' })
  const chips = page
    .getByRole('list', { name: 'Ingredients' })
    .getByRole('listitem')

  // Act
  await field.fill('Thyme')
  await field.press('Enter')
  const afterAdd = await chips.allTextContents()
  await field.press('Backspace')

  // Assert
  expect(afterAdd).toEqual(['Garlic', 'Lemon', 'Thyme'])
  await expect(chips).toHaveText(['Garlic', 'Lemon'])
  await expect(statusLine(page)).toContainText('Thyme removed.')
})

test('a remove button is named after its chip, takes it out, and puts the focus in the text box', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHIP_PAGE)

  // Act
  await page.getByRole('button', { name: 'Remove Garlic' }).click()

  // Assert
  await expect(
    page.getByRole('list', { name: 'Ingredients' }).getByRole('listitem'),
  ).toHaveText(['Lemon'])
  await expect(
    page.getByRole('textbox', { name: 'Add an ingredient' }),
  ).toBeFocused()
})

test('Tab walks the filter chips, Space presses one, and the suggestion chip Add Basil adds an ingredient', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHIP_PAGE)

  // Act
  await pressTabToControl(page)
  await expect(page.getByRole('button', { name: 'Vegetarian' })).toBeFocused()
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'Add Basil' }).click()

  // Assert
  await expect(
    page.getByRole('button', { name: 'Vegetarian' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.getByRole('list', { name: 'Ingredients' }).getByRole('listitem'),
  ).toHaveText(['Garlic', 'Lemon', 'Basil'])
})

// Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px chip checks
test(
  'on a touch screen every chip is 44 px tall and a remove button has a 44 px target',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, CHIP_PAGE)
    const { page } = phone

    // Act
    const chipHeights = await page
      .getByRole('group')
      .first()
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((button) =>
          button instanceof HTMLElement ? button.offsetHeight : 0,
        ),
      )
    const target = await page
      .getByRole('button', { name: 'Remove Garlic' })
      .evaluate((button) => {
        const after = getComputedStyle(button, '::after')
        return {
          width: Number.parseFloat(after.width),
          height: Number.parseFloat(after.height),
        }
      })
    await page.getByRole('button', { name: 'Remove Garlic' }).tap()

    // Assert
    expect(Math.min(...chipHeights)).toBeGreaterThanOrEqual(FINGER_PX)
    expect(target.width).toBeGreaterThanOrEqual(FINGER_PX)
    expect(target.height).toBeGreaterThanOrEqual(FINGER_PX)
    await expect(
      page.getByRole('list', { name: 'Ingredients' }).getByRole('listitem'),
    ).toHaveText(['Lemon'])
    await phone.close()
  },
)
