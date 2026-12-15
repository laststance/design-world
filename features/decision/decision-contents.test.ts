// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installDecisionContents,
  isPushedUp,
  partOnScreen,
  scrollLeftToCentreMark,
} from './decision-contents.ts'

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

// protects=#881: on Linux WebKit sent the end of the scroll from before the press 300px short of Read while the press's
// own scroll went on, and the mark ran through the parts between
test('a scroll that ends short of the pressed part leaves the mark on the link pressed, and the reader’s own wheel gives it back to the part on screen', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-500, 60, 700])
  window.scrollTo(0, 572)
  window.dispatchEvent(new Event('scrollend'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const afterTheEnd = markedOf(links)
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 40 }))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([afterTheEnd, markedOf(links)]).toEqual([['third'], ['second']])
})

test('the end of a scroll from before the press, which comes after it, leaves the mark on the link pressed', async () => {
  // Arrange
  const { links } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  window.dispatchEvent(new Event('scrollend'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(markedOf(links)).toEqual(['third'])
})

// protects=#881: WebKit sent the end of the keyboard's scroll from before the press while the press's own scroll still
// ran, and the mark ran through Side by side and What does not differ on its way to Read
test('the end of another scroll, sent while the pressed link’s own scroll still moves the page, leaves the mark on the link pressed', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-200, 330, 930])
  window.scrollTo(0, 272)
  window.dispatchEvent(new Event('scrollend'))
  moveTo([-500, 30, 630])
  window.scrollTo(0, 572)
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(markedOf(links)).toEqual(['third'])
})

// protects=#881: in the task of the end of a scroll WebKit drew Read's section 27px low, still where its arrival starts,
// and the mark went to What does not differ for a frame before it came back to Read
test('at the end of the pressed link’s scroll the mark stays on it, though its heading is drawn below its line until the next frame', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-1200, -660, 99])
  window.scrollTo(0, 1128)
  window.dispatchEvent(new Event('scrollend'))
  const atTheEnd = markedOf(links)
  moveTo([-1200, -660, 72])
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([atTheEnd, markedOf(links)]).toEqual([['third'], ['third']])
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

test('at the end of the page a pressed part that could not come up to its line keeps the mark when the scroll ends', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  links[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  moveTo([-900, 300, 900])
  window.scrollTo(0, 5000 - window.innerHeight)
  window.dispatchEvent(new Event('scrollend'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(markedOf(links)).toEqual(['second'])
})

test('puts the row of the contents where its marked link stands in its middle, and at its start for a link near the start (#844)', () => {
  // Arrange
  const row = { left: 17, scrollLeft: 0, clientWidth: 356, scrollWidth: 900 }

  // Act
  const forALinkFurtherOn = scrollLeftToCentreMark(row, {
    left: 500,
    width: 100,
  })
  const forTheFirstLink = scrollLeftToCentreMark(row, { left: 30, width: 100 })

  // Assert
  // The link's middle stands 533px into the row; less half the row's 356px, 355px
  expect([forALinkFurtherOn, forTheFirstLink]).toEqual([355, 0])
})

test('stops the row of the contents at its end for the last link, and counts how far the row has scrolled already (#844)', () => {
  // Arrange
  const scrolledRow = {
    left: 17,
    scrollLeft: 200,
    clientWidth: 356,
    scrollWidth: 900,
  }

  // Act
  const forTheLastLink = scrollLeftToCentreMark(scrolledRow, {
    left: 300,
    width: 100,
  })

  // Assert
  // The link's middle stands 533px into the row, which can scroll 544px at most: 355px
  expect(forTheLastLink).toBe(355)
})

test('marks the part on screen in the column and in the row stuck under the top bar alike, and scrolls the row to its marked link as the mark moves (#844)', async () => {
  // Arrange
  const { links, moveTo } = contentsOfThreeParts([72, 600, 1200])
  const row = document.createElement('nav')
  row.className = 'decision-contents-row'
  const track = document.createElement('ol')
  track.className = 'section-track'
  Object.defineProperty(track, 'clientWidth', { value: 356 })
  Object.defineProperty(track, 'scrollWidth', { value: 900 })
  Object.defineProperty(track, 'clientLeft', { value: 1 })
  track.getBoundingClientRect = () => new DOMRect(16, 64, 358, 58)
  const rowLinks = ['first', 'second', 'third'].map((id, index) => {
    const link = document.createElement('a')
    link.className = 'pill'
    link.href = `#${id}`
    link.textContent = id
    link.getBoundingClientRect = () =>
      new DOMRect(23 + index * 240 - track.scrollLeft, 70, 200, 44)
    track.append(link)
    return link
  })
  row.append(track)
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })
  const stop = installDecisionContents(window)
  onTestFinished(stop)

  // Act
  moveTo([-500, 60, 700])
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  // The second link of the row stands 246px to 446px in: its middle, 346px, less half the row's 356px is 168px
  expect([markedOf(links), markedOf(rowLinks), track.scrollLeft]).toEqual([
    ['second'],
    ['second'],
    168,
  ])
})

test('brings the row of the contents back to its marked link when the window changes size, though the mark stays (#844, the review of the pull request: a window narrowed past 64rem showed the row at its start)', async () => {
  // Arrange
  const { links } = contentsOfThreeParts([-500, 60, 700])
  const row = document.createElement('nav')
  row.className = 'decision-contents-row'
  const track = document.createElement('ol')
  track.className = 'section-track'
  Object.defineProperty(track, 'clientWidth', { value: 356 })
  Object.defineProperty(track, 'scrollWidth', { value: 900 })
  Object.defineProperty(track, 'clientLeft', { value: 1 })
  track.getBoundingClientRect = () => new DOMRect(16, 64, 358, 58)
  // Three links in the row, each 240px further on, each moving with the row's scroll
  for (const [index, id] of ['first', 'second', 'third'].entries()) {
    const link = document.createElement('a')
    link.className = 'pill'
    link.href = `#${id}`
    link.textContent = id
    link.getBoundingClientRect = () =>
      new DOMRect(23 + index * 240 - track.scrollLeft, 70, 200, 44)
    track.append(link)
  }
  row.append(track)
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })
  const stop = installDecisionContents(window)
  onTestFinished(stop)
  // The row stands at its start, as one that was not drawn before the window narrowed
  track.scrollLeft = 0

  // Act
  window.dispatchEvent(new Event('resize'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([markedOf(links), track.scrollLeft]).toEqual([['second'], 168])
})

// protects=the band of the contents is gone, never half behind the top bar, once the end of the reading part pushes it
// up (#883: 10..84px under a bar of 0..64px at the end of the page on a phone); fails_when=a band a pixel's fraction off
// its place, or one still in the page's flow below it, counts as pushed, or one pushed up does not; no_claim=where the
// band stands, which the browser lays out
test('the band counts as pushed up only while it stands higher than its place under the top bar, by more than a fraction of a pixel', () => {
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

/**
 * Builds the band of the contents, stuck 64px from the top of the window as `decision-page.css` sticks it, at a top
 * the test sets, and removes it when the test ends.
 *
 * @returns The band and a function that moves it.
 */
function bandUnderTheTopBar(): {
  readonly band: HTMLElement
  readonly moveTo: (top: number) => void
} {
  const band = document.createElement('nav')
  band.className = 'decision-contents-row'
  band.style.top = '64px'
  let top = 64
  // happy-dom lays nothing out: the band stands where the test puts it, and its one box is that rectangle
  band.getBoundingClientRect = () => new DOMRect(0, top, 390, 74)
  band.getClientRects = () => {
    const boxes = [new DOMRect(0, top, 390, 74)]
    return Object.assign(boxes, {
      item: (index: number) => boxes[index] ?? null,
    })
  }
  document.body.append(band)
  onTestFinished(() => {
    band.remove()
  })
  return {
    band,
    moveTo: (next): void => {
      top = next
    },
  }
}

// protects=a reader at the end of a decision page on a phone sees the band whole under the top bar or not at all, and
// its pills never lie half behind the bar's glass (#883); fails_when=the band keeps no mark while the end of the reading
// part pushes it up, or keeps the mark once it stands in its place again; no_claim=how the mark is drawn, which
// scrollspy-row-at-the-end.spec.ts reads in three engines
test('marks the band gone in the frame after a scroll pushes it up behind the top bar, and takes the mark away once it stands in its place again', async () => {
  // Arrange
  contentsOfThreeParts([72, 600, 1200])
  const { band, moveTo } = bandUnderTheTopBar()
  const stop = installDecisionContents(window)
  onTestFinished(stop)
  const inItsPlace = band.hasAttribute('data-gone')

  // Act
  moveTo(10)
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const pushedUp = band.hasAttribute('data-gone')
  moveTo(64)
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([inItsPlace, pushedUp, band.hasAttribute('data-gone')]).toEqual([
    false,
    true,
    false,
  ])
})

// protects=a reader at the end of a decision page at 1280px sees the column "On this page" whole under the top bar or
// not at all, and its title and first links never lie behind the bar's glass (#981: the column at -93px under a bar of
// 0..64px); fails_when=the column keeps no mark while the end of the reading part pushes it up, or keeps the mark once
// it stands in its place again; no_claim=how the mark is drawn, which contents-column-at-the-end.spec.ts reads in three
// engines
test('marks the column gone in the frame after a scroll pushes it up from its place 24px under the top bar, and takes the mark away once it stands there again', async () => {
  // Arrange
  const { links } = contentsOfThreeParts([72, 600, 1200])
  const column = links[0]?.parentElement ?? document.createElement('nav')
  column.style.top = '88px'
  let columnTop = 88
  // happy-dom lays nothing out: the column stands where the test puts it, and its one box is that rectangle
  column.getBoundingClientRect = () => new DOMRect(80, columnTop, 200, 268)
  column.getClientRects = () => {
    const boxes = [new DOMRect(80, columnTop, 200, 268)]
    return Object.assign(boxes, {
      item: (index: number) => boxes[index] ?? null,
    })
  }
  const stop = installDecisionContents(window)
  onTestFinished(stop)
  const inItsPlace = column.hasAttribute('data-gone')

  // Act
  columnTop = -93
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const pushedUp = column.hasAttribute('data-gone')
  columnTop = 88
  window.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([inItsPlace, pushedUp, column.hasAttribute('data-gone')]).toEqual([
    false,
    true,
    false,
  ])
})
