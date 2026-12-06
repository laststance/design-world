import { expect, test } from '@playwright/test'

import {
  hoverRulesOutsideMedia,
  ringCutsOf,
  startedTransitionsAfterClick,
} from './static-specimen-measures.ts'

// The measures of the static specimens' specs are tried here on pages that are wrong in one way each, so that a measure
// that finds nothing can be told from a page that has nothing to find (as `phone-overflow.spec.ts` does for the overflow).

/** A window that clips, with one control that runs to its edges and draws its ring as `ringStyle` says. */
function windowWithControl(ringStyle: string): string {
  return `<div class="static-specimen">
    <style>
      .win { width: 200px; overflow: hidden; border: 1px solid #888; }
      .win button { display: block; width: 100%; height: 44px; border: 0; }
      .win button:focus-visible { ${ringStyle} }
    </style>
    <div class="win"><button type="button">Press</button></div>
  </div>`
}

test('the ring scan reports a ring that the clip of a window cuts: 5 px on each side, where the control runs to the edges of the window', async ({
  page,
}) => {
  // Arrange
  await page.setContent(
    windowWithControl('outline: 3px solid #7cb7ff; outline-offset: 2px;'),
  )

  // Act
  const cuts = await ringCutsOf(page, '.static-specimen')

  // Assert
  expect(cuts).toEqual([
    {
      stop: 'BUTTON',
      clippedBy: 'win',
      left: 5,
      top: 5,
      right: 5,
      bottom: 5,
    },
  ])
})

test('the ring scan passes a ring that is drawn inside its control, which a window cannot cut', async ({
  page,
}) => {
  // Arrange
  await page.setContent(
    windowWithControl('outline: 3px solid #7cb7ff; outline-offset: -3px;'),
  )

  // Act
  const cuts = await ringCutsOf(page, '.static-specimen')

  // Assert
  expect(cuts).toEqual([])
})

test('the ring scan measures the ring of the label that wraps a hidden check box, and not the ring of the check box, which draws nothing', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<div class="static-specimen">
    <style>
      .win { width: 200px; overflow: hidden; border: 1px solid #888; }
      .win label { position: relative; display: block; height: 44px; }
      .win input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; }
      .win input:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
      .win label:has(input:focus-visible) { outline: 3px solid #7cb7ff; outline-offset: -3px; }
    </style>
    <div class="win"><label>Row<input type="checkbox" /></label></div>
  </div>`)

  // Act
  const cuts = await ringCutsOf(page, '.static-specimen')

  // Assert
  expect(cuts).toEqual([])
})

test('the hover scan names a hover that stands outside the hover media query and passes one inside it', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`<div class="static-specimen">
    <style>
      .lit:hover { background: #333; }
      @media (hover: hover) {
        .kept:hover { background: #333; }
      }
      @media (prefers-reduced-motion: no-preference) {
        .moved:hover { background: #333; }
      }
    </style>
  </div>`)

  // Act
  const outside = await hoverRulesOutsideMedia(page)

  // Assert
  expect(outside).toHaveLength(2)
  expect(outside[0]).toContain('.lit:hover')
  expect(outside[1]).toContain('prefers-reduced-motion')
})

test('the press scan lists the transitions that a press starts, and none for a change that is instant', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setContent(`<div class="static-specimen">
    <style>
      .fades { background: #000; transition: background-color 200ms; }
      .fades:checked { background: #fff; }
      .snaps { background: #000; }
      .snaps:checked { background: #fff; }
    </style>
    <input class="fades" type="checkbox" />
    <input class="snaps" type="checkbox" />
  </div>`)

  // Act
  const fading = await startedTransitionsAfterClick(page, '.fades')
  const snapping = await startedTransitionsAfterClick(page, '.snaps')

  // Assert
  expect(fading).toEqual(['background-color'])
  expect(snapping).toEqual([])
})
