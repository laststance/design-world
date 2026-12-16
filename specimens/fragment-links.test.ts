// @vitest-environment happy-dom
import { Window } from 'happy-dom'
import { expect, onTestFinished, test, vi } from 'vitest'

import { holdFragmentLinks, targetOfFragment } from './fragment-links.ts'

/**
 * Puts markup into the document for the length of one test and starts the hold on its links.
 *
 * @param markup - What the specimen's page holds.
 * @returns Nothing; the document is emptied and the hold is taken away when the test ends.
 */
function openPage(markup: string): void {
  document.body.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  const release = holdFragmentLinks(window)
  onTestFinished(() => {
    release()
    document.body.innerHTML = ''
  })
}

/**
 * Presses an element the way a mouse does and says whether the browser's own answer to the press was called off.
 *
 * @param selector - The element to press.
 * @param init - What differs from a plain press with the main button.
 * @returns Whether the press was kept from doing what a press on a link does (a jump to the place it leads to).
 */
function isPressHeld(selector: string, init: MouseEventInit = {}): boolean {
  const element = document.querySelector(selector)
  // A selector that finds nothing is a mistake of the test
  if (element === null) {
    throw new Error(`The test page has no ${selector}.`)
  }
  const press = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    button: 0,
    ...init,
  })
  // The hold listens first; this one reads its answer and then stops happy-dom from following the link, which would
  // fetch an address
  let isHeld = false
  const read = (event: Event): void => {
    isHeld = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', read)
  element.dispatchEvent(press)
  document.removeEventListener('click', read)
  return isHeld
}

test('holds a press on a link whose place is the specimen\'s own top that holds the link, so that "opens the app" does not throw the page', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><nav><a id="open" href="#sp-top">Open the app</a></nav></main>',
  )

  // Act
  const isHeld = isPressHeld('#open')

  // Assert
  expect(isHeld).toBe(true)
})

test('leaves a press on a link whose place is a group that holds the link, so that the group takes its selected state', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><table><tbody id="group"><tr><td><a id="msg" href="#group">Add timetable reader</a></td></tr></tbody></table></main>',
  )

  // Act
  const isHeld = isPressHeld('#msg')

  // Assert
  expect(isHeld).toBe(false)
})

test('holds a press on a part of a link, such as the icon inside it', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a href="#sp-top"><svg id="icon" width="16" height="16"></svg>Open</a></main>',
  )

  // Act
  const isHeld = isPressHeld('#icon')

  // Assert
  expect(isHeld).toBe(true)
})

test('leaves a press on a link to a section that does not hold it, which is a jump a reader asked for', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="jump" href="#later">Later</a><section id="later">Later</section></main>',
  )

  // Act
  const isHeld = isPressHeld('#jump')

  // Assert
  expect(isHeld).toBe(false)
})

test('holds a press on a link to the empty place and to top, which lead to the top of the document that holds the link', () => {
  // Arrange
  openPage(
    '<main><a id="empty" href="#">Back</a><a id="top" href="#TOP">Back to top</a></main>',
  )

  // Act
  const isEmptyHeld = isPressHeld('#empty')
  const isTopHeld = isPressHeld('#top')

  // Assert
  expect(isEmptyHeld).toBe(true)
  expect(isTopHeld).toBe(true)
})

test('leaves a press on a link to top when the page has an element with that id elsewhere', () => {
  // Arrange
  openPage(
    '<main><a id="top-link" href="#top">Top</a></main><section id="top">The place</section>',
  )

  // Act
  const isHeld = isPressHeld('#top-link')

  // Assert
  expect(isHeld).toBe(false)
})

test('holds a press on a link whose place is named with percent-encoding', () => {
  // Arrange
  openPage('<main id="a b"><a id="open" href="#a%20b">Open the app</a></main>')

  // Act
  const isHeld = isPressHeld('#open')

  // Assert
  expect(isHeld).toBe(true)
})

test('leaves a press on a link to a place that no element has', () => {
  // Arrange
  openPage('<main id="sp-top"><a id="gone" href="#missing">Gone</a></main>')

  // Act
  const isHeld = isPressHeld('#gone')

  // Assert
  expect(isHeld).toBe(false)
})

test('leaves a press on a link that opens in another window or leads to another address', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="blank" href="#sp-top" target="_blank">New</a><a id="other" href="/atlas#sp-top">Atlas</a></main>',
  )

  // Act
  const isBlankHeld = isPressHeld('#blank')
  const isOtherHeld = isPressHeld('#other')

  // Assert
  expect(isBlankHeld).toBe(false)
  expect(isOtherHeld).toBe(false)
})

test('leaves a press on a link that says its scroll is the subject, and holds a press on a link under a box that says it, since a mark on a box exempts nothing', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="own" href="#sp-top" data-scrolls-by-design="a skip link moves the focus to the content">Skip</a><nav data-scrolls-by-design="the dots of a snapping scroller"><a id="boxed" href="#sp-top">One</a></nav></main>',
  )

  // Act
  const isOwnHeld = isPressHeld('#own')
  const isBoxedHeld = isPressHeld('#boxed')

  // Assert
  expect(isOwnHeld).toBe(false)
  expect(isBoxedHeld).toBe(true)
})

test('holds a press on a link whose mark of scroll has no reason, since a mark that says nothing excuses nothing', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="open" href="#sp-top" data-scrolls-by-design="">Open</a></main>',
  )

  // Act
  const isHeld = isPressHeld('#open')

  // Assert
  expect(isHeld).toBe(true)
})

test('leaves a press on a link in an inert part, a picture of a link that no reader presses', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><div inert><a id="picture" href="#sp-top">Open</a></div></main>',
  )

  // Act
  const isHeld = isPressHeld('#picture')

  // Assert
  expect(isHeld).toBe(false)
})

test('leaves a press with a modifier key or with another button, which open the link elsewhere', () => {
  // Arrange
  openPage('<main id="sp-top"><a id="open" href="#sp-top">Open</a></main>')

  // Act
  const isControlHeld = isPressHeld('#open', { ctrlKey: true })
  const isMetaHeld = isPressHeld('#open', { metaKey: true })
  const isShiftHeld = isPressHeld('#open', { shiftKey: true })
  const isMiddleHeld = isPressHeld('#open', { button: 1 })

  // Assert
  expect(isControlHeld).toBe(false)
  expect(isMetaHeld).toBe(false)
  expect(isShiftHeld).toBe(false)
  expect(isMiddleHeld).toBe(false)
})

test('leaves a press on something that is no link', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><button id="plain" type="button">Open</button></main>',
  )

  // Act
  const isHeld = isPressHeld('#plain')

  // Assert
  expect(isHeld).toBe(false)
})

test('stops holding presses once it is released', () => {
  // Arrange
  document.body.innerHTML =
    '<main id="sp-top"><a id="open" href="#sp-top">Open</a></main>'
  onTestFinished(() => {
    document.body.innerHTML = ''
  })
  const release = holdFragmentLinks(window)

  // Act
  release()
  const isHeld = isPressHeld('#open')

  // Assert
  expect(isHeld).toBe(false)
})

test('finds the place a fragment names, raw or decoded, and the document for the empty fragment', () => {
  // Arrange
  document.body.innerHTML =
    '<main id="sp-top"><section id="a b"></section></main>'
  onTestFinished(() => {
    document.body.innerHTML = ''
  })

  // Act
  const raw = targetOfFragment('sp-top', document)
  const decoded = targetOfFragment('a%20b', document)
  const empty = targetOfFragment('', document)
  const missing = targetOfFragment('nowhere', document)

  // Assert
  expect(raw?.localName).toBe('main')
  expect(decoded?.localName).toBe('section')
  expect(empty?.localName).toBe('html')
  expect(missing).toBeNull()
})

/**
 * Waits for some frames of the page to be drawn.
 *
 * @param count - How many frames.
 * @returns Nothing, when they have been drawn.
 */
async function framesPass(count: number): Promise<void> {
  // One frame at a time
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => {
        resolve()
      })
    })
  }
}

/**
 * Stands the window at a scroll position and gives the test the spy that sees every scroll asked of the window.
 *
 * @param top - Where the window stands, in px from the top.
 * @returns The spy of `window.scrollTo`, which also moves the window as the browser's own does.
 */
function standWindowAt(top: number): ReturnType<typeof vi.spyOn> {
  let current = top
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => current,
  })
  const scrolls = vi
    .spyOn(window, 'scrollTo')
    .mockImplementation((options?: ScrollToOptions | number) => {
      current = typeof options === 'object' ? (options.top ?? current) : current
    })
  onTestFinished(() => {
    scrolls.mockRestore()
    Reflect.deleteProperty(window, 'scrollY')
  })
  return scrolls
}

/**
 * Does what a browser does when it answers a press on a link to a place: it scrolls the window to the place, and the
 * scroll event comes with the next frame.
 *
 * @param top - Where the browser takes the window, in px from the top.
 */
async function jumpWindowTo(top: number): Promise<void> {
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => top,
  })
  window.dispatchEvent(new Event('scroll'))
  await framesPass(1)
}

test('puts the window back where it stood when the browser jumps to the place of a link, so that the pressed link stays under the pointer', async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  const scrolls = standWindowAt(700)

  // Act
  isPressHeld('#show')
  await jumpWindowTo(974)

  // Assert
  expect(scrolls).toHaveBeenCalledWith({
    left: 0,
    top: 700,
    behavior: 'instant',
  })
})

test('stops undoing scrolls once the jump has had its frames, so that a reader who scrolls afterwards is not pulled back', async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  const scrolls = standWindowAt(700)
  isPressHeld('#show')
  await framesPass(4)

  // Act
  await jumpWindowTo(300)

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('leaves the window alone when a link says its scroll is the subject', async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="show" href="#result" data-scrolls-by-design="the link takes the reader to the field it names">Show</a><p id="result">The result</p></main>',
  )
  const scrolls = standWindowAt(700)

  // Act
  isPressHeld('#show')
  await jumpWindowTo(974)

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('puts a box that scrolls back where it stood, with the window', async () => {
  // Arrange
  openPage('<main id="sp-top"></main>')
  const box = document.createElement('div')
  const link = document.createElement('a')
  link.id = 'show'
  link.href = '#result'
  const result = document.createElement('p')
  result.id = 'result'
  box.append(link, result)
  document.querySelector('main')?.append(box)
  // A box that scrolls: happy-dom lays out nothing, so the test gives it a height to scroll and a place
  Object.defineProperty(box, 'scrollHeight', { value: 900 })
  Object.defineProperty(box, 'clientHeight', { value: 300 })
  const boxScrolls = vi.fn()
  box.scrollTop = 120
  box.scrollTo = boxScrolls
  standWindowAt(0)

  // Act
  isPressHeld('#show')
  box.scrollTop = 600
  await jumpWindowTo(0)

  // Assert
  expect(boxScrolls).toHaveBeenCalledWith({
    left: 0,
    top: 120,
    behavior: 'instant',
  })
})

test('puts the window back when a browser commits the fragment jump via hashchange after the first frames have passed', async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  const scrolls = standWindowAt(0)
  isPressHeld('#show')
  await framesPass(4)

  // Act
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => 939,
  })
  window.dispatchEvent(new Event('hashchange'))
  await jumpWindowTo(939)

  // Assert
  expect(scrolls).toHaveBeenCalledWith({
    left: 0,
    top: 0,
    behavior: 'instant',
  })
})

test('cancels the late hashchange watch as soon as the reader scrolls manually', async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  const scrolls = standWindowAt(700)
  isPressHeld('#show')
  await framesPass(4)

  // Act
  window.dispatchEvent(new Event('wheel'))
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => 300,
  })
  window.dispatchEvent(new Event('hashchange'))
  await framesPass(1)

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

/**
 * Does what a browser does when the press on a link lands: the address takes the link's place.
 *
 * @param fragment - The place, with its `#`.
 */
function landOn(fragment: string): void {
  const previousHash = window.location.hash
  window.location.hash = fragment
  onTestFinished(() => {
    window.location.hash = previousHash
  })
}

test("takes back no scroll once a press has landed on a place with no box, since no browser jumps there and the scroll is the reader's", async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="close" href="#closed">Close</a><span id="closed" hidden></span></main>',
  )
  // happy-dom lays out nothing: the place has no box, as a hidden element has none in a browser
  Object.defineProperty(document.querySelector('#closed'), 'getClientRects', {
    value: () => [],
  })
  const scrolls = standWindowAt(150)
  isPressHeld('#close')
  landOn('#closed')

  // Act
  await jumpWindowTo(400)

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('puts the window back when the press has landed on a place that has a box, which is the jump a browser makes', async () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  const scrolls = standWindowAt(700)
  isPressHeld('#show')
  landOn('#result')

  // Act
  await jumpWindowTo(974)

  // Assert
  expect(scrolls).toHaveBeenCalledWith({
    left: 0,
    top: 700,
    behavior: 'instant',
  })
})

/** The entry page around the specimen in a test: its window, and the spy that sees every scroll asked of it. */
interface FramingPage {
  /** The window of the page that frames the specimen's. */
  readonly framingWindow: Window
  /** The spy of the page's `scrollTo`. */
  readonly scrolls: ReturnType<typeof vi.spyOn>
  /**
   * Scrolls the page the way a browser does: it moves, and the scroll event comes.
   *
   * @param top - Where the page goes, in px from the top.
   */
  readonly scrollTo: (top: number) => void
}

/**
 * Puts the specimen's window in a stage's frame on a second page, as the entry page holds it, for the length of one
 * test: happy-dom frames nothing, so the specimen's window is given the frame.
 *
 * @param top - Where the entry page stands, in px from the top.
 * @returns The entry page.
 */
function standInStageFrame(top: number): FramingPage {
  const framingWindow = new Window()
  const stageFrame = framingWindow.document.createElement('iframe')
  framingWindow.document.body.append(stageFrame)
  Object.defineProperty(window, 'frameElement', {
    configurable: true,
    value: stageFrame,
  })
  onTestFinished(async () => {
    Reflect.deleteProperty(window, 'frameElement')
    await framingWindow.happyDOM.close()
  })
  let framingTop = top
  Object.defineProperty(framingWindow, 'scrollY', {
    configurable: true,
    get: () => framingTop,
  })
  const scrolls = vi
    .spyOn(framingWindow, 'scrollTo')
    .mockImplementation(() => undefined)
  return {
    framingWindow,
    scrolls,
    scrollTo: (to: number): void => {
      framingTop = to
      framingWindow.dispatchEvent(new framingWindow.Event('scroll'))
    },
  }
}

test("puts the entry page that frames the specimen back where it stood, since a browser's jump inside the stage's frame scrolls it too", async () => {
  // Arrange
  const entryPage = standInStageFrame(400)
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  standWindowAt(0)
  isPressHeld('#show')

  // Act
  entryPage.scrollTo(1000)
  await framesPass(1)

  // Assert
  expect(entryPage.scrolls).toHaveBeenCalledWith({
    left: 0,
    top: 400,
    behavior: 'instant',
  })
})

test('ends its watch on the frames of the entry page, so that a stage frame taken out of the page leaves the page free to scroll', async () => {
  // Arrange
  const entryPage = standInStageFrame(400)
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  standWindowAt(0)
  // A frame taken out of its page draws no more frames of its own
  const frameFrames = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation(() => 0)
  onTestFinished(() => {
    frameFrames.mockRestore()
  })
  isPressHeld('#show')
  // Four frames of the entry page, one more than the hold watches; in them the hold asks the page to stand still
  for (let frame = 0; frame < 4; frame += 1) {
    await new Promise<void>((resolve) => {
      entryPage.framingWindow.requestAnimationFrame(() => {
        resolve()
      })
    })
  }
  entryPage.scrolls.mockClear()

  // Act
  entryPage.scrollTo(1000)

  // Assert
  expect(entryPage.scrolls).not.toHaveBeenCalled()
})

test('holds a press on a fragment link whose fragment is already active in the address bar', () => {
  // Arrange
  const previousHash = window.location.hash
  window.location.hash = '#result'
  onTestFinished(() => {
    window.location.hash = previousHash
  })
  openPage(
    '<main id="sp-top"><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )

  // Act
  const isHeld = isPressHeld('#show')

  // Assert
  expect(isHeld).toBe(true)
})

test('hands the focus, with no scroll, to the place of a fragment link pressed again when the place takes the focus, and leaves it on the link when the place takes none (#1112)', () => {
  // Arrange
  const previousHash = window.location.hash
  onTestFinished(() => {
    window.location.hash = previousHash
  })
  openPage(
    '<main id="sp-top"><a id="skip" href="#after">Skip to content</a><h2 id="after" tabindex="-1">After the bar</h2><a id="show" href="#result">Show the result</a><p id="result">The result</p></main>',
  )
  const skip = document.querySelector<HTMLAnchorElement>('#skip')
  const show = document.querySelector<HTMLAnchorElement>('#show')
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  onTestFinished(() => {
    focus.mockRestore()
  })

  // Act
  window.location.hash = '#after'
  skip?.focus()
  const isSkipHeld = isPressHeld('#skip')
  const focusedAfterTheSkip = document.activeElement?.id
  window.location.hash = '#result'
  show?.focus()
  const isShowHeld = isPressHeld('#show')
  const focusedAfterTheShow = document.activeElement?.id

  // Assert
  expect(isSkipHeld).toBe(true)
  expect(focusedAfterTheSkip).toBe('after')
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(isShowHeld).toBe(true)
  expect(focusedAfterTheShow).toBe('show')
})

test('gives the focus back to a link to a place once the browser has jumped there and left the focus on the page body, with no scroll', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="cancel" href="#closed">Cancel</a><p id="closed">A real page closes the card here.</p></main>',
  )
  const link = document.querySelector<HTMLAnchorElement>('#cancel')
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  onTestFinished(() => {
    focus.mockRestore()
  })
  isPressHeld('#cancel')
  link?.blur()

  // Act
  window.dispatchEvent(new Event('hashchange'))

  // Assert
  expect(document.activeElement).toBe(link)
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
})

test('leaves the focus where the place or a script put it after a jump, and gives none to a link that the press took out of sight', () => {
  // Arrange
  openPage(
    '<main id="sp-top"><a id="cancel" href="#closed">Cancel</a><p id="closed">Closed.</p><a id="hide" href="#gone">Hide</a><p id="gone">Gone.</p><input id="field" aria-label="Name"></main>',
  )
  const field = document.querySelector<HTMLInputElement>('#field')
  isPressHeld('#cancel')
  field?.focus()
  window.dispatchEvent(new Event('hashchange'))
  const afterAField = document.activeElement
  field?.blur()
  // happy-dom lays out nothing: the pressed link has no box, as a link its press hides has none in a browser
  Object.defineProperty(document.querySelector('#hide'), 'getClientRects', {
    value: () => [],
  })
  isPressHeld('#hide')

  // Act
  window.dispatchEvent(new Event('hashchange'))

  // Assert
  expect(afterAField).toBe(field)
  expect(document.activeElement).toBe(document.body)
})
