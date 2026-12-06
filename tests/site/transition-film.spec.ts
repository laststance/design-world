import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { filmOfTransitionsWhile } from './transition-film.ts'
import type { TransitionLook } from './transition-film.ts'

/**
 * Opens a page of one box that a button changes from opacity 0 to opacity 1.
 *
 * @param page - The page.
 * @param box - The box's style: its transition, if it has one.
 * @param onClick - The script the button runs after it has turned the box on.
 */
async function openBox(
  page: Page,
  box: string,
  onClick: string = '',
): Promise<void> {
  await page.setContent(`
    <style>
      #box { width: 40px; height: 40px; opacity: 0; ${box} }
      #box.on { opacity: 1; }
    </style>
    <div id="box"></div>
    <button id="turn-on">Turn on</button>
    <script>
      const box = document.getElementById('box')
      box.addEventListener('transitionend', () => {
        box.dataset.ended = ''
      })
      document.getElementById('turn-on').addEventListener('click', () => {
        box.classList.add('on')
        ${onClick}
      })
    </script>`)
}

/**
 * Films the box while the button turns it on.
 *
 * @param page - The page, with the box on it.
 * @returns The opacities of the box in each picture, to two decimals.
 */
async function opacitiesOfTurningOn(page: Page): Promise<number[]> {
  const pictures = await filmOfTransitionsWhile(page, '#box', async () => {
    await page.getByRole('button', { name: 'Turn on' }).click()
  })
  return pictures.flatMap((picture) =>
    picture.map((look: TransitionLook) => Math.round(look.opacity * 100) / 100),
  )
}

test('the film shows every 40 ms of a 200 ms fade though the page stalls for 600 ms from 30 ms after the click', async ({
  page,
}) => {
  // Arrange
  // The stall is the one a loaded machine makes: the page cannot draw for 600 ms, and a fade of 200 ms runs through it.
  // It begins 30 ms after the click, about the time of the second frame, at which the page would tell of the fade
  await openBox(
    page,
    'transition: opacity 200ms linear;',
    `setTimeout(() => {
       const end = performance.now() + 600
       while (performance.now() < end) {}
     }, 30)`,
  )

  // Act
  const opacities = await opacitiesOfTurningOn(page)

  // Assert
  expect(opacities).toEqual([0, 0, 0.2, 0.4, 0.6, 0.8, 1, 1])
})

test('the film lets a transition end after it has been read, so that the page goes on as it would have', async ({
  page,
}) => {
  // Arrange
  await openBox(page, 'transition: opacity 200ms linear;')

  // Act
  await opacitiesOfTurningOn(page)

  // Assert
  await expect(page.locator('#box')).toHaveAttribute('data-ended', '')
})

test('the film holds a change with no transition to the two pictures that bound it', async ({
  page,
}) => {
  // Arrange
  await openBox(page, '')

  // Act
  const opacities = await opacitiesOfTurningOn(page)

  // Assert
  expect(opacities).toEqual([0, 1])
})

test('the film holds a fade to the two pictures that bound it for a reader who asks for no motion', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openBox(
    page,
    '@media (prefers-reduced-motion: no-preference) { transition: opacity 200ms linear; }',
  )

  // Act
  const opacities = await opacitiesOfTurningOn(page)

  // Assert
  expect(opacities).toEqual([0, 1])
})

test('the film shows no picture between a change that jumps in one step, though it has a transition of 200 ms', async ({
  page,
}) => {
  // Arrange
  await openBox(page, 'transition: opacity 200ms steps(1, end);')

  // Act
  const opacities = await opacitiesOfTurningOn(page)

  // Assert
  expect(opacities).toEqual([0, 0, 0, 0, 0, 0, 1, 1])
})

test('the film stops at 600 ms for a fade that takes 2 s, so that a test of "done within 600 ms" still fails on it', async ({
  page,
}) => {
  // Arrange
  await openBox(page, 'transition: opacity 2000ms linear;')

  // Act
  const opacities = await opacitiesOfTurningOn(page)

  // Assert
  // The page before, sixteen pictures from 0 to 600 ms, and the page once the transition is finished
  expect(opacities.at(-2)).toBe(0.3)
  expect(opacities.at(-1)).toBe(1)
  expect(opacities).toHaveLength(18)
})
