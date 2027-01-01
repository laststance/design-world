import { afterEach, expect, test, vi } from 'vitest'

import { textOf, withHtmlOf } from './fetch-slowly.ts'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=a page that answers anything but 200 stops the script, naming the address and the status, so no error
// page is hashed into a file of runs; fails_when=the status guard of textOf is removed or loosened; why_new=fetch-slowly.ts
// has no test, and the code it took from make-namethatui-runs.ts had none; seam=none; no_claim=a real site's answers,
// redirects and the 30 s time-out (fetch is stubbed with a plain answer; unit only)
test('a page that answers anything but 200 stops the script with its address and status, so no error page is hashed', async () => {
  // Arrange
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      status: 404,
      text: async () => '<main><h1>Not found</h1></main>',
    })),
  )

  // Act
  const reading = textOf('https://vocab.design/chip')

  // Assert
  await expect(reading).rejects.toThrow(
    'https://vocab.design/chip answered 404.',
  )
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=the pages are asked for one at a time, and each item comes back in its order with its own page's
// HTML; fails_when=withHtmlOf asks for the pages side by side (a Promise.all) or pairs a page with another item;
// why_new=fetch-slowly.ts has no test, and the scripts that call it fetch the web and are run by hand; seam=none;
// no_claim=a real site's pace (fetch is stubbed and the pause between two pages runs on fake timers; unit only)
test('the pages are asked for one at a time, and each item comes back in its order with the HTML of its own address', async () => {
  // Arrange
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  let requestsInFlight = 0
  let mostRequestsInFlight = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requestsInFlight += 1
      mostRequestsInFlight = Math.max(mostRequestsInFlight, requestsInFlight)
      await Promise.resolve()
      requestsInFlight -= 1
      return { status: 200, text: async () => `<main>${url}</main>` }
    }),
  )
  const items = [
    { url: 'https://vocab.design/chip', term: 'Chip' },
    { url: 'https://vocab.design/tag', term: 'Tag' },
  ]

  // Act
  const fetching = withHtmlOf(items)
  await vi.runAllTimersAsync()
  const pages = await fetching

  // Assert
  expect({ pages, mostRequestsInFlight }).toEqual({
    pages: [
      {
        url: 'https://vocab.design/chip',
        term: 'Chip',
        html: '<main>https://vocab.design/chip</main>',
      },
      {
        url: 'https://vocab.design/tag',
        term: 'Tag',
        html: '<main>https://vocab.design/tag</main>',
      },
    ],
    mostRequestsInFlight: 1,
  })
})
