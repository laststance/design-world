import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { holdThePageClock } from './page-clock.ts'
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

test('the film reads each 40 ms of a 200 ms fade on a page whose clock the test holds, where the timers and the frames of the page stand still', async ({
  page,
}) => {
  // Arrange
  await page.clock.install()
  await openBox(page, 'transition: opacity 200ms linear;')
  await holdThePageClock(page)

  // Act
  const pictures = await filmOfTransitionsWhile(
    page,
    '#box',
    async () => {
      await page.getByRole('button', { name: 'Turn on' }).click()
    },
    { isClockHeld: true },
  )

  // Assert
  expect(
    pictures.flatMap((picture) =>
      picture.map((look) => Math.round(look.opacity * 100) / 100),
    ),
  ).toEqual([0, 0, 0.2, 0.4, 0.6, 0.8, 1, 1])
})

test('the film holds the scale, the filter, the marks and the text of an element at each picture, as a specimen of a shape that changes needs', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<style>
      #shape { scale: 0.5; filter: blur(4px); transition: scale 200ms linear, filter 200ms linear; }
      #shape.on { scale: 1; filter: blur(0px); }
    </style>
    <div id="shape" data-shape="saved" data-active="true">Saved</div>
    <button id="turn-on">Turn on</button>
    <script>
      document.getElementById('turn-on').addEventListener('click', () => {
        document.getElementById('shape').classList.add('on')
      })
    </script>`)

  // Act
  const pictures = await filmOfTransitionsWhile(page, '#shape', async () => {
    await page.getByRole('button', { name: 'Turn on' }).click()
  })
  const looks = pictures.flat()

  // Assert
  expect(looks.map((look) => Math.round(look.scale * 100) / 100)).toEqual([
    0.5, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1,
  ])
  expect(looks.map((look) => look.filter)).toEqual([
    'blur(4px)',
    'blur(4px)',
    'blur(3.2px)',
    'blur(2.4px)',
    'blur(1.6px)',
    'blur(0.8px)',
    'blur(0px)',
    'blur(0px)',
  ])
  expect(looks.at(-1)).toMatchObject({
    shape: 'saved',
    active: 'true',
    text: 'Saved',
  })
})

test('the film tells a box squeezed by a scale from a box that keeps its width: the drawn width follows the transform and the layout width does not', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <style>
      #box { width: 100px; height: 40px; transition: scale 200ms linear; }
      #box.on { scale: 0.5 1; }
    </style>
    <div id="box"></div>
    <button id="squeeze">Squeeze</button>
    <script>
      document.getElementById('squeeze').addEventListener('click', () => {
        document.getElementById('box').classList.add('on')
      })
    </script>`)

  // Act
  const pictures = await filmOfTransitionsWhile(page, '#box', async () => {
    await page.getByRole('button', { name: 'Squeeze' }).click()
  })
  const looks = pictures.flat()

  // Assert
  // The layout width is 100 in every picture, though the box is drawn down to 50
  expect(new Set(looks.map((look) => look.widthPx))).toEqual(new Set([100]))
  expect(looks.at(0)?.drawnWidthPx).toBe(100)
  expect(looks.at(-1)?.drawnWidthPx).toBe(50)
  expect(new Set(looks.map((look) => look.drawnWidthPx)).size).toBeGreaterThan(
    2,
  )
})

test('the film shows every 40 ms of a 200 ms slide by `translate` though the page stalls for 600 ms, with the colour changed at once and the length of the transition in each picture', async ({
  page,
}) => {
  // Arrange
  // The bar slides 100px to the right by `translate` while its colour changes at once, as the meter's fill does; the
  // stall is the one a loaded machine makes, 600 ms from 30 ms after the click
  await page.setContent(`
    <style>
      body { margin: 0; }
      #bar { width: 100px; height: 20px; background-color: rgb(0, 0, 255); transition: translate 200ms linear; }
      #bar.on { translate: 100px 0; background-color: rgb(255, 0, 0); }
    </style>
    <div id="bar"></div>
    <button id="slide">Slide</button>
    <script>
      document.getElementById('slide').addEventListener('click', () => {
        document.getElementById('bar').classList.add('on')
        setTimeout(() => {
          const end = performance.now() + 600
          while (performance.now() < end) {}
        }, 30)
      })
    </script>`)

  // Act
  const pictures = await filmOfTransitionsWhile(page, '#bar', async () => {
    await page.getByRole('button', { name: 'Slide' }).click()
  })
  const looks = pictures.flat()

  // Assert
  expect(looks.map((look) => Math.round(look.drawnLeftPx))).toEqual([
    0, 0, 20, 40, 60, 80, 100, 100,
  ])
  expect(looks.map((look) => Math.round(look.drawnRightPx))).toEqual([
    100, 100, 120, 140, 160, 180, 200, 200,
  ])
  expect(looks.map((look) => look.backgroundColor)).toEqual([
    'rgb(0, 0, 255)',
    'rgb(255, 0, 0)',
    'rgb(255, 0, 0)',
    'rgb(255, 0, 0)',
    'rgb(255, 0, 0)',
    'rgb(255, 0, 0)',
    'rgb(255, 0, 0)',
    'rgb(255, 0, 0)',
  ])
  // At the end of its timeline the transition has finished, so the last two pictures hold none
  expect(looks.map((look) => look.transitionMs)).toEqual([
    0, 200, 200, 200, 200, 200, 0, 0,
  ])
})
