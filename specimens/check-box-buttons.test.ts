import { afterAll, expect, test } from 'vitest'

import {
  checkBoxButtons,
  checkBoxButtonsIn,
} from '../lib/check-box-buttons-scan.ts'
import { startScanThread } from '../lib/findings-without-coverage.ts'
import { staticSpecimens } from '../tests/guards/styles/style-sheets.ts'

/**
 * The worker thread of the scan, where V8's coverage does not run: started with the file, so that it loads happy-dom
 * while the file's first test reads the specimens, and ended after the file's tests.
 */
const SCAN_THREAD = startScanThread(
  new URL('../lib/check-box-buttons-scan.ts', import.meta.url),
)

afterAll(async () => {
  await SCAN_THREAD.end()
})

test('no static specimen draws a button of the classes of #1039 over a hidden check box: every cross, Dismiss, Follow, Like, Save, Copy and line mark answers Enter as a button does', async () => {
  // Arrange
  const specimens = staticSpecimens()

  // Act
  const withHiddenCheckBoxes = specimens.filter(
    ({ markup }) => markup.includes('checkbox') && markup.includes('vh'),
  )
  const found = await SCAN_THREAD.findings('checkBoxButtonsIn', [
    specimens.map(({ file, markup }) => ({ file, markup })),
  ])

  // Assert
  // A scan that met no hidden check box would pass on nothing
  expect(withHiddenCheckBoxes.length).toBeGreaterThan(40)
  expect(found).toEqual([])
})

test('the scan names a cross, a button and a line mark drawn over a hidden check box, by its own box or by the box its "for" names (#1039)', () => {
  // Arrange
  const markup = `
    <span class="tag"><label class="x"><input class="vh" type="checkbox"><span class="vh">Remove design</span></label></span>
    <input class="vh" type="checkbox" id="copied"><label class="btn" for="copied">Copy</label>
    <label class="add"><input class="vh" type="CHECKBOX"><span class="vh">Comment on line 14</span></label>
    <label class="act like"><input class="vh" type="checkbox">Like</label>`

  // Act
  const found = checkBoxButtons(markup, 'specimens/wrong/states.html')

  // Assert
  expect(found).toEqual([
    'specimens/wrong/states.html: <label class="x"> draws a button over a hidden check box: "Remove design"',
    'specimens/wrong/states.html: <label class="btn"> draws a button over a hidden check box: "Copy"',
    'specimens/wrong/states.html: <label class="add"> draws a button over a hidden check box: "Comment on line 14"',
    'specimens/wrong/states.html: <label class="act like"> draws a button over a hidden check box: "Like"',
  ])
})

test('the scan passes a button with a popover, a toggle in a row the host walks, a picture, a shown check box, a radio and a label drawn as an option (#1039)', () => {
  // Arrange
  const markup = `
    <button type="button" class="x" popovertarget="gone">Remove design</button><div id="gone" popover="manual"></div>
    <div class="row" data-roving><label class="pill act"><input class="vh" type="checkbox">Herbs</label></div>
    <div inert class="ts is-hover"><label class="x"><input class="vh" type="checkbox">Dismiss</label></div>
    <input inert class="vh" type="checkbox" id="held"><label class="btn" for="held">Held copy</label>
    <label class="btn"><input type="checkbox">Shown box</label>
    <label class="btn"><input class="vh" type="radio" name="size">Small</label>
    <label class="opt"><input class="vh" type="checkbox">Dim the page</label>
    <label class="btn" for="no-such-box">Names nothing</label>`

  // Act
  const found = checkBoxButtons(markup, 'specimens/right/states.html')

  // Assert
  expect(found).toEqual([])
})

test("the scan in its worker thread names the labels of each specimen handed to it, as the scan in the test's own thread does (#1039)", async () => {
  // Arrange
  const specimens = [
    {
      file: 'one.html',
      markup:
        '<label class="xb"><input class="vh" type="checkbox">Remove a token</label>',
    },
    { file: 'two.html', markup: '<p>No check box here.</p>' },
    {
      file: 'three.html',
      markup:
        '<label class="btn again"><input class="vh" type="checkbox">Show it again</label>',
    },
  ]

  // Act
  const found = await SCAN_THREAD.findings('checkBoxButtonsIn', [specimens])
  const foundInTheTestsThread = checkBoxButtonsIn(specimens)

  // Assert
  expect(found).toEqual([
    'one.html: <label class="xb"> draws a button over a hidden check box: "Remove a token"',
    'three.html: <label class="btn again"> draws a button over a hidden check box: "Show it again"',
  ])
  expect(foundInTheTestsThread).toEqual(found)
})
