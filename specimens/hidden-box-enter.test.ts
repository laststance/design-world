// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { pressHiddenBoxesOnEnter } from './hidden-box-enter.ts'

/**
 * Puts a static specimen's markup in a block on the page, as the static specimen's component does, and connects the
 * rule to the block.
 *
 * @param markup - The specimen's markup.
 * @returns The block.
 */
function specimenOf(markup: string): HTMLDivElement {
  const block = document.createElement('div')
  block.className = 'static-specimen'
  block.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  document.body.append(block)
  onTestFinished(pressHiddenBoxesOnEnter(block))
  onTestFinished(() => {
    document.body.replaceChildren()
  })
  return block
}

/**
 * Finds a box of the page by its id.
 *
 * @param id - The box's id.
 * @returns The box.
 * @throws When the page holds no such box.
 */
function boxOf(id: string): HTMLInputElement {
  const box = document.getElementById(id)
  // Every box a test names is in its markup
  if (!(box instanceof HTMLInputElement)) {
    throw new Error(`No box #${id} on the page`)
  }
  return box
}

/**
 * Presses a key on an element as a keyboard does, and tells whether the page's rule took the key's own work away.
 *
 * @param target - The element that has the focus.
 * @param init - The key and its modifiers.
 * @returns Whether the key's default was prevented.
 */
function pressKey(target: Element, init: KeyboardEventInit): boolean {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

test("Enter ticks a toolbar's Bold drawn over a hidden check box, and a second Enter unticks it, each with the key's own work stopped (#1063)", () => {
  // Arrange
  specimenOf(
    '<div role="toolbar"><label class="tbi"><input class="vh" type="checkbox" id="bold"><span>Bold</span></label></div>',
  )
  const bold = boxOf('bold')

  // Act
  const firstStopped = pressKey(bold, { key: 'Enter' })
  const afterFirst = bold.checked
  const secondStopped = pressKey(bold, { key: 'Enter' })

  // Assert
  expect([afterFirst, bold.checked]).toEqual([true, false])
  expect([firstStopped, secondStopped]).toEqual([true, true])
})

test('Enter chooses a pick drawn over a hidden radio, and the form that holds it is not sent (#1063)', () => {
  // Arrange
  specimenOf(`
    <form method="dialog">
      <label class="pick"><input class="vh" type="radio" name="size" id="small" checked>Small</label>
      <label class="pick"><input class="vh" type="radio" name="size" id="large">Large</label>
    </form>`)
  const large = boxOf('large')

  // Act
  const stopped = pressKey(large, { key: 'Enter' })

  // Assert
  expect([boxOf('small').checked, large.checked, stopped]).toEqual([
    false,
    true,
    true,
  ])
})

test('the host leaves alone a shown check box, a box in a roving row, a held Enter, Enter with a modifier and any other key (#1063)', () => {
  // Arrange
  specimenOf(`
    <label><input type="checkbox" id="shown">Shown box</label>
    <div data-roving><label class="pill act"><input class="vh" type="checkbox" id="roving">Herbs</label></div>
    <label class="tbi"><input class="vh" type="checkbox" id="held">Italic</label>
    <label class="tbi"><input class="vh" type="checkbox" id="space">Underline</label>`)

  // Act
  const stopped = [
    pressKey(boxOf('shown'), { key: 'Enter' }),
    pressKey(boxOf('roving'), { key: 'Enter' }),
    pressKey(boxOf('held'), { key: 'Enter', repeat: true }),
    pressKey(boxOf('held'), { key: 'Enter', ctrlKey: true }),
    pressKey(boxOf('held'), { key: 'Enter', metaKey: true }),
    pressKey(boxOf('held'), { key: 'Enter', altKey: true }),
    pressKey(boxOf('held'), { key: 'Enter', shiftKey: true }),
    pressKey(boxOf('space'), { key: ' ' }),
  ]

  // Assert
  expect(stopped).toEqual([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
  expect(
    ['shown', 'roving', 'held', 'space'].map((id) => boxOf(id).checked),
  ).toEqual([false, false, false, false])
})

test('a disconnected rule presses nothing, and Enter on a text field of the block is left to the form (#1063, #1064)', () => {
  // Arrange
  const block = specimenOf(
    '<form method="dialog"><input type="search" id="query"><label class="tbi"><input class="vh" type="checkbox" id="bold">Bold</label></form>',
  )
  const otherBlock = document.createElement('div')
  otherBlock.replaceChildren(
    ...new DOMParser().parseFromString(
      '<label class="tbi"><input class="vh" type="checkbox" id="other">Bold</label>',
      'text/html',
    ).body.childNodes,
  )
  document.body.append(otherBlock)
  pressHiddenBoxesOnEnter(otherBlock)()

  // Act
  const fieldStopped = pressKey(boxOf('query'), { key: 'Enter' })
  const otherStopped = pressKey(boxOf('other'), { key: 'Enter' })

  // Assert
  expect([fieldStopped, otherStopped]).toEqual([false, false])
  expect(boxOf('other').checked).toBe(false)
  expect(block.contains(boxOf('bold'))).toBe(true)
})
