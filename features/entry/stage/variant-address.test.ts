// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { markVariantFromAddress } from '../variant-address-line.ts'

import {
  VARIANT_ATTRIBUTE,
  addressWithVariant,
  keepSamePageHistoryInPlace,
  keepSamePageLinksInPlace,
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
  const search = '?variant=drawer--push'

  // Act
  const variantId = selectedVariantId(search, DRAWER_VARIANTS)

  // Assert
  expect(variantId).toBe('drawer--push')
})

test('falls back to the first variant without an error for no id, an unknown id or an unpublished one', () => {
  // Arrange
  const searches = ['', '?variant=drawer--gone', '?variant=modal--confirm']

  // Act
  const variantIds = searches.map((search) =>
    selectedVariantId(search, DRAWER_VARIANTS),
  )

  // Assert
  expect(variantIds).toEqual([
    'drawer--overlay',
    'drawer--overlay',
    'drawer--overlay',
  ])
})

test('shows no variant on an entry whose build shows none', () => {
  // Arrange
  const search = '?variant=drawer--push'

  // Act
  const variantId = selectedVariantId(search, [])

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
  selectVariant(window, 'drawer--push')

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
  let changes = 0
  onTestFinished(
    subscribeToVariantAddress(window, () => {
      changes += 1
    }),
  )

  // Act
  selectVariant(window, 'drawer--inline')
  window.dispatchEvent(new PopStateEvent('popstate'))

  // Assert
  expect(changes).toBe(2)
})

test('stops telling the store once it unsubscribes', () => {
  // Arrange
  let changes = 0
  const unsubscribe = subscribeToVariantAddress(window, () => {
    changes += 1
  })
  unsubscribe()

  // Act
  selectVariant(window, 'drawer--overlay')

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
  const toThePrompt = Object.assign(
    new Event('astro:before-preparation', { cancelable: true }),
    {
      to: new URL(
        '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-prompt',
        window.location.href,
      ),
    },
  )

  // Act
  document.dispatchEvent(toThePrompt)

  // Assert
  expect(toThePrompt.defaultPrevented).toBe(true)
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
    '/atlas/components/drawer?variant=drawer--push#drawer-first-screen-prompt',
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
    '/atlas/components/drawer#drawer-first-screen-prompt',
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
    window.history.replaceState(null, '', '/')
  })

  // Act
  document.dispatchEvent(
    new Event('astro:before-preparation', { cancelable: true }),
  )
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))
  moment = 'arrived'
  document.dispatchEvent(new Event('astro:page-load'))
  window.dispatchEvent(new PopStateEvent('popstate', { state: { index: 1 } }))

  // Assert
  expect(movesTheRouterSaw).toEqual(['on its way'])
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
