// @vitest-environment happy-dom
import { beforeEach, expect, test } from 'vitest'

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
  readonly event: Event & { loader: () => Promise<void> }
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
  for (const name of ['data-page-asked', 'data-page-move', 'data-page-path']) {
    document.documentElement.removeAttribute(name)
  }
})

test('marks another page as asked for until it is in place, and the page as left and arrived at on the way', async () => {
  // Arrange
  markPageMoves(document)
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
  markPageMoves(document)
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
  markPageMoves(document)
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

test('asks for no page when the move is kept on the page as it begins, or handed to the browser once its answer is there', async () => {
  // Arrange
  markPageMoves(document)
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
  markPageMoves(document)
  const paths = [pagePath(window)]

  // Act
  // As the browser does on Back: the address first, the page later
  window.history.replaceState(null, '', '/atlas/components/modal')
  paths.push(pagePath(window))
  document.dispatchEvent(
    Object.assign(new Event('astro:before-swap'), {
      to: new URL('/atlas/components/modal', window.location.href),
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

test("where no line has marked a page, its path is the address's and no page is asked for", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components')

  // Act
  const path = pagePath(window)

  // Assert
  expect([path, isPageAsked(document)]).toEqual(['/atlas/components', false])
})

test('is one line without a branch, applied to the document', () => {
  // Arrange
  const branch = /\bif\b|\?|&&|\|\||\bswitch\b/u

  // Act
  const line = PAGE_MOVES_LINE

  // Assert
  expect([
    line.includes('\n'),
    line.includes('//'),
    branch.test(line),
    line.endsWith(')(document)'),
  ]).toEqual([false, false, false, true])
})
