import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/** A phone's window, with a touch screen: a coarse pointer and no hover. */
const PHONE = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
} as const

/** The four static variants, which end the page with a Next page button and hold a key of states. */
const STATIC_VARIANTS = [
  'check-rail',
  'focus-frame',
  'level-up',
  'milestone-toast',
] as const

/** The states each static variant names in its key, in the order the page names them. */
const STATES_OF = {
  'check-rail': [
    'Unread',
    'Hover',
    'Focus',
    'Press',
    'Marked',
    'Counter and bar',
    'Next page, not all read',
    'Next page, all read',
  ],
  'focus-frame': [
    'Not reached',
    'Hover',
    'Press',
    'Focus',
    'Frame on the block you read',
    'Passed',
    'Dimmed ahead',
    'Dim switch',
    'Finish',
    'Finish card',
  ],
  'level-up': [
    'Unread',
    'Hover',
    'Focus',
    'Press',
    'Marked',
    'Next block',
    'EXP bar',
    'Next page, not enough',
    'Next page, level up',
  ],
  'milestone-toast': [
    'Unread',
    'Hover',
    'Focus',
    'Press',
    'Marked',
    'Milestone shelf',
    'Toast',
    'Status line',
    'Next page, not finished',
    'Next page, finished',
  ],
} as const

/**
 * Opens one reading-progress variant on its own page and waits until it has run.
 *
 * @param page - The page.
 * @param variant - The variant's id after `reading-progress--`.
 */
async function openSpecimen(page: Page, variant: string): Promise<void> {
  await page.goto(`/specimens/reading-progress--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Marks blocks of a static variant as read, one after the other, by a press of their circle.
 *
 * @param page - The page.
 * @param blocks - The numbers of the blocks to mark, from 1 to 5.
 * @param isTouch - Whether the window has a touch screen, so that the circle is tapped and not clicked.
 */
async function markBlocks(
  page: Page,
  blocks: readonly number[],
  isTouch: boolean,
): Promise<void> {
  // Each block in turn
  for (const block of blocks) {
    const circle = page.locator(`.b${String(block)} .mark`)
    // A touch screen taps, and a mouse clicks
    if (isTouch) {
      await circle.tap()
    } else {
      await circle.click()
    }
  }
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

test.describe('Next page, on a phone', { tag: '@chromium' }, () => {
  test.use(PHONE)

  // protects=the finish band reads the count; fails_when=the band says the page is complete with nothing read
  test('check rail: with nothing read the band says "Page not complete" in amber and never "Page complete"', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'check-rail')

    // Act
    await page.locator('summary').tap()

    // Assert
    const band = page.getByRole('status')
    await expect(band.getByText('Page not complete')).toBeVisible()
    await expect(band.getByText('Page complete')).toBeHidden()
    await expect(band).toHaveCSS('border-top-color', 'rgb(217, 164, 65)')
  })

  test('check rail: with two blocks read the band still says "Page not complete", and with all five read it says "Page complete" in green', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'check-rail')
    await page.locator('summary').tap()
    await markBlocks(page, [1, 2], true)
    const bandWithTwo = await page.getByRole('status').innerText()

    // Act
    await markBlocks(page, [3, 4, 5], true)

    // Assert
    const band = page.getByRole('status')
    expect(bandWithTwo).toContain('Page not complete')
    await expect(band.getByText('Page complete')).toBeVisible()
    await expect(band.getByText('Page not complete')).toBeHidden()
    await expect(band).toHaveCSS('border-top-color', 'rgb(52, 199, 123)')
  })

  test('check rail: each block counts as read when it is marked and as unread when it is not, so that the band can say how many', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'check-rail')

    // Act
    await markBlocks(page, [1, 2], true)
    const counting = await page.evaluate(() =>
      [...document.querySelectorAll('.doc > .b')].map(
        (block) => getComputedStyle(block).counterIncrement,
      ),
    )

    // Assert
    expect(counting).toEqual([
      'read 1',
      'read 1',
      'unread 1',
      'unread 1',
      'unread 1',
    ])
  })

  test('check rail and milestone toast: the header at rest says "Page 1 of 2", and no page says "Page 2 of 2" before anything is pressed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'check-rail')

    // Act
    const checkRail = await page.getByText('Page 1 of 2').isVisible()
    await openSpecimen(page, 'milestone-toast')
    const milestoneToast = await page.getByText('Page 1 of 2').isVisible()

    // Assert
    expect([checkRail, milestoneToast]).toEqual([true, true])
    await expect(page.getByText('Page 2 of 2')).toHaveCount(0)
  })

  test('level up: with nothing read the window says "NO LEVEL UP YET" and how much EXP is to go, and with everything read it says "LEVEL UP"', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'level-up')
    await page.locator('summary').tap()
    const windowOfLevel = page.getByRole('status')

    // Act
    const withNothing = await windowOfLevel.innerText()
    await markBlocks(page, [1, 2, 3, 4, 5], true)

    // Assert
    expect(withNothing).toContain('NO LEVEL UP YET')
    expect(withNothing).toContain('Still Lv 3')
    await expect(
      windowOfLevel.getByText('LEVEL UP', { exact: true }),
    ).toBeVisible()
    await expect(windowOfLevel.getByText('NO LEVEL UP YET')).toBeHidden()
  })

  test('milestone toast: with nothing read the card says "Page not finished" and gives bronze, and with everything read it says "Page finished" and gives gold', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'milestone-toast')
    await page.locator('summary').tap()
    const card = page.getByRole('status').filter({ hasText: /Bronze|Gold/u })

    // Act
    const withNothing = await card.innerText()
    await markBlocks(page, [1, 2, 3, 4, 5], true)

    // Assert
    expect(withNothing).toContain('Page not finished')
    expect(withNothing).toContain('Bronze: fewer than three blocks read.')
    await expect(card.getByText('Page finished', { exact: true })).toBeVisible()
    await expect(card.getByText('Gold: all five blocks read.')).toBeVisible()
    await expect(card.getByText('Page not finished')).toBeHidden()
  })
})

test.describe(
  'Next page, with a mouse and with the keyboard',
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('check rail: a click on Next page with nothing read opens the amber band', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'check-rail')

      // Act
      await page.locator('summary').click()

      // Assert
      await expect(
        page.locator('.fin').getByText('Page not complete'),
      ).toBeVisible()
    })

    test('check rail: Tab reaches the five circles and then Next page, Enter opens the band, and Space marks a block', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'check-rail')
      const stops: string[] = []

      // Act
      for (let stop = 0; stop < 6; stop++) {
        await pressTab(page)
        stops.push(
          await page.evaluate(() => document.activeElement?.localName ?? ''),
        )
      }
      await page.keyboard.press('Enter')
      const openedBand = page.locator('.fin').getByText('Page not complete')
      await expect(openedBand).toBeVisible()
      await page
        .getByRole('checkbox', { name: 'Mark "Introduction" as read' })
        .focus()
      await page.keyboard.press('Space')

      // Assert
      expect(stops).toEqual([
        'input',
        'input',
        'input',
        'input',
        'input',
        'summary',
      ])
      await expect(page.getByText('4 of 5 blocks unread.')).toHaveCount(0)
      await expect(
        page.getByRole('checkbox', { name: 'Mark "Introduction" as read' }),
      ).toBeChecked()
    })

    test('level up and milestone toast: Enter on Next page opens the window that says nothing is earned yet', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'level-up')
      await page.locator('summary').focus()

      // Act
      await page.keyboard.press('Enter')

      // Assert
      await expect(
        page.locator('.fin').getByText('NO LEVEL UP YET'),
      ).toBeVisible()

      // Act
      await openSpecimen(page, 'milestone-toast')
      await page.locator('summary').focus()
      await page.keyboard.press('Enter')

      // Assert
      await expect(
        page.locator('.fin').getByText('Page not finished'),
      ).toBeVisible()
    })
  },
)

// One test for each variant
for (const variant of STATIC_VARIANTS) {
  test.describe(`${variant}: the key of states`, { tag: '@desktop' }, () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    // protects=a reader finds every state without operating the page; fails_when=a state is left out or is a Tab stop
    test('has a heading "States" and names each state the variant has, in a sample the keyboard never reaches', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const names = await page.locator('.states h3').allTextContents()
      const stopsInKey = await page.evaluate(() => {
        let count = 0
        const walker = document.querySelectorAll('.states *')
        // Every element of the key
        for (const element of walker) {
          // A control or a stop of the key is a Tab stop
          if (
            element.matches(
              'a[href], button, input, select, textarea, [tabindex]',
            )
          ) {
            count++
          }
        }
        return count
      })

      // Assert
      await expect(
        page.getByRole('heading', { name: 'States', level: 2 }),
      ).toBeVisible()
      expect(names).toEqual(STATES_OF[variant])
      expect(stopsInKey).toBe(0)
      await expect(
        page.locator('.states .smp:not([aria-hidden="true"])'),
      ).toHaveCount(0)
    })

    test('keeps the pinned samples out of the Tab order from the first stop to the last', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)
      const insideKey: boolean[] = []

      // Act
      for (let stop = 0; stop < 12; stop++) {
        await pressTab(page)
        insideKey.push(
          await page.evaluate(
            () =>
              document.activeElement?.closest('.states') !== null &&
              document.activeElement?.closest('.states') !== undefined,
          ),
        )
      }

      // Assert
      expect(insideKey.filter(Boolean)).toEqual([])
    })
  })
}

test.describe('the key of states at 390 px', { tag: '@chromium' }, () => {
  test.use(PHONE)

  // One test for each variant
  for (const variant of STATIC_VARIANTS) {
    test(`${variant}: shows the sample above its words and does not scroll sideways`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const firstSample = await page
        .locator('.states .smp')
        .first()
        .boundingBox()
      const firstWords = await page
        .locator('.states .k h3')
        .first()
        .boundingBox()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )

      // Assert
      expect(firstSample?.y).toBeLessThan(firstWords?.y ?? 0)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})

// One window for each width
for (const { width, height } of [
  { width: 342, height: 800 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
] as const) {
  test.describe(`at ${String(width)} px`, { tag: '@desktop' }, () => {
    test.use({ viewport: { width, height } })

    // One test for each variant
    for (const variant of [...STATIC_VARIANTS, 'combo-gems'] as const) {
      test(`${variant} does not scroll sideways`, async ({ page }) => {
        // Arrange
        await openSpecimen(page, variant)

        // Act
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )

        // Assert
        expect(overflow).toBeLessThanOrEqual(0)
      })

      // protects=the table of the sample page reads whole; fails_when=a column shrinks to its letters ("Statio" over "n")
      test(`${variant}: no word of the page breaks inside itself`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, variant)

        // Act
        const broken = await page.evaluate(() => {
          const found: string[] = []
          const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
          )
          // Each word of each text a reader sees
          for (
            let node = walker.nextNode();
            node !== null;
            node = walker.nextNode()
          ) {
            // Text that is hidden from the eye is no word to read
            if (node.parentElement?.checkVisibility() !== true) {
              continue
            }
            // A word whose letters stand on more than one line of its own box
            for (const match of node.textContent?.matchAll(/\S+/gu) ?? []) {
              const range = document.createRange()
              range.setStart(node, match.index)
              range.setEnd(node, match.index + match[0].length)
              const lines = new Set(
                [...range.getClientRects()]
                  .filter((rect) => rect.width > 0)
                  .map((rect) => Math.round(rect.top / 4)),
              )
              // A hyphen or a dot is a place where a word may end a line
              if (lines.size > 1 && !/[-./]/u.test(match[0].slice(1, -1))) {
                found.push(match[0])
              }
            }
          }
          return found
        })

        // Assert
        expect(broken).toEqual([])
      })
    }
  })
}

// Each window gets its tests of the arrow and the key's window
for (const width of [342, 390, 768, 1280]) {
  test.describe(
    `level up at ${String(width)} px: the arrow and the key's window`,
    { tag: '@desktop' },
    () => {
      test.use({ viewport: { width, height: 900 } })

      // protects=the arrow points at the block and is no notch in its box; fails_when=the arrow's point lies on the box's edge or above its middle
      test('the next-block arrow stands 4px or more left of the box and level with its middle', async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, 'level-up')

        // Act
        const { arrowRight, arrowMiddle, boxLeft, boxMiddle } =
          await page.evaluate(() => {
            const arrow = document
              .querySelector('.b1 .cur path')
              ?.getBoundingClientRect()
            const box = document
              .querySelector('.b1 .face')
              ?.getBoundingClientRect()
            // The first block holds the arrow and the box on arrival
            if (arrow === undefined || box === undefined) {
              throw new Error('the first block has no arrow or no box')
            }
            return {
              arrowRight: arrow.right,
              arrowMiddle: arrow.top + arrow.height / 2,
              boxLeft: box.left,
              boxMiddle: box.top + box.height / 2,
            }
          })

        // Assert
        expect(boxLeft - arrowRight).toBeGreaterThanOrEqual(4)
        expect(Math.abs(arrowMiddle - boxMiddle)).toBeLessThanOrEqual(1)
      })

      // protects=the key's sample is drawn as the page draws the part; fails_when=the window's title breaks over two lines in a narrow cell
      test('the key sets the title of the not-enough window on one line, as the live window does', async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, 'level-up')

        // Act
        const { height, line } = await page
          .locator('.smp .win.is-todo strong')
          .evaluate((title) => ({
            height: title.getBoundingClientRect().height,
            line: Number.parseFloat(getComputedStyle(title).lineHeight),
          }))

        // Assert
        expect(height).toBeGreaterThan(0)
        expect(height).toBeLessThanOrEqual(line + 1)
      })
    },
  )
}

test.describe('the look of the statics', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  // One test for each variant
  for (const variant of STATIC_VARIANTS) {
    // protects=a tap leaves nothing lit; fails_when=a :hover rule stands outside @media (hover: hover)
    test(`${variant}: every :hover rule stands under (hover: hover)`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const bare = await page.evaluate(() => {
        const found: string[] = []
        const sheets = [
          ...document.querySelectorAll('.static-specimen style'),
        ].map((style) =>
          style instanceof HTMLStyleElement ? style.sheet : null,
        )
        // Each style sheet of the specimen
        for (const sheet of sheets) {
          // Each rule of the sheet
          for (const rule of sheet?.cssRules ?? []) {
            // A rule at the top of the sheet, not inside a media block
            if (
              rule instanceof CSSStyleRule &&
              rule.selectorText.includes(':hover')
            ) {
              found.push(rule.selectorText)
            }
          }
        }
        return found
      })

      // Assert
      expect(bare).toEqual([])
    })
  }

  test('check rail: a pressed circle turns darker at once when motion is reduced, so that the press shows without any movement', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'check-rail')
    const face = page.locator('.b1 .face')
    const atRest = await face.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        background: style.backgroundColor,
        filter: style.filter,
      }
    })

    // Act
    const box = await page.locator('.b1 .mark').boundingBox()
    await page.mouse.move((box?.x ?? 0) + 22, (box?.y ?? 0) + 22)
    await page.mouse.down()
    const pressed = await face.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        background: style.backgroundColor,
        filter: style.filter,
        transform: style.transform,
      }
    })
    await page.mouse.up()

    // Assert
    expect(atRest).toEqual({
      background: 'rgb(20, 20, 20)',
      filter: 'none',
    })
    expect(pressed).toEqual({
      background: 'rgb(20, 20, 20)',
      filter: 'brightness(0.82)',
      transform: 'none',
    })
  })

  test('milestone toast: the ring grows with a transform and never with its width or height, and reduced motion has no transition', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'milestone-toast')
    const face = page.locator('.b1 .face')

    // Act
    const properties = await face.evaluate(
      (element) => getComputedStyle(element).transitionProperty,
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const reduced = await face.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )

    // Assert
    expect(properties).toBe('transform, border-color, background-color')
    expect(reduced).toBe('0s')
  })

  test('the drawn icons stand where the typed characters stood: no character of the machine face is left in the four pages', async ({
    page,
  }) => {
    // Arrange
    const characters = /[→←↑↓▾›‹✓★▶▼●]/u
    const found: string[] = []

    // Act
    for (const variant of STATIC_VARIANTS) {
      await openSpecimen(page, variant)
      const text = await page.locator('.static-specimen').innerText()
      // A page with one of these characters draws it in the face of the machine
      if (characters.test(text)) {
        found.push(variant)
      }
    }

    // Assert
    expect(found).toEqual([])
  })
})

test.describe('the combo-gems page by touch', { tag: '@chromium' }, () => {
  test.use(PHONE)

  test('marks a gem by a tap, and stages the clear card with its three stars after Next page', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'combo-gems')

    // Act
    await page
      .getByRole('button', { name: 'Mark "Introduction" as read' })
      .tap()
    await page
      .getByRole('button', { name: 'Mark "Route diagram" as read' })
      .tap()
    await page.getByRole('button', { name: 'Next page' }).tap()

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Stage clear' }),
    ).toBeVisible()
    await expect(page.getByRole('img', { name: '1 of 3 stars' })).toBeVisible()
    expect(
      await page
        .getByRole('img', { name: '1 of 3 stars' })
        .locator('svg')
        .count(),
    ).toBe(3)
  })
})

test.describe(
  'the combo-gems page with a mouse and with the keyboard',
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('marks a gem with a click and with Space, and says the combo in words', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'combo-gems')

      // Act
      await page
        .getByRole('button', { name: 'Mark "Introduction" as read' })
        .click()
      await page
        .getByRole('button', { name: 'Mark "Route diagram" as read' })
        .focus()
      await page.keyboard.press('Space')

      // Assert
      await expect(page.getByRole('status')).toHaveText(
        'Combo ×2. 2 of 5 blocks read.',
      )
      await expect(
        page.getByRole('button', { name: 'Mark "Route diagram" as read' }),
      ).toHaveAttribute('aria-pressed', 'true')
    })

    test('renders combo-gems as a plain document without the app rail or inner overflow scroller, matching its static siblings', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'combo-gems')

      // Act
      const layout = await page.evaluate(() => {
        const main = document.querySelector('main')
        const wrapper = main?.parentElement
        // Missing shell elements fail the layout read loudly instead of masking missing markup
        if (!main || !wrapper) {
          throw new Error('Expected main and wrapper elements')
        }
        return {
          hasRail:
            wrapper.querySelector(':scope > [aria-hidden="true"]') !== null,
          wrapperOverflow: getComputedStyle(wrapper).overflowY,
          mainOverflow: getComputedStyle(main).overflowY,
          documentScrolls:
            document.documentElement.scrollHeight > window.innerHeight,
        }
      })

      // Assert
      expect(layout).toEqual({
        hasRail: false,
        wrapperOverflow: 'visible',
        mainOverflow: 'visible',
        documentScrolls: true,
      })
    })
  },
)

test.describe(
  'axe, in every state of the four static pages',
  { tag: '@chromium' },
  () => {
    test.use(PHONE)

    // One test for each variant
    for (const variant of [
      'check-rail',
      'level-up',
      'milestone-toast',
    ] as const) {
      test(`${variant} has no axe violation arrived, with two blocks read, with Next page open and with every block read`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, variant)
        const found: string[] = []

        // Act
        found.push(...(await violationsIn(page, 'arrived')))
        await markBlocks(page, [1, 2], true)
        found.push(...(await violationsIn(page, 'two read')))
        await page.locator('summary').tap()
        found.push(...(await violationsIn(page, 'next page, not all read')))
        await markBlocks(page, [3, 4, 5], true)
        found.push(...(await violationsIn(page, 'next page, all read')))

        // Assert
        expect(found).toEqual([])
      })
    }

    test('focus frame has no axe violation arrived, with the frame on the second block and with the page finished', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'focus-frame')
      const found: string[] = []

      // Act
      found.push(...(await violationsIn(page, 'arrived')))
      await page.locator('.b2 .mark').tap()
      found.push(...(await violationsIn(page, 'frame on block 2')))
      await page.locator('.finish .pick').tap()
      found.push(...(await violationsIn(page, 'finished')))

      // Assert
      expect(found).toEqual([])
    })

    test('combo gems has no axe violation arrived, with a gem marked and on the stage-clear card', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'combo-gems')
      const found: string[] = []

      // Act
      found.push(...(await violationsIn(page, 'arrived')))
      await page
        .getByRole('button', { name: 'Mark "Introduction" as read' })
        .tap()
      found.push(...(await violationsIn(page, 'marked')))
      await page.getByRole('button', { name: 'Next page' }).tap()
      found.push(...(await violationsIn(page, 'stage clear')))

      // Assert
      expect(found).toEqual([])
    })
  },
)
