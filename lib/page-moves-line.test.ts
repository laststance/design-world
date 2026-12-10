// @vitest-environment happy-dom
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'

import { markPageMoves, PAGE_MOVES_LINE } from './page-moves-line.ts'
import { isPageAsked, pagePath } from './page-moves.ts'

/**
 * Gives a move of the router as its first event tells of it, with the two things only a browser could do to it: let
 * its page come, and have a later move take its place.
 *
 * @param address - Where it goes.
 * @returns The event, what lets the page come (handing the move to the browser when it is no page), and what aborts it.
 */
function moveTo(address: string): {
  readonly event: Event & {
    readonly signal: AbortSignal
    loader: () => Promise<void>
  }
  readonly come: (asPage: boolean) => void
  readonly abort: () => void
} {
  const controller = new AbortController()
  let come = (asPage: boolean): void => {
    throw new Error(`Nothing has fetched the page yet (${String(asPage)}).`)
  }
  const event = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    {
      to: new URL(address, window.location.href),
      signal: controller.signal,
      loader: async (): Promise<void> =>
        new Promise((resolve) => {
          come = (asPage): void => {
            // Anything but a page is the browser's
            if (!asPage) {
              event.preventDefault()
            }
            resolve()
          }
        }),
    },
  )
  return {
    event,
    come: (asPage): void => {
      come(asPage)
    },
    abort: (): void => {
      controller.abort()
    },
  }
}

/** Lets every promise that can settle do so. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

beforeEach(() => {
  // A mark left by an earlier test would answer for the line under test, so each test starts without them
  for (const name of ['data-page-asked', 'data-page-move', 'data-page-path']) {
    document.documentElement.removeAttribute(name)
  }
})

test('marks another page as asked for until it is in place, and the page as left and arrived at on the way', async () => {
  // Arrange
  markPageMoves(document, window)
  const move = moveTo('/atlas/components/modal')
  const marks: unknown[] = []
  const keepMarks = (): void => {
    marks.push([
      isPageAsked(document),
      document.documentElement.getAttribute('data-page-move'),
    ])
  }

  // Act
  document.dispatchEvent(move.event)
  const loaded = move.event.loader()
  keepMarks()
  move.come(true)
  await loaded
  keepMarks()
  document.dispatchEvent(new Event('astro:after-preparation'))
  keepMarks()
  document.dispatchEvent(
    Object.assign(new Event('astro:before-swap'), {
      to: new URL('/atlas/components/modal', window.location.href),
      newDocument: document.implementation.createHTMLDocument(''),
      signal: move.event.signal,
    }),
  )
  document.dispatchEvent(new Event('astro:after-swap'))
  keepMarks()

  // Assert
  expect(marks).toEqual([
    [true, null],
    [true, null],
    [true, 'leaving'],
    [false, 'arrived'],
  ])
})

test('asks for no page once a later move has taken the place of the one under way, and the one called off has come to its end', async () => {
  // Arrange
  markPageMoves(document, window)
  const move = moveTo('/atlas/components/modal')
  document.dispatchEvent(move.event)
  const loaded = move.event.loader()

  // Act
  // As a Back that stays on the page does: the router calls the move off, and begins none that it tells of
  move.abort()
  const isAskedOnceCalledOff = isPageAsked(document)
  move.come(false)
  await loaded
  await settle()

  // Assert
  expect([isAskedOnceCalledOff, isPageAsked(document)]).toEqual([false, false])
})

test('a later move stays asked for when the end of the one it replaced comes late', async () => {
  // Arrange
  markPageMoves(document, window)
  const first = moveTo('/atlas/components/modal')
  const second = moveTo('/atlas/components')
  document.dispatchEvent(first.event)
  const firstLoaded = first.event.loader()

  // Act
  first.abort()
  document.dispatchEvent(second.event)
  void second.event.loader()
  first.come(false)
  await firstLoaded
  await settle()

  // Assert
  expect(isPageAsked(document)).toBe(true)
})

test('a later move stays asked for when the one before it has come so far that its page is still put in place', async () => {
  // Arrange
  markPageMoves(document, window)
  const first = moveTo('/atlas/components/modal')
  const second = moveTo('/atlas/components')
  document.dispatchEvent(first.event)
  const firstLoaded = first.event.loader()
  first.come(true)
  await firstLoaded

  // Act
  // The first page waits for its picture while the reader asks for the second; calling the first off comes too late
  document.dispatchEvent(second.event)
  void second.event.loader()
  document.dispatchEvent(
    Object.assign(new Event('astro:before-swap'), {
      to: new URL('/atlas/components/modal', window.location.href),
      newDocument: document.implementation.createHTMLDocument(''),
      signal: first.event.signal,
    }),
  )
  document.dispatchEvent(new Event('astro:after-swap'))

  // Assert
  expect(isPageAsked(document)).toBe(true)
})

test('asks for no page when the move is kept on the page as it begins, or handed to the browser once its answer is there', async () => {
  // Arrange
  markPageMoves(document, window)
  const keepOnThePage = (event: Event): void => {
    event.preventDefault()
  }
  const asked: boolean[] = []

  // Act
  document.addEventListener('astro:before-preparation', keepOnThePage, {
    once: true,
  })
  document.dispatchEvent(moveTo('#check').event)
  await settle()
  asked.push(isPageAsked(document))
  const file = moveTo('/atlas/components/drawer.md')
  document.dispatchEvent(file.event)
  const loaded = file.event.loader()
  // The answer takes its time, as an answer over the network does: what was checked as the move began is long past
  await settle()
  asked.push(isPageAsked(document))
  file.come(false)
  await loaded
  await settle()
  asked.push(isPageAsked(document))

  // Assert
  expect(asked).toEqual([false, true, false])
})

test("marks the path of the page on screen: on Back it is the other page's only once that page is in place", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  markPageMoves(document, window)
  const paths = [pagePath(window)]

  // Act
  // As the browser does on Back: the address first, the page later
  window.history.replaceState(null, '', '/atlas/components/modal')
  paths.push(pagePath(window))
  document.dispatchEvent(
    Object.assign(new Event('astro:before-swap'), {
      to: new URL('/atlas/components/modal', window.location.href),
      newDocument: document.implementation.createHTMLDocument(''),
      signal: new AbortController().signal,
    }),
  )
  document.dispatchEvent(new Event('astro:after-swap'))
  paths.push(pagePath(window))

  // Assert
  expect(paths).toEqual([
    '/atlas/components/drawer',
    '/atlas/components/drawer',
    '/atlas/components/modal',
  ])
})

test("loads the address's page when the reader comes back to another page's entry without state, which the router ignores", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/modal')
  markPageMoves(document, window)
  const reload = vi
    .spyOn(window.location, 'reload')
    .mockImplementation(() => undefined)
  onTestFinished(() => {
    reload.mockRestore()
    window.history.replaceState(null, '', '/')
  })

  // Act
  // Back to a place on the page itself, then to another page's entry the router knows, then to one without state
  window.history.replaceState(null, '', '/atlas/components/modal#check')
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
  const reloadsOnThePage = reload.mock.calls.length
  window.history.replaceState(null, '', '/atlas/components/drawer')
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 0 } }))
  const reloadsForTheRouter = reload.mock.calls.length
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  // Each test of this file has put the line into the page once more, so there is a call for each of them
  expect([
    reloadsOnThePage,
    reloadsForTheRouter,
    reload.mock.calls.length > 0,
  ]).toEqual([0, 0, true])
})

test('marks the page a move has reached when a title travels to it, one that the two pages carry by the same name, so that its blocks can wait for the title to pass', () => {
  // Arrange
  markPageMoves(document, window)
  onTestFinished(() => {
    document.documentElement.removeAttribute('data-title-travels')
    document.body.replaceChildren()
  })
  const marksAfterMoveTo = (headStyles: string): string | null => {
    const nextDocument = document.implementation.createHTMLDocument('')
    const style = nextDocument.createElement('style')
    style.textContent = headStyles
    nextDocument.head.append(style)
    document.dispatchEvent(
      Object.assign(new Event('astro:before-swap'), {
        to: new URL('/atlas/components/drawer', window.location.href),
        signal: new AbortController().signal,
        newDocument: nextDocument,
      }),
    )
    document.dispatchEvent(new Event('astro:after-swap'))
    return document.documentElement.hasAttribute('data-title-travels')
      ? 'travels'
      : 'stays'
  }
  // An index: the row of each entry carries its title's name
  document.body.innerHTML =
    '<ul><li><span style="view-transition-name: entry-title-drawer"></span></li><li><span style="view-transition-name: entry-title-modal"></span></li></ul>'

  // Act
  const toAPageWithARowTitle = marksAfterMoveTo(
    '#blume-content article > h1 { view-transition-name: entry-title-drawer; }',
  )
  const toAPageWithAnotherTitle = marksAfterMoveTo(
    '#blume-content article > h1 { view-transition-name: entry-title-tooltip; }',
  )
  const toAPageWithNoTitle = marksAfterMoveTo('')

  // Assert
  expect([
    toAPageWithARowTitle,
    toAPageWithAnotherTitle,
    toAPageWithNoTitle,
  ]).toEqual(['travels', 'stays', 'stays'])
})

test('marks the page a move has reached when the page tree is new to the window, so that it can fade in after the page that leaves: from a page without the tree, not from one that has it', () => {
  // Arrange
  markPageMoves(document, window)
  onTestFinished(() => {
    document.documentElement.removeAttribute('data-tree-opens')
    document.body.replaceChildren()
  })
  /** Blume's navigation aside as a page has it: hidden from 64rem on a page at the whole width (`lg:hidden`). */
  const treeOf = (page: Document, className: string): HTMLElement => {
    const aside = page.createElement('aside')
    aside.setAttribute('data-blume-nav-drawer', '')
    aside.className = className
    return aside
  }
  const wholeWidth = 'lg:hidden'
  const withTree = 'lg:sticky'
  const marksAfterMove = (from: string, to: string): string => {
    document.body.replaceChildren(treeOf(document, from))
    const nextDocument = document.implementation.createHTMLDocument('')
    nextDocument.body.replaceChildren(treeOf(nextDocument, to))
    document.dispatchEvent(
      Object.assign(new Event('astro:before-swap'), {
        to: new URL('/atlas/components/drawer', window.location.href),
        signal: new AbortController().signal,
        newDocument: nextDocument,
      }),
    )
    document.dispatchEvent(new Event('astro:after-swap'))
    return document.documentElement.hasAttribute('data-tree-opens')
      ? 'opens'
      : 'stays'
  }

  // Act
  const fromAFrontDoor = marksAfterMove(wholeWidth, withTree)
  const betweenTwoPagesWithTheTree = marksAfterMove(withTree, withTree)
  const toAFrontDoor = marksAfterMove(withTree, wholeWidth)
  const betweenTwoFrontDoors = marksAfterMove(wholeWidth, wholeWidth)

  // Assert
  expect([
    fromAFrontDoor,
    betweenTwoPagesWithTheTree,
    toAFrontDoor,
    betweenTwoFrontDoors,
  ]).toEqual(['opens', 'stays', 'stays', 'stays'])
})

test('marks a page whose island could not start, so that its styles can say so', () => {
  // Arrange
  markPageMoves(document, window)
  onTestFinished(() => {
    document.documentElement.removeAttribute('data-island-failed')
  })
  const island = document.body.appendChild(
    document.createElement('astro-island'),
  )
  const isMarkedBefore =
    document.documentElement.hasAttribute('data-island-failed')

  // Act
  island.dispatchEvent(
    new CustomEvent('astro:hydration-error', { bubbles: true }),
  )

  // Assert
  expect([
    isMarkedBefore,
    document.documentElement.hasAttribute('data-island-failed'),
    island.hasAttribute('data-island-failed'),
  ]).toEqual([false, true, true])
})

/** Waits past the quarter of a second the line gives a page to start leaving before it loads the page again. */
async function pastTheReloadsWait(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 300))
}

/**
 * Dispatches the event Astro's island sends when it could not start, with the error it caught.
 *
 * @param island - The island element.
 * @param message - The error's message, as an engine words it.
 */
function islandFailsWith(island: Element, message: string): void {
  island.dispatchEvent(
    new CustomEvent('astro:hydration-error', {
      bubbles: true,
      detail: { error: new TypeError(message), componentUrl: '/_astro/x.js' },
    }),
  )
}

// protects=a page whose island's script a deploy took away gets the new deploy's page once, and never loops (#467: the
// stage stayed dead and silent); fails_when=the page is not loaded again for a script that did not come, is loaded again
// a second time within 30 seconds, or is loaded again for an error of the island's own code; no_claim=what the page then
// says, which tests/site/stage.spec.ts reads
test("loads the page again once when an island's script did not come, as each engine words it, never twice within 30 seconds, and never for an island's own error", async () => {
  // Arrange
  window.sessionStorage.clear()
  const reload = vi
    .spyOn(window.location, 'reload')
    .mockImplementation(() => undefined)
  onTestFinished(() => {
    reload.mockRestore()
    window.sessionStorage.clear()
    document.documentElement.removeAttribute('data-island-failed')
  })
  markPageMoves(document, window)
  const island = document.body.appendChild(
    document.createElement('astro-island'),
  )
  const reloadsAfter: number[] = []

  // Act
  islandFailsWith(island, 'Cannot read properties of undefined')
  await pastTheReloadsWait()
  reloadsAfter.push(reload.mock.calls.length)
  islandFailsWith(island, 'Failed to fetch dynamically imported module')
  await pastTheReloadsWait()
  reloadsAfter.push(reload.mock.calls.length)
  islandFailsWith(
    island,
    "Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of 'text/html'.",
  )
  await pastTheReloadsWait()
  reloadsAfter.push(reload.mock.calls.length)
  // Half a minute later the guard lets the page load itself again, for Firefox's and WebKit's words too
  for (const message of [
    'error loading dynamically imported module: /_astro/x.js',
    'Importing a module script failed.',
  ]) {
    window.sessionStorage.setItem(
      `design-world:stale-module-reload:${window.location.pathname}`,
      String(Date.now() - 31_000),
    )
    islandFailsWith(island, message)
    await pastTheReloadsWait()
    reloadsAfter.push(reload.mock.calls.length)
  }

  // Assert
  expect(reloadsAfter).toEqual([0, 1, 1, 2, 3])
})

// protects=a reader whose connection dropped keeps the page they read: a script stopped offline looks like one a deploy
// took away, and a reload would give them the browser's offline page (review of #467); fails_when=the page loads itself
// again while the browser is offline; no_claim=what the page says, which tests/site/stage.spec.ts reads
test("does not load the page again for an island's script that did not come while the browser is offline", async () => {
  // Arrange
  window.sessionStorage.clear()
  const reload = vi
    .spyOn(window.location, 'reload')
    .mockImplementation(() => undefined)
  const offline = vi
    .spyOn(window.navigator, 'onLine', 'get')
    .mockReturnValue(false)
  onTestFinished(() => {
    reload.mockRestore()
    offline.mockRestore()
    window.sessionStorage.clear()
    document.documentElement.removeAttribute('data-island-failed')
  })
  markPageMoves(document, window)
  const island = document.body.appendChild(
    document.createElement('astro-island'),
  )

  // Act
  islandFailsWith(island, 'Failed to fetch dynamically imported module')
  await pastTheReloadsWait()

  // Assert
  expect([
    reload.mock.calls.length,
    island.hasAttribute('data-island-failed'),
  ]).toEqual([0, true])
})

test('loads the page again on a press of a control marked to do so, whether or not an island answers it', () => {
  // Arrange
  const reload = vi
    .spyOn(window.location, 'reload')
    .mockImplementation(() => undefined)
  onTestFinished(() => {
    reload.mockRestore()
  })
  markPageMoves(document, window)
  const button = document.body.appendChild(document.createElement('button'))
  button.setAttribute('data-reload-page', '')
  const words = button.appendChild(document.createElement('span'))
  const other = document.body.appendChild(document.createElement('button'))

  // Act
  other.click()
  const callsAfterAnotherPress = reload.mock.calls.length
  words.click()

  // Assert
  expect(callsAfterAnotherPress).toBe(0)
  expect(reload).toHaveBeenCalled()
})

test("where no line has marked a page, its path is the address's and no page is asked for", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components')

  // Act
  const path = pagePath(window)

  // Assert
  expect([path, isPageAsked(document)]).toEqual(['/atlas/components', false])
})

test('keeps each statement on a line of its own, without a branch or a comment, applied to the document and the window', () => {
  // Arrange
  const branch = /\bif\b|\?|&&|\|\||\bswitch\b/u

  // Act
  const line = PAGE_MOVES_LINE

  // Assert
  expect([
    line.includes('\n'),
    line.includes('//'),
    branch.test(line),
    line.endsWith(')(document, window)'),
  ]).toEqual([true, false, false, true])
})
