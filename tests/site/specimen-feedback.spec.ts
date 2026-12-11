import { expect, test } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { feedbackProblemsOf, openSpecimen } from './specimen-feedback.ts'

/**
 * A specimen's controls answer a reader the way the site's own do (`DESIGN.md`, "Specimens: feedback, motion and
 * states"): with a mouse every operable control shows a hover, a press unlike its hover and unlike rest, and eases
 * between them for a reader who welcomes motion. This file moves a mouse over every control of every specimen page,
 * takes a picture of the control at rest, hovered and pressed, and reads the transitions it computes; it pictures each
 * held press too, at rest and with the held hover in its place, so that a held press drawn on rest's look fails (#769).
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page: its load, its controls and their pictures. */
const MS_PER_PAGE = 60_000

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `every operable control of a specimen shows a hover, a press unlike it and an ease, with a mouse (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      await page.setViewportSize({ width: 1280, height: 800 })
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        found.push(
          ...(await feedbackProblemsOf(page)).map(
            (problem) => `${address}, ${problem}`,
          ),
        )
      }

      // Assert
      expect(SPECIMEN_PAGES).toEqual(
        expect.arrayContaining([
          '/specimens/button--states',
          '/specimens/drawer--overlay',
          '/specimens/modal--confirm',
        ]),
      )
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

test(
  'the feedback walk reports a control with no hover, a press that looks like its hover and a hover that snaps, and passes one that answers in all three and one that a clipping box cuts away',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`
    <style>
      body { margin: 24px; font: 16px sans-serif; background: #111; color: #eee; }
      button { margin: 8px; padding: 12px 20px; border: 1px solid #555; background: #222; color: #eee; }
      @media (prefers-reduced-motion: no-preference) {
        #answers, #nopress { transition: background-color 150ms, filter 150ms; }
      }
      @media (hover: hover) {
        #answers:hover, #nopress:hover, #snaps:hover { background: #444; }
      }
      #answers:active { filter: brightness(0.7); }
    </style>
    <button id="answers">Answers</button>
    <button id="mute">Mute</button>
    <button id="nopress">No press</button>
    <button id="snaps">Snaps</button>
    <button class="is-focus" inert id="held">Held on</button>
    <div style="height: 20px; overflow: clip; margin: 8px"><button id="clipped" style="margin-top: 80px">Clipped away</button></div>
  `)

    // Act
    const problems = await feedbackProblemsOf(page)

    // Assert
    expect(problems).toEqual([
      'button#mute "Mute": it shows no hover',
      'button#mute "Mute": its press looks like its hover or like rest',
      'button#nopress "No press": its press looks like its hover or like rest',
      'button#snaps "Snaps": its press looks like its hover or like rest',
      'button#snaps "Snaps": its hover snaps, with no transition for a reader who welcomes motion',
    ])
  },
)

test(
  'the feedback walk reads a Base UI radio and a check box that a label draws with a hidden input, and reports the lit one that shows no hover',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`
    <style>
      body { margin: 24px; font: 16px sans-serif; background: #111; color: #eee; }
      [role="radio"], label.tile { display: inline-block; margin: 8px; padding: 12px 20px; border: 1px solid #555; background: #222; color: #eee; }
      input.vh { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
      [role="radio"][aria-checked="true"], label.tile:has(input:checked) { background: #335; }
      @media (prefers-reduced-motion: no-preference) {
        [role="radio"], label.tile { transition: background-color 150ms, filter 150ms; }
      }
      @media (hover: hover) {
        [role="radio"]:not([aria-checked="true"]):hover, label.tile:not(:has(input:checked)):hover, #lit-answers:hover, label.tile.answers:hover { background: #446; }
      }
      [role="radio"]:active, label.tile:active { filter: brightness(0.7); }
    </style>
    <span role="radio" aria-checked="false" id="radio-off">Radio off</span>
    <span role="radio" aria-checked="true" id="radio-lit">Radio lit</span>
    <span role="radio" aria-checked="true" id="lit-answers">Radio lit that answers</span>
    <label class="tile"><input class="vh" type="radio" name="tile-off" id="tile-off">Tile off</label>
    <label class="tile"><input class="vh" type="radio" name="tile-lit" id="tile-lit" checked>Tile lit</label>
    <label class="tile answers"><input class="vh" type="radio" name="tile-lit-answers" id="tile-lit-answers" checked>Tile lit that answers</label>
  `)

    // Act
    const problems = await feedbackProblemsOf(page)

    // Assert
    expect(problems).toEqual([
      'span#radio-lit "Radio lit": it shows no hover',
      'input#tile-lit.vh "": it shows no hover',
    ])
  },
)

test(
  'the feedback walk judges interactive grid headers and fails a sort header with no hover and a control whose press is lighter than its hover (#255, #307)',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`
    <style>
      body { margin: 24px; font: 16px sans-serif; background: #111; color: #eee; }
      [role="columnheader"], button { display: inline-block; margin: 8px; padding: 12px 20px; border: 1px solid #555; background: #222; color: #eee; }
      @media (prefers-reduced-motion: no-preference) {
        #sort-good, #lighter-press { transition: background-color 150ms, filter 150ms; }
      }
      @media (hover: hover) {
        #sort-good:hover, #lighter-press:hover { background: #444; }
      }
      #sort-good:active { filter: brightness(0.82); }
      #lighter-press:active { background: #666; }
    </style>
    <div role="columnheader" id="static-header">Static</div>
    <div role="columnheader" aria-sort="none" id="sort-good">Sort good</div>
    <div role="columnheader" aria-sort="none" id="sort-mute">Sort mute</div>
    <button id="lighter-press">Lighter press</button>
  `)

    // Act
    const problems = await feedbackProblemsOf(page)

    // Assert
    expect(problems).toEqual([
      'div#sort-mute "Sort mute": it shows no hover',
      'div#sort-mute "Sort mute": its press looks like its hover or like rest',
      'button#lighter-press "Lighter press": its press is lighter than its hover',
    ])
  },
)

test(
  'the feedback walk fails a live and a held press drawn on rest, which look like rest on a dark control with no fill, and passes both drawn on the hover (#769)',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`
    <style>
      body { margin: 24px; font: 16px sans-serif; background: #0a0a0a; color: #eee; }
      button { margin: 8px; padding: 12px 20px; border: 1px solid #333; border-radius: 8px; background: transparent; color: #eee; }
      @media (prefers-reduced-motion: no-preference) {
        button { transition: background-color 150ms, filter 150ms; }
      }
      .on-hover.is-hover, .on-hover.is-pressed, .on-rest.is-hover { background: #3a3a3a; }
      @media (hover: hover) {
        #live-on-hover:hover, #live-on-rest:hover:not(:active) { background: #3a3a3a; }
      }
      button:active, .is-pressed { filter: brightness(0.82); }
    </style>
    <button id="live-on-hover">Pressed on the hover</button>
    <button id="live-on-rest">Pressed on rest</button>
    <div inert>
      <button class="on-hover is-pressed">Held on the hover</button>
      <button class="on-rest is-pressed">Held on rest</button>
    </div>
  `)

    // Act
    const problems = await feedbackProblemsOf(page)

    // Assert
    expect(problems).toEqual([
      expect.stringMatching(
        /^button\.on-rest\.is-pressed "Held on rest": its held press looks like rest, \d+\.\d from it where its held hover stands \d+\.\d$/u,
      ),
      expect.stringMatching(
        /^button#live-on-rest "Pressed on rest": its press looks like rest, \d+\.\d from it where its hover stands \d+\.\d$/u,
      ),
    ])
  },
)
