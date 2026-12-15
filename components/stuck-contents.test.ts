// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installStuckContents,
  isPushedUp,
  showStuckContentsWholeOrNone,
} from './stuck-contents.ts'

/**
 * Builds a stuck box of the page's contents, stuck where its `top` says, at a top the test sets, and removes it when the
 * test ends. happy-dom lays nothing out: the box stands where the test puts it, and its one box is that rectangle, or
 * none while the test says it is not drawn.
 *
 * @param tag - The element, as the page's markup has it: Blume's aside, or the decision page's `nav`.
 * @param marks - The box's attribute or class that the page gives it.
 * @param stuckTop - The top the box sticks to, in px.
 * @returns The box, and functions that move it and that undraw it.
 */
function stuckBox(
  tag: 'aside' | 'nav',
  marks: { readonly attribute?: string; readonly className?: string },
  stuckTop: number,
): {
  readonly box: HTMLElement
  readonly moveTo: (top: number) => void
  readonly undraw: () => void
} {
  const box = document.createElement(tag)
  box.className = marks.className ?? ''
  // Blume marks its aside by an attribute of its own, the decision page its boxes by a class
  if (marks.attribute !== undefined) {
    box.setAttribute(marks.attribute, '')
  }
  box.style.top = `${String(stuckTop)}px`
  let top = stuckTop
  let isDrawn = true
  box.getBoundingClientRect = () => new DOMRect(0, top, 240, 400)
  box.getClientRects = () => {
    const boxes = isDrawn ? [new DOMRect(0, top, 240, 400)] : []
    return Object.assign(boxes, {
      item: (index: number) => boxes[index] ?? null,
    })
  }
  document.body.append(box)
  onTestFinished(() => {
    box.remove()
  })
  return {
    box,
    moveTo: (next): void => {
      top = next
    },
    undraw: (): void => {
      isDrawn = false
    },
  }
}

/**
 * Sends a scroll and waits for the frame in which the boxes are judged.
 */
async function scrollAndWaitAFrame(): Promise<void> {
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
}

// protects=a stuck list is gone, never half behind the top bar, once the end of its container pushes it up (#883: the
// band at 10..84px under a bar of 0..64px at the end of a decision page on a phone); fails_when=a box a pixel's fraction
// off its place, or one still in the page's flow below it, counts as pushed, or one pushed up does not; no_claim=where
// the box stands, which the browser lays out
test('a stuck box counts as pushed up only while it stands higher than its place under the top bar, by more than a fraction of a pixel', () => {
  // Arrange
  const stuckTop = 64

  // Act
  const pushedUp = isPushedUp(10, stuckTop)
  const aFractionOff = isPushedUp(63.4, stuckTop)
  const inItsPlace = isPushedUp(64, stuckTop)
  const stillInTheFlow = isPushedUp(900, stuckTop)

  // Assert
  expect([pushedUp, aFractionOff, inItsPlace, stillInTheFlow]).toEqual([
    true,
    false,
    false,
    false,
  ])
})

// protects=a reader at the end of About or For agents at 1280px sees Blume's column "On this page" whole under the top
// bar or not at all, and its title and first links never lie behind the bar's glass (#1011: the column at -191px under a
// bar of 0..64px at 1280x720); fails_when=the column keeps no mark while the end of the grid pushes it up, or keeps the
// mark once it stands in its place again; no_claim=how the mark is drawn, which contents-column-at-the-end.spec.ts reads
// in three engines
test('marks Blume’s column gone in the frame after a scroll pushes it up behind the top bar, and in its place again once it stands there', async () => {
  // Arrange
  const { box, moveTo } = stuckBox('aside', { attribute: 'data-blume-toc' }, 64)
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const whenInstalled = box.getAttribute('data-stuck-contents')

  // Act
  moveTo(-191)
  await scrollAndWaitAFrame()
  const pushedUp = box.getAttribute('data-stuck-contents')
  moveTo(64)
  await scrollAndWaitAFrame()

  // Assert
  expect([
    whenInstalled,
    pushedUp,
    box.getAttribute('data-stuck-contents'),
  ]).toEqual(['whole', 'gone', 'whole'])
})

// protects=a reader at the end of a decision page at 1280px sees its column "On this page" whole or not at all (#981: the
// column at -93px under a bar of 0..64px); fails_when=the column, whose place is 24px under the bar, keeps no mark while
// pushed up, or keeps it once it stands in its place again; no_claim=how the mark is drawn, which
// contents-column-at-the-end.spec.ts reads in three engines
test('marks the decision page’s column gone in the frame after a scroll pushes it up from its place 24px under the top bar, and in its place again once it stands there', async () => {
  // Arrange
  const { box, moveTo } = stuckBox(
    'nav',
    { className: 'decision-contents' },
    88,
  )
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const whenInstalled = box.getAttribute('data-stuck-contents')

  // Act
  moveTo(-93)
  await scrollAndWaitAFrame()
  const pushedUp = box.getAttribute('data-stuck-contents')
  moveTo(88)
  await scrollAndWaitAFrame()

  // Assert
  expect([
    whenInstalled,
    pushedUp,
    box.getAttribute('data-stuck-contents'),
  ]).toEqual(['whole', 'gone', 'whole'])
})

// protects=a reader at the end of a decision page on a phone sees the band of its row whole under the top bar or not at
// all, its pills never half behind the bar's glass (#883); fails_when=the band keeps no mark while the end of the reading
// part pushes it up, or keeps it once it stands in its place again; no_claim=how the mark is drawn, which
// scrollspy-row-at-the-end.spec.ts reads in three engines
test('marks the decision page’s band gone in the frame after a scroll pushes it up behind the top bar, and in its place again once it stands there', async () => {
  // Arrange
  const { box, moveTo } = stuckBox(
    'nav',
    { className: 'decision-contents-row' },
    64,
  )
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const whenInstalled = box.getAttribute('data-stuck-contents')

  // Act
  moveTo(10)
  await scrollAndWaitAFrame()
  const pushedUp = box.getAttribute('data-stuck-contents')
  moveTo(64)
  await scrollAndWaitAFrame()

  // Assert
  expect([
    whenInstalled,
    pushedUp,
    box.getAttribute('data-stuck-contents'),
  ]).toEqual(['whole', 'gone', 'whole'])
})

// protects=a column that a narrower window does not draw keeps the mark it had, so that it comes back as it was judged
// until the next frame judges it again; fails_when=an undrawn box, whose place reads as 0, is marked gone or in its place
// from that place; no_claim=what the page shows at that width, which Blume's layout decides
test('leaves a stuck box that is not drawn at the window’s width with the mark it had', () => {
  // Arrange
  const { box, moveTo, undraw } = stuckBox(
    'aside',
    { attribute: 'data-blume-toc' },
    64,
  )
  moveTo(-191)
  showStuckContentsWholeOrNone(window)
  undraw()
  moveTo(64)

  // Act
  showStuckContentsWholeOrNone(window)

  // Assert
  expect(box.getAttribute('data-stuck-contents')).toBe('gone')
})

// protects=a page the router brings in at its end (Back to a page left at its end) shows its column whole or gone from
// its first frame; fails_when=the new page's column stays unjudged until the reader scrolls, or the listeners still
// judge after they were removed; no_claim=the router's own swap of the page
test('judges the boxes of a page the router brings in, and nothing more once the listeners are removed', () => {
  // Arrange
  const stop = installStuckContents(window)
  const { box: broughtIn, moveTo } = stuckBox(
    'aside',
    { attribute: 'data-blume-toc' },
    64,
  )
  moveTo(-111)

  // Act
  document.dispatchEvent(new Event('astro:page-load'))
  const onArrival = broughtIn.getAttribute('data-stuck-contents')
  stop()
  moveTo(64)
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect([onArrival, broughtIn.getAttribute('data-stuck-contents')]).toEqual([
    'gone',
    'gone',
  ])
})
