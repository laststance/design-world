import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'
import { touchEventHold } from './touch-gesture.ts'

/** The five specimens this file operates: the listbox, the tree grid, the action list, the menu and the app shortcut. */
const PAGES = {
  listbox: '/specimens/listbox--choices',
  treeGrid: '/specimens/tree-grid--project-tasks',
  actionList: '/specimens/action-list--project-actions',
  menu: '/specimens/menu--edit',
  appShortcut: '/specimens/app-shortcut--home-screen',
} as const

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/** How long a finger must stay down to make a long press, with room to spare: the library waits half a second. */
const LONG_PRESS_MS = 700

/** The state that a specimen that starts open is asked to start in instead, so that a test opens it itself. */
const CLOSED = '?state=closed'

/** The state that a specimen whose variant starts closed is asked to start in instead: its overlay is out on arrival. */
const OPEN = '?state=open'

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address, with its query when it has one.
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
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen (so `any-pointer: coarse` holds, which the
 * specimens' 44 px sizes answer to), a mobile browser and a narrow window. It launches a browser of its own, because
 * those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address, with its query when it has one.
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
 * Reads the status line of a specimen, which says what the last press did.
 *
 * @param page - The page.
 * @returns The locator of the live region.
 */
function statusLine(page: Page): Locator {
  return page.getByRole('status')
}

/**
 * Reads the heights of every target of a kind, as a finger would press them.
 *
 * @param targets - The locator of the targets.
 * @returns Each target's height in CSS pixels.
 */
async function heightsOf(targets: Locator): Promise<number[]> {
  return targets.evaluateAll((elements) =>
    elements.map((element) =>
      element instanceof HTMLElement ? element.offsetHeight : 0,
    ),
  )
}

/**
 * Tells whether the browser draws a focus outline on an element: the mark a keyboard reader looks for.
 *
 * @param target - The element that has the focus.
 * @returns Whether its outline is solid and 2 px or wider.
 */
async function hasFocusOutline(target: Locator): Promise<boolean> {
  return target.evaluate((element) => {
    const style = getComputedStyle(element)
    return style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2
  })
}

/**
 * Finds the row of a task in the tree grid. A row's own name begins with the words of its chevron button, so the row is
 * found by the row header that holds the task's name.
 *
 * @param page - The page.
 * @param title - The task's name.
 * @returns The row's locator.
 */
function taskRow(page: Page, title: string): Locator {
  return page
    .getByRole('treegrid')
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: title }) })
}

/**
 * Waits until nothing on the page is moving: a popup eases in over a moment, and its boxes are not final until it ends.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })
}

// The window of each width holds every specimen without a sideways scroll
for (const address of Object.values(PAGES)) {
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

test.describe('the listbox, Choices', () => {
  test('Tab lands on the chosen sound, the arrows choose the next and stop at the ends, and a second Tab leaves the list', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.listbox)
    const sounds = page.getByRole('listbox', { name: 'Reminder sound' })

    // Act
    await pressTabToControl(page)
    await expect(sounds.getByRole('option', { name: 'Chime' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')

    // Assert
    await expect(sounds.getByRole('option', { name: 'Ember' })).toBeFocused()
    await expect(sounds.getByRole('option', { name: 'Ember' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(statusLine(page)).toContainText('Reminder sound is Ember.')
    await page.keyboard.press('End')
    await expect(sounds.getByRole('option', { name: 'Marimba' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(sounds.getByRole('option', { name: 'Marimba' })).toBeFocused()
    await page.keyboard.press('Home')
    await expect(sounds.getByRole('option', { name: 'Chime' })).toBeFocused()
    await pressTab(page)
    await expect(
      page
        .getByRole('listbox', { name: 'Notify me about' })
        .getByRole('option', { name: 'Mentions' }),
    ).toBeFocused()
  })

  test('the focused option shows a focus outline', async ({ page }) => {
    // Arrange
    await openSpecimen(page, PAGES.listbox)

    // Act
    await pressTabToControl(page)

    // Assert
    const chime = page
      .getByRole('listbox', { name: 'Reminder sound' })
      .getByRole('option', { name: 'Chime' })
    await expect(chime).toBeFocused()
    expect(await hasFocusOutline(chime)).toBe(true)
  })

  test('a typed letter jumps to the sound that starts with it, and the sound that is not downloaded takes the focus but never the choice', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.listbox)
    const sounds = page.getByRole('listbox', { name: 'Reminder sound' })
    await pressTabToControl(page)

    // Act
    await page.keyboard.press('g')
    await expect(sounds.getByRole('option', { name: 'Gust' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    const harp = sounds.getByRole('option', { name: /^Harp/u })
    await expect(harp).toBeFocused()
    await page.keyboard.press('Enter')

    // Assert
    await expect(harp).toHaveAttribute('aria-disabled', 'true')
    await expect(harp).toHaveAttribute('aria-selected', 'false')
    await expect(sounds.getByRole('option', { name: 'Gust' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('in the notice list Space flips the focused option, Shift and Down move and flip, and the choice stays when the focus moves', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.listbox)
    const topics = page.getByRole('listbox', { name: 'Notify me about' })
    await topics.getByRole('option', { name: 'Mentions' }).focus()

    // Act
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')
    await page.keyboard.press('Shift+ArrowDown')

    // Assert
    await expect(
      topics.getByRole('option', { name: 'Replies' }),
    ).toHaveAttribute('aria-selected', 'true')
    await expect(
      topics.getByRole('option', { name: 'Shared files' }),
    ).toHaveAttribute('aria-selected', 'true')
    await expect(
      topics.getByRole('option', { name: 'Shared files' }),
    ).toBeFocused()
    await expect(statusLine(page)).toContainText(
      'Notify me about: Mentions, Replies, Shared files, Security alerts (4 of 7).',
    )
  })

  test('Shift and Space choose the range from the last choice, Control, Shift and End choose to the end, and Control and A flip all', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.listbox)
    const topics = page.getByRole('listbox', { name: 'Notify me about' })
    await topics.getByRole('option', { name: 'Mentions' }).focus()

    // Act
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Shift+Space')
    const afterRange = await topics
      .getByRole('option', { selected: true })
      .allTextContents()
    await page.keyboard.press('Control+Shift+End')
    const afterEnd = await topics
      .getByRole('option', { selected: true })
      .allTextContents()
    await page.keyboard.press('Control+a')
    const afterAllTwice = await topics
      .getByRole('option', { selected: true })
      .allTextContents()

    // Assert
    expect(afterRange).toEqual([
      'Mentions',
      'Replies',
      'Shared files',
      'Security alertsAlways on',
    ])
    expect(afterEnd).toEqual([
      'Mentions',
      'Replies',
      'Shared files',
      'Reminders',
      'Weekly summary',
      'Billing notices',
      'Security alertsAlways on',
    ])
    expect(afterAllTwice).toEqual(['Security alertsAlways on'])
  })

  test('a press chooses a sound, and a press with Shift held chooses a range in the notice list', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.listbox)
    const sounds = page.getByRole('listbox', { name: 'Reminder sound' })
    const topics = page.getByRole('listbox', { name: 'Notify me about' })

    // Act
    await sounds.getByRole('option', { name: 'Fern' }).click()
    await topics.getByRole('option', { name: 'Replies' }).click()
    await topics
      .getByRole('option', { name: 'Reminders' })
      .click({ modifiers: ['Shift'] })

    // Assert
    await expect(sounds.getByRole('option', { name: 'Fern' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(topics.getByRole('option', { selected: true })).toHaveText([
      'Mentions',
      'Replies',
      'Shared files',
      'Reminders',
      'Security alertsAlways on',
    ])
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'on a phone a tap works the lists, every option is at least 44 px tall and no target is too small',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, PAGES.listbox)
      const { page } = phone

      // Act
      await page
        .getByRole('listbox', { name: 'Reminder sound' })
        .getByRole('option', { name: 'Ember' })
        .tap()
      await page
        .getByRole('listbox', { name: 'Notify me about' })
        .getByRole('option', { name: 'Reminders' })
        .tap()
      const heights = await heightsOf(page.getByRole('option'))
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      await expect(statusLine(page)).toContainText(
        'Notify me about: Mentions, Reminders, Security alerts',
      )
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(FINGER_PX)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await phone.close()
    },
  )
})

test.describe('the tree grid, Project tasks', () => {
  test('Tab lands on the first row, Right opens a closed parent, Right on an open parent steps into its cells, and Left walks back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.treeGrid)
    const design = taskRow(page, 'Design the page')

    // Act
    await pressTabToControl(page)
    await expect(taskRow(page, 'Launch plan')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(design).toBeFocused()
    await expect(design).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('ArrowRight')

    // Assert
    await expect(design).toHaveAttribute('aria-expanded', 'true')
    await expect(design).toBeFocused()
    await expect(taskRow(page, 'Hero artwork')).toHaveAttribute(
      'aria-level',
      '3',
    )
    await page.keyboard.press('ArrowRight')
    await expect(
      design.getByRole('rowheader', { name: 'Design the page' }),
    ).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(design.getByRole('gridcell', { name: 'Ines' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(
      taskRow(page, 'Hero artwork').getByRole('gridcell', { name: 'Ines' }),
    ).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowLeft')
    await expect(design).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(design).toHaveAttribute('aria-expanded', 'false')
    await expect(design).toBeFocused()
  })

  test('the grid is one Tab stop, and a focused cell shows a focus outline', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.treeGrid)
    const grid = page.getByRole('treegrid')

    // Act
    await pressTabToControl(page)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    const owner = taskRow(page, 'Launch plan').getByRole('gridcell', {
      name: 'Mira',
    })
    const tabStops = await grid.locator('[tabindex="0"]').count()

    // Assert
    await expect(owner).toBeFocused()
    expect(tabStops).toBe(1)
    expect(await hasFocusOutline(owner)).toBe(true)
    await pressTab(page)
    await expect(grid.locator(':focus')).toHaveCount(0)
  })

  test('Home, End, Page Down and the Control keys go to the ends of the row and of the grid', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.treeGrid)
    await pressTabToControl(page)

    // Act
    await page.keyboard.press('End')
    await expect(taskRow(page, 'Budget review')).toBeFocused()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('End')

    // Assert
    await expect(
      taskRow(page, 'Launch plan').getByRole('gridcell', { name: 'Mar 14' }),
    ).toBeFocused()
    await page.keyboard.press('Control+End')
    await expect(
      taskRow(page, 'Budget review').getByRole('gridcell', { name: 'Apr 15' }),
    ).toBeFocused()
    await page.keyboard.press('Control+Home')
    await page.keyboard.press('PageDown')
    await expect(
      taskRow(page, 'Design the page').getByRole('gridcell', { name: 'Mar 1' }),
    ).toBeFocused()
  })

  test('Space chooses the focused row, Enter opens the task, and the archived row takes the keyboard but only says why it cannot be chosen', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.treeGrid)
    await pressTabToControl(page)

    // Act
    await page.keyboard.press('Space')
    await expect(taskRow(page, 'Launch plan')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await page.keyboard.press('Enter')
    await expect(statusLine(page)).toContainText(
      'Opened the task Launch plan. Nothing is changed.',
    )
    // Five rows down from the first reach the archived task
    for (let step = 0; step < 5; step++) {
      await page.keyboard.press('ArrowDown')
    }
    const legal = taskRow(page, 'Legal check')
    await expect(legal).toBeFocused()
    await page.keyboard.press('Space')

    // Assert
    await expect(legal).toHaveAttribute('aria-disabled', 'true')
    await expect(legal).toHaveAttribute('aria-selected', 'false')
    await expect(statusLine(page)).toContainText(
      'Legal check is archived and cannot be chosen.',
    )
  })

  test('a press on a chevron opens or closes a row without choosing it, and closing a parent moves the keyboard up from its child', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.treeGrid)
    const grid = page.getByRole('treegrid')
    const events = taskRow(page, 'Event planning')

    // Act
    await events.getByRole('button', { name: 'Open Event planning' }).click()
    await expect(events).toHaveAttribute('aria-expanded', 'true')
    await expect(events).toHaveAttribute('aria-selected', 'false')
    await taskRow(page, 'Book the venue')
      .getByRole('gridcell', { name: 'Ola' })
      .click()
    await taskRow(page, 'Event planning')
      .getByRole('button', { name: 'Close Event planning' })
      .click()

    // Assert
    await expect(events).toHaveAttribute('aria-expanded', 'false')
    await expect(taskRow(page, 'Book the venue')).toHaveCount(0)
    await expect(statusLine(page)).toContainText('Closed Event planning')
    await expect(events.getByRole('rowheader')).toBeFocused()
    expect(await grid.locator('[tabindex="0"]').count()).toBe(1)
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'on a phone a tap on a chevron opens a row, a tap on a row chooses it, and every target is at least 44 px',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, PAGES.treeGrid)
      const { page } = phone
      const grid = page.getByRole('treegrid')

      // Act
      await grid.getByRole('button', { name: 'Open Design the page' }).tap()
      await taskRow(page, 'Hero artwork').tap()
      const areas = await measureHitAreas(page.locator('html'))
      const rowHeights = await heightsOf(
        grid.getByRole('row').filter({ has: page.getByRole('rowheader') }),
      )

      // Assert
      await expect(taskRow(page, 'Hero artwork')).toHaveAttribute(
        'aria-selected',
        'true',
      )
      expect(Math.min(...rowHeights)).toBeGreaterThanOrEqual(FINGER_PX)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await phone.close()
    },
  )
})

test.describe('the action list, Project actions', () => {
  test('Tab goes through the commands one by one, Enter runs the focused command, and Space on the one that is off says why', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.actionList)
    const rename = page.getByRole('button', { name: /^Rename project/u })

    // Act
    await pressTabToControl(page)
    // The switch of use stands first: its choice is a radio, so one more Tab reaches the first command
    await pressTab(page)
    await expect(rename).toBeFocused()
    await pressTab(page)
    await page.keyboard.press('Enter')
    await expect(statusLine(page)).toContainText(
      'Made a copy named "Launch plan copy".',
    )
    // Three Tabs from Duplicate reach Export
    for (let step = 0; step < 3; step++) {
      await pressTab(page)
    }
    const exportCommand = page.getByRole('button', { name: /^Export/u })
    await expect(exportCommand).toBeFocused()
    await page.keyboard.press('Space')

    // Assert
    await expect(exportCommand).toHaveAttribute('aria-disabled', 'true')
    await expect(statusLine(page)).toContainText(
      'Export is off: it needs the Team plan.',
    )
    expect(await hasFocusOutline(exportCommand)).toBe(true)
  })

  test('Sync now goes to work with a spinner and aria-busy, turns a second press away, and says it was synced just now', async ({
    page,
  }) => {
    // Arrange
    // Syncing lasts a timer of 1500 ms, which the test holds from before the press, so that the second press lands in
    // it: on the wall's clock a stall could pass the work before it (#1081)
    await page.clock.install()
    await openSpecimen(page, PAGES.actionList)
    await holdThePageClock(page)

    // Act
    await page.getByRole('button', { name: /^Sync now/u }).click()
    const working = page.getByRole('button', { name: /^Syncing/u })
    await expect(working).toHaveAttribute('aria-busy', 'true')
    await working.click()
    await expect(statusLine(page)).toContainText('Already syncing.')
    await turnThePageClock(page, 1500)

    // Assert
    await expect(
      page.getByRole('button', { name: /^Sync now/u }),
    ).toContainText('Last synced just now')
    await expect(statusLine(page)).toContainText('Synced just now.')
  })

  test('Delete project says that nothing was deleted, and its words are rose, apart from the other commands', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.actionList)
    const remove = page.getByRole('button', { name: /^Delete project/u })

    // Act
    await remove.click()
    const colour = await remove.evaluate(
      (element) => getComputedStyle(element).color,
    )
    const normal = await page
      .getByRole('button', { name: /^Duplicate/u })
      .evaluate((element) => getComputedStyle(element).color)

    // Assert
    await expect(statusLine(page)).toContainText('Nothing was deleted.')
    expect(colour).not.toBe(normal)
  })

  test('the list switches to a choice of one, where the arrows move and Enter chooses, and to a choice of several, where Space flips', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.actionList)

    // Act
    await page.getByRole('radio', { name: 'One choice' }).click()
    const views = page.getByRole('listbox', { name: 'View' })
    await views.getByRole('option', { name: /^List/u }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(views.getByRole('option', { name: /^Board/u })).toBeFocused()
    await expect(
      views.getByRole('option', { name: /^Board/u }),
    ).toHaveAttribute('aria-selected', 'false')
    await page.keyboard.press('Enter')
    await expect(statusLine(page)).toContainText('View is Board.')
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await page.getByRole('radio', { name: 'Several choices' }).click()
    const columns = page.getByRole('listbox', { name: 'Columns' })
    await columns.getByRole('option', { name: /^Owner/u }).focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')

    // Assert
    await expect(
      columns.getByRole('option', { name: /^Labels/u }),
    ).toHaveAttribute('aria-selected', 'true')
    await expect(statusLine(page)).toContainText(
      'Columns shown: Owner, Due date, Labels.',
    )
    await page.getByRole('radio', { name: 'One choice' }).click()
    await expect(
      views.getByRole('option', { name: /^Timeline/u }),
    ).toHaveAttribute('aria-selected', 'false')
    await expect(
      views.getByRole('option', { name: /^Board/u }),
    ).toHaveAttribute('aria-selected', 'true')
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'on a phone a tap runs a command, every item is at least 44 px tall and no target is too small',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, PAGES.actionList)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: /^Invite people/u }).tap()
      const heights = await heightsOf(
        page.getByRole('list').getByRole('button'),
      )
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      await expect(statusLine(page)).toContainText(
        'The invite box would open here.',
      )
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(FINGER_PX)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await phone.close()
    },
  )
})

test.describe('the menu, Edit', () => {
  test('the menu arrives closed over its note and keys, and in the open state it is open when the page appears, with the items of a menu', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.menu)
    const menusOnArrival = await page.getByRole('menu').count()
    const isEditCollapsedOnArrival = await page
      .getByRole('button', { name: 'Edit' })
      .getAttribute('aria-expanded')

    // Act
    await openSpecimen(page, `${PAGES.menu}?state=open`)
    const menu = page.getByRole('menu').first()

    // Assert
    // The open menu covered the Keys list on a phone on arrival (#525): it is one press away, and a pinned sample of the key
    expect(menusOnArrival).toBe(0)
    expect(isEditCollapsedOnArrival).toBe('false')
    await expect(menu).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(
      menu.getByRole('menuitem', { name: /^Undo/u }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(
      menu.getByRole('menuitemcheckbox', { name: 'Word wrap' }),
    ).toHaveAttribute('aria-checked', 'true')
  })

  test('Down opens the menu on the first item that can be chosen, the arrows stop on the items that are off, a letter jumps, and Escape closes it with the focus back on Edit', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.menu}${CLOSED}`)
    const edit = page.getByRole('button', { name: 'Edit' })
    await edit.focus()

    // Act
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('menuitem', { name: /^Cut/u })).toBeFocused()
    await page.keyboard.press('ArrowUp')
    const redo = page.getByRole('menuitem', { name: /^Redo/u })
    await expect(redo).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menu')).toBeVisible()
    await expect(statusLine(page)).toContainText('Nothing chosen yet.')
    await page.keyboard.press('p')
    await expect(page.getByRole('menuitem', { name: /^Paste/u })).toBeFocused()
    await page.keyboard.press('End')
    await expect(
      page.getByRole('menuitem', { name: 'Clear note' }),
    ).toBeFocused()

    // Assert
    await expect(redo).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(edit).toBeFocused()
  })

  test('Right opens the Find submenu, Left closes it with the highlight back on Find, and Escape closes the submenu before the menu', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.menu}${CLOSED}`)
    await page.getByRole('button', { name: 'Edit' }).focus()
    // Down opens the menu on Cut, and three more reach Find
    await page.keyboard.press('ArrowDown')
    // Base UI moves the focus to Cut a frame after the menu shows: a Down sent before that frame reaches the trigger and
    // only lands on Cut, so the walk would stop one short of Find
    await expect(page.getByRole('menuitem', { name: /^Cut/u })).toBeFocused()
    const find = page.getByRole('menuitem', { name: 'Find', exact: true })
    // Three Downs from Cut reach Find
    for (let step = 0; step < 3; step++) {
      await page.keyboard.press('ArrowDown')
    }
    await expect(find).toBeFocused()

    // Act
    await page.keyboard.press('ArrowRight')
    const findNext = page.getByRole('menuitem', { name: /^Find…/u })
    await expect(findNext).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(find).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(findNext).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(findNext).toHaveCount(0)
    await expect(find).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(findNext).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(
      page.getByRole('menuitem', { name: /^Find next/u }),
    ).toBeFocused()
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(statusLine(page)).toContainText(
      'Find next: the find box would open here.',
    )
  })

  test('Cut changes the note, switches Paste and Undo on, and Undo then brings the note back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.menu}${CLOSED}`)
    const edit = page.getByRole('button', { name: 'Edit' })
    const lines = page
      .getByRole('list', { name: 'Lines of the note' })
      .getByRole('listitem')

    // Act
    await edit.click()
    await page.getByRole('menuitem', { name: /^Cut/u }).click()
    await expect(lines).toHaveCount(2)
    await edit.click()
    await expect(
      page.getByRole('menuitem', { name: /^Paste/u }),
    ).not.toHaveAttribute('aria-disabled', 'true')
    await page.getByRole('menuitem', { name: /^Undo/u }).click()

    // Assert
    await expect(lines).toHaveCount(3)
    await expect(statusLine(page)).toContainText('Undid the last change.')
    await expect(edit).toBeFocused()
  })

  test('the Word wrap checkbox and the Text size radio items change the note and keep the menu open', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.menu}${CLOSED}`)
    await page.getByRole('button', { name: 'Edit' }).click()
    const note = page.getByRole('list', { name: 'Lines of the note' })

    // Act
    await page.getByRole('menuitemcheckbox', { name: 'Word wrap' }).click()
    await page.getByRole('menuitem', { name: 'Text size' }).click()
    await page.getByRole('menuitemradio', { name: 'Large' }).click()

    // Assert
    await expect(page.getByRole('menu').first()).toBeVisible()
    await expect(
      page.getByRole('menuitemradio', { name: 'Large' }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect(note).toHaveClass(/text-lg/u)
    await expect(note.getByRole('listitem').first()).toHaveClass(/truncate/u)
    await expect(statusLine(page)).toContainText('Text size is large.')
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'on a phone a tap on Edit opens the menu, every item is at least 44 px tall, and a tap on Clear note empties the note',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, `${PAGES.menu}${CLOSED}`)
      const { page } = phone

      // Act
      // The popup eases in over a moment, and its boxes are not final until it ends: this reader has no easing
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.getByRole('button', { name: 'Edit' }).tap()
      await expect(page.locator('[data-starting-style]')).toHaveCount(0)
      await settle(page)
      const heights = await heightsOf(
        page.locator('[role="menuitem"], [role="menuitemcheckbox"]'),
      )
      const areas = await measureHitAreas(page.locator('[role="menu"]').first())
      await page.getByRole('menuitem', { name: 'Clear note' }).tap()

      // Assert
      expect(heights.length).toBeGreaterThan(0)
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(FINGER_PX)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await expect(page.getByText('The note is empty.')).toBeVisible()
      await phone.close()
    },
  )
})

test.describe('the app shortcut, Home screen', () => {
  test('in the open state the four shortcuts of the first app are out when the page appears', async ({
    page,
  }) => {
    // Arrange
    // The page's own start is closed (its variant says so); the open state is asked for by its address
    await openSpecimen(page, `${PAGES.appShortcut}${OPEN}`)

    // Act
    const items = page.getByRole('menuitem')

    // Assert
    await expect(items).toHaveText([
      'New note',
      'New checklist',
      'Scan a page',
      'Last notePack list',
    ])
  })

  test('a right click on an icon opens its shortcuts beside the pointer, and choosing one opens the app already inside that action', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, `${PAGES.appShortcut}${CLOSED}`)
    const curlewbox = page.getByRole('button', { name: 'Curlewbox' })
    const box = await curlewbox.boundingBox()

    // Act
    await curlewbox.click({ button: 'right' })
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    const menuBox = await menu.boundingBox()
    await page.getByRole('menuitem', { name: 'Set an alert' }).click()

    // Assert
    expect(menuBox?.x).toBeGreaterThanOrEqual((box?.x ?? 0) - 1)
    expect(menuBox?.y).toBeGreaterThanOrEqual((box?.y ?? 0) - 1)
    await expect(statusLine(page)).toContainText(
      'Curlewbox opened straight on "Set an alert". Its start screen was skipped.',
    )
    await expect(page.getByLabel('Screen now')).toContainText(
      'Curlewbox: Set an alert',
    )
    await page.getByRole('button', { name: 'Back to the home screen' }).click()
    await expect(page.getByLabel('Screen now')).toContainText('Home screen')
  })

  test('Shift and F10 on a focused icon open its shortcuts, Escape closes them with the focus back on the icon, and Enter opens the app itself', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.appShortcut}${CLOSED}`)
    const sorrelnib = page.getByRole('button', { name: 'Sorrelnib' })
    await pressTabToControl(page)
    await expect(sorrelnib).toBeFocused()
    expect(await hasFocusOutline(sorrelnib)).toBe(true)

    // Act
    await page.keyboard.press('Shift+F10')
    await expect(page.getByRole('menu')).toBeVisible()
    // The first shortcut has the focus at once, as the key's "Shortcuts open" says: no more key is needed to reach it
    await expect(page.getByRole('menuitem', { name: 'New note' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(sorrelnib).toBeFocused()
    await page.keyboard.press('Enter')

    // Assert
    await expect(statusLine(page)).toContainText(
      'Sorrelnib opened on its start screen.',
    )
    await expect(page.getByRole('menu')).toHaveCount(0)
  })

  test('the Menu key opens the shortcuts, and Enter on a shortcut opens the app on that screen', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.appShortcut}${CLOSED}`)
    await page.getByRole('button', { name: 'Pocketbook' }).focus()

    // Act
    await page.keyboard.press('ContextMenu')
    await expect(page.getByRole('menu')).toBeVisible()
    await expect(
      page.getByRole('menuitem', { name: 'Add an expense' }),
    ).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(
      page.getByRole('menuitem', { name: 'Scan a receipt' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.getByLabel('Screen now')).toContainText(
      'Pocketbook: Scan a receipt',
    )
  })

  test('an app with no shortcuts opens no menu, and the app that is updating takes the focus, says aria-disabled and says why it cannot open', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, `${PAGES.appShortcut}${CLOSED}`)
    const sprout = page.getByRole('button', { name: /Sprout/u })

    // Act
    await page
      .getByRole('button', { name: /Orchard/u })
      .click({ button: 'right' })
    await expect(page.getByRole('menu')).toHaveCount(0)
    await sprout.focus()
    await page.keyboard.press('Shift+F10')
    await sprout.press('Enter')

    // Assert
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(sprout).toHaveAttribute('aria-disabled', 'true')
    await expect(statusLine(page)).toContainText(
      'Sprout is still updating and cannot open yet.',
    )
  })

  test.describe('with a finger on a phone', () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    })

    test('a long press with a finger opens the shortcuts under it without opening the app, and a tap on a shortcut opens the app inside it', async ({
      page,
    }) => {
      // Arrange
      // The long press is a timer of the page: the finger's hold is a turn of the page's held clock (#1113)
      await page.clock.install()
      await openSpecimen(page, `${PAGES.appShortcut}${CLOSED}`)
      await holdThePageClock(page)
      const beacon = page.getByRole('button', { name: /Beacon/u })
      const box = await beacon.boundingBox()
      const point = {
        x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
        y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
      }

      // Act
      await touchEventHold(page, point, LONG_PRESS_MS)
      await expect(page.getByRole('menu')).toBeVisible()
      const heights = await heightsOf(page.getByRole('menuitem'))
      await page.getByRole('menuitem', { name: /^Unread/u }).tap()

      // Assert
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(FINGER_PX)
      await expect(statusLine(page)).toContainText(
        'Beacon opened straight on "Unread". Its start screen was skipped.',
      )
    })

    test('a short tap on an icon opens the app and no menu, and a finger that moves before half a second opens no menu', async ({
      page,
    }) => {
      // Arrange
      // The long press is a timer of the page: the finger's hold is a turn of the page's held clock (#1113)
      await page.clock.install()
      await openSpecimen(page, `${PAGES.appShortcut}${CLOSED}`)
      await holdThePageClock(page)
      const beacon = page.getByRole('button', { name: /Beacon/u })
      const box = await beacon.boundingBox()
      const x = (box?.x ?? 0) + (box?.width ?? 0) / 2
      const y = (box?.y ?? 0) + (box?.height ?? 0) / 2

      // Act
      await beacon.tap()
      await expect(statusLine(page)).toContainText(
        'Beacon opened on its start screen.',
      )
      await touchEventHold(page, { x, y }, LONG_PRESS_MS, {
        moveTo: { x: x + 40, y },
      })

      // Assert
      await expect(page.getByRole('menu')).toHaveCount(0)
    })
  })

  // Stays @chromium: openOnPhone launches Chromium with Blink TOUCH_SCREEN flags for (any-pointer: coarse) 44 px hit-area checks
  test(
    'on a phone every icon is at least 44 px square',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, `${PAGES.appShortcut}${CLOSED}`)
      const { page } = phone

      // Act
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await phone.close()
    },
  )
})
