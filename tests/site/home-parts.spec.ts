import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/**
 * The stage of the home page, "Try the parts": a made-up form of seed packets whose six parts are native controls, each
 * named from its Atlas entry as the reader reaches it, with a Progress bar that counts the parts tried
 * (`DESIGN.md`, "Home's parts"). Each test names what breaks when the stage does.
 */

/** The windows the stage is looked at in, as `DESIGN.md` names them. */
const WIDTHS_PX = [390, 768, 1280]

/** The height of the window; any height shows the same layout. */
const WINDOW_HEIGHT_PX = 900

/** The five parts that a reader changes, each as the page names them and as the words of its entry begin. */
const CHANGEABLE_PARTS = [
  {
    id: 'segmented-control',
    name: 'Segmented control',
    begins: 'A segmented control is',
  },
  { id: 'stepper', name: 'Stepper', begins: 'A stepper is' },
  { id: 'slider', name: 'Slider', begins: 'A slider is' },
  { id: 'switch', name: 'Switch', begins: 'A switch is' },
  { id: 'checkbox', name: 'Checkbox', begins: 'A checkbox is' },
] as const

/**
 * Opens the home page at a width and returns the stage.
 *
 * @param page - The browser's page.
 * @param widthPx - The width of the window.
 * @returns A locator for the stage.
 */
async function openStage(page: Page, widthPx: number): Promise<Locator> {
  await page.setViewportSize({ width: widthPx, height: WINDOW_HEIGHT_PX })
  await page.goto('/')
  const stage = page.locator('[data-home-parts]')
  await expect(stage).toBeVisible()
  // The stage rises into place as the page arrives: a control is aimed at and measured where it stays
  await waitForArrivalToEnd(page)
  return stage
}

/**
 * Finds the control of a part, as a reader's hands find it.
 *
 * @param stage - The stage.
 * @param id - The part's id.
 * @returns The one control that the part is operated by (for the Segmented control, its first radio button).
 */
function controlOf(stage: Locator, id: string): Locator {
  const controls: Record<string, Locator> = {
    'segmented-control': stage.getByRole('radio', { name: 'Medium' }),
    stepper: stage.getByRole('button', { name: 'More packets' }),
    slider: stage.getByRole('slider', { name: 'Water per week' }),
    switch: stage.getByRole('switch', { name: 'Reminders' }),
    checkbox: stage.getByRole('checkbox', { name: 'Gift note' }),
  }
  const control = controls[id]
  // An id that names no part is a mistake of the test, not a result
  if (control === undefined) {
    throw new Error(`The stage has no part ${id}.`)
  }
  return control
}

/**
 * Reads where every control of the stage stands, from the panel's corner, and the caption's box, so that two readings
 * can be compared.
 *
 * @param stage - The stage.
 * @returns One line for each control and for the caption: its tag, its words and its box as the browser gives it.
 */
async function boxesOf(stage: Locator): Promise<string[]> {
  return stage.evaluate((panel) => {
    const panelBox = panel.getBoundingClientRect()
    // Hundredths of a pixel: Firefox lays out in sixtieths and a box of 173.8px reads 173.79998 on one frame and 173.80000 on the next
    const rounded = (value: number): number => Math.round(value * 100) / 100
    return [
      ...panel.querySelectorAll(
        'input, button, progress, a, .home-face, .home-caption',
      ),
    ].map((element) => {
      const box = element.getBoundingClientRect()
      // Measured from the panel's corner, since a hover scrolls the page
      return `${element.localName}.${element.className} ${element.textContent.trim().slice(0, 20)} ${rounded(box.x - panelBox.x)},${rounded(box.y - panelBox.y)},${rounded(box.width)},${rounded(box.height)}`
    })
  })
}

/**
 * Reads the name that the caption draws: the name of the one part that is named, or nothing while only the intro shows.
 *
 * @param stage - The stage.
 * @returns A locator for the visible name in the caption.
 */
function namedInCaption(stage: Locator): Locator {
  return stage.locator('.home-caption-item[data-active] .home-caption-name')
}

// protects=each part of the stage is a native control that the mouse operates, and a mouse over it names it from its
// entry without moving a control; fails_when=a part stops answering the mouse, the caption does not show the entry's
// name and definition, or showing it moves a control or the caption's box; no_claim=the words of the definitions are
// the entries' and are judged by a reader
for (const part of CHANGEABLE_PARTS) {
  test(
    `by mouse the ${part.name} part is named under the parts, with its entry's definition, and no control moves`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const stage = await openStage(page, 1280)
      const before = await boxesOf(stage)

      // Act
      await controlOf(stage, part.id).hover()
      const after = await boxesOf(stage)

      // Assert
      await expect(namedInCaption(stage)).toHaveText(part.name)
      await expect(namedInCaption(stage)).toBeVisible()
      await expect(
        stage.locator(
          '.home-caption-item[data-active] .home-caption-definition',
        ),
      ).toContainText(part.begins)
      await expect(
        stage.getByText('Try the parts. Each one is named as you reach it.'),
      ).toBeHidden()
      expect(after).toEqual(before)
    },
  )
}

// protects=the name of each part (a link to its entry) answers a held press with a look of its own, unlike its hover, for
// every reader; fails_when=a pressed name looks the same as a hovered one (the review's pr251-mi-1: 0 pixels differed
// between hover and held press); no_claim=the shade's strength, which the theme's token holds
for (const part of CHANGEABLE_PARTS) {
  test(
    `by mouse a held press on the name of the ${part.name} part looks unlike its hover, under reduced motion too`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const stage = await openStage(page, 1280)
      const name = stage.getByRole('link', { name: part.name, exact: true })
      // The stage stands under the worked example, below the first screen: its name is brought into view before its box is read
      await name.scrollIntoViewIfNeeded()
      const box = await name.boundingBox()
      // A name that is not drawn has no box to press
      if (box === null) {
        throw new Error(`The name of the ${part.name} part has no box.`)
      }
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      await page.mouse.move(centre.x, centre.y)
      const hovered = await page.screenshot({ clip: box })

      // Act
      await page.mouse.down()
      const pressed = await page.screenshot({ clip: box })
      await page.mouse.up()

      // Assert
      expect(pressed.equals(hovered)).toBe(false)
    },
  )
}

// protects=a mouse that leaves a part leaves its caption in place, so that the caption never blanks between two parts;
// fails_when=the caption goes back to the intro, or to nothing, when the pointer leaves the part; no_claim=only the
// caption is read, not the pointer's path
test(
  'by mouse the caption of the part last reached stays when the pointer leaves it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    const stage = await openStage(page, 1280)
    await controlOf(stage, 'slider').hover()

    // Act
    await page.mouse.move(2, 2)

    // Assert
    await expect(namedInCaption(stage)).toHaveText('Slider')
  },
)

// protects=a reader at the keyboard reaches each part by Tab and operates it by the arrow keys and Space, and every
// part is named as the focus reaches it; fails_when=a part cannot be reached or operated by the keyboard, the
// focus ring does not show on the control's face, or the stepper loses the keyboard's place at its end; no_claim=the
// sound of a screen reader is not heard
test('by keyboard Tab reaches each part, the arrow keys and Space change it, and each is named as the focus reaches it', async ({
  page,
}) => {
  // Arrange
  const stage = await openStage(page, 1280)
  // The stop before the stage is the worked example's link (front-doors.spec.ts holds the opening's order up to it)
  await page.locator('[data-home-example] a').focus()

  // Act
  await pressTab(page)
  const atTheFirstLink = await namedInCaption(stage).textContent()
  await pressTab(page)
  await expect(stage.getByRole('radio', { name: 'Small' })).toBeFocused()
  // The page's focus ring is drawn on the face of the radio button that has the focus, which the input hides
  const ringOfTheSegment = await stage
    .locator('.home-segments .home-choice input:checked ~ .home-face')
    .evaluate((face) => getComputedStyle(face).outlineStyle)
  await page.keyboard.press('ArrowRight')

  // Assert
  expect(atTheFirstLink).toBe('Segmented control')
  await expect(stage.getByRole('radio', { name: 'Medium' })).toBeChecked()
  expect(ringOfTheSegment).toBe('solid')

  // Act
  await pressTab(page)
  await pressTab(page)
  await expect(
    stage.getByRole('button', { name: 'More packets' }),
  ).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')

  // Assert
  await expect(namedInCaption(stage)).toHaveText('Stepper')
  await expect(stage.locator('output')).toHaveText('4')

  // Act
  await pressTab(page)
  await pressTab(page)
  await expect(
    stage.getByRole('slider', { name: 'Water per week' }),
  ).toBeFocused()
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(namedInCaption(stage)).toHaveText('Slider')
  await expect(stage.getByRole('slider')).toHaveValue('5')

  // Act
  await pressTab(page)
  await pressTab(page)
  await expect(stage.getByRole('switch', { name: 'Reminders' })).toBeFocused()
  await page.keyboard.press('Space')

  // Assert
  await expect(namedInCaption(stage)).toHaveText('Switch')
  await expect(stage.getByRole('switch', { name: 'Reminders' })).toBeChecked()

  // Act
  await pressTab(page)
  await pressTab(page)
  await expect(stage.getByRole('checkbox', { name: 'Gift note' })).toBeFocused()
  await page.keyboard.press('Space')

  // Assert
  await expect(namedInCaption(stage)).toHaveText('Checkbox')
  await expect(stage.getByRole('checkbox', { name: 'Gift note' })).toBeChecked()
  await expect(stage.locator('progress')).toHaveAttribute('value', '5')
  await expect(stage.locator('[data-tried-words]')).toHaveText(
    '5 of 5 parts tried',
  )
})

// protects=the stepper keeps the keyboard's place when the button that was pressed reaches the end and is disabled;
// fails_when=the focus falls to the page when "More packets" is pressed up to 9; no_claim=only the end at 9 is held
test('by keyboard the stepper stops at 9 and hands the focus to "Fewer packets" when "More packets" is disabled', async ({
  page,
}) => {
  // Arrange
  const stage = await openStage(page, 1280)
  const more = stage.getByRole('button', { name: 'More packets' })
  await more.focus()

  // Act
  for (let press = 0; press < 8; press += 1) {
    await page.keyboard.press('Enter')
  }

  // Assert
  await expect(stage.locator('output')).toHaveText('9')
  await expect(more).toBeDisabled()
  await expect(
    stage.getByRole('button', { name: 'Fewer packets' }),
  ).toBeFocused()
})

// protects=a finger operates each part and names it, and every target on the stage is 44 by 44 px under a finger;
// fails_when=a tap does not change a part or name it, a hidden input does not cover its control, or a target is under 44
// by 44px; no_claim=a drag of the slider's thumb is not tried, only a tap on its track
test.describe('on a touch screen', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: verifying 44 by 44 px coarse-pointer hit areas requires (any-pointer: coarse), which desktop Firefox lacks without Firefox launch preferences
  test(
    'by touch a tap changes each part and names it, the bar counts them, and every target is 44 by 44 px',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.goto('/')
      const stage = page.locator('[data-home-parts]')
      await expect(stage).toBeVisible()
      await waitForArrivalToEnd(page)
      const targets = await measureHitAreas(stage, { stopWhenEnough: true })

      // Act
      await stage.getByRole('radio', { name: 'Large' }).tap()
      const afterTheSegment = await namedInCaption(stage).textContent()
      await stage.getByRole('button', { name: 'More packets' }).tap()
      await stage
        .getByRole('slider', { name: 'Water per week' })
        .tap({ position: { x: 280, y: 22 } })
      await stage.getByRole('switch', { name: 'Reminders' }).tap()
      await stage.getByRole('checkbox', { name: 'Gift note' }).tap()

      // Assert
      expect(afterTheSegment).toBe('Segmented control')
      await expect(stage.getByRole('radio', { name: 'Large' })).toBeChecked()
      await expect(stage.locator('output')).toHaveText('2')
      await expect(stage.getByRole('slider')).not.toHaveValue('4')
      await expect(stage.getByRole('switch')).toBeChecked()
      await expect(stage.getByRole('checkbox')).toBeChecked()
      await expect(stage.locator('[data-tried-words]')).toHaveText(
        '5 of 5 parts tried',
      )
      await expect(namedInCaption(stage)).toHaveText('Checkbox')
      expect(targets.length).toBeGreaterThan(10)
      expect(
        targets
          .filter((target) => !target.isEnough)
          .map(
            (target) =>
              `${target.target}: ${String(target.hit.width)}x${String(target.hit.height)}`,
          ),
      ).toEqual([])
    },
  )

  // protects=a tap on the search field of the home page opens the search dialog with the cursor in its field; fails_when=
  // the field answers the mouse and the keyboard and not a finger; no_claim=the mouse and Enter are held by
  // front-doors.spec.ts
  test('by touch a tap on the search field of the home page opens the search dialog', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await waitForArrivalToEnd(page)

    // Act
    await page
      .locator('[data-page-opening]')
      .getByRole('button', { name: 'Search or describe a UI' })
      .tap()

    // Assert
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('combobox')).toBeFocused()
  })
})

// protects=the Progress bar fills by the number of different parts changed and says it in words, and a part changed
// twice counts once; fails_when=the bar counts a part twice, counts a part that was only reached, or its words and its
// value differ; no_claim=the animation of the fill is judged on video
test('the Progress bar counts the different parts that were changed, a part once however often, and not a part that was only reached', async ({
  page,
}) => {
  // Arrange
  const stage = await openStage(page, 1280)
  const bar = stage.locator('progress')
  const words = stage.locator('[data-tried-words]')
  await expect(words).toHaveText('0 of 5 parts tried')

  // Act
  await stage.getByRole('slider', { name: 'Water per week' }).focus()
  const afterReachingOnly = await bar.getAttribute('value')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  const afterOnePartTwice = await bar.getAttribute('value')
  await stage.getByRole('switch', { name: 'Reminders' }).check()

  // Assert
  expect(afterReachingOnly).toBe('0')
  expect(afterOnePartTwice).toBe('1')
  await expect(bar).toHaveAttribute('value', '2')
  await expect(words).toHaveText('2 of 5 parts tried')
})

// protects=each part's name is a real link to its entry, read from the catalog, and the stage names six parts and
// draws no picture; fails_when=a name is not a link to the entry's address, or the stage draws an image;
// no_claim=the entries' own pages are held by other tests, and the home page's one picture, the worked example's still,
// by front-doors.spec.ts
test('each part carries the name of its Atlas entry as a link to that entry, and the stage draws no picture', async ({
  page,
}) => {
  // Arrange
  const stage = await openStage(page, 1280)

  // Act
  const links = await stage
    .locator('.home-part-name')
    .evaluateAll((anchors) =>
      anchors.map((anchor) => [
        anchor.textContent,
        anchor.getAttribute('href'),
      ]),
    )

  // Assert
  expect(links).toEqual([
    ['Segmented control', '/atlas/components/segmented-control'],
    ['Stepper', '/atlas/components/stepper'],
    ['Slider', '/atlas/components/slider'],
    ['Switch', '/atlas/components/switch'],
    ['Checkbox', '/atlas/components/checkbox'],
    ['Progress bar', '/atlas/components/progress-bar'],
  ])
  await expect(page.locator('[data-home-parts] img')).toHaveCount(0)
})

// protects=the stage's states show under reduced motion and nothing on it animates or fades; fails_when=a state shows
// only through motion, or the caption, the knob or the bar still animate for a reader who asked for less;
// no_claim=the motion under no preference is judged on video
test('under reduced motion every state still shows and the caption, the knob and the bar do not animate, where they do with no preference', async ({
  page,
}) => {
  // Arrange
  const stage = await openStage(page, 1280)
  const motionOf = async (): Promise<string[]> =>
    stage.evaluate((root) => [
      getComputedStyle(
        root.querySelector('.home-caption-item[data-active]') ?? root,
      ).animationName,
      getComputedStyle(root.querySelector('.home-knob') ?? root)
        .transitionDuration,
    ])

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withNoPreference = await motionOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReduce = await motionOf()
  await stage.getByRole('switch', { name: 'Reminders' }).check()
  await stage.getByRole('radio', { name: 'Large' }).check()
  const knobMoved = await stage
    .locator('.home-knob')
    .evaluate((knob) => getComputedStyle(knob).translate)

  // Assert
  expect(withNoPreference).toEqual(['home-caption-in', '0.15s'])
  expect(withReduce).toEqual(['none', '0s'])
  expect(knobMoved).toBe('20px')
  await expect(namedInCaption(stage)).toHaveText('Segmented control')
  await expect(stage.getByRole('radio', { name: 'Large' })).toBeChecked()
  await expect(stage.getByText('On', { exact: true })).toBeVisible()
})

// protects=where no script runs the native controls still work, the caption stays at its intro, and the two parts
// that need the script are not drawn; fails_when=the stage shows a stepper or a count that cannot work, or the
// caption shows a definition nobody asked for; no_claim=only this one setting of the browser is tried
test.describe('without script', () => {
  test.use({ javaScriptEnabled: false })

  test('the native controls still work, the caption stays at its intro, and the stepper and the count are not drawn', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: WINDOW_HEIGHT_PX })
    await page.goto('/')
    const stage = page.locator('[data-home-parts]')

    // Act
    await stage.getByRole('radio', { name: 'Large' }).check()
    await stage.getByRole('switch', { name: 'Reminders' }).check()

    // Assert
    await expect(stage.getByRole('radio', { name: 'Large' })).toBeChecked()
    await expect(stage.getByRole('switch', { name: 'Reminders' })).toBeChecked()
    await expect(
      stage.getByText('Try the parts. Each one is named as you reach it.'),
    ).toBeVisible()
    await expect(
      stage.getByRole('button', { name: 'More packets' }),
    ).toBeHidden()
    await expect(stage.locator('progress')).toBeHidden()
  })
})

// Each width is a test of its own, so that a failure names the width it broke at
for (const width of WIDTHS_PX) {
  // protects=the stage passes axe in its resting state and after the reader has changed every part and reached the last;
  // fails_when=a control has no name, a state has too little contrast, or a hidden input breaks a rule; no_claim=axe
  // judges what it can: a reader judges the rest
  test(`the stage has no accessibility violations that axe finds, at rest and after every part is changed (${String(width)}px)`, async ({
    page,
  }) => {
    // Arrange
    const stage = await openStage(page, width)
    const violationsAtRest = (await axeResultsOf(page)).violations.map(
      (violation) => violation.id,
    )

    // Act
    await stage.getByRole('radio', { name: 'Large' }).check()
    await stage.getByRole('button', { name: 'More packets' }).click()
    await stage
      .getByRole('slider', { name: 'Water per week' })
      .press('ArrowRight')
    await stage.getByRole('switch', { name: 'Reminders' }).check()
    await stage.getByRole('checkbox', { name: 'Gift note' }).check()
    const violationsAfter = (await axeResultsOf(page)).violations.map(
      (violation) => violation.id,
    )

    // Assert
    expect(violationsAtRest).toEqual([])
    expect(violationsAfter).toEqual([])
  })

  // protects=the stage stays inside the window and its controls inside the panel; fails_when=a track, a bar or the
  // caption reaches past the page's right edge or the panel's; no_claim=only widths are measured, not heights
  test(`the stage does not scroll sideways and its parts stay inside its panel (${String(width)}px)`, async ({
    page,
  }) => {
    // Arrange
    const stage = await openStage(page, width)

    // Act
    const overflowPx = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
    const partsOutsideThePanel = await stage.evaluate((panel) => {
      const panelBox = panel.getBoundingClientRect()
      return [...panel.querySelectorAll('.home-part, .home-caption')]
        .filter((part) => {
          const box = part.getBoundingClientRect()
          return box.left < panelBox.left || box.right > panelBox.right
        })
        .map((part) => part.className)
    })

    // Assert
    expect(overflowPx).toBe(0)
    expect(partsOutsideThePanel).toEqual([])
  })

  // protects=the stage has no white control, since the page's one white control is its main action; fails_when=a
  // control of the stage takes the text colour as its ground; no_claim=the marks drawn on a face are judged by a reader
  test(`no control of the stage is white (${String(width)}px)`, async ({
    page,
  }) => {
    // Arrange
    const stage = await openStage(page, width)

    // Act
    const whiteControls = await stage
      .locator('a, button, input, progress, .home-face, .home-knob')
      .evaluateAll((controls) =>
        controls
          .filter(
            (control) =>
              getComputedStyle(control).backgroundColor ===
              'rgb(255, 255, 255)',
          )
          .map((control) => control.className),
      )

    // Assert
    expect(whiteControls).toEqual([])
  })
}

test('the Segmented control, Stepper and Switch draw concentric inner corners equal to outer radius minus inset', async ({
  page,
}) => {
  // Arrange
  const stage = await openStage(page, 1280)

  // Act
  const radii = await stage.evaluate((panel) => {
    const radiusOf = (selector: string): string => {
      const element = panel.querySelector(selector)
      return element ? getComputedStyle(element).borderTopLeftRadius : ''
    }
    return {
      segmentedOuter: radiusOf('.home-segments'),
      segmentedInner: radiusOf('.home-segments .home-face'),
      stepperOuter: radiusOf('.home-stepper'),
      stepperInner: radiusOf('.home-stepper button'),
      switchOuter: radiusOf('.home-track'),
      switchInner: radiusOf('.home-knob'),
    }
  })

  // Assert
  expect(radii).toEqual({
    segmentedOuter: '14px',
    segmentedInner: '12px',
    stepperOuter: '14px',
    stepperInner: '12px',
    switchOuter: '14px',
    switchInner: '9px',
  })
})
