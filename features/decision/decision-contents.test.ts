// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { installDecisionContents, partOnScreen } from './decision-contents.ts'

test('marks the last part whose heading has come up to the line its link puts it on', () => {
  // Arrange
  const headings = [
    { top: -400, landing: 72 },
    { top: 72.6, landing: 72 },
    { top: 600, landing: 168 },
  ]

  // Act
  const part = partOnScreen(headings, false)

  // Assert
  expect(part).toBe(1)
})

test('marks Read once its heading reaches its own lower line, 168px, and not before', () => {
  // Arrange
  const readAtItsLine = [
    { top: -400, landing: 72 },
    { top: 168, landing: 168 },
  ]
  const readBelowItsLine = [
    { top: -400, landing: 72 },
    { top: 180, landing: 168 },
  ]

  // Act
  const atItsLine = partOnScreen(readAtItsLine, false)
  const belowItsLine = partOnScreen(readBelowItsLine, false)

  // Assert
  expect([atItsLine, belowItsLine]).toEqual([1, 0])
})

test('marks the first part before any heading has come up, the last at the end of the page, and none on a page with no part', () => {
  // Arrange
  const notYetComeUp = [
    { top: 300, landing: 72 },
    { top: 900, landing: 72 },
  ]
  const shortLastPart = [
    { top: -400, landing: 72 },
    { top: 500, landing: 168 },
  ]

  // Act
  const atTheTop = partOnScreen(notYetComeUp, false)
  const atTheEnd = partOnScreen(shortLastPart, true)
  const noPart = partOnScreen([], false)

  // Assert
  expect([atTheTop, atTheEnd, noPart]).toEqual([0, 1, -1])
})

/**
 * Builds a decision page's contents of three links and the three headings they lead to, each heading at a top the test
 * sets, and removes them when the test ends.
 *
 * @param tops - Where each heading stands, from the top of the window.
 * @returns The three links and a function that moves the headings.
 */
function contentsOfThreeParts(tops: number[]): {
  readonly links: HTMLAnchorElement[]
  readonly moveTo: (next: number[]) => void
} {
  const contents = document.createElement('nav')
  contents.className = 'decision-contents'
  const article = document.createElement('div')
  const places = [...tops]
  const links = ['first', 'second', 'third'].map((id, index) => {
    const link = document.createElement('a')
    link.href = `#${id}`
    link.textContent = id
    contents.append(link)
    const heading = document.createElement('h2')
    heading.id = id
    // happy-dom lays nothing out: the heading stands where the test puts it, and its one box is that rectangle
    heading.getBoundingClientRect = () =>
      new DOMRect(0, places[index] ?? 0, 600, 40)
    article.append(heading)
    return link
  })
  document.documentElement.style.scrollPaddingTop = '72px'
  // A page far longer than its window, so that it is never at its end
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 5000,
  })
  document.body.append(contents, article)
  onTestFinished(() => {
    contents.remove()
    article.remove()
    Reflect.deleteProperty(document.documentElement, 'scrollHeight')
    window.scrollTo(0, 0)
  })
  return {
    links,
    moveTo: (next): void => {
      places.splice(0, places.length, ...next)
    },
  }
}

/**
 * Lists the words of the links that carry the mark of the part on screen.
 *
 * @param links - The contents' links.
 * @returns The words of each marked link.
 */
function markedOf(links: readonly HTMLAnchorElement[]): string[] {
  return links
    .filter((link) => link.getAttribute('aria-current') === 'location')
    .map((link) => link.textContent)
}

test('marks one link as it arrives, and the next one in the frame after a scroll brings its part up', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)
  const onArrival = markedOf(links)

  // Act
  moveTo([-500, 60, 700])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([onArrival, markedOf(links)]).toEqual([['first'], ['second']])
})

test('a press on a link marks it at once and holds the mark while the page passes the parts between, until its heading arrives at its line', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  const onThePress = markedOf(links)
  moveTo([-500, 40, 640])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const passingTheSecond = markedOf(links)
  moveTo([-1200, -660, 72])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const arrived = markedOf(links)
  moveTo([-500, 60, 700])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([onThePress, passingTheSecond, arrived, markedOf(links)]).toEqual([
    ['third'],
    ['third'],
    ['third'],
    ['second'],
  ])
})

test('a scroll that ends before the pressed part arrives gives the mark back to the part on screen', () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-500, 60, 700])
  window.scrollTo(0, 572)
  window.dispatchEvent(new Event('scrollend'))

  // Assert
  expect(markedOf(links)).toEqual(['second'])
})

test('the end of a scroll from before the press, which comes after it, leaves the mark on the link pressed', () => {
  // Arrange
  const { links } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  window.dispatchEvent(new Event('scrollend'))

  // Assert
  expect(markedOf(links)).toEqual(['third'])
})

test('marks a page the router brings in, and nothing more once the listeners are removed', () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)

  // Act
  moveTo([-500, 60, 700])
  document.dispatchEvent(new Event('astro:page-load'))
  const afterTheRouter = markedOf(links)
  stop()
  moveTo([-1200, -660, 72])
  window.dispatchEvent(new Event('scrollend'))

  // Assert
  expect([afterTheRouter, markedOf(links)]).toEqual([['second'], ['second']])
})

test('a press on a link to a part above holds the mark there while the page scrolls back up past the parts between', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([-1200, -660, 72])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-500, 40, 740])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const passingTheSecond = markedOf(links)
  moveTo([72, 612, 1272])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([passingTheSecond, markedOf(links)]).toEqual([['first'], ['first']])
})

test('the reader’s own wheel, finger or key while the page scrolls to a pressed part gives the mark back to the part on screen', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-500, 60, 700])
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(markedOf(links)).toEqual(['second'])
})

test('at the end of the page a pressed part that could not come up to its line keeps the mark when the scroll ends', () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-900, 300, 900])
  window.scrollTo(0, 5000 - window.innerHeight)
  window.dispatchEvent(new Event('scrollend'))

  // Assert
  expect(markedOf(links)).toEqual(['second'])
})
