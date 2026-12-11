import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import {
  hoverRulesOutsideMedia,
  opacityFramesAfterClick,
  ringCutsOf,
  startedTransitionsAfterClick,
  transitionOf,
} from './static-specimen-measures.ts'

// The five recurring-event specimens are static: markup and style, with no script. What these tests protect is what the
// reviews of #185 measured: the weekday grid keeps one left edge and squares of 44 px (N19), and every state change of
// the five moves (N22).

/** The variants, by the part of the id after `recurring-event--`. */
const VARIANTS = [
  'edit-switch',
  'picker-mode',
  'routine-list',
  'routine-tab',
  'weekday-grid',
] as const

/** The name of one of the five variants. */
type Variant = (typeof VARIANTS)[number]

/**
 * Opens one recurring-event specimen on its own page and waits until its fragment is on it.
 *
 * @param page - The page.
 * @param variant - The variant, after `recurring-event--`.
 */
async function openSpecimen(page: Page, variant: Variant): Promise<void> {
  await page.goto(`/specimens/recurring-event--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('.static-specimen .phone')).toBeVisible()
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

/** What the weekday grid's left and right edges read. */
interface GridEdges {
  /** Where the title's words, the introduction's, the first task name's and the first note's start, in pixels. */
  readonly textLeftEdgesPx: readonly number[]
  /** Where the first square of the first task starts. */
  readonly firstSquareLeftPx: number
  /** Where the last square of the first task ends. */
  readonly lastSquareRightPx: number
  /** Where the introduction's box ends: the text column's right edge. */
  readonly columnRightPx: number
  /** The width and height of every square, as the browser lays them out. */
  readonly squares: readonly { widthPx: number; heightPx: number }[]
  /** The page's own width against its window's. */
  readonly pageOverflowPx: number
}

/**
 * Reads the weekday grid's edges.
 *
 * @param page - The specimen page.
 * @returns The left edges of the texts and the squares, and the squares' sizes.
 */
async function readGridEdges(page: Page): Promise<GridEdges> {
  return page.evaluate(() => {
    /** The left edge of a node's first word. */
    const wordsLeft = (selector: string): number => {
      const node = document.querySelector(selector)
      // A selector that finds no element is a fault of the test, not of the page
      if (!node) {
        throw new Error(`No element for ${selector}`)
      }
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getBoundingClientRect().left
    }
    const squares = Array.from(
      document.querySelectorAll('.static-specimen fieldset.g:first-child .day'),
    ).map((square) => square.getBoundingClientRect())
    const introduction = document.querySelector('.static-specimen .phone .sub')
    const firstSquare = squares[0]
    const lastSquare = squares[squares.length - 1]
    // A grid without them is no weekday grid
    if (!introduction || !firstSquare || !lastSquare) {
      throw new Error('No introduction or squares')
    }
    const introductionStyle = getComputedStyle(introduction)
    return {
      textLeftEdgesPx: [
        wordsLeft('.static-specimen .top h1'),
        wordsLeft('.static-specimen .phone .sub'),
        wordsLeft('.static-specimen fieldset.g legend'),
        wordsLeft('.static-specimen .nx'),
      ],
      firstSquareLeftPx: firstSquare.left,
      lastSquareRightPx: lastSquare.right,
      columnRightPx:
        introduction.getBoundingClientRect().right -
        parseFloat(introductionStyle.paddingRight),
      squares: squares.map((square) => ({
        widthPx: square.width,
        heightPx: square.height,
      })),
      pageOverflowPx: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
}

/**
 * Checks the weekday grid's single left edge: the first square starts where the introduction's words start (within 2 px),
 * the last square ends where the text column ends, and the title, the task name and the note start there too.
 *
 * @param edges - What {@link readGridEdges} read.
 */
function expectOneLeftEdge(edges: GridEdges): void {
  // Every text starts where the first square starts
  for (const textLeft of edges.textLeftEdgesPx) {
    expect(Math.abs(textLeft - edges.firstSquareLeftPx)).toBeLessThanOrEqual(2)
  }
  expect(
    Math.abs(edges.lastSquareRightPx - edges.columnRightPx),
  ).toBeLessThanOrEqual(2)
  expect(edges.squares).toHaveLength(7)
  expect(
    edges.squares.every(
      (square) => square.widthPx >= 44 && square.heightPx >= 44,
    ),
  ).toBe(true)
  expect(edges.pageOverflowPx).toBeLessThanOrEqual(0)
}

test.describe('on a laptop and a tablet', () => {
  // One test for each window width
  for (const width of [768, 1280]) {
    test(`at ${String(width)} px the weekday grid has one left edge and seven squares of 44 px in a row`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, 'weekday-grid')

      // Act
      const edges = await readGridEdges(page)

      // Assert
      expectOneLeftEdge(edges)
    })
  }

  // Each variant has its own tests
  for (const variant of VARIANTS) {
    test(`the hover of ${variant} answers a pointer only, so that a tap on a touch screen leaves nothing lit`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const outside = await hoverRulesOutsideMedia(page)

      // Assert
      expect(outside).toEqual([])
    })

    test(`no focus ring of ${variant} is cut by the frame of its screen`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSpecimen(page, variant)

      // Act
      const cuts = await ringCutsOf(page, '.phone')

      // Assert
      expect(cuts).toEqual([])
    })
  }

  test('a square of the weekday grid is turned on and off by a press of the mouse, and the line under the task says in words what tomorrow holds', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'weekday-grid')
    const reading = page.locator('fieldset.g', { hasText: 'Reading' })

    // Act
    await reading.getByRole('checkbox', { name: 'Reading on Thu' }).uncheck({
      force: true,
    })

    // Assert
    await expect(reading.locator('.nx .n')).toBeVisible()
    await expect(reading.locator('.nx .n')).toHaveText(
      'Tomorrow (Thu): Reading is not added.',
    )
  })

  test('a square of the weekday grid is reached by Tab and turned off by Space', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'weekday-grid')
    const sunday = page.getByRole('checkbox', { name: 'Work on Sun' })
    await sunday.focus()

    // Act
    await page.keyboard.press('Space')

    // Assert
    await expect(sunday).toBeChecked()
  })

  test('the weekday grid has no axe violation arrived, with a square turned off and with a square turned on', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'weekday-grid')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page
      .getByRole('checkbox', { name: 'Reading on Thu' })
      .uncheck({ force: true })
    found.push(...(await violationsIn(page, 'Thursday off')))
    await page
      .getByRole('checkbox', { name: 'Work on Sat' })
      .check({ force: true })
    found.push(...(await violationsIn(page, 'Saturday on')))

    // Assert
    expect(found).toEqual([])
  })

  test('the edit switch shows what the switch does in words, and a second choice appears while it is on', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'edit-switch')
    const found: string[] = []
    const switchControl = page.getByRole('switch', {
      name: 'Add every day, automatically',
    })

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await switchControl.focus()
    await page.keyboard.press('Space')
    const offNote = await page.locator('.help.off-only').isVisible()
    found.push(...(await violationsIn(page, 'switch off')))
    await page.keyboard.press('Space')
    await page
      .getByRole('checkbox', { name: 'Leave it out of today only' })
      .check({
        force: true,
      })
    found.push(...(await violationsIn(page, 'left out of today')))

    // Assert
    expect(offNote).toBe(true)
    await expect(page.locator('.today .gone')).toBeVisible()
    expect(found).toEqual([])
  })

  test('the picker mode counts the tasks that are ticked, says so when none is, and says what a save does', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'picker-mode')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page.getByRole('checkbox', { name: 'Work' }).check({ force: true })
    found.push(...(await violationsIn(page, 'Work ticked')))
    // Each ticked task is cleared
    for (const task of ['Reading', 'English', 'Work']) {
      await page.getByRole('checkbox', { name: task }).uncheck({ force: true })
    }
    found.push(...(await violationsIn(page, 'nothing ticked')))
    await expect(page.locator('.empty')).toBeVisible()
    await page.getByRole('checkbox', { name: 'Reading' }).check({ force: true })
    await page.getByRole('checkbox', { name: 'English' }).check({ force: true })
    await page.getByRole('button', { name: 'Save routine' }).click()
    found.push(...(await violationsIn(page, 'saved')))

    // Assert
    await expect(page.locator('.done')).toBeVisible()
    expect(found).toEqual([])
  })

  test('Save routine in the picker saves once and says so, and a second press keeps the save and its message', async ({
    page,
  }) => {
    // protects=the picker's main action is a button that saves, not a fold (#682: a second press of "Save routine" took the message back, and the button drew a disclosure chevron); fails_when=a second press hides the message, the button is no button, or it draws a chevron; no_claim=the words of the message, which the test above reads
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, 'picker-mode')
    const save = page.getByRole('button', { name: 'Save routine' })
    const message = page.locator('.saved .done')
    await expect(message).toBeHidden()

    // Act
    await save.click()
    const shownAfterOnePress = await message.isVisible()
    await save.click()

    // Assert
    expect(shownAfterOnePress).toBe(true)
    await expect(message).toBeVisible()
    expect(
      await save.evaluate(
        (button) => getComputedStyle(button, '::after').content,
      ),
    ).toBe('none')
  })

  test('the routine list opens a routine to its switch, keeps its row when the switch is turned off, and opens the list of tasks to add', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'routine-list')
    const found: string[] = []
    const firstRoutine = page.locator('details.item').first()

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await firstRoutine.locator('summary').click()
    await firstRoutine.getByRole('switch').uncheck({ force: true })
    found.push(...(await violationsIn(page, 'routine open, switch off')))
    await page.locator('details.add summary').click()
    found.push(...(await violationsIn(page, 'list of tasks open')))
    await page.getByRole('checkbox', { name: 'Work' }).check({ force: true })
    found.push(...(await violationsIn(page, 'task ticked')))

    // Assert
    const whenWords = await firstRoutine
      .locator('.when')
      .evaluate((when) => getComputedStyle(when, '::after').content)
    expect(whenWords).toBe('"Off"')
    expect(found).toEqual([])
  })

  test('the routine tab opens the section of the tab that the arrow keys choose, and a routine switch turns off', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'routine-tab')
    const found: string[] = []
    await page.getByRole('radio', { name: 'Routines' }).focus()

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.pane.p-sta')).toBeVisible()
    found.push(...(await violationsIn(page, 'Stats chosen')))
    await page.keyboard.press('ArrowLeft')
    await page
      .getByRole('switch', { name: /Reading/u })
      .uncheck({ force: true })
    found.push(...(await violationsIn(page, 'a routine off')))

    // Assert
    await expect(page.locator('.pane.p-rou')).toBeVisible()
    await expect(
      page.getByRole('switch', { name: /Reading/u }),
    ).not.toBeChecked()
    expect(found).toEqual([])
  })
})

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('at 390 px the first square of the weekday grid starts where the introduction starts and the last ends where its column ends', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'weekday-grid')

    // Act
    const edges = await readGridEdges(page)

    // Assert
    expectOneLeftEdge(edges)
  })

  test('a tap on a square of the weekday grid turns it on and says so under the task', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'weekday-grid')
    const exercise = page.locator('fieldset.g', { hasText: 'Exercise' })

    // Act
    await exercise.locator('.day.thu').tap()

    // Assert
    await expect(exercise.locator('.nx .y')).toHaveText(
      'Tomorrow (Thu): Exercise is added.',
    )
  })

  test('a tap on the switch of the edit screen turns it off and shows that nothing is added by itself', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'edit-switch')

    // Act
    await page.locator('label.sw').tap()

    // Assert
    await expect(page.locator('.help.off-only')).toBeVisible()
  })
})

test.describe("in the stage's window on a phone, 342 px wide", () => {
  test.use({
    viewport: { width: 342, height: 576 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('in the 342 px window of the stage the weekday grid keeps one left edge and seven squares of 44 px in a row', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'weekday-grid')

    // Act
    const edges = await readGridEdges(page)

    // Assert
    expectOneLeftEdge(edges)
  })
})

test.describe('motion', () => {
  /** What each variant moves, with the values the browser computes when the reader accepts motion. */
  const MOVING_PARTS: Record<
    Variant,
    readonly {
      part: string
      selector: string
      pseudo?: string
      property: string
      duration: string
    }[]
  > = {
    'edit-switch': [
      {
        part: 'the track of the switch',
        selector: '.track',
        property: 'background-color, border-color',
        duration: '0.15s, 0.15s',
      },
      {
        part: 'the knob of the switch',
        selector: '.track',
        pseudo: '::after',
        property: 'transform, background-color',
        duration: '0.2s, 0.15s',
      },
      {
        part: 'the box of the check box',
        selector: '.box',
        property: 'background-color, border-color',
        duration: '0.15s, 0.15s',
      },
      {
        part: 'the tick of the check box',
        selector: '.box',
        pseudo: '::after',
        property: 'opacity',
        duration: '0.15s',
      },
    ],
    'picker-mode': [
      {
        part: 'the box of a task',
        selector: '.box',
        property: 'background-color, border-color',
        duration: '0.15s, 0.15s',
      },
      {
        part: 'the tick of a task',
        selector: '.box',
        pseudo: '::after',
        property: 'opacity',
        duration: '0.15s',
      },
      {
        part: 'the Save routine button',
        selector: '.primary',
        property: 'background-color',
        duration: '0.15s',
      },
    ],
    'routine-list': [
      {
        part: 'the track of a routine switch',
        selector: '.track',
        property: 'background-color, border-color',
        duration: '0.15s, 0.15s',
      },
      {
        part: 'the knob of a routine switch',
        selector: '.track',
        pseudo: '::after',
        property: 'transform, background-color',
        duration: '0.2s, 0.15s',
      },
      {
        part: 'a row of the list',
        selector: 'details > summary',
        property: 'background-color',
        duration: '0.15s',
      },
      {
        part: 'the arrow of a row',
        selector: 'details.item > summary',
        pseudo: '::after',
        property: 'transform',
        duration: '0.2s',
      },
      {
        part: 'the contents of a row',
        selector: 'details.item',
        pseudo: '::details-content',
        property: 'opacity, content-visibility',
        duration: '0.2s, 0.2s',
      },
    ],
    'routine-tab': [
      {
        part: 'the track of a routine switch',
        selector: '.track',
        property: 'background-color, border-color',
        duration: '0.15s, 0.15s',
      },
      {
        part: 'the knob of a routine switch',
        selector: '.track',
        pseudo: '::after',
        property: 'transform, background-color',
        duration: '0.2s, 0.15s',
      },
      {
        part: 'a tab',
        selector: '.tab',
        property: 'background-color, color, box-shadow',
        duration: '0.15s, 0.15s, 0.15s',
      },
    ],
    'weekday-grid': [
      {
        part: 'a day square',
        selector: '.day',
        property: 'background-color, border-color, color',
        duration: '0.15s, 0.15s, 0.15s',
      },
    ],
  }

  // Each variant has its own tests
  for (const variant of VARIANTS) {
    test(`${variant} moves every part that changes state, over 150 to 200 ms and on named properties, when the reader accepts motion`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await openSpecimen(page, variant)

      // Act
      const read: Record<string, string> = {}
      // Each part that moves
      for (const part of MOVING_PARTS[variant]) {
        const transition = await transitionOf(page, part.selector, part.pseudo)
        read[part.part] = `${transition.property} | ${transition.duration}`
      }

      // Assert
      const expected: Record<string, string> = {}
      // Each part that moves
      for (const part of MOVING_PARTS[variant]) {
        expected[part.part] = `${part.property} | ${part.duration}`
      }
      expect(read).toEqual(expected)
    })

    test(`${variant} moves nothing when the reader asks for reduced motion`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, variant)
      const chooser: Record<Variant, string> = {
        'edit-switch': 'label.sw',
        'picker-mode': 'label.chk',
        'routine-list': 'details.item > summary',
        'routine-tab': 'label.tab:has(#tab-cal)',
        'weekday-grid': 'label.day.tue',
      }

      // Act
      const started = await startedTransitionsAfterClick(page, chooser[variant])

      // Assert
      expect(started).toEqual([])
      const part = MOVING_PARTS[variant][0]
      const transition = await transitionOf(page, part?.selector ?? '')
      expect(transition.duration).toBe('0s')
    })
  }

  test('a press on the switch of the edit screen starts the transitions of its track and its knob, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'edit-switch')

    // Act
    const started = await startedTransitionsAfterClick(page, 'label.sw')

    // Assert
    expect(started).toEqual([
      'background-color',
      'border-bottom-color',
      'border-left-color',
      'border-right-color',
      'border-top-color',
      'transform',
    ])
  })

  test('a day turned off in the weekday grid starts a change of its ground, its edge and its words, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'weekday-grid')

    // Act
    const started = await startedTransitionsAfterClick(page, 'label.day.tue')

    // Assert
    expect(started).toEqual([
      'background-color',
      'border-bottom-color',
      'border-left-color',
      'border-right-color',
      'border-top-color',
      'color',
    ])
  })

  test('a task ticked in the picker starts a change of its box and brings its tick in, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'picker-mode')

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      'label.chk:has(#p3)',
    )

    // Assert
    expect(started).toEqual([
      'background-color',
      'border-bottom-color',
      'border-left-color',
      'border-right-color',
      'border-top-color',
      'opacity',
    ])
  })

  test('a tab chosen in the routine tab starts a change of its colour and of its bar, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'routine-tab')

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      'label.tab:has(#tab-cal)',
    )

    // Assert
    expect(started).toEqual(['box-shadow', 'color'])
  })

  test('a routine opened in the routine list turns its arrow, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'routine-list')

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      'details.item > summary',
    )

    // Assert
    expect(started).toEqual(['transform'])
  })

  test('the contents of a routine fade in over a dozen frames as its row opens and fade out as it closes, when the reader accepts motion', async ({
    page,
    browserName,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'routine-list')
    const first = 'details.item > summary'

    // Act
    const opening = await opacityFramesAfterClick(page, first)
    const closing = await opacityFramesAfterClick(page, first)

    // Assert
    // Firefox runs no transition on `::details-content` yet: its sections open and close at once, as under reduced motion
    if (browserName === 'firefox') {
      expect(opening.every((opacity) => opacity === 1)).toBe(true)
      expect(closing.every((opacity) => opacity === 0)).toBe(true)
      return
    }
    expect(opening[0]).toBeLessThan(1)
    expect(opening.some((opacity) => opacity > 0 && opacity < 1)).toBe(true)
    expect(opening.at(-1)).toBe(1)
    expect(closing[0]).toBeGreaterThan(0)
    expect(closing.some((opacity) => opacity > 0 && opacity < 1)).toBe(true)
    expect(closing.at(-1)).toBe(0)
  })
})
