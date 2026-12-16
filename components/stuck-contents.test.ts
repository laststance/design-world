// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { cutOf, installStuckContents, roomOf } from './stuck-contents.ts'

/**
 * Puts the top bar on the page, its foot at 64px, and takes it off when the test ends. happy-dom lays nothing out: the
 * bar stands where the test says.
 */
function topBar(): void {
  const bar = document.createElement('header')
  bar.className = 'site-header'
  bar.getBoundingClientRect = () => new DOMRect(0, 0, 1280, 64)
  document.body.append(bar)
  onTestFinished(() => {
    bar.remove()
  })
}

/**
 * Gives an element the box the test says, and a box of its own while it is drawn.
 *
 * @param element - The element.
 * @param place - Its top, its height and its width.
 * @param isDrawn - Whether it has a box at all.
 */
function placeAt(
  element: Element,
  place: { readonly top: number; readonly height: number },
  isDrawn = (): boolean => true,
): void {
  element.getBoundingClientRect = () =>
    new DOMRect(0, place.top, 240, place.height)
  element.getClientRects = () => {
    const boxes = isDrawn()
      ? [new DOMRect(0, place.top, 240, place.height)]
      : []
    return Object.assign(boxes, {
      item: (index: number) => boxes[index] ?? null,
    })
  }
}

/**
 * Builds Blume's column "On this page" stuck under the bar, with three links 32px apart, at a top the test moves, and
 * removes it when the test ends.
 *
 * @returns The column, its links, and a function that moves the column and its links together.
 */
function blumesColumn(): {
  readonly column: HTMLElement
  readonly links: readonly HTMLAnchorElement[]
  readonly moveTo: (top: number) => void
} {
  const column = document.createElement('aside')
  column.setAttribute('data-blume-toc', '')
  column.style.position = 'sticky'
  column.style.top = '64px'
  const links = ['first', 'second', 'third'].map((name) => {
    const link = document.createElement('a')
    link.href = `#${name}`
    link.textContent = name
    column.append(link)
    return link
  })
  let top = 64
  placeAt(column, {
    get top() {
      return top
    },
    height: 120,
  })
  // Each link stands 24px under the column's top and 32px under the one before it
  for (const [index, link] of links.entries()) {
    placeAt(link, {
      get top() {
        return top + 24 + index * 32
      },
      height: 32,
    })
  }
  document.body.append(column)
  onTestFinished(() => {
    column.remove()
  })
  return {
    column,
    links,
    moveTo: (next): void => {
      top = next
    },
  }
}

/**
 * Sends a scroll of the page, which a browser fires at the document, and waits for the frame in which the boxes are
 * judged.
 */
async function scrollAndWaitAFrame(): Promise<void> {
  document.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))
}

// protects=a column in its place under the bar is drawn whole (#1011); fails_when=a column at the bar's foot, or below it
// still in the page's flow, is cut; no_claim=where the column stands, which the browser lays out
test('a column that stands at the bar’s foot or below it is not cut', () => {
  // Arrange
  const lines = [
    { top: 88, bottom: 120 },
    { top: 120, bottom: 152 },
  ]

  // Act
  const atTheFoot = cutOf({ top: 64, bottom: 531 }, lines, 64, null)
  const aFractionHigher = cutOf({ top: 63.4, bottom: 530.4 }, lines, 64, null)
  const inTheFlow = cutOf({ top: 900, bottom: 1367 }, lines, 64, null)

  // Assert
  expect([atTheFoot, aFractionHigher, inTheFlow]).toEqual([0, 0, 0])
})

// protects=at the end of About at 1280x720 the column's links that the grid's end pushed behind the bar are cut away at
// its foot, and "Scroll to top" and "Copy page" stay drawn (#1065); fails_when=the cut goes past the bar's foot into the
// lines below it, or stops short of it; no_claim=how the cut is drawn, which tests/site/stuck-boxes.spec.ts reads
test('a column pushed up behind the bar is cut at the bar’s foot, and the lines below it stay drawn', () => {
  // Arrange
  const column = { top: -191, bottom: 276 }
  const lines = [
    { top: -167, bottom: -147 },
    { top: -3, bottom: 29 },
    { top: 29, bottom: 61 },
    { top: 154, bottom: 186 },
    { top: 196, bottom: 228 },
  ]

  // Act
  const cut = cutOf(column, lines, 64, null)

  // Assert
  expect(cut).toBe(255)
})

// protects=no link of a stuck column is drawn in part at the bar's foot, its words cut by the bar's edge (#1067's cut
// pills); fails_when=the cut stops at the bar's foot inside a line it crosses; no_claim=the lines' own places
test('a line that the bar’s foot crosses is cut whole, down to its foot', () => {
  // Arrange
  const column = { top: 0, bottom: 300 }
  const lines = [
    { top: 40, bottom: 72 },
    { top: 72, bottom: 104 },
  ]

  // Act
  const cut = cutOf(column, lines, 64, null)

  // Assert
  expect(cut).toBe(72)
})

// protects=a line that stands a fraction of a pixel above the bar's foot is drawn, as the reveal of a focused line takes
// it for one in view (the review of the pull request: a focused link at 63.5px was cut whole and never brought into
// view); fails_when=the cut and the reveal read the bar's foot by two thresholds; no_claim=the browser's rounding
test('a line a fraction of a pixel above the bar’s foot is not cut away', () => {
  // Arrange
  const column = { top: -200, bottom: 300 }
  const lines = [{ top: 63.5, bottom: 103.5 }]

  // Act
  const cut = cutOf(column, lines, 64, null)

  // Assert
  expect(cut).toBe(264)
})

// protects=a box whose every line is cut leaves no strip of its ground under the bar (a section track's capsule left 7px
// of its foot in the first sketch); fails_when=such a box keeps a part below the bar's foot; no_claim=a row that holds,
// which is never cut
test('a box with no line left under the cut is cut whole', () => {
  // Arrange
  const track = { top: 40, bottom: 94 }
  const pills = [
    { top: 47, bottom: 87 },
    { top: 47, bottom: 87 },
  ]

  // Act
  const cut = cutOf(track, pills, 64, null)

  // Assert
  expect(cut).toBe(54)
})

// protects=a link that takes the focus under the bar's foot shows its whole focus ring (DESIGN.md, the focus mark: 2px
// and 2px off); fails_when=the cut at the foot of the line before it cuts the top of the ring; no_claim=the ring's look
test('the focused line keeps its ring: the cut stops short of it', () => {
  // Arrange
  const column = { top: 24, bottom: 400 }
  const lines = [
    { top: 40, bottom: 72 },
    { top: 72, bottom: 104 },
  ]
  const focused = { top: 72, bottom: 104, ring: 4 }

  // Act
  const cut = cutOf(column, lines, 64, focused)

  // Assert
  expect(cut).toBe(44)
})

// protects=at an exhibition's end at 1280x720 the section track lacks 24px at its container's end, where it stood at
// 40..94px under a bar of 0..64px (#1067); fails_when=the room leaves the row above the bar's foot, or holds it lower;
// no_claim=how the browser holds it, which tests/site/stuck-boxes.spec.ts reads
test('a row whose container ends too high at the page’s end lacks the room that holds it at the bar’s foot', () => {
  // Arrange
  const row = {
    barFoot: 64,
    rowHeight: 54,
    rowMarginBottom: 0,
    containerContentBottom: 394,
    currentRoom: 0,
    scrollToEnd: 300,
  }

  // Act
  const room = roomOf(row)

  // Assert
  expect(room).toBe(24)
})

// protects=the room is measured the same with the room given as without it, so that it is written once and not again on
// each frame; fails_when=the room already given is counted twice; no_claim=the layout it makes
test('a row keeps the room it was given: the room already in its container is taken back before it is measured', () => {
  // Arrange
  const row = {
    barFoot: 64,
    rowHeight: 70,
    rowMarginBottom: 0,
    containerContentBottom: 134,
    currentRoom: 85,
    scrollToEnd: 0,
  }

  // Act
  const room = roomOf(row)

  // Assert
  expect(room).toBe(85)
})

// protects=a row that stands whole at the page's end gets no room, and a row's margin under it counts; fails_when=a row
// that needs none gets some, or its margin is left out; no_claim=the layout it makes
test('a row that stands whole at the page’s end lacks no room, and a margin under a row counts', () => {
  // Arrange
  const tall = {
    barFoot: 64,
    rowHeight: 54,
    rowMarginBottom: 0,
    containerContentBottom: 900,
    currentRoom: 0,
    scrollToEnd: 300,
  }
  const withAMargin = {
    barFoot: 64,
    rowHeight: 54,
    rowMarginBottom: 8,
    containerContentBottom: 94,
    currentRoom: 0,
    scrollToEnd: 0,
  }

  // Act
  const rooms = [roomOf(tall), roomOf(withAMargin)]

  // Assert
  expect(rooms).toEqual([0, 32])
})

// protects=at the end of About the column is cut at the bar's foot in the frame after the scroll, never hidden, and whole
// again in its place (#1065); fails_when=the column is hidden, or keeps no cut while pushed, or keeps one in its place;
// no_claim=how the cut is drawn, which tests/site/stuck-boxes.spec.ts reads in three engines
test('cuts Blume’s column at the bar’s foot in the frame after a scroll pushes it up, never hides it, and draws it whole again in its place', async () => {
  // Arrange
  topBar()
  const { column, moveTo } = blumesColumn()
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const whenInstalled = column.getAttribute('data-stuck-cut')

  // Act
  moveTo(8)
  await scrollAndWaitAFrame()
  const pushedUp = [
    column.hasAttribute('data-stuck-cut'),
    column.style.getPropertyValue('--stuck-cut'),
    column.style.visibility,
  ]
  moveTo(64)
  await scrollAndWaitAFrame()

  // Assert
  expect([
    whenInstalled,
    pushedUp,
    column.hasAttribute('data-stuck-cut'),
  ]).toEqual([null, [true, '56px', ''], false])
})

// protects=at an exhibition's end the section track's container gets the room that holds the track at the bar's foot,
// and a track that no longer sticks (below 40rem) gives it back (#1067); fails_when=the room is missing, wrong, or kept
// once the row is static; no_claim=how theme.css lays the room out
test('gives a section track’s container the room it lacks at its end, and takes it back once the track no longer sticks', () => {
  // Arrange
  topBar()
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: window.innerHeight + 300,
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document.documentElement, 'scrollHeight')
  })
  const container = document.createElement('div')
  const track = document.createElement('nav')
  track.className = 'section-nav'
  track.style.position = 'sticky'
  const article = document.createElement('div')
  container.append(track, article)
  placeAt(container, { top: -2000, height: 2394 })
  placeAt(track, { top: 76, height: 54 })
  document.body.append(container)
  onTestFinished(() => {
    container.remove()
  })

  // Act
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const given = [
    container.hasAttribute('data-stuck-room'),
    container.style.getPropertyValue('--stuck-room'),
  ]
  track.style.position = 'static'
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect([given, container.hasAttribute('data-stuck-room')]).toEqual([
    [true, '24px'],
    false,
  ])
})

// protects=a scroll of the page tree's own list at the page's end cuts again the rows it moves, which a scroll of a box
// never brings to the window (the review of the pull request: a row drawn in part at the cut's edge after a wheel over
// the tree); fails_when=only the window's scroll is heard; no_claim=the tree's own scrolling
test('cuts a column again when a box inside the page scrolls, as when the window does', async () => {
  // Arrange
  topBar()
  const { column, moveTo } = blumesColumn()
  const stop = installStuckContents(window)
  onTestFinished(stop)

  // Act
  moveTo(8)
  column.dispatchEvent(new Event('scroll'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(column.style.getPropertyValue('--stuck-cut')).toBe('56px')
})

// protects=a column cut at the page's end is cut again when the window changes size with no scroll (a lower window
// shortens the page tree, which comes down, and a stale cut hides rows that stand under the bar); fails_when=the resize
// listener is dropped, or moved onto the document next to the scroll listener, where no resize arrives; why_new=every
// unit test judges on a scroll, a focus or a page load, and every end-to-end test sets the window size before the page
// loads; seam=none; no_claim=the browser's layout of the new size
test('cuts a column again in the frame after the window changes size with no scroll, so that a stale cut hides no link that now stands under the bar', async () => {
  // Arrange
  topBar()
  const { column, moveTo } = blumesColumn()
  moveTo(8)
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const cutOnArrival = column.style.getPropertyValue('--stuck-cut')

  // Act
  moveTo(40)
  window.dispatchEvent(new Event('resize'))
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([cutOnArrival, column.style.getPropertyValue('--stuck-cut')]).toEqual([
    '56px',
    '24px',
  ])
})

// protects=a column that a window's width does not draw is left alone; fails_when=an undrawn box, whose place reads as 0,
// is cut from that place; no_claim=what the page shows at that width, which Blume's layout decides
test('leaves a stuck box that is not drawn at the window’s width uncut', async () => {
  // Arrange
  topBar()
  const column = document.createElement('aside')
  column.setAttribute('data-blume-toc', '')
  column.style.position = 'sticky'
  placeAt(column, { top: -191, height: 467 }, () => false)
  document.body.append(column)
  onTestFinished(() => {
    column.remove()
  })
  const stop = installStuckContents(window)
  onTestFinished(stop)

  // Act
  await scrollAndWaitAFrame()

  // Assert
  expect(column.hasAttribute('data-stuck-cut')).toBe(false)
})

// protects=a page the router brings in at its end shows its column cut from its first frame; fails_when=the new page's
// column stays uncut until the reader scrolls, or the listeners still judge after they were removed; no_claim=the
// router's own swap of the page
test('judges the boxes of a page the router brings in, and nothing more once the listeners are removed', () => {
  // Arrange
  topBar()
  const stop = installStuckContents(window)
  const { column, moveTo } = blumesColumn()
  moveTo(8)

  // Act
  document.dispatchEvent(new Event('astro:page-load'))
  const onArrival = column.style.getPropertyValue('--stuck-cut')
  stop()
  moveTo(64)
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect([onArrival, column.style.getPropertyValue('--stuck-cut')]).toEqual([
    '56px',
    '56px',
  ])
})

// protects=a link of a column that takes the focus partly behind the bar is brought into view, where Firefox leaves it
// (About at 1280x900: at 45px under a bar of 0..64px, cut and its focus unseen); fails_when=such a link is left where it
// is, or the page is scrolled for a link already in view; no_claim=how far the browser scrolls, which the page's scroll
// padding says
test('scrolls the page back for a column’s link that takes the focus partly behind the bar, and not for one in view', async () => {
  // Arrange
  topBar()
  const { links, moveTo } = blumesColumn()
  const stop = installStuckContents(window)
  onTestFinished(stop)
  document.documentElement.style.scrollPaddingTop = '72px'
  onTestFinished(() => {
    document.documentElement.style.removeProperty('scroll-padding-top')
  })
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })
  moveTo(14)

  // Act
  links[0]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))
  links[2]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([-34])
})

// protects=a column's link that takes the focus at the bar's foot, its ring reaching behind the bar, is brought down
// with the line above it until both stand whole under the bar (the CodeRabbit CLI: a link at 64px or 63.5px under a bar of
// 0..64px kept its ring cut, since the line alone stood in view); fails_when=the ring is left cut, or the page stops where
// the line above crosses the bar's foot and the cut draws its foot alone; no_claim=how far the browser scrolls, which the
// page's scroll padding says
test('brings a column’s link at the bar’s foot down with the line above it, so that its focus ring shows whole', async () => {
  // Arrange
  topBar()
  const { links, moveTo } = blumesColumn()
  // Each link draws the site's focus mark: an outline of 2px, 2px off its box
  for (const link of links) {
    link.style.outlineStyle = 'solid'
    link.style.outlineWidth = '2px'
    link.style.outlineOffset = '2px'
  }
  const stop = installStuckContents(window)
  onTestFinished(stop)
  document.documentElement.style.scrollPaddingTop = '72px'
  onTestFinished(() => {
    document.documentElement.style.removeProperty('scroll-padding-top')
  })
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })

  // Act
  moveTo(8)
  links[1]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))
  links[1]?.blur()
  moveTo(7.5)
  links[1]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([-32, -32.5])
})

// protects=a focused link whose ring stands whole under the bar while the line above it crosses the bar's foot is brought
// down until that line stands whole under the bar (the CodeRabbit CLI: the cut, sparing the ring, drew the line's foot
// alone, 4px of it, under the bar); fails_when=the page stays where the line above is drawn in part; no_claim=the frame
// between the focus and the page's move
test('brings a column’s link down when the line above it crosses the bar’s foot, so that no line is drawn in part', async () => {
  // Arrange
  topBar()
  const { links, moveTo } = blumesColumn()
  // Each link draws the site's focus mark: an outline of 2px, 2px off its box
  for (const link of links) {
    link.style.outlineStyle = 'solid'
    link.style.outlineWidth = '2px'
    link.style.outlineOffset = '2px'
  }
  const stop = installStuckContents(window)
  onTestFinished(stop)
  document.documentElement.style.scrollPaddingTop = '72px'
  onTestFinished(() => {
    document.documentElement.style.removeProperty('scroll-padding-top')
  })
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })
  moveTo(12)

  // Act
  links[1]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([-28])
})

/**
 * Builds the page tree, stuck under the bar at the top the test gives, with a row of its own list scrolled up under its
 * stuck name (the row's box reaches above the tree's top, where the list's scroll clips it), and removes it when the test
 * ends.
 *
 * @param treeTop - Where the tree stands: 64px in its place, higher where its container's end pushes it up.
 * @param rowTop - Where the row scrolled under the name stands.
 * @returns The tree's stuck name, a link of the tree.
 */
function pageTreeWithARowUnderItsName(
  treeTop: number,
  rowTop: number,
): HTMLElement {
  const tree = document.createElement('aside')
  tree.setAttribute('data-blume-nav-drawer', '')
  tree.style.position = 'sticky'
  const rowUnderTheName = document.createElement('a')
  rowUnderTheName.href = '#row'
  const stuckName = document.createElement('a')
  stuckName.href = '#atlas'
  tree.append(rowUnderTheName, stuckName)
  placeAt(tree, { top: treeTop, height: 636 })
  placeAt(rowUnderTheName, { top: rowTop, height: 40 })
  placeAt(stuckName, { top: treeTop, height: 40 })
  document.body.append(tree)
  onTestFinished(() => {
    tree.remove()
  })
  return stuckName
}

// protects=a focus in a stuck box that stands in its place leaves the page where it is: the box does not move when the
// page scrolls, so a scroll would only jump the words beside it; fails_when=a row of the page tree's own list, scrolled up
// under its stuck name, counts as a line behind the bar, and a press on the name scrolls the page 24px (/gstack-ship's
// review);
// why_new=every test above reads a column that its container's end pushes up; seam=none; no_claim=which element a press
// focuses, which each browser decides
test('leaves the page where it is when the page tree’s stuck name takes the focus with the tree in its place and a row of it scrolled under the name', async () => {
  // Arrange
  topBar()
  const stuckName = pageTreeWithARowUnderItsName(64, 40)
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })

  // Act
  stuckName.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([])
})

// protects=a focus in a box that its container's end pushes up scrolls the page back no farther than the push, where the
// box stands in its place again; fails_when=a line the box's own scroll clips above it sends the page past the push, and
// the words beside the box jump while the box stays (/gstack-ship's review); why_new=the tests above read lines inside the box,
// which never ask for more than the push; seam=none; no_claim=the browser's own scroll of the box's list
test('scrolls the page back no farther than a stuck box was pushed up, however far above it a line its list clips stands', async () => {
  // Arrange
  topBar()
  const stuckName = pageTreeWithARowUnderItsName(54, 30)
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })

  // Act
  stuckName.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([-10])
})

// protects=a pill of a section track that scrolls with the page (below 40rem) and takes the focus behind the bar comes
// into view as far as it lacks: the page's scroll moves the whole track; fails_when=only a box that sticks is brought
// down, or a track that scrolls with the page is held to a sticky box's push (/gstack-ship's review); why_new=every other
// reveal test reads a box that sticks; seam=none; no_claim=whether the browser scrolls the pill itself, which Firefox
// does not
test('scrolls the page back for a pill of a section track that scrolls with the page and takes the focus behind the bar, as far as the pill lacks', async () => {
  // Arrange
  topBar()
  const track = document.createElement('nav')
  track.className = 'section-nav'
  const pill = document.createElement('a')
  pill.href = '#read'
  pill.textContent = 'Read'
  track.append(pill)
  placeAt(track, { top: 20, height: 54 })
  placeAt(pill, { top: 20, height: 40 })
  document.body.append(track)
  onTestFinished(() => {
    track.remove()
  })
  const stop = installStuckContents(window)
  onTestFinished(stop)
  document.documentElement.style.scrollPaddingTop = '72px'
  onTestFinished(() => {
    document.documentElement.style.removeProperty('scroll-padding-top')
  })
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })

  // Act
  pill.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([-52])
})

// protects=a press on a link of a column cut at the bar's foot ends on that link: the page does not move before the
// press ends; fails_when=a focus that no keyboard gave (no `:focus-visible`), which Chromium gives a link at the press,
// scrolls the page, the link slides from under the pointer and the click goes to the line above (/gstack-ship's review;
// #989 on the section tracks); why_new=happy-dom gives every focus `:focus-visible`, so every other reveal test reads a
// keyboard's focus; seam=none; no_claim=the press itself, which a browser test reads
test('leaves the page where it is when a link of a column pushed up behind the bar takes a focus that no keyboard gave, as a press gives it', async () => {
  // Arrange
  topBar()
  const { links, moveTo } = blumesColumn()
  // Each link draws the site's focus mark: an outline of 2px, 2px off its box
  for (const link of links) {
    link.style.outlineStyle = 'solid'
    link.style.outlineWidth = '2px'
    link.style.outlineOffset = '2px'
  }
  const stop = installStuckContents(window)
  onTestFinished(stop)
  document.documentElement.style.scrollPaddingTop = '72px'
  onTestFinished(() => {
    document.documentElement.style.removeProperty('scroll-padding-top')
  })
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })
  const matchesOfAnElement = Element.prototype.matches
  // A press's focus in Chromium and Firefox: the link takes the focus and does not match `:focus-visible`
  const matches = vi
    .spyOn(Element.prototype, 'matches')
    .mockImplementation(function (this: Element, selectors: string) {
      return selectors === ':focus-visible'
        ? false
        : matchesOfAnElement.call(this, selectors)
    })
  onTestFinished(() => {
    matches.mockRestore()
  })
  moveTo(8)

  // Act
  links[1]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([])
})

// protects=a focused link that draws no outline keeps no ring: the cut takes the line above it whole and the page stays;
// fails_when=the ring is read from the outline's width alone, which a browser may report for an outline of style none
// (`medium`, 3px), so the cut draws the foot of the line above under the bar and the reveal scrolls the page
// (/gstack-ship's review); why_new=every other focused link of these tests draws an outline; seam=none; no_claim=what
// each engine reports for such an outline
test('keeps no ring for a focused link that draws no outline, whatever width is reported for it: the line above is cut whole and the page stays', async () => {
  // Arrange
  topBar()
  const { column, links, moveTo } = blumesColumn()
  // Each link reports an outline of 3px whose style is none: it draws no outline
  for (const link of links) {
    link.style.outlineStyle = 'none'
    link.style.outlineWidth = '3px'
  }
  const stop = installStuckContents(window)
  onTestFinished(stop)
  document.documentElement.style.scrollPaddingTop = '72px'
  onTestFinished(() => {
    document.documentElement.style.removeProperty('scroll-padding-top')
  })
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })
  moveTo(9)

  // Act
  links[1]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect([column.style.getPropertyValue('--stuck-cut'), scrolls]).toEqual([
    '56px',
    [],
  ])
})

// protects=a column's link whose focus ring, and the line above it, stand whole under the bar leaves the page where it is
// (DESIGN.md, "The frame"); fails_when=the page scrolls for a link that shows whole with all around it; no_claim=a link
// behind the bar, which the tests above read
test('leaves the page where it is for a column’s link whose focus ring and the line above it stand whole under the bar', async () => {
  // Arrange
  topBar()
  const { links, moveTo } = blumesColumn()
  // Each link draws the site's focus mark: an outline of 2px, 2px off its box
  for (const link of links) {
    link.style.outlineStyle = 'solid'
    link.style.outlineWidth = '2px'
    link.style.outlineOffset = '2px'
  }
  const stop = installStuckContents(window)
  onTestFinished(stop)
  const scrolls: number[] = []
  const scrollBy = vi
    .spyOn(window, 'scrollBy')
    .mockImplementation((options?: ScrollToOptions | number) => {
      scrolls.push(typeof options === 'number' ? options : (options?.top ?? 0))
    })
  onTestFinished(() => {
    scrollBy.mockRestore()
  })
  moveTo(44)

  // Act
  links[1]?.focus()
  await new Promise((resolve) => requestAnimationFrame(resolve))

  // Assert
  expect(scrolls).toEqual([])
})
