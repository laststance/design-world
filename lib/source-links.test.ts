import { expect, test } from 'vitest'

import { loadCatalog, shownEntries } from './catalog.ts'
import type { Source } from './schemas.ts'
import {
  BOT_WALL_HOSTS,
  checkSourceLinks,
  collectSourceLinks,
  entriesShortOfReadSources,
  formatEntriesShortOfReadSources,
  formatSourceLinkReport,
  isBehindKnownBotWall,
  orderByHostSpread,
  type SourceLinkOutcome,
} from './source-links.ts'

/**
 * Builds a minimal {@link Source} fixture holding the given URL.
 *
 * @param url - The source URL.
 * @returns A valid source object.
 */
function sourceWith(url: string): Source {
  return {
    title: 'Reference',
    url,
    publisher: 'Example',
    kind: 'Documentation',
    lookFor: 'the section describing the pattern',
  }
}

test('collects distinct read, see, gallery and pick URLs across the catalog, keeping sorted citing files for each URL', () => {
  // Arrange
  const sharedUrl = 'https://developer.mozilla.org/en-US/docs/Web/HTML/dialog'
  const catalog = {
    entries: [
      {
        file: 'content/atlas/components/modal.mdx',
        read: [sourceWith(sharedUrl)],
        see: [sourceWith('https://vocab.design/modal')],
      },
      {
        file: 'content/atlas/components/drawer.mdx',
        read: [sourceWith(sharedUrl), sourceWith(sharedUrl)],
        see: [],
      },
    ],
    decisions: [
      {
        file: 'content/decisions/drawer-over-or-beside.mdx',
        read: [sourceWith('https://atlassian.design/components/drawer/usage')],
      },
    ],
    systems: [
      {
        file: 'content/systems/material-design.mdx',
        read: [sourceWith('https://m3.material.io/')],
      },
    ],
    exhibitions: [
      {
        file: 'content/exhibitions/five-ways-to-wait.mdx',
        read: [sourceWith(sharedUrl)],
      },
    ],
    galleries: [{ url: 'https://land-book.com/' }],
    picks: [
      {
        file: 'content/galleries/picks/pricing-pages.mdx',
        findIn: [
          { url: 'https://land-book.com/' },
          { url: 'https://land-book.com/sections/pricing' },
        ],
      },
    ],
  }

  // Act
  const links = collectSourceLinks(catalog)

  // Assert
  expect(links).toEqual([
    {
      url: 'https://atlassian.design/components/drawer/usage',
      files: ['content/decisions/drawer-over-or-beside.mdx'],
    },
    {
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/dialog',
      files: [
        'content/atlas/components/drawer.mdx',
        'content/atlas/components/modal.mdx',
        'content/exhibitions/five-ways-to-wait.mdx',
      ],
    },
    {
      url: 'https://land-book.com/',
      files: [
        'content/galleries/index.mdx',
        'content/galleries/picks/pricing-pages.mdx',
      ],
    },
    {
      url: 'https://land-book.com/sections/pricing',
      files: ['content/galleries/picks/pricing-pages.mdx'],
    },
    {
      url: 'https://m3.material.io/',
      files: ['content/systems/material-design.mdx'],
    },
    {
      url: 'https://vocab.design/modal',
      files: ['content/atlas/components/modal.mdx'],
    },
  ])
})

test('interleaves source links round-robin across hosts and falls back to the raw text for unparseable URLs', () => {
  // Arrange
  const links = [
    { url: 'https://b.example/1', files: ['b1.mdx'] },
    { url: 'https://a.example/1', files: ['a1.mdx'] },
    { url: 'https://a.example/2', files: ['a2.mdx'] },
    { url: 'https://a.example/3', files: ['a3.mdx'] },
    { url: 'not-a-url', files: ['raw.mdx'] },
  ]

  // Act
  const spread = orderByHostSpread(links)

  // Assert
  expect(spread.map(({ url }) => url)).toEqual([
    'https://a.example/1',
    'https://b.example/1',
    'not-a-url',
    'https://a.example/2',
    'https://a.example/3',
  ])
})

test('counts a 2xx response as read without retrying, retries transient 408/429/5xx and network failures until they succeed or exhaust retries, and stops immediately on non-retryable 4xx responses', async () => {
  // Arrange
  const links = [
    { url: 'https://ok.example/a', files: ['a.mdx'] },
    { url: 'https://flaky-503.example/b', files: ['b.mdx'] },
    { url: 'https://flaky-429.example/c', files: ['c.mdx'] },
    { url: 'https://flaky-net.example/d', files: ['d.mdx'] },
    { url: 'https://dead-404.example/e', files: ['e.mdx'] },
    { url: 'https://blocked-403.example/f', files: ['f.mdx'] },
    { url: 'https://down-500.example/g', files: ['g.mdx'] },
    { url: 'https://down-net.example/h', files: ['h.mdx'] },
  ]
  const attempts = new Map<string, number>()
  const waits: number[] = []
  const handlers: Readonly<
    Record<string, (count: number) => Promise<{ status: number }>>
  > = {
    'https://ok.example/a': async () => ({ status: 200 }),
    'https://flaky-503.example/b': async (count) => ({
      status: count === 1 ? 503 : 200,
    }),
    'https://flaky-429.example/c': async (count) => ({
      status: count === 1 ? 429 : 204,
    }),
    'https://flaky-net.example/d': async (count) => {
      // Fail the first attempt with a network error, then recover
      if (count === 1) {
        throw new Error('ECONNRESET')
      }
      return { status: 200 }
    },
    'https://dead-404.example/e': async () => ({ status: 404 }),
    'https://blocked-403.example/f': async () => ({ status: 403 }),
    'https://down-500.example/g': async () => ({ status: 500 }),
    'https://down-net.example/h': async () => {
      throw 'timeout'
    },
  }
  const fetchStatus = async (url: string): Promise<{ status: number }> => {
    const count = (attempts.get(url) ?? 0) + 1
    attempts.set(url, count)
    const handle = handlers[url]
    // Return 500 if an unexpected URL is requested
    if (handle === undefined) {
      return { status: 500 }
    }
    return handle(count)
  }

  // Act
  const outcomes = await checkSourceLinks(links, fetchStatus, {
    concurrency: 3,
    retries: 2,
    wait: async (attempt) => {
      waits.push(attempt)
    },
  })

  // Assert
  expect(outcomes).toEqual([
    {
      url: 'https://blocked-403.example/f',
      files: ['f.mdx'],
      status: 403,
      verdict: 'failed',
      reason: 'HTTP 403',
    },
    {
      url: 'https://dead-404.example/e',
      files: ['e.mdx'],
      status: 404,
      verdict: 'failed',
      reason: 'HTTP 404',
    },
    {
      url: 'https://down-500.example/g',
      files: ['g.mdx'],
      status: 500,
      verdict: 'failed',
      reason: 'HTTP 500',
    },
    {
      url: 'https://down-net.example/h',
      files: ['h.mdx'],
      status: null,
      verdict: 'failed',
      reason: 'timeout',
    },
    {
      url: 'https://flaky-429.example/c',
      files: ['c.mdx'],
      status: 204,
      verdict: 'read',
      reason: 'HTTP 204',
    },
    {
      url: 'https://flaky-503.example/b',
      files: ['b.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
    {
      url: 'https://flaky-net.example/d',
      files: ['d.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
    {
      url: 'https://ok.example/a',
      files: ['a.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
  ])
  expect(Object.fromEntries(attempts)).toEqual({
    'https://ok.example/a': 1,
    'https://flaky-503.example/b': 2,
    'https://flaky-429.example/c': 2,
    'https://flaky-net.example/d': 2,
    'https://dead-404.example/e': 1,
    'https://blocked-403.example/f': 1,
    'https://down-500.example/g': 3,
    'https://down-net.example/h': 3,
  })
  expect(waits.length).toBe(7)
})

test('handles an empty list and Error network failures (with or without cause) cleanly with default options', async () => {
  // Arrange
  const failingLinks = [
    { url: 'https://offline.example/x', files: ['x.mdx'] },
    { url: 'https://timeout.example/y', files: ['y.mdx'] },
  ]

  // Act
  const emptyOutcomes = await checkSourceLinks([], async () => ({
    status: 200,
  }))
  const failedOutcomes = await checkSourceLinks(
    failingLinks,
    async (url) => {
      // Throw a plain Error for one URL and a wrapped cause Error for the other
      if (url === 'https://offline.example/x') {
        throw new Error('ENOTFOUND')
      }
      throw new Error('fetch failed', { cause: new Error('connect timeout') })
    },
    { retries: 0 },
  )

  // Assert
  expect(emptyOutcomes).toEqual([])
  expect(failedOutcomes).toEqual([
    {
      url: 'https://offline.example/x',
      files: ['x.mdx'],
      status: null,
      verdict: 'failed',
      reason: 'ENOTFOUND',
    },
    {
      url: 'https://timeout.example/y',
      files: ['y.mdx'],
      status: null,
      verdict: 'failed',
      reason: 'fetch failed: connect timeout',
    },
  ])
})

test('a bot wall that answers for a host BOT_WALL_HOSTS names counts as not read without a retry, the same wall on any other host fails, and a plain 403, a 403 that Cloudflare blocked and a 404 fail', async () => {
  // Arrange
  const links = [
    {
      url: 'https://land-book.com/',
      files: ['content/galleries/index.mdx'],
    },
    {
      url: 'https://land-book.com/sections/pricing',
      files: ['content/galleries/picks/pricing-pages.mdx'],
    },
    {
      url: 'https://dribbble.com/tags/bento',
      files: ['content/galleries/picks/bento-grids.mdx'],
    },
    {
      url: 'https://dead-behind-cloudflare.example/gone',
      files: ['d.mdx'],
    },
    {
      url: 'https://dead-behind-aws.example/gone',
      files: ['e.mdx'],
    },
    {
      url: 'https://plain-403.example/forbidden',
      files: ['a.mdx'],
    },
    {
      url: 'https://other-cf.example/blocked',
      files: ['b.mdx'],
    },
    {
      url: 'https://missing-404.example/gone',
      files: ['c.mdx'],
    },
  ]
  const attempts = new Map<string, number>()
  const responses: Readonly<
    Record<
      string,
      { status: number; cfMitigated?: string | null; wafAction?: string | null }
    >
  > = {
    'https://land-book.com/': { status: 403, cfMitigated: 'challenge' },
    'https://land-book.com/sections/pricing': {
      status: 403,
      cfMitigated: 'Challenge',
    },
    'https://dribbble.com/tags/bento': { status: 202, wafAction: 'challenge' },
    'https://dead-behind-cloudflare.example/gone': {
      status: 403,
      cfMitigated: 'challenge',
    },
    'https://dead-behind-aws.example/gone': {
      status: 202,
      wafAction: 'challenge',
    },
    'https://plain-403.example/forbidden': { status: 403, cfMitigated: null },
    'https://other-cf.example/blocked': { status: 403, cfMitigated: 'block' },
    'https://missing-404.example/gone': {
      status: 404,
      cfMitigated: 'challenge',
    },
  }
  const fetchStatus = async (url: string) => {
    attempts.set(url, (attempts.get(url) ?? 0) + 1)
    return responses[url] ?? { status: 500 }
  }

  // Act
  const outcomes = await checkSourceLinks(links, fetchStatus, { retries: 2 })

  // Assert
  expect(outcomes).toEqual([
    {
      url: 'https://dead-behind-aws.example/gone',
      files: ['e.mdx'],
      status: 202,
      verdict: 'failed',
      reason:
        'HTTP 202 (AWS WAF challenge of a host that BOT_WALL_HOSTS does not name)',
    },
    {
      url: 'https://dead-behind-cloudflare.example/gone',
      files: ['d.mdx'],
      status: 403,
      verdict: 'failed',
      reason:
        'HTTP 403 (Cloudflare challenge of a host that BOT_WALL_HOSTS does not name)',
    },
    {
      url: 'https://dribbble.com/tags/bento',
      files: ['content/galleries/picks/bento-grids.mdx'],
      status: 202,
      verdict: 'not read',
      reason: 'HTTP 202 (AWS WAF challenge)',
    },
    {
      url: 'https://land-book.com/',
      files: ['content/galleries/index.mdx'],
      status: 403,
      verdict: 'not read',
      reason: 'HTTP 403 (Cloudflare challenge)',
    },
    {
      url: 'https://land-book.com/sections/pricing',
      files: ['content/galleries/picks/pricing-pages.mdx'],
      status: 403,
      verdict: 'not read',
      reason: 'HTTP 403 (Cloudflare challenge)',
    },
    {
      url: 'https://missing-404.example/gone',
      files: ['c.mdx'],
      status: 404,
      verdict: 'failed',
      reason: 'HTTP 404',
    },
    {
      url: 'https://other-cf.example/blocked',
      files: ['b.mdx'],
      status: 403,
      verdict: 'failed',
      reason: 'HTTP 403',
    },
    {
      url: 'https://plain-403.example/forbidden',
      files: ['a.mdx'],
      status: 403,
      verdict: 'failed',
      reason: 'HTTP 403',
    },
  ])
  expect(Object.fromEntries(attempts)).toEqual({
    'https://land-book.com/': 1,
    'https://land-book.com/sections/pricing': 1,
    'https://dribbble.com/tags/bento': 1,
    'https://dead-behind-cloudflare.example/gone': 1,
    'https://dead-behind-aws.example/gone': 1,
    'https://missing-404.example/gone': 1,
    'https://other-cf.example/blocked': 1,
    'https://plain-403.example/forbidden': 1,
  })
})

test('every host whose bot wall may pass unread is named once, with the day a run met its wall', () => {
  // Arrange
  const hosts = BOT_WALL_HOSTS.map(({ host }) => host)

  // Act
  const rowsWithoutADay = BOT_WALL_HOSTS.filter(
    ({ seen }) =>
      !/^\d{4}-\d{2}-\d{2}$/u.test(seen) || Number.isNaN(Date.parse(seen)),
  )

  // Assert
  expect(hosts).toEqual([
    'design.tutsplus.com',
    'docs.blender.org',
    'dribbble.com',
    'land-book.com',
    'namethatui.com',
    'pageflows.com',
    'webdesign.tutsplus.com',
  ])
  expect(rowsWithoutADay).toEqual([])
})

test('the report counts the links read, not read and failed, never says ok, names every link not read with its citing files so that a reader sees which sources nobody read, and lists every failing link with its citing files', () => {
  // Arrange
  const allRead: SourceLinkOutcome[] = [
    {
      url: 'https://vocab.design/modal',
      files: ['content/atlas/components/modal.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
  ]
  const withAWall: SourceLinkOutcome[] = [
    ...allRead,
    {
      url: 'https://land-book.com/',
      files: ['content/galleries/index.mdx'],
      status: 403,
      verdict: 'not read',
      reason: 'HTTP 403 (Cloudflare challenge)',
    },
  ]
  const withFailures: SourceLinkOutcome[] = [
    ...allRead,
    {
      url: 'https://example.invalid/missing',
      files: ['content/atlas/components/a.mdx', 'content/decisions/b.mdx'],
      status: 404,
      verdict: 'failed',
      reason: 'HTTP 404',
    },
  ]

  // Act
  const readReport = formatSourceLinkReport(allRead)
  const wallReport = formatSourceLinkReport(withAWall)
  const failReport = formatSourceLinkReport(withFailures)

  // Assert
  expect(readReport).toBe(
    'Checked 1 distinct source links: 1 read, 0 not read, 0 failed.',
  )
  expect(wallReport).toBe(
    [
      'Checked 2 distinct source links: 1 read, 1 not read, 0 failed.',
      'Not read: a bot wall of a host that BOT_WALL_HOSTS names answered in place of the page (1):',
      '- [HTTP 403 (Cloudflare challenge)] https://land-book.com/ (cited in content/galleries/index.mdx)',
    ].join('\n'),
  )
  expect(failReport).toBe(
    [
      'Checked 2 distinct source links: 1 read, 0 not read, 1 failed.',
      '- [HTTP 404] https://example.invalid/missing (cited in content/atlas/components/a.mdx, content/decisions/b.mdx)',
    ].join('\n'),
  )
})

test('an entry whose second source under Read stood behind a bot wall fails the rule of two read sources, and the log names its file and each source with its verdict (#822)', () => {
  // Arrange
  const entries = [
    {
      file: 'content/atlas/components/rule.mdx',
      read: [
        { url: 'https://namethatui.com/web/divider' },
        { url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/hr' },
      ],
    },
    {
      file: 'content/atlas/components/tabs.mdx',
      read: [
        { url: 'https://vocab.design/tabs' },
        { url: 'https://www.w3.org/WAI/ARIA/apg/patterns/tabs/' },
      ],
    },
  ]
  const outcomes: SourceLinkOutcome[] = [
    {
      url: 'https://namethatui.com/web/divider',
      files: ['content/atlas/components/rule.mdx'],
      status: 403,
      verdict: 'not read',
      reason: 'HTTP 403 (Cloudflare challenge)',
    },
    {
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/hr',
      files: ['content/atlas/components/rule.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
    {
      url: 'https://vocab.design/tabs',
      files: ['content/atlas/components/tabs.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
    {
      url: 'https://www.w3.org/WAI/ARIA/apg/patterns/tabs/',
      files: ['content/atlas/components/tabs.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
  ]

  // Act
  const report = formatEntriesShortOfReadSources(
    entriesShortOfReadSources(entries, outcomes),
  )

  // Assert
  expect(report).toBe(
    [
      'Entries with fewer than 2 sources under Read that the run read (1):',
      '- content/atlas/components/rule.mdx: https://namethatui.com/web/divider (not read), https://developer.mozilla.org/en-US/docs/Web/HTML/Element/hr (read)',
    ].join('\n'),
  )
})

test('one page cited twice under Read, once with a part of it, counts once, so an entry with one read page is short of the two the rule asks (#822)', () => {
  // Arrange
  const entries = [
    {
      file: 'content/atlas/components/made-up.mdx',
      read: [
        { url: 'https://example.com/widget' },
        { url: 'https://example.com/widget#states' },
      ],
    },
  ]
  const outcomes: SourceLinkOutcome[] = [
    {
      url: 'https://example.com/widget',
      files: ['content/atlas/components/made-up.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
    {
      url: 'https://example.com/widget#states',
      files: ['content/atlas/components/made-up.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
  ]

  // Act
  const short = entriesShortOfReadSources(entries, outcomes)

  // Assert
  expect(short).toEqual([
    {
      file: 'content/atlas/components/made-up.mdx',
      sources: [
        { url: 'https://example.com/widget', verdict: 'read' },
        { url: 'https://example.com/widget#states', verdict: 'read' },
      ],
    },
  ])
})

test('a run in which every entry has two read sources under Read logs nothing more', () => {
  // Arrange
  const entries = [
    {
      file: 'content/atlas/components/tabs.mdx',
      read: [
        { url: 'https://a.example/tabs' },
        { url: 'https://b.example/tabs' },
      ],
    },
  ]
  const outcomes: SourceLinkOutcome[] = [
    {
      url: 'https://a.example/tabs',
      files: ['content/atlas/components/tabs.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
    {
      url: 'https://b.example/tabs',
      files: ['content/atlas/components/tabs.mdx'],
      status: 200,
      verdict: 'read',
      reason: 'HTTP 200',
    },
  ]

  // Act
  const report = formatEntriesShortOfReadSources(
    entriesShortOfReadSources(entries, outcomes),
  )

  // Assert
  expect(report).toBe('')
})

test('every live entry keeps two pages under Read on hosts that BOT_WALL_HOSTS does not name, so a wall the list lets pass never leaves an entry short of two read sources (#822, #867)', () => {
  // Arrange
  const entries = shownEntries(loadCatalog())
  const walledHosts = new Set(BOT_WALL_HOSTS.map(({ host }) => host))
  const outcomes: SourceLinkOutcome[] = collectSourceLinks({
    entries,
    decisions: [],
    systems: [],
    exhibitions: [],
  }).map(({ url, files }) => ({
    url,
    files,
    status: 200,
    verdict: walledHosts.has(new URL(url).hostname) ? 'not read' : 'read',
    reason: 'HTTP 200',
  }))

  // Act
  const short = entriesShortOfReadSources(entries, outcomes).map(
    ({ file }) => file,
  )

  // Assert
  expect(entries.length).toBeGreaterThan(400)
  expect(short).toEqual([])
})

test('a page that a known host walls off is told from a page that another host walls off, so that the weekly hash check names the first as not read and fails on the second (#606)', () => {
  // Arrange
  const challenge = { status: 403, cfMitigated: 'challenge' }

  // Act
  const namethatui = isBehindKnownBotWall(
    'https://namethatui.com/web/tabs',
    challenge,
  )
  const vocab = isBehindKnownBotWall('https://vocab.design/tabs', challenge)
  const page = isBehindKnownBotWall('https://namethatui.com/web/tabs', {
    status: 200,
  })

  // Assert
  expect(namethatui).toBe(true)
  expect(vocab).toBe(false)
  expect(page).toBe(false)
})
