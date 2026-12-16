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

/**
 * A window that shows three of its nine buttons at a time, so that each Tab past the second scrolls it, and a button after
 * it that ends the walk on a stop of its own. The window is no Tab stop of its own, which Firefox makes of a box that
 * scrolls.
 */
const SCROLLING_WINDOW_OF_NINE = `<div class="static-specimen">
  <style>
    .win { width: 200px; height: 120px; overflow: auto; border: 1px solid #888; }
    .win button { display: block; width: 100%; height: 44px; border: 0; }
    .win button:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
  </style>
  <div class="win" tabindex="-1">${Array.from(
    { length: 9 },
    (_, index) =>
      `<button type="button" class="b${String(index + 1)}">Press ${String(index + 1)}</button>`,
  ).join('')}</div>
</div>
<button type="button">After the window</button>`

// A card: protects = the cut of a ring walk into shares (RING_WALK_SHARES of settings.spec.ts), which must read each stop
// once and find the window as the whole walk finds it there; fails_when = a stop is read by no share or by two, or a
// share finds the window scrolled otherwise than the whole walk did at that stop; no_claim = how the shares split the
// time, which the tests' times show.
test('the ring scan of a scrolling window of nine buttons read in three shares of three steps names each button once, cut as the whole walk cuts it', async ({
  page,
}) => {
  // Arrange
  await page.setContent(SCROLLING_WINDOW_OF_NINE)
  const whole = await ringCutsOf(page, '.static-specimen')

  // Act
  const inShares = []
  // Each share, read on the page as it arrived, as a test of a share reads it
  for (const steps of [
    { first: 1, last: 3 },
    { first: 4, last: 6 },
    { first: 7, last: Number.POSITIVE_INFINITY },
  ]) {
    await page.setContent(SCROLLING_WINDOW_OF_NINE)
    inShares.push(...(await ringCutsOf(page, '.static-specimen', steps)))
  }

  // Assert
  expect(whole.map((cut) => cut.stop)).toEqual([
    'b1',
    'b2',
    'b3',
    'b4',
    'b5',
    'b6',
    'b7',
    'b8',
    'b9',
  ])
  expect(inShares).toEqual(whole)
})

// A card: protects = a share of a ring walk that the part's stops do not reach fails, even where Tabs past the page's end
// would bring the focus round to the part's first stops; fails_when = such a share passes, or reads stops of another
// share; no_claim = the shares that read stops, which the test before it holds.
test('the ring scan fails a share that starts past the step after the last stop of the part, where its Tabs would come round to the first stops', async ({
  page,
}) => {
  // Arrange
  await page.setContent(SCROLLING_WINDOW_OF_NINE)

  // Act
  const share = ringCutsOf(page, '.static-specimen', { first: 12, last: 14 })

  // Assert
  await expect(share).rejects.toThrow(
    "The walk of .static-specimen left the part at step 10, before step 12, the share's first: the share would read no stop.",
  )
})

// A card: protects = a share of a ring walk whose first step is the one that leaves the part fails; fails_when = such a
// share passes on no stop; no_claim = a share that starts further on, which the test before it holds.
test('the ring scan fails a share whose first step is the step after the last stop of the part', async ({
  page,
}) => {
  // Arrange
  await page.setContent(SCROLLING_WINDOW_OF_NINE)

  // Act
  const share = ringCutsOf(page, '.static-specimen', { first: 10, last: 12 })

  // Assert
  await expect(share).rejects.toThrow(
    "The walk of .static-specimen left the part at step 10, the share's first: the share read no stop.",
  )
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
