// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installSectionTracks,
  pillPaddingThatCutsAPill,
  scrollLeftToRevealPill,
  sidesWithMore,
} from './section-track.ts'

test('says only the end holds more pills for a row that has not scrolled', () => {
  // Arrange
  const nothingScrolled = 0

  // Act
  const sides = sidesWithMore(nothingScrolled, 340, 414)

  // Assert
  expect(sides).toEqual({ before: false, after: true })
})

test('says only the start holds more pills for a row scrolled to its end', () => {
  // Arrange
  const scrolledToTheEnd = 74

  // Act
  const sides = sidesWithMore(scrolledToTheEnd, 340, 414)

  // Assert
  expect(sides).toEqual({ before: true, after: false })
})

test('says both sides hold more pills for a row scrolled to the middle, and neither for a row that fits', () => {
  // Arrange
  const scrolledToTheMiddle = 40

  // Act
  const inTheMiddle = sidesWithMore(scrolledToTheMiddle, 340, 500)
  const fits = sidesWithMore(0, 340, 340)

  // Assert
  expect(inTheMiddle).toEqual({ before: true, after: true })
  expect(fits).toEqual({ before: false, after: false })
})

test('counts a fractional position that stops a pixel short of the end as the end', () => {
  // Arrange
  const lastReachablePosition = 73.4

  // Act
  const sides = sidesWithMore(lastReachablePosition, 340, 414)

  // Assert
  expect(sides.after).toBe(false)
})

test('scrolls a focused pill forward so it clears the end edge fade, clamped to the track’s maximum scroll', () => {
  // Arrange
  const track = {
    left: 24,
    right: 364,
    scrollLeft: 0,
    clientWidth: 340,
    scrollWidth: 500,
  }
  const pillUnderEndFade = { left: 290, right: 360 }
  const lastPillPastEnd = { left: 430, right: 520 }

  // Act
  const revealed = scrollLeftToRevealPill(track, pillUnderEndFade, 56)
  const clamped = scrollLeftToRevealPill(track, lastPillPastEnd, 56)

  // Assert
  // End fade starts at 364 - 56 = 308: 360 needs 52px; maxScroll is 160
  expect(revealed).toBe(52)
  expect(clamped).toBe(160)
})

test('scrolls a focused pill back so it clears the start edge fade, and leaves a pill in the clear middle band alone', () => {
  // Arrange
  const track = {
    left: 24,
    right: 364,
    scrollLeft: 80,
    clientWidth: 340,
    scrollWidth: 500,
  }
  const pillUnderStartFade = { left: 50, right: 120 }
  const pillInClearBand = { left: 100, right: 200 }

  // Act
  const revealed = scrollLeftToRevealPill(track, pillUnderStartFade, 56)
  const unchanged = scrollLeftToRevealPill(track, pillInClearBand, 56)

  // Assert
  // Start fade ends at 24 + 56 = 80: 50 needs 30px back (80 - 30 = 50)
  expect(revealed).toBe(50)
  expect(unchanged).toBe(80)
})

// protects=a pill whose edge lies between two pixels still ends clear of the fade in WebKit, which keeps a scroll position
// to whole pixels (the search dialog's chips stood 0.8px inside the fade); fails_when=the position is a fraction that a
// browser rounds back under the fade; no_claim=the browser's own rounding
test('scrolls by whole pixels past the fade when a focused pill’s edge lies between two pixels, forward and back', () => {
  // Arrange
  const track = {
    left: 24,
    right: 364,
    scrollLeft: 80,
    clientWidth: 340,
    scrollWidth: 500,
  }
  const pillPastTheEndFade = { left: 290, right: 340.8 }
  const pillUnderTheStartFade = { left: 50.4, right: 120 }

  // Act
  const forward = scrollLeftToRevealPill(track, pillPastTheEndFade, 32)
  const back = scrollLeftToRevealPill(track, pillUnderTheStartFade, 32)

  // Assert
  // The end fade starts at 364 - 32 = 332, 8.8px before the pill's end: 88.8 becomes 89
  expect(forward).toBe(89)
  // The start fade ends at 24 + 32 = 56, 5.6px after the pill's start: 74.4 becomes 74
  expect(back).toBe(74)
})

test('scrolls a section track when the keyboard’s focus lands on a pill tucked under the end fade, and no more once it is removed', () => {
  // Arrange
  const track = document.createElement('ul')
  track.className = 'section-track'
  let scrollLeft = 0
  Object.defineProperty(track, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  Object.defineProperty(track, 'clientWidth', { value: 340 })
  Object.defineProperty(track, 'scrollWidth', { value: 500 })
  Object.defineProperty(track, 'clientLeft', { value: 1 })
  track.getBoundingClientRect = () => new DOMRect(23, 100, 342, 54)
  const item = document.createElement('li')
  const pill = document.createElement('a')
  pill.href = '#read'
  pill.textContent = 'Read'
  pill.getBoundingClientRect = () => new DOMRect(290, 106, 70, 40)
  item.append(pill)
  track.append(item)
  document.body.append(track)
  onTestFinished(() => {
    track.remove()
  })
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // Act
  // happy-dom draws every focus as the keyboard's (`:focus-visible`)
  pill.focus()
  const afterTheFocus = scrollLeft
  stop()
  scrollLeft = 0
  pill.blur()
  pill.focus()

  // Assert
  // The end fade is 64px: it starts at 364 - 64 = 300, so the pill's end at 360 needs 60px
  expect([afterTheFocus, scrollLeft]).toEqual([60, 0])
})

// protects=a press on a pill under the end fade ends on that pill and goes to its part (#989: in Chromium and Firefox the
// pill took the focus at the press, the track slid it from under the pointer, and the click went to the list);
// fails_when=a focus that is no keyboard's (no `:focus-visible`) moves the track; no_claim=the browser's own scroll of a
// focused pill, which section-track-press.spec.ts reads in three engines
test('leaves a section track where it is when a pill under the end fade takes a focus that is no keyboard’s, as a press gives it', () => {
  // Arrange
  const track = document.createElement('ul')
  track.className = 'section-track'
  let scrollLeft = 0
  Object.defineProperty(track, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  Object.defineProperty(track, 'clientWidth', { value: 340 })
  Object.defineProperty(track, 'scrollWidth', { value: 500 })
  Object.defineProperty(track, 'clientLeft', { value: 1 })
  track.getBoundingClientRect = () => new DOMRect(23, 100, 342, 54)
  const item = document.createElement('li')
  const pill = document.createElement('a')
  pill.href = '#read'
  pill.textContent = 'Read'
  pill.getBoundingClientRect = () => new DOMRect(290, 106, 70, 40)
  item.append(pill)
  track.append(item)
  document.body.append(track)
  onTestFinished(() => {
    track.remove()
  })
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // A press's focus in Chromium and Firefox: the pill takes the focus and does not match `:focus-visible`
  Object.defineProperty(pill, 'matches', {
    value: (selector: string): boolean =>
      selector === ':focus-visible'
        ? false
        : Element.prototype.matches.call(pill, selector),
  })

  // Act
  pill.focus()

  // Assert
  expect(scrollLeft).toBe(0)
})

test('takes every section track out of the Tab order, the page’s own and one the router brings in later, so that Firefox stops on the first pill and never on the list', () => {
  // Arrange
  const trackOnArrival = document.createElement('ul')
  trackOnArrival.className = 'section-track'
  trackOnArrival.innerHTML =
    '<li><a class="pill" href="#overview">Overview</a></li>'
  document.body.append(trackOnArrival)
  const trackOfTheNextPage = document.createElement('ol')
  trackOfTheNextPage.className = 'section-track'
  trackOfTheNextPage.innerHTML =
    '<li><a class="pill" href="#read">Read</a></li>'
  onTestFinished(() => {
    trackOnArrival.remove()
    trackOfTheNextPage.remove()
  })
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // Act
  const onArrival = trackOnArrival.getAttribute('tabindex')
  document.body.append(trackOfTheNextPage)
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect([onArrival, trackOfTheNextPage.getAttribute('tabindex')]).toEqual([
    '-1',
    '-1',
  ])
})

test("narrows the pills of a track whose end fell between two pills' words, so that the next pill's letters show under the fade: Five ways to wait at 342px (#844, pr832-dr-101, pr832-mi-101)", () => {
  // Arrange
  const fiveWaysAt342 = {
    words: [
      { start: 23, end: 86 },
      { start: 120, end: 280 },
      { start: 314, end: 376 },
    ],
    edge: 308,
    contentWidth: 682,
    padding: 16,
  }

  // Act
  const padding = pillPaddingThatCutsAPill(fiveWaysAt342)

  // Assert
  // At 12px "Choosing" moves 5 x 4 = 20px in: its words start at 294, a fifth of the fade (12.8px) inside the edge
  expect(padding).toBe(12)
})

test('keeps the theme\'s 16px for a track whose end cuts a pill already: Five ways to wait at 390px, where "Cho" shows', () => {
  // Arrange
  const fiveWaysAt390 = {
    words: [
      { start: 23, end: 86 },
      { start: 120, end: 280 },
      { start: 314, end: 376 },
    ],
    edge: 356,
    contentWidth: 682,
    padding: 16,
  }

  // Act
  const padding = pillPaddingThatCutsAPill(fiveWaysAt390)

  // Assert
  expect(padding).toBe(16)
})

test('widens the pills when the next pill lies too far past the edge to be pulled in, so that the last pill in view runs past the edge instead', () => {
  // Arrange
  const lastPillEndsJustInside = {
    words: [
      { start: 23, end: 150 },
      { start: 184, end: 290 },
      { start: 324, end: 400 },
    ],
    edge: 300,
    contentWidth: 700,
    padding: 16,
  }

  // Act
  const padding = pillPaddingThatCutsAPill(lastPillEndsJustInside)

  // Assert
  // At 20px the second pill's words move 3 x 4 = 12px on and end at 302, past the edge; nearer paddings cut none
  expect(padding).toBe(20)
})

test('takes a padding at which every pill fits, since a track that holds nothing past its edge needs no sign', () => {
  // Arrange
  const fourPixelsTooWide = {
    words: [
      { start: 23, end: 86 },
      { start: 120, end: 200 },
    ],
    edge: 300,
    contentWidth: 304,
    padding: 16,
  }

  // Act
  const padding = pillPaddingThatCutsAPill(fourPixelsTooWide)

  // Assert
  expect(padding).toBe(15)
})

test('answers nothing where no padding from 10 to 22px cuts a pill or fits them all', () => {
  // Arrange
  const nextPillFarPastTheEdge = {
    words: [
      { start: 23, end: 100 },
      { start: 400, end: 500 },
    ],
    edge: 300,
    contentWidth: 1000,
    padding: 16,
  }

  // Act
  const padding = pillPaddingThatCutsAPill(nextPillFarPastTheEdge)

  // Assert
  expect(padding).toBeUndefined()
})

test("sets the padding of a track's pills as its page arrives where the end fell between two pills' words, and leaves a track whose pills all fit alone", () => {
  // Arrange
  const realCreateRange = document.createRange.bind(document)
  const wordsOf = new Map<Node, DOMRect>()
  document.createRange = () => {
    const range = realCreateRange()
    let measured: Node | undefined
    range.selectNodeContents = (node: Node): void => {
      measured = node
    }
    range.getBoundingClientRect = () =>
      (measured && wordsOf.get(measured)) ?? new DOMRect()
    return range
  }
  onTestFinished(() => {
    document.createRange = realCreateRange
  })
  const trackOf = (scrollWidth: number): HTMLElement => {
    const track = document.createElement('ol')
    track.className = 'section-track'
    Object.defineProperty(track, 'clientWidth', { value: 308 })
    Object.defineProperty(track, 'scrollWidth', { value: scrollWidth })
    Object.defineProperty(track, 'clientLeft', { value: 1 })
    track.getBoundingClientRect = () => new DOMRect(16, 100, 310, 54)
    // The three pills of Five ways to wait at 342px, their words where the window put them
    for (const [start, end] of [
      [23, 86],
      [120, 280],
      [314, 376],
    ] as const) {
      const item = document.createElement('li')
      const pill = document.createElement('a')
      pill.className = 'pill'
      pill.style.paddingInlineStart = '16px'
      wordsOf.set(pill, new DOMRect(17 + start, 112, end - start, 20))
      item.append(pill)
      track.append(item)
    }
    document.body.append(track)
    onTestFinished(() => {
      track.remove()
    })
    return track
  }
  const holdsMore = trackOf(682)
  const fits = trackOf(300)

  // Act
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // Assert
  expect([
    holdsMore.style.getPropertyValue('--track-pill-padding'),
    fits.style.getPropertyValue('--track-pill-padding'),
  ]).toEqual(['12px', ''])
})
