// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { specimenReachOf } from './specimen-reach.ts'

/**
 * Puts a specimen's markup into the page's body, as the stage's frame holds it, with the stage's hold on the page's
 * root (`inert` on `<html>`, which entering lifts), and gives the root and any box the sizes a browser would: happy-dom
 * lays nothing out.
 *
 * @param markup - The specimen's markup.
 * @param sizes - The heights the root reports, and those of the element marked `data-box`.
 */
function pageWith(
  markup: string,
  sizes: {
    readonly root?: { readonly client: number; readonly scroll: number }
    readonly box?: { readonly client: number; readonly scroll: number }
  } = {},
): void {
  // The markup is the test's own, read as a browser reads a page's
  document.body.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  document.documentElement.setAttribute('inert', '')
  const sized = [
    { element: document.documentElement, height: sizes.root },
    { element: document.querySelector('[data-box]'), height: sizes.box },
  ]
  // Each element that a test gives a height reports it
  for (const { element, height } of sized) {
    // An element the markup lacks, or a height the test does not give, keeps happy-dom's
    if (element === null || height === undefined) {
      continue
    }
    Object.defineProperty(element, 'clientHeight', {
      configurable: true,
      value: height.client,
    })
    Object.defineProperty(element, 'scrollHeight', {
      configurable: true,
      value: height.scroll,
    })
  }
  onTestFinished(() => {
    document.body.replaceChildren()
    document.documentElement.removeAttribute('inert')
    Reflect.deleteProperty(document.documentElement, 'clientHeight')
    Reflect.deleteProperty(document.documentElement, 'scrollHeight')
  })
}

// protects=the stage offers "Operate the specimen" where a control takes the focus, whatever the stage's own hold on the
// page (#636); fails_when=a page with a control a reader reaches is read as having nothing to operate, or the hold on the
// root hides every control; no_claim=what a browser draws, which tests/site/stage.spec.ts reads
test('reads a page with a control a reader reaches as one to operate, while the stage still holds its root', () => {
  // Arrange
  pageWith('<main><p>Release notes</p><button>Close</button></main>')

  // Act
  const reach = specimenReachOf(document)

  // Assert
  expect(reach).toBe('operate')
})

// protects=a drawing of states whose controls are pictures is not offered to be operated (#636); fails_when=a control in
// an inert, aria-hidden or hidden part, or a disabled one, counts as one to operate; no_claim=the scroll, which the next
// tests read
test('reads a page whose only controls are pictures (inert, hidden from assistive technology, hidden) or disabled as one with nothing to operate', () => {
  // Arrange
  pageWith(
    '<div inert><button>Save</button></div><div aria-hidden="true"><a href="#a">Open</a></div><div hidden><input /></div><button disabled>Send</button><fieldset disabled><input /></fieldset>',
    { root: { client: 576, scroll: 576 } },
  )

  // Act
  const reach = specimenReachOf(document)

  // Assert
  expect(reach).toBe('nothing')
})

// protects=a drawing taller than its window can still be scrolled to its end on the stage (#636); fails_when=a page with
// nothing to focus whose root or a box of it scrolls is read as one with nothing to do; no_claim=whether it is drawn
// whole, which the stage's fade at its foot says
test('reads a page with nothing to focus as one to scroll when its root is taller than its window, or a box of it scrolls', () => {
  // Arrange
  const reads: string[] = []

  // Act
  pageWith('<p>Three widths</p>', { root: { client: 576, scroll: 1482 } })
  reads.push(specimenReachOf(document))
  document.body.innerHTML =
    '<div data-box style="overflow-y: auto"><p>Lines</p></div>'
  const box = document.querySelector('[data-box]')
  // The box the markup holds reports the sizes of a box that scrolls
  if (box !== null) {
    Object.defineProperty(box, 'clientHeight', { value: 100 })
    Object.defineProperty(box, 'scrollHeight', { value: 400 })
  }
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 576,
  })
  reads.push(specimenReachOf(document))

  // Assert
  expect(reads).toEqual(['scroll', 'scroll'])
})
