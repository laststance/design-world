// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { closeStatesOnReset } from './reset-states.ts'

/**
 * Puts a static specimen's markup in a block on the page, as the static specimen's component does, connects the rule to
 * the block, and gives each popover of the markup a `hidePopover` that the test can count: happy-dom has no popovers.
 *
 * @param markup - The specimen's markup.
 * @returns The block, and the count of closes of each popover by its id.
 */
function specimenOf(markup: string): {
  readonly block: HTMLDivElement
  readonly closes: (id: string) => number
} {
  const block = document.createElement('div')
  block.className = 'static-specimen'
  block.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  document.body.append(block)
  const counts = new Map<string, ReturnType<typeof vi.fn>>()
  // Every popover of the markup counts its closes
  for (const popover of block.querySelectorAll<HTMLElement>('[popover]')) {
    const hide = vi.fn()
    counts.set(popover.id, hide)
    Object.defineProperty(popover, 'hidePopover', { value: hide })
  }
  onTestFinished(closeStatesOnReset(block))
  onTestFinished(() => {
    document.body.replaceChildren()
  })
  return {
    block,
    closes: (id) => counts.get(id)?.mock.calls.length ?? 0,
  }
}

/**
 * Finds a form of the page by its selector.
 *
 * @param selector - The form's selector.
 * @returns The form.
 * @throws When the page holds no such form.
 */
function formOf(selector: string): HTMLFormElement {
  const form = document.querySelector(selector)
  // Every form a test names is in its markup
  if (!(form instanceof HTMLFormElement)) {
    throw new Error(`No form ${selector} on the page`)
  }
  return form
}

test('Restore under three removable tags closes the state of every tag its crosses took away (#1039)', () => {
  // Arrange
  const { closes } = specimenOf(`
    <form class="tags">
      <span class="tag"><button type="button" popovertarget="gone-1">Remove design</button><span id="gone-1" popover="manual"></span></span>
      <span class="tag"><button type="button" popovertarget="gone-2">Remove urgent</button><span id="gone-2" popover="manual"></span></span>
      <span class="tag"><button type="button" popovertarget="gone-3">Remove billing</button><span id="gone-3" popover="manual"></span></span>
      <button type="reset">Restore tags</button>
    </form>`)

  // Act
  formOf('form.tags').reset()

  // Assert
  expect([closes('gone-1'), closes('gone-2'), closes('gone-3')]).toEqual([
    1, 1, 1,
  ])
})

test('a reset leaves the states of another form and a popover that opens a popup alone: Restore tags brings back no dismissed toast and closes no menu (#1039)', () => {
  // Arrange
  const { closes } = specimenOf(`
    <form class="tags">
      <button type="button" popovertarget="tag-gone">Remove design</button><span id="tag-gone" popover="manual"></span>
      <div id="menu" popover="auto">A menu</div>
      <button type="reset">Restore tags</button>
    </form>
    <form class="toast">
      <button type="button" popovertarget="toast-gone">Dismiss</button><span id="toast-gone" popover="manual"></span>
      <button type="reset">Show again</button>
    </form>`)

  // Act
  formOf('form.tags').reset()

  // Assert
  expect([closes('tag-gone'), closes('toast-gone'), closes('menu')]).toEqual([
    1, 0, 0,
  ])
})

test('a reset of a form outside the specimen closes nothing, and a disconnected rule closes nothing (#1039)', () => {
  // Arrange
  const { closes } = specimenOf(`
    <form class="tags">
      <button type="button" popovertarget="tag-gone">Remove design</button><span id="tag-gone" popover="manual"></span>
    </form>`)
  const outside = document.createElement('form')
  document.body.append(outside)
  const otherBlock = document.createElement('div')
  otherBlock.replaceChildren(
    ...new DOMParser().parseFromString(
      '<form class="other"><span id="other-gone" popover="manual"></span></form>',
      'text/html',
    ).body.childNodes,
  )
  document.body.append(otherBlock)
  const otherHide = vi.fn()
  Object.defineProperty(
    otherBlock.querySelector('#other-gone'),
    'hidePopover',
    { value: otherHide },
  )
  closeStatesOnReset(otherBlock)()

  // Act
  outside.reset()
  formOf('form.other').reset()
  document
    .querySelector('.static-specimen')
    ?.dispatchEvent(new Event('reset', { bubbles: true }))

  // Assert
  expect([closes('tag-gone'), otherHide.mock.calls.length]).toEqual([0, 0])
})
