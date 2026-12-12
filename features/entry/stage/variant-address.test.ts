// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { markVariantFromAddress } from '../variant-address-line.ts'

import {
  VARIANT_ATTRIBUTE,
  addressWithVariant,
  askedVariantId,
  historyMovesSoFar,
  keepSamePageHistoryInPlace,
  keepSamePageLinksInPlace,
  replaceUnknownVariantAddress,
  selectVariant,
  selectedVariantId,
  subscribeToVariantAddress,
} from './variant-address.ts'

/** The Drawer's variants, the default first. */
const DRAWER_VARIANTS = ['drawer--overlay', 'drawer--push', 'drawer--inline']

// The inline head line is on every page, before any other script: it hands the moves through history on
markVariantFromAddress(document, window)

test('shows the variant an entry address names', () => {
  // Arrange
  const asked = 'drawer--push'

  // Act
  const variantId = selectedVariantId(asked, DRAWER_VARIANTS)

  // Assert
  expect(variantId).toBe('drawer--push')
})

test('falls back to the first variant without an error for no id, an unknown id or an unpublished one', () => {
  // Arrange
  const askedIds = [null, 'null', '', 'drawer--gone', 'modal--confirm']

  // Act
  const variantIds = askedIds.map((asked) =>
    selectedVariantId(asked, DRAWER_VARIANTS),
  )

  // Assert
  expect(variantIds).toEqual([
    'drawer--overlay',
    'drawer--overlay',
    'drawer--overlay',
    'drawer--overlay',
    'drawer--overlay',
  ])
})

test('shows no variant on an entry whose build shows none', () => {
  // Arrange
  const asked = 'drawer--push'

  // Act
  const variantId = selectedVariantId(asked, [])

  // Assert
  expect(variantId).toBeUndefined()
})

test('writes the address of the page on another variant, keeping its other parameters and its fragment', () => {
  // Arrange
  const href =
    'https://design-world.example/atlas/components/drawer?variant=drawer--overlay&utm=x#read'

  // Act
  const address = addressWithVariant(href, 'drawer--push')

  // Assert
  expect(address).toBe(
    'https://design-world.example/atlas/components/drawer?variant=drawer--push&utm=x#read',
  )
})

test('switches the variant in place: the address, the mark on <html>, and no new history entry', () => {
  // Arrange
  window.history.replaceState({ index: 3 }, '', '/atlas/components/drawer')
  const historyLength = window.history.length

  // Act
  selectVariant(window, 'drawer--push', '/atlas/components/drawer')

  // Assert
  expect([
    window.location.search,
    document.documentElement.getAttribute(VARIANT_ATTRIBUTE),
    window.history.length,
    window.history.state,
  ]).toEqual([
    '?variant=drawer--push',
    'drawer--push',
    historyLength,
    { index: 3 },
  ])
})

test("tells the stage's store when the stage switches the variant and when history moves", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const asked: (string | null)[] = []
  onTestFinished(keepSamePageHistoryInPlace(window))
  onTestFinished(
    subscribeToVariantAddress(window, () => {
      asked.push(askedVariantId(window))
    }),
  )

  // Act
  selectVariant(window, 'drawer--inline', '/atlas/components/drawer')
  window.history.replaceState(
    window.history.state,
    '',
    '?variant=drawer--overlay',
  )
  window.dispatchEvent(new PopStateEvent('popstate'))

  // Assert
  expect(asked).toEqual(['drawer--inline', 'drawer--overlay'])
})

test('a move through history to another page leaves the variant on the stage until that page is there', () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  document.documentElement.setAttribute(VARIANT_ATTRIBUTE, 'drawer--push')
  let changes = 0
  onTestFinished(keepSamePageHistoryInPlace(window))
  onTestFinished(
    subscribeToVariantAddress(window, () => {
      changes += 1
    }),
  )

  // Act
  window.history.replaceState(null, '', '/atlas/components')
  window.dispatchEvent(new PopStateEvent('popstate'))

  // Assert
  expect([changes, askedVariantId(window)]).toEqual([0, 'drawer--push'])
})

test('asks for the variant the address names where the inline head line has not marked the page', () => {
  // Arrange
  document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
  const asked: (string | null)[] = []

  // Act
  // The two addresses a reader can open: one that names a variant, and one that does not
  for (const search of ['?variant=drawer--push', '?']) {
    window.history.replaceState(null, '', `/atlas/components/drawer${search}`)
    asked.push(askedVariantId(window))
  }

  // Assert
  expect(asked).toEqual(['drawer--push', null])
})

test('shows every variant a reader switches to, however fast, and leaves the router the history calls a browser allows', async () => {
  // Arrange
  vi.useFakeTimers()
  const replaceState = vi.spyOn(window.history, 'replaceState')
  onTestFinished(() => {
    replaceState.mockRestore()
    vi.useRealTimers()
  })
  // A module of its own, whose count of writes starts at none: another test's writes count for nothing here
  vi.resetModules()
  const fresh = await import('./variant-address.ts')
  window.history.replaceState(null, '', '/atlas/components/drawer')
  replaceState.mockClear()
  const shown = new Set<string | null>()

  // Act
  // A hundred and twenty switches in four seconds, as a key held down would make them
  for (let press = 0; press < 120; press += 1) {
    fresh.selectVariant(
      window,
      press % 2 === 0 ? 'drawer--push' : 'drawer--inline',
      '/atlas/components/drawer',
    )
    shown.add(fresh.askedVariantId(window))
    vi.advanceTimersByTime(33)
  }
  const callsWhileSwitching = replaceState.mock.calls.length
  vi.advanceTimersByTime(10_000)

  // Assert
  expect([
    [...shown],
    callsWhileSwitching,
    fresh.askedVariantId(window),
    window.location.search,
  ]).toEqual([
    ['drawer--push', 'drawer--inline'],
    40,
    'drawer--inline',
    '?variant=drawer--inline',
  ])
})

test('an address that had to wait is not written once another page is there', async () => {
  // Arrange
  vi.useFakeTimers()
  onTestFinished(() => {
    vi.useRealTimers()
    window.history.replaceState(null, '', '/')
  })
  vi.resetModules()
  const fresh = await import('./variant-address.ts')
  window.history.replaceState(null, '', '/atlas/components/drawer')
  // Forty switches use the stage's share up, so the next one's address waits
  for (let press = 0; press < 40; press += 1) {
    fresh.selectVariant(window, 'drawer--push', '/atlas/components/drawer')
  }
  fresh.selectVariant(window, 'drawer--inline', '/atlas/components/drawer')

  // Act
  window.history.replaceState(null, '', '/atlas/components/modal')
  vi.advanceTimersByTime(10_000)

  // Assert
  expect(window.location.pathname + window.location.search).toBe(
    '/atlas/components/modal',
  )
})

test('an address that had to wait is not written once a move through history shows another variant', async () => {
  // Arrange
  vi.useFakeTimers()
  vi.resetModules()
  const fresh = await import('./variant-address.ts')
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const stop = fresh.keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    vi.useRealTimers()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  // Forty switches use the stage's share up, so the next one's address waits
  for (let press = 0; press < 40; press += 1) {
    fresh.selectVariant(window, 'drawer--push', '/atlas/components/drawer')
  }
  fresh.selectVariant(window, 'drawer--inline', '/atlas/components/drawer')

  // Act
  // Back to an entry of this page on another variant, as a browser does it: the address first, then the move
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--overlay',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))
  vi.advanceTimersByTime(10_000)

  // Assert
  expect([window.location.search, fresh.askedVariantId(window)]).toEqual([
    '?variant=drawer--overlay',
    'drawer--overlay',
  ])
})

test('stops telling the store once it unsubscribes', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  let changes = 0
  const unsubscribe = subscribeToVariantAddress(window, () => {
    changes += 1
  })
  unsubscribe()

  // Act
  selectVariant(window, 'drawer--overlay', '/atlas/components/drawer')

  // Assert
  expect(changes).toBe(0)
})

test('once the address was changed, a link to a place on the page is left to the browser, which moves there in place', () => {
  // Arrange
  window.history.replaceState(
    { index: 3 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const stop = keepSamePageLinksInPlace(window)
  onTestFinished(() => {
    stop()
    window.history.replaceState(null, '', '/')
  })
  const toTheSideColumn = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side',
        window.location.href,
      ),
    },
  )

  // Act
  document.dispatchEvent(toTheSideColumn)

  // Assert
  expect(toTheSideColumn.defaultPrevented).toBe(true)
})

test("leaves to the router a navigation to another page, to another variant of this page, or to this page's top", () => {
  // Arrange
  window.history.replaceState(
    { index: 3 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const stop = keepSamePageLinksInPlace(window)
  onTestFinished(() => {
    stop()
    window.history.replaceState(null, '', '/')
  })
  const navigations = [
    '/atlas/components/modal#check',
    '/atlas/components/drawer?variant=drawer--inline#check',
    '/atlas/components/drawer#check',
    '/atlas/components/drawer?variant=drawer--push',
  ].map((address) =>
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(address, window.location.href),
    }),
  )

  // Act
  // Each navigation reaches the listener in turn
  for (const navigation of navigations) {
    document.dispatchEvent(navigation)
  }

  // Assert
  expect(navigations.map((navigation) => navigation.defaultPrevented)).toEqual([
    false,
    false,
    false,
    false,
  ])
})

test("gives the entry the browser adds for the fragment the router's state of the entry it came from", async () => {
  // Arrange
  window.history.replaceState(
    { index: 3, scrollX: 0, scrollY: 120 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const stop = keepSamePageLinksInPlace(window)
  onTestFinished(() => {
    stop()
    window.history.replaceState(null, '', '/')
  })
  document.dispatchEvent(
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#check',
        window.location.href,
      ),
    }),
  )

  // Act
  // As the browser does for a fragment, once the router has handed the navigation over: a new entry without state
  window.history.pushState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push#check',
  )
  await new Promise((resolve) => setTimeout(resolve, 0))

  // Assert
  expect(window.history.state).toEqual({ index: 3, scrollX: 0, scrollY: 120 })
})

test("keeps the router's state when a link goes to the place the address already ends in", async () => {
  // Arrange
  window.history.replaceState(
    { index: 3, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side',
  )
  const stop = keepSamePageLinksInPlace(window)
  onTestFinished(() => {
    stop()
    window.history.replaceState(null, '', '/')
  })
  const toTheSamePlace = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    { to: new URL(window.location.href) },
  )
  document.dispatchEvent(toTheSamePlace)

  // Act
  // As a browser that follows the HTML steps does for the same address again: the entry stays, its state goes
  window.history.replaceState(null, '')
  await new Promise((resolve) => setTimeout(resolve, 0))

  // Assert
  expect([toTheSamePlace.defaultPrevented, window.history.state]).toEqual([
    true,
    { index: 3, scrollX: 0, scrollY: 0 },
  ])
})

test('leaves a move through history to the router, also to an address that ends in a place on this page', () => {
  // Arrange
  // Back from Modal: the address is already the Drawer's, while Modal is still the page on screen
  window.history.replaceState(
    { index: 1 },
    '',
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  const stop = keepSamePageLinksInPlace(window)
  onTestFinished(() => {
    stop()
    window.history.replaceState(null, '', '/')
  })
  const back = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    {
      from: new URL('/atlas/components/modal', window.location.href),
      to: new URL(window.location.href),
      navigationType: 'traverse',
    },
  )

  // Act
  document.dispatchEvent(back)

  // Assert
  expect(back.defaultPrevented).toBe(false)
})

test('stops keeping links in place once it is stopped', () => {
  // Arrange
  window.history.replaceState(
    { index: 3 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  onTestFinished(() => {
    window.history.replaceState(null, '', '/')
  })
  const stop = keepSamePageLinksInPlace(window)
  const toTheChecks = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#check',
        window.location.href,
      ),
    },
  )

  // Act
  stop()
  document.dispatchEvent(toTheChecks)

  // Assert
  expect(toTheChecks.defaultPrevented).toBe(false)
})

test('gives no state back once it is stopped, though it kept a link in place just before', async () => {
  // Arrange
  window.history.replaceState(
    { index: 3 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  onTestFinished(() => {
    window.history.replaceState(null, '', '/')
  })
  const stop = keepSamePageLinksInPlace(window)
  document.dispatchEvent(
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#check',
        window.location.href,
      ),
    }),
  )

  // Act
  // The stage goes (the router swapped another page in) before the task runs
  stop()
  window.history.replaceState(null, '', '/atlas/components/modal')
  await new Promise((resolve) => setTimeout(resolve, 0))

  // Assert
  expect(window.history.state).toBeNull()
})

test("keeps a move through history that stays on the stage's page from the router, and shows the variant the address names", () => {
  // Arrange
  window.history.replaceState(
    { index: 1, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const stop = keepSamePageHistoryInPlace(window)
  let movesTheRouterSaw = 0
  const router = (): void => {
    movesTheRouterSaw += 1
  }
  let movesTheStageSaw = 0
  const stage = (): void => {
    movesTheStageSaw += 1
  }
  window.addEventListener('popstate', router)
  window.addEventListener('design-world:variant-change', stage)
  onTestFinished(() => {
    stop()
    window.removeEventListener('popstate', router)
    window.removeEventListener('design-world:variant-change', stage)
    document.documentElement.removeAttribute('data-entry-variant')
    window.history.replaceState(null, '', '/')
  })

  // Act
  // As the browser does on Back: the address first, then the event
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect([
    movesTheRouterSaw,
    movesTheStageSaw,
    document.documentElement.getAttribute('data-entry-variant'),
  ]).toEqual([0, 1, 'drawer--push'])
})

test('a move through history that stays on the page goes back to where the page was scrolled to', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const scrolls: unknown[] = []
  const scrollTo = vi
    .spyOn(window, 'scrollTo')
    .mockImplementation((options) => {
      scrolls.push(options)
    })
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    scrollTo.mockRestore()
    document.documentElement.removeAttribute('data-entry-variant')
    window.history.replaceState(null, '', '/')
  })

  // Act
  // One entry with a position, one whose state is not the router's, and one without state
  window.dispatchEvent(
    new PopStateEvent('popstate', {
      state: { index: 1, scrollX: 0, scrollY: 640 },
    }),
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(scrolls).toEqual([{ left: 0, top: 640, behavior: 'instant' }])
})

test('leaves a move through history to another page to the router', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const stop = keepSamePageHistoryInPlace(window)
  let movesTheRouterSaw = 0
  const router = (): void => {
    movesTheRouterSaw += 1
  }
  window.addEventListener('popstate', router)
  onTestFinished(() => {
    stop()
    window.removeEventListener('popstate', router)
    window.history.replaceState(null, '', '/')
  })

  // Act
  window.history.replaceState(null, '', '/atlas/components')
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 0 } }))

  // Assert
  expect(movesTheRouterSaw).toBe(1)
})

test('leaves every move to the router while it is on its way to another page, and keeps moves again once it has arrived', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const stop = keepSamePageHistoryInPlace(window)
  const movesTheRouterSaw: string[] = []
  let moment = 'on its way'
  const router = (): void => {
    movesTheRouterSaw.push(moment)
  }
  window.addEventListener('popstate', router)
  onTestFinished(() => {
    stop()
    window.removeEventListener('popstate', router)
    document.documentElement.removeAttribute('data-entry-variant')
    document.documentElement.removeAttribute('data-page-asked')
    window.history.replaceState(null, '', '/')
  })

  // Act
  // As the inline head line marks it from the press on a link on
  document.documentElement.toggleAttribute('data-page-asked', true)
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))
  // The window's own load event ends in this one too, whatever the router is on its way to
  moment = 'on its way, with the window loaded'
  document.dispatchEvent(new Event('astro:page-load'))
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))
  moment = 'arrived'
  document.documentElement.toggleAttribute('data-page-asked', false)
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect(movesTheRouterSaw).toEqual([
    'on its way',
    'on its way, with the window loaded',
  ])
})

test('a stage that arrives while the router is on its way leaves every move to it as well', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  document.documentElement.toggleAttribute('data-page-asked', true)
  let movesTheRouterSaw = 0
  const router = (): void => {
    movesTheRouterSaw += 1
  }

  // Act
  const stop = keepSamePageHistoryInPlace(window)
  window.addEventListener('popstate', router)
  onTestFinished(() => {
    stop()
    window.removeEventListener('popstate', router)
    document.documentElement.removeAttribute('data-page-asked')
    window.history.replaceState(null, '', '/')
  })
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect(movesTheRouterSaw).toBe(1)
})

test('a stage that arrives while Back to another page is on its way leaves moves on that page to the router', () => {
  // Arrange
  // The address is the other page's already, the page on screen is still this one
  window.history.replaceState(null, '', '/atlas/components/modal')
  document.documentElement.setAttribute(
    'data-page-path',
    '/atlas/components/drawer',
  )
  let movesTheRouterSaw = 0
  const router = (): void => {
    movesTheRouterSaw += 1
  }

  // Act
  const stop = keepSamePageHistoryInPlace(window)
  window.addEventListener('popstate', router)
  onTestFinished(() => {
    stop()
    window.removeEventListener('popstate', router)
    document.documentElement.removeAttribute('data-page-path')
    window.history.replaceState(null, '', '/')
  })
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect(movesTheRouterSaw).toBe(1)
})

test("while Back to another page is on its way, a switch changes the stage and not that page's address, nor does a link to a place on it", () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  document.documentElement.setAttribute(
    'data-page-path',
    '/atlas/components/drawer',
  )
  const stop = keepSamePageLinksInPlace(window)
  onTestFinished(() => {
    stop()
    document.documentElement.removeAttribute('data-page-path')
    document.documentElement.removeAttribute('data-entry-variant')
    window.history.replaceState(null, '', '/')
  })
  window.history.replaceState(null, '', '/atlas/components/modal')
  const toTheSideColumn = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    {
      to: new URL(
        '/atlas/components/modal#drawer-first-screen-side',
        window.location.href,
      ),
    },
  )

  // Act
  selectVariant(window, 'drawer--push', '/atlas/components/drawer')
  document.dispatchEvent(toTheSideColumn)

  // Assert
  expect([
    window.location.pathname + window.location.search,
    askedVariantId(window),
    toTheSideColumn.defaultPrevented,
  ]).toEqual(['/atlas/components/modal', 'drawer--push', false])
})

test('a switch asked for on a page that is no longer on screen changes nothing on the page there: neither its mark nor its address', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/modal')
  document.documentElement.setAttribute(
    'data-page-path',
    '/atlas/components/modal',
  )
  document.documentElement.setAttribute(VARIANT_ATTRIBUTE, 'null')
  let changes = 0
  const unsubscribe = subscribeToVariantAddress(window, () => {
    changes += 1
  })
  onTestFinished(() => {
    unsubscribe()
    document.documentElement.removeAttribute('data-page-path')
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })

  // Act
  selectVariant(window, 'drawer--push', '/atlas/components/drawer')

  // Assert
  expect([
    window.location.pathname + window.location.search,
    document.documentElement.getAttribute(VARIANT_ATTRIBUTE),
    changes,
  ]).toEqual(['/atlas/components/modal', 'null', 0])
})

test('keeps no move from the router once it is stopped', () => {
  // Arrange
  window.history.replaceState(null, '', '/atlas/components/drawer')
  const stop = keepSamePageHistoryInPlace(window)
  let movesTheRouterSaw = 0
  const router = (): void => {
    movesTheRouterSaw += 1
  }
  window.addEventListener('popstate', router)
  onTestFinished(() => {
    window.removeEventListener('popstate', router)
    window.history.replaceState(null, '', '/')
  })

  // Act
  stop()
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect(movesTheRouterSaw).toBe(1)
})

test('counts Back or Forward to an entry without state, as one the browser made for a place on the page before the stage was there, as a move through history', () => {
  // Arrange
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // As the browser does on Back to such an entry: the address first, then the event, with no state
  window.history.replaceState(null, '', '/atlas/components/drawer#check')
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(1)
})

test('does not count the move to a place on this page that a link makes, so that a switch on its way still comes', () => {
  // Arrange
  window.history.replaceState(
    { index: 3, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const stopLinks = keepSamePageLinksInPlace(window)
  const stopHistory = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stopLinks()
    stopHistory()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  document.dispatchEvent(
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#check',
        window.location.href,
      ),
    }),
  )
  // As the browser does for a fragment, once the router has handed the navigation over: a new entry without state,
  // and its event
  window.history.pushState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push#check',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test('does not count the move to a place on this page that a link makes when the browser fires its popstate twice, as Firefox 162 does, so that a switch on its way still comes', () => {
  // Arrange
  window.history.replaceState(
    { index: 3, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const stopLinks = keepSamePageLinksInPlace(window)
  const stopHistory = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stopLinks()
    stopHistory()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  document.dispatchEvent(
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#check',
        window.location.href,
      ),
    }),
  )
  // As Firefox 162 does for a fragment: one new entry without state, and its event twice in the same task
  window.history.pushState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push#check',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test('counts Back that comes in a task after the move of a link to a place on this page, though Back goes to an entry without state of that address', async () => {
  // Arrange
  window.history.replaceState(
    { index: 3, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  const stopLinks = keepSamePageLinksInPlace(window)
  const stopHistory = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stopLinks()
    stopHistory()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  document.dispatchEvent(
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#check',
        window.location.href,
      ),
    }),
  )
  window.history.pushState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push#check',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
  const movesBefore = historyMovesSoFar()

  // Act
  // A later task: Back (or Forward) to an entry of the same address without state is the reader's move
  await new Promise((resolve) => setTimeout(resolve, 0))
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(1)
})

test('does not count the move to a place on this page that a followed link makes where the router leaves the link to the browser, so that a switch on its way still comes', () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#check')
  // The browser's own move is left out: the test makes it below, as the browser does
  link.addEventListener('click', (event) => {
    event.preventDefault()
  })
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  link.click()
  // As the browser does for a fragment the router leaves to it: a new entry without state, and its event
  window.history.pushState(null, '', '/atlas/components/drawer#check')
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test('does not count the move to a place on this page that a link the browser follows by itself makes, so that a switch on its way still comes', () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#check')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // The test's DOM follows the press as the browser does, with a new entry without state for the fragment; the browser
  // reports that move at once, in the press's own task, which the test does for it
  link.click()
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect([
    window.location.pathname + window.location.hash,
    historyMovesSoFar() - movesBefore,
  ]).toEqual(['/atlas/components/drawer#check', 0])
})

test('does not count the move to a place on this page of a link whose target is this tab, so that a switch on its way still comes', () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const counted: number[] = []

  // Act
  // Each target that names the tab the link is in (this window is the top one), in any case
  for (const target of ['_self', '_SELF', '_top', '_parent']) {
    const link = document.body.appendChild(document.createElement('a'))
    link.setAttribute('href', '#check')
    link.setAttribute('target', target)
    const movesBefore = historyMovesSoFar()
    // The press as the browser hands it to the page; the test's DOM would follow a mouse event itself, so the press
    // comes as a plain event with its button and keys, and the test makes the browser's move: a new entry without
    // state, and its event
    link.dispatchEvent(
      Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
        button: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
      }),
    )
    window.history.pushState(null, '', '/atlas/components/drawer#check')
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    counted.push(historyMovesSoFar() - movesBefore)
    link.remove()
  }

  // Assert
  expect(counted).toEqual([0, 0, 0, 0])
})

test("does not count the move to a place on this page of a link whose target is this tab's own name, so that a switch on its way still comes", () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  window.name = 'reader'
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#check')
  link.setAttribute('target', 'reader')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    window.name = ''
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // The press as the browser hands it to the page; the test's DOM would follow a mouse event itself, so the press comes
  // as a plain event with its button and keys, and the test makes the browser's move: a new entry without state, and
  // its event
  link.dispatchEvent(
    Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
      button: 0,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
    }),
  )
  window.history.pushState(null, '', '/atlas/components/drawer#check')
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test("counts Back to the address of a link to a place on the page whose target is this tab's name in other letters, the name of another tab, so that a switch on its way is called off", () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  window.name = 'reader'
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#drawer-first-screen-side')
  link.setAttribute('target', 'Reader')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    window.name = ''
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // The press as the browser hands it to the page, which opens the link in the tab named Reader; then Back to an entry
  // of the side column's address without state, at once, as nothing the press announced is left to wait for
  link.dispatchEvent(
    Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
      button: 0,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
    }),
  )
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(1)
})

test("does not count the move to a place on this page of a link whose target is this tab's own name, though it says noopener or noreferrer, which Chromium, Firefox and WebKit follow in this tab all the same, so that a switch on its way still comes", () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  window.name = 'reader'
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    window.name = ''
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const counted: number[] = []

  // Act
  // Each way a link says that the tab it opens gets no opener, in any case, alone or among other link types
  for (const rel of [
    'noopener',
    'noreferrer',
    'NoOpener',
    'external noreferrer',
  ]) {
    const link = document.body.appendChild(document.createElement('a'))
    link.setAttribute('href', '#check')
    link.setAttribute('target', 'reader')
    link.setAttribute('rel', rel)
    const movesBefore = historyMovesSoFar()
    // The press as the browser hands it to the page; the test's DOM would follow a mouse event itself, so the press
    // comes as a plain event with its button and keys, and the test makes the browser's move in this tab: a new entry
    // without state, and its event
    link.dispatchEvent(
      Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
        button: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
      }),
    )
    window.history.pushState(null, '', '/atlas/components/drawer#check')
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    counted.push(historyMovesSoFar() - movesBefore)
    link.remove()
  }

  // Assert
  expect(counted).toEqual([0, 0, 0, 0])
})

test('does not count the move to a place on this page that the browser makes in a task of its own after the press, as Firefox does, so that a switch on its way still comes', async () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#check')
  link.setAttribute('target', '_top')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // The press as the browser hands it to the page, which leaves it to the browser; the browser moves to the place in
  // the task after the press, as Firefox does: a new entry without state, and its event
  link.dispatchEvent(
    Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
      button: 0,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
    }),
  )
  await new Promise((resolve) => setTimeout(resolve, 0))
  window.history.pushState(null, '', '/atlas/components/drawer#check')
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test('counts Back to the address of a link to a place on the page that the browser was to follow in this tab and never moved for, once the task after the press is over, so that a switch on its way is called off', async () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer#check',
  )
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#drawer-first-screen-side')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  // The test's DOM tells of a new fragment a task after any change of the address, also one that history was told to
  // replace: what it tells of the addresses before this one is told before the press
  await new Promise((resolve) => setTimeout(resolve, 0))
  const movesBefore = historyMovesSoFar()

  // Act
  // The press as the browser hands it to the page, and no move for it; Back comes once the task after the press is
  // over, to an entry of the side column's address without state
  link.dispatchEvent(
    Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
      button: 0,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
    }),
  )
  await new Promise((resolve) => setTimeout(resolve, 0))
  await new Promise((resolve) => setTimeout(resolve, 0))
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(1)
})

test('does not count the moves of two links to places on this page followed one right after the other, each made in the task after its press as Firefox makes them, so that a switch on its way still comes', async () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const toTheChecks = document.body.appendChild(document.createElement('a'))
  toTheChecks.setAttribute('href', '#check')
  toTheChecks.setAttribute('target', '_top')
  const toTheSideColumn = document.body.appendChild(document.createElement('a'))
  toTheSideColumn.setAttribute('href', '#drawer-first-screen-side')
  toTheSideColumn.setAttribute('target', '_top')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    toTheChecks.remove()
    toTheSideColumn.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // Each press as the browser hands it to the page, which leaves it to the browser, and the browser's move in the task
  // after it: a new entry without state, and its event; the second press comes right after the first move
  for (const [link, address] of [
    [toTheChecks, '/atlas/components/drawer#check'],
    [toTheSideColumn, '/atlas/components/drawer#drawer-first-screen-side'],
  ] as const) {
    link.dispatchEvent(
      Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
        button: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    window.history.pushState(null, '', address)
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
  }

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test("counts Back to the address of a link to a place on the page without a target of its own, which the browser follows in another tab that the document's <base target> names, once the press is over, so that a switch on its way is called off", async () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer#check',
  )
  window.name = 'reader'
  const base = document.head.appendChild(document.createElement('base'))
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#drawer-first-screen-side')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    base.remove()
    link.remove()
    window.name = ''
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  // The test's DOM tells of a new fragment a task after any change of the address, also one that history was told to
  // replace: what it tells of the addresses before this one is told before the presses
  await new Promise((resolve) => setTimeout(resolve, 0))
  const counted: number[] = []

  // Act
  // Each target that names another tab than this one, named reader: a new one, another name, the same in other letters
  for (const target of ['_blank', 'another-window', 'Reader']) {
    base.setAttribute('target', target)
    const movesBefore = historyMovesSoFar()
    // The press as the browser hands it to the page, which no script takes, and no move for it in this tab; Back comes
    // once the press is over, to an entry of the side column's address without state
    link.dispatchEvent(
      Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
        button: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    window.history.replaceState(
      null,
      '',
      '/atlas/components/drawer#drawer-first-screen-side',
    )
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    counted.push(historyMovesSoFar() - movesBefore)
  }

  // Assert
  expect(counted).toEqual([1, 1, 1])
})

test("does not count the move to a place on this page of a link without a target of its own whose document's <base target> names this tab, made in the task after the press as Firefox makes it, so that a switch on its way still comes", async () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  window.name = 'reader'
  const base = document.head.appendChild(document.createElement('base'))
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#check')
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    base.remove()
    link.remove()
    window.name = ''
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const counted: number[] = []

  // Act
  // Each target that names this tab, named reader in the top window: a keyword in any case, or its own name
  for (const target of ['_self', '_TOP', 'reader']) {
    base.setAttribute('target', target)
    const movesBefore = historyMovesSoFar()
    // The press as the browser hands it to the page, which no script takes; the browser moves to the place in the task
    // after the press, as Firefox does: a new entry without state, and its event
    link.dispatchEvent(
      Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
        button: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    window.history.pushState(null, '', '/atlas/components/drawer#check')
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    counted.push(historyMovesSoFar() - movesBefore)
  }

  // Assert
  expect(counted).toEqual([0, 0, 0])
})

test("does not count the move to a place on this page of a link without a target of its own that the router takes into this tab, though the document's <base target> names another tab, so that a switch on its way still comes", () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer',
  )
  const base = document.head.appendChild(document.createElement('base'))
  base.setAttribute('target', '_blank')
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#check')
  // As Astro's router takes a link without a target of its own, whatever <base target> says: it calls the press off,
  // moves to the place itself, and replays the move, as it does for a place on the page it is on
  const router = (event: Event): void => {
    event.preventDefault()
    window.history.pushState({ index: 1 }, '', '/atlas/components/drawer#check')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
  document.addEventListener('click', router)
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    document.removeEventListener('click', router)
    base.remove()
    link.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const movesBefore = historyMovesSoFar()

  // Act
  // The press as the browser hands it to the page, which the router then takes
  link.dispatchEvent(
    Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
      button: 0,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
    }),
  )

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(0)
})

test('counts Back to the address of a link to a place on the page that the reader opened elsewhere (with a modifier key, another button, its target, or as a download), so that a switch on its way is called off', () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer#check',
  )
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  const presses: readonly {
    readonly keys: Partial<
      Pick<MouseEvent, 'button' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>
    >
    readonly attributes: Readonly<Record<string, string>>
  }[] = [
    // Another tab, a window, a download: what Ctrl, Meta, Shift and Alt ask the browser for
    { keys: { ctrlKey: true }, attributes: {} },
    { keys: { metaKey: true }, attributes: {} },
    { keys: { shiftKey: true }, attributes: {} },
    { keys: { altKey: true }, attributes: {} },
    // The middle button
    { keys: { button: 1 }, attributes: {} },
    { keys: {}, attributes: { target: '_blank' } },
    { keys: {}, attributes: { target: 'another-window' } },
    { keys: {}, attributes: { download: '' } },
  ]
  const counted: number[] = []

  // Act
  // Each press on a link to the side column, which the browser opens elsewhere, then Back to an entry of the side column's address
  // without state; Back comes at once, as nothing the press announced is left to wait for
  for (const { keys, attributes } of presses) {
    const link = document.body.appendChild(document.createElement('a'))
    link.setAttribute('href', '#drawer-first-screen-side')
    // The link's own attributes: its target, or that it downloads
    for (const [name, value] of Object.entries(attributes)) {
      link.setAttribute(name, value)
    }
    const movesBefore = historyMovesSoFar()
    // The press as the browser hands it to the page; the test's DOM would follow a mouse event in this window whatever
    // its keys, so the press comes as a plain event with its button and keys
    link.dispatchEvent(
      Object.assign(new Event('click', { bubbles: true, cancelable: true }), {
        button: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        ...keys,
      }),
    )
    window.history.replaceState(
      null,
      '',
      '/atlas/components/drawer#drawer-first-screen-side',
    )
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    counted.push(historyMovesSoFar() - movesBefore)
    link.remove()
  }

  // Assert
  expect(counted).toEqual([1, 1, 1, 1, 1, 1, 1, 1])
})

test('counts Back to the address of a link to a place on the page whose press a script called off, once the press is over, so that a switch on its way is called off', async () => {
  // Arrange
  window.history.replaceState(
    { index: 0, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer#check',
  )
  const link = document.body.appendChild(document.createElement('a'))
  link.setAttribute('href', '#drawer-first-screen-side')
  // A script of the page calls the press off: the browser moves nowhere
  link.addEventListener('click', (event) => {
    event.preventDefault()
  })
  const stop = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stop()
    link.remove()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  // The test's DOM tells of a new fragment a task after any change of the address, also one that history was told to
  // replace: what it tells of the addresses before this one is told before the press
  await new Promise((resolve) => setTimeout(resolve, 0))
  const movesBefore = historyMovesSoFar()

  // Act
  link.click()
  // The press is over: Back comes later, to an entry of the side column's address without state
  await new Promise((resolve) => setTimeout(resolve, 0))
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer#drawer-first-screen-side',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(1)
})

test("counts Back to the address of a place on this page that the router handed to the browser, once that is over without the browser's move there", async () => {
  // Arrange
  window.history.replaceState(
    { index: 3, scrollX: 0, scrollY: 0 },
    '',
    '/atlas/components/drawer?variant=drawer--push#check',
  )
  const stopLinks = keepSamePageLinksInPlace(window)
  const stopHistory = keepSamePageHistoryInPlace(window)
  onTestFinished(() => {
    stopLinks()
    stopHistory()
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  // The test's DOM tells of a new fragment a task after any change of the address, also one that history was told to
  // replace: what it tells of the addresses before this one is told before the link
  await new Promise((resolve) => setTimeout(resolve, 0))
  const movesBefore = historyMovesSoFar()

  // Act
  document.dispatchEvent(
    Object.assign(new Event('astro:before-preparation', { cancelable: true }), {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side',
        window.location.href,
      ),
    }),
  )
  // The router never assigns that address (a newer move called this one off): Back comes later, to an entry of the
  // address without state
  await new Promise((resolve) => setTimeout(resolve, 0))
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-side',
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }))

  // Assert
  expect(historyMovesSoFar() - movesBefore).toBe(1)
})

test('replaces an unknown variant query parameter with the shown fallback variant while preserving other parameters, fragment and history state', () => {
  // Arrange
  window.history.replaceState(
    { index: 7 },
    '',
    '/atlas/components/drawer?variant=drawer--nope&utm=x#read',
  )
  document.documentElement.setAttribute(VARIANT_ATTRIBUTE, 'drawer--nope')
  onTestFinished(() => {
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })

  // Act
  const replaced = replaceUnknownVariantAddress(
    window,
    DRAWER_VARIANTS,
    '/atlas/components/drawer',
  )

  // Assert
  expect(replaced).toBe(true)
  expect([
    window.location.pathname + window.location.search + window.location.hash,
    document.documentElement.getAttribute(VARIANT_ATTRIBUTE),
    window.history.state,
  ]).toEqual([
    '/atlas/components/drawer?variant=drawer--overlay&utm=x#read',
    'drawer--overlay',
    { index: 7 },
  ])
})

test('leaves clean URLs without a variant parameter and known variant addresses untouched', () => {
  // Arrange
  onTestFinished(() => {
    document.documentElement.removeAttribute(VARIANT_ATTRIBUTE)
    window.history.replaceState(null, '', '/')
  })
  window.history.replaceState(null, '', '/atlas/components/drawer')
  document.documentElement.setAttribute(VARIANT_ATTRIBUTE, 'null')

  // Act
  const cleanReplaced = replaceUnknownVariantAddress(
    window,
    DRAWER_VARIANTS,
    '/atlas/components/drawer',
  )
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )
  document.documentElement.setAttribute(VARIANT_ATTRIBUTE, 'drawer--push')
  const knownReplaced = replaceUnknownVariantAddress(
    window,
    DRAWER_VARIANTS,
    '/atlas/components/drawer',
  )

  // Assert
  expect([cleanReplaced, knownReplaced, window.location.search]).toEqual([
    false,
    false,
    '?variant=drawer--push',
  ])
})
