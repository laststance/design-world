import { expect, test } from 'vitest'

import {
  contextOptionsOf,
  errorSentence,
  expectedLoads,
  inParallel,
  judgeSecondLook,
  mergeQaResults,
  observationProblems,
  pagesMissingFromDeploy,
  parseQaOptions,
  parseQaResult,
  parseShard,
  QA_SCOPE_BROWSERS,
  QA_WINDOWS,
  qaAddresses,
  resultProblems,
  runVerdict,
  shardOf,
  sitemapPaths,
  sitemapReading,
  staleDeployProblems,
  statusOf,
  unreadablePage,
  windowName,
} from './production-qa.ts'
import type { QaResult } from './production-qa.ts'

/** The result of one shard of one engine that found nothing wrong: 2 addresses in 4 windows of 1 engine. */
const CLEAN_CHROMIUM_SHARD: QaResult = {
  origin: 'https://example.org',
  commit: 'c'.repeat(40),
  shard: { index: 1, count: 2 },
  engines: ['chromium'],
  windows: [
    { width: 390, pointer: 'touch' },
    { width: 768, pointer: 'touch' },
    { width: 768, pointer: 'mouse' },
    { width: 1280, pointer: 'mouse' },
  ],
  addresses: 2,
  checked: 8,
  seconds: 40,
  problems: [],
  failures: [],
  flaky: [],
}

/**
 * Makes the result of one shard of one engine that found nothing wrong.
 *
 * @param engine - The shard's engine.
 * @param index - The shard's number.
 * @returns The result.
 */
function cleanShard(
  engine: 'chromium' | 'firefox' | 'webkit',
  index: number,
): QaResult {
  return {
    ...CLEAN_CHROMIUM_SHARD,
    engines: [engine],
    shard: { index, count: 2 },
    seconds: 10 * index,
  }
}

test('reads the paths of a sitemap whatever host it writes into them, with their queries and character references', () => {
  // Arrange
  const xml = [
    '<?xml version="1.0"?><urlset>',
    '<url><loc>https://design-world.example/</loc></url>',
    '<url><loc> https://design-world.example/atlas/color/hue </loc></url>',
    '<url><loc>https://other.example/specimens/a?state=open&amp;x=1</loc></url>',
    '<url><loc>not an address</loc></url>',
    '</urlset>',
  ].join('\n')

  // Act
  const paths = sitemapPaths(xml)

  // Assert
  expect(paths).toEqual([
    '/',
    '/atlas/color/hue',
    '/specimens/a?state=open&x=1',
  ])
})

test('lists each address once, the sitemap’s and the specimen pages’, in one order that every shard sees', () => {
  // Arrange
  const sitemap = ['/b', '/a', '/a']
  const specimens = ['/specimens/x', '/b']

  // Act
  const addresses = qaAddresses(sitemap, specimens)

  // Assert
  expect(addresses).toEqual(['/a', '/b', '/specimens/x'])
})

test('shares the addresses between the shards so that every address is opened by exactly one of them', () => {
  // Arrange
  const addresses = ['/a', '/b', '/c', '/d', '/e']

  // Act
  const first = shardOf(addresses, 1, 3)
  const second = shardOf(addresses, 2, 3)
  const third = shardOf(addresses, 3, 3)

  // Assert
  expect(first).toEqual(['/a', '/d'])
  expect(second).toEqual(['/b', '/e'])
  expect(third).toEqual(['/c'])
})

test('refuses a shard outside the run, which would open nothing without a word', () => {
  // Arrange
  const addresses = ['/a', '/b']

  // Act
  const zero = (): unknown => shardOf(addresses, 0, 2)
  const past = (): unknown => shardOf(addresses, 3, 2)
  const fraction = (): unknown => shardOf(addresses, 1.5, 2)

  // Assert
  expect(zero).toThrow('Shard 0 of 2 is no shard')
  expect(past).toThrow('Shard 3 of 2 is no shard')
  expect(fraction).toThrow('Shard 1.5 of 2 is no shard')
})

test('reads a shard written n/m and refuses any other writing', () => {
  // Arrange
  const written = '2/4'
  const wrong = ['0/4', '2', '2/', 'a/b', '2/4/6']

  // Act
  const shard = parseShard(written)
  const refusals = wrong.map((text) => {
    try {
      return parseShard(text)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(shard).toEqual({ index: 2, count: 4 })
  expect(refusals).toEqual([
    '"0/4" is no shard: give n/m, such as 1/4.',
    '"2" is no shard: give n/m, such as 1/4.',
    '"2/" is no shard: give n/m, such as 1/4.',
    '"a/b" is no shard: give n/m, such as 1/4.',
    '"2/4/6" is no shard: give n/m, such as 1/4.',
  ])
})

test('finds the pages of the commit that the deployed sitemap lacks, which means the deployment is older than the commit', () => {
  // Arrange
  const deployed = ['/', '/atlas/color/hue']
  const expected = ['/atlas/color/hue', '/atlas/color/tint', '/atlas/ux/hick']

  // Act
  const missing = pagesMissingFromDeploy(deployed, expected)
  const problems = staleDeployProblems(missing)

  // Assert
  expect(missing).toEqual(['/atlas/color/tint', '/atlas/ux/hick'])
  expect(problems).toEqual([
    'The deployed site lacks 2 pages of this commit (/atlas/color/tint, /atlas/ux/hick): it is older than the commit.',
  ])
})

test('names five missing pages and counts the rest, and says nothing of a deployment that has every page', () => {
  // Arrange
  const missing = ['/1', '/2', '/3', '/4', '/5', '/6', '/7']

  // Act
  const problems = staleDeployProblems(missing)
  const none = staleDeployProblems([])
  const one = staleDeployProblems(['/1'])

  // Assert
  expect(problems).toEqual([
    'The deployed site lacks 7 pages of this commit (/1, /2, /3, /4, /5 and 2 more): it is older than the commit.',
  ])
  expect(none).toEqual([])
  expect(one).toEqual([
    'The deployed site lacks 1 page of this commit (/1): it is older than the commit.',
  ])
})

test('finds no fault in a page that answers 200 and fits the window, with no error', () => {
  // Arrange
  const observation = {
    status: 200,
    overflowPx: 0,
    furthest: null,
    errors: [],
  }

  // Act
  const problems = observationProblems(observation)

  // Assert
  expect(problems).toEqual([])
})

test('finds every fault of a page that answers 404, is wider than the window and logs errors', () => {
  // Arrange
  const observation = {
    status: 404,
    overflowPx: 13,
    furthest: 'a.entry-source-title "Ornament" right=403',
    errors: ['Failed to load resource', 'TypeError: x is undefined'],
  }

  // Act
  const problems = observationProblems(observation)

  // Assert
  expect(problems).toEqual([
    'The page answered 404, not 200.',
    'The page is 13px wider than the window, furthest a.entry-source-title "Ornament" right=403.',
    'Error in the page: Failed to load resource',
    'Error in the page: TypeError: x is undefined',
  ])
})

test('says that a page that never answered answered nothing', () => {
  // Arrange
  const observation = {
    status: null,
    overflowPx: 0,
    furthest: null,
    errors: [],
  }

  // Act
  const problems = observationProblems(observation)

  // Assert
  expect(problems).toEqual(['The page answered nothing, not 200.'])
})

test("reads 304 at the second look as the page's own answer, so that a page Firefox asks for again is sound", () => {
  // Arrange
  const observation = {
    status: 304,
    overflowPx: 0,
    furthest: null,
    errors: [],
  }

  // Act
  const problems = observationProblems(observation, 'second')

  // Assert
  expect(problems).toEqual([])
})

test('reads 304 at the first look as a fault: a browser that holds no copy of the page cannot be told it has not changed', () => {
  // Arrange
  const observation = {
    status: 304,
    overflowPx: 0,
    furthest: null,
    errors: [],
  }

  // Act
  const problems = observationProblems(observation)

  // Assert
  expect(problems).toEqual(['The page answered 304, not 200.'])
})

test('still names the fault of a page that answers 304 at the second look and is wider than the window', () => {
  // Arrange
  const observation = {
    status: 304,
    overflowPx: 55,
    furthest: 'a.entry-source-title "Ornament" right=445',
    errors: [],
  }

  // Act
  const problems = observationProblems(observation, 'second')

  // Assert
  expect(problems).toEqual([
    'The page is 55px wider than the window, furthest a.entry-source-title "Ornament" right=445.',
  ])
})

test('lists a page as flaky in Firefox too: a first look with a fault, and a second look that answers 304 with nothing else wrong', () => {
  // Arrange
  const first = observationProblems({
    status: 200,
    overflowPx: 0,
    furthest: null,
    errors: ['Failed to load resource: net::ERR_ABORTED'],
  })
  const second = observationProblems(
    { status: 304, overflowPx: 0, furthest: null, errors: [] },
    'second',
  )

  // Act
  const judged = judgeSecondLook(first, second)

  // Assert
  expect(judged).toEqual({
    problems: [],
    flaky: ['Error in the page: Failed to load resource: net::ERR_ABORTED'],
  })
})

test('counts the loads of a result as its addresses in each engine in each window', () => {
  // Arrange
  const result = {
    addresses: 10,
    engines: ['chromium', 'webkit'],
    windows: [
      { width: 390, pointer: 'touch' },
      { width: 1280, pointer: 'mouse' },
    ],
  } as const

  // Act
  const loads = expectedLoads(result)

  // Assert
  expect(loads).toBe(40)
})

test('fails a run that made fewer page loads than it should, and names each failing page with its engine and its window', () => {
  // Arrange
  const result: QaResult = {
    ...CLEAN_CHROMIUM_SHARD,
    checked: 6,
    problems: [
      'The deployed site lacks 1 page of this commit (/x): it is older than the commit.',
    ],
    failures: [
      {
        engine: 'chromium',
        width: 390,
        pointer: 'touch',
        address: '/atlas',
        problems: ['The page is 13px wider than the window.'],
      },
    ],
  }

  // Act
  const problems = resultProblems(result)

  // Assert
  expect(problems).toEqual([
    'The deployed site lacks 1 page of this commit (/x): it is older than the commit.',
    '6 of 8 page loads were made.',
    'chromium 390 px touch /atlas: The page is 13px wider than the window.',
  ])
})

test('passes a run that made every load and found nothing', () => {
  // Arrange
  const result = CLEAN_CHROMIUM_SHARD

  // Act
  const problems = resultProblems(result)

  // Assert
  expect(problems).toEqual([])
})

test('puts the shards of all three engines together into one run that adds up their addresses, their loads and their failures', () => {
  // Arrange
  const failing: QaResult = {
    ...cleanShard('firefox', 2),
    failures: [
      {
        engine: 'firefox',
        width: 768,
        pointer: 'mouse',
        address: '/licence',
        problems: ['The page answered 500, not 200.'],
      },
    ],
  }
  const results = [
    cleanShard('chromium', 1),
    cleanShard('chromium', 2),
    cleanShard('firefox', 1),
    failing,
    cleanShard('webkit', 1),
    cleanShard('webkit', 2),
  ]

  // Act
  const merged = mergeQaResults(results, {
    origin: 'https://example.org',
    commit: null,
    scope: 'full',
  })

  // Assert
  expect(merged.shard).toEqual({ index: 1, count: 1 })
  expect(merged.engines).toEqual(['chromium', 'firefox', 'webkit'])
  expect(merged.addresses).toBe(4)
  expect(merged.checked).toBe(48)
  expect(merged.seconds).toBe(20)
  expect(merged.failures).toHaveLength(1)
  expect(merged.problems).toEqual([])
  expect(resultProblems(merged)).toEqual([
    'firefox 768 px mouse /licence: The page answered 500, not 200.',
  ])
})

test('puts the pages that failed once and passed together from every shard, beside the failures', () => {
  // Arrange
  const flakyOne = {
    engine: 'webkit' as const,
    width: 390,
    pointer: 'touch' as const,
    address: '/atlas/ux',
    problems: ['The page answered 404, not 200.'],
  }
  const results = [
    cleanShard('chromium', 1),
    cleanShard('chromium', 2),
    cleanShard('firefox', 1),
    cleanShard('firefox', 2),
    { ...cleanShard('webkit', 1), flaky: [flakyOne] },
    cleanShard('webkit', 2),
  ]

  // Act
  const merged = mergeQaResults(results, {
    origin: 'https://example.org',
    commit: null,
    scope: 'full',
  })

  // Assert
  expect(merged.flaky).toEqual([flakyOne])
  expect(merged.failures).toEqual([])
  expect(resultProblems(merged)).toEqual([])
})

test('names each shard of each engine that never reported, so that a job that died cannot pass for a clean run', () => {
  // Arrange
  const results = [
    cleanShard('chromium', 1),
    cleanShard('chromium', 2),
    cleanShard('firefox', 1),
    cleanShard('webkit', 1),
    cleanShard('webkit', 2),
  ]

  // Act
  const merged = mergeQaResults(results, {
    origin: 'https://example.org',
    commit: null,
    scope: 'full',
  })

  // Assert
  expect(merged.problems).toEqual(['firefox shard 2/2 did not report.'])
  expect(resultProblems(merged)).toContain('firefox shard 2/2 did not report.')
})

test('takes a whole run of three engines in one result as covering every shard', () => {
  // Arrange
  const whole: QaResult = {
    ...CLEAN_CHROMIUM_SHARD,
    engines: ['chromium', 'firefox', 'webkit'],
    shard: { index: 1, count: 1 },
    checked: 24,
  }

  // Act
  const merged = mergeQaResults([whole], {
    origin: 'https://example.org',
    commit: null,
    scope: 'full',
  })

  // Assert
  expect(merged.problems).toEqual([])
  expect(merged.addresses).toBe(2)
  expect(resultProblems(merged)).toEqual([])
})

test('reports a run with no result file at all as a hole', () => {
  // Arrange
  const fallback = {
    origin: 'https://example.org',
    commit: 'd'.repeat(40),
    scope: 'full' as const,
  }

  // Act
  const merged = mergeQaResults([], fallback)

  // Assert
  expect(merged.problems).toEqual(['No page job reported a result.'])
  expect(merged.commit).toBe('d'.repeat(40))
  expect(merged.checked).toBe(0)
})

test("opens a deploy's plan in Chromium alone, in a phone's window and a laptop's, a sixth of the loads of the whole sitemap's three engines in four windows (#794)", () => {
  // Arrange
  const deploy = QA_SCOPE_BROWSERS.changed
  const whole = QA_SCOPE_BROWSERS.full

  // Act
  const loadsOfADeploy = expectedLoads({ addresses: 137, ...deploy })
  const loadsOfTheSameAddressesWhole = expectedLoads({
    addresses: 137,
    ...whole,
  })

  // Assert
  expect(deploy.engines).toEqual(['chromium'])
  expect(deploy.windows.map(windowName)).toEqual([
    '390 px touch',
    '1280 px mouse',
  ])
  expect(whole.engines).toEqual(['chromium', 'firefox', 'webkit'])
  expect(whole.windows.map(windowName)).toEqual([
    '390 px touch',
    '768 px touch',
    '768 px mouse',
    '1280 px mouse',
  ])
  expect(loadsOfADeploy).toBe(274)
  expect(loadsOfTheSameAddressesWhole).toBe(1644)
})

test("puts a deploy's shards of Chromium together as a whole run, and misses no Firefox or WebKit shard, which a deploy does not open", () => {
  // Arrange
  const results = [1, 2].map((index) => ({
    ...cleanShard('chromium', index),
    windows: [
      { width: 390, pointer: 'touch' as const },
      { width: 1280, pointer: 'mouse' as const },
    ],
    checked: 4,
  }))

  // Act
  const merged = mergeQaResults(results, {
    origin: 'https://example.org',
    commit: null,
    scope: 'changed',
  })

  // Assert
  expect(merged.engines).toEqual(['chromium'])
  expect(merged.windows.map(windowName)).toEqual([
    '390 px touch',
    '1280 px mouse',
  ])
  expect(merged.addresses).toBe(4)
  expect(merged.checked).toBe(8)
  expect(resultProblems(merged)).toEqual([])
})

test("fails a deploy's run whose Chromium shard died, and a whole run whose every Firefox job died, naming each shard that did not report", () => {
  // Arrange
  const deployShard = {
    ...cleanShard('chromium', 1),
    windows: [
      { width: 390, pointer: 'touch' as const },
      { width: 1280, pointer: 'mouse' as const },
    ],
    checked: 4,
  }
  const wholeWithoutFirefox = [
    cleanShard('chromium', 1),
    cleanShard('chromium', 2),
    cleanShard('webkit', 1),
    cleanShard('webkit', 2),
  ]

  // Act
  const deploy = mergeQaResults([deployShard], {
    origin: 'https://example.org',
    commit: null,
    scope: 'changed',
  })
  const whole = mergeQaResults(wholeWithoutFirefox, {
    origin: 'https://example.org',
    commit: null,
    scope: 'full',
  })

  // Assert
  expect(deploy.problems).toEqual(['chromium shard 2/2 did not report.'])
  expect(whole.problems).toEqual([
    'firefox shard 1/2 did not report.',
    'firefox shard 2/2 did not report.',
  ])
  expect(resultProblems(whole)).toContain('32 of 48 page loads were made.')
})

test('fails a whole run whose shard opened its addresses in fewer windows than the whole sitemap asks for, counting the loads it did not make', () => {
  // Arrange
  const results = [
    cleanShard('chromium', 1),
    {
      ...cleanShard('chromium', 2),
      windows: [{ width: 1280, pointer: 'mouse' as const }],
      checked: 2,
    },
    cleanShard('firefox', 1),
    cleanShard('firefox', 2),
    cleanShard('webkit', 1),
    cleanShard('webkit', 2),
  ]

  // Act
  const merged = mergeQaResults(results, {
    origin: 'https://example.org',
    commit: null,
    scope: 'full',
  })

  // Assert
  expect(merged.windows.map(windowName)).toEqual([
    '390 px touch',
    '768 px touch',
    '768 px mouse',
    '1280 px mouse',
  ])
  expect(resultProblems(merged)).toEqual(['42 of 48 page loads were made.'])
})

test('reads a result file back, and refuses a file of another shape', () => {
  // Arrange
  const text = JSON.stringify(CLEAN_CHROMIUM_SHARD)
  const wrong = JSON.stringify({ ...CLEAN_CHROMIUM_SHARD, engines: ['opera'] })

  // Act
  const result = parseQaResult(text)
  const readWrong = (): unknown => parseQaResult(wrong)

  // Assert
  expect(result.shard).toEqual({ index: 1, count: 2 })
  expect(readWrong).toThrow('A QA result file:')
})

test('runs every item with no more than the limit in flight at once', async () => {
  // Arrange
  const items = [1, 2, 3, 4, 5, 6, 7]
  let inFlight = 0
  let mostInFlight = 0
  const seen: number[] = []

  // Act
  await inParallel(items, 3, async (item) => {
    inFlight += 1
    mostInFlight = Math.max(mostInFlight, inFlight)
    await new Promise((resolve) => {
      setTimeout(resolve, 5)
    })
    seen.push(item)
    inFlight -= 1
  })

  // Assert
  expect(mostInFlight).toBe(3)
  expect(seen.toSorted()).toEqual([1, 2, 3, 4, 5, 6, 7])
})

test('writes an error as the first line of its message, and anything else thrown as its text', () => {
  // Arrange
  const error = new Error(
    'Timeout 45000ms exceeded.\nCall log:\n  - navigating',
  )

  // Act
  const fromError = errorSentence(error)
  const fromText = errorSentence('boom')

  // Assert
  expect(fromError).toBe('Timeout 45000ms exceeded.')
  expect(fromText).toBe('boom')
})

test('reads the status of an answer, and no status for a page that got none', () => {
  // Arrange
  const answer = { status: () => 404 }

  // Act
  const status = statusOf(answer)
  const none = statusOf(null)

  // Assert
  expect(status).toBe(404)
  expect(none).toBeNull()
})

test('describes a page that could not be read as no answer, with the errors it had and the reason', () => {
  // Arrange
  const errors = ['Failed to load resource']

  // Act
  const observation = unreadablePage(
    errors,
    new Error('Timeout 45000ms exceeded.'),
  )

  // Assert
  expect(observation).toEqual({
    status: null,
    overflowPx: 0,
    furthest: null,
    errors: [
      'Failed to load resource',
      'The page could not be read: Timeout 45000ms exceeded.',
    ],
  })
})

test('reads the paths of a deployed sitemap that holds every page of the commit as sound', () => {
  // Arrange
  const answer = {
    status: 200,
    text: '<loc>https://example.org/a</loc><loc>https://example.org/b</loc>',
  }

  // Act
  const reading = sitemapReading(answer, ['/a'])

  // Assert
  expect(reading).toEqual({ paths: ['/a', '/b'], problems: [] })
})

test('names a sitemap that is missing, whether it answered or nothing did, and a sitemap that lacks a page of the commit', () => {
  // Arrange
  const missing = { status: 404, text: 'Not found' }
  const unreachable = { status: null, text: '' }
  const stale = { status: 200, text: '<loc>https://example.org/a</loc>' }

  // Act
  const readingOfMissing = sitemapReading(missing, ['/a'])
  const readingOfUnreachable = sitemapReading(unreachable, ['/a'])
  const readingOfStale = sitemapReading(stale, ['/a', '/b'])

  // Assert
  expect(readingOfMissing).toEqual({
    paths: [],
    problems: ['The sitemap answered 404, not 200.'],
  })
  expect(readingOfUnreachable.problems).toEqual([
    'The sitemap answered nothing, not 200.',
  ])
  expect(readingOfStale.problems).toEqual([
    'The deployed site lacks 1 page of this commit (/b): it is older than the commit.',
  ])
})

test('says a sound run in one line and names every problem of any other', () => {
  // Arrange
  const failing: QaResult = {
    ...CLEAN_CHROMIUM_SHARD,
    failures: [
      {
        engine: 'webkit',
        width: 768,
        pointer: 'touch',
        address: '/atlas',
        problems: ['The page answered 500, not 200.'],
      },
    ],
  }

  // Act
  const sound = runVerdict(CLEAN_CHROMIUM_SHARD)
  const unsound = runVerdict(failing)

  // Assert
  expect(sound).toEqual({
    isSound: true,
    text: 'Every page is sound: 8 page loads in 40 s.',
  })
  expect(unsound).toEqual({
    isSound: false,
    text: 'webkit 768 px touch /atlas: The page answered 500, not 200.',
  })
})

test('keeps a fault that is there again at the second look as a fault, with the words of the second look', () => {
  // Arrange
  const first = ['The page answered 404, not 200.']
  const second = ['The page is 13px wider than the window.']

  // Act
  const judged = judgeSecondLook(first, second)

  // Assert
  expect(judged).toEqual({
    problems: ['The page is 13px wider than the window.'],
    flaky: [],
  })
})

test('lists a fault that is gone at the second look as flaky, and fails nothing on it', () => {
  // Arrange
  const first = [
    'Error in the page: Failed to load resource: the server responded with a status of 404 ()',
  ]

  // Act
  const judged = judgeSecondLook(first, [])

  // Assert
  expect(judged).toEqual({
    problems: [],
    flaky: [
      'Error in the page: Failed to load resource: the server responded with a status of 404 ()',
    ],
  })
})

test('says in a line of its own how many page loads failed once and passed, beside a sound run or the problems of an unsound one', () => {
  // Arrange
  const flaky = [
    {
      engine: 'chromium' as const,
      width: 768,
      pointer: 'touch' as const,
      address: '/atlas/ux',
      problems: ['The page answered 404, not 200.'],
    },
  ]
  const failing: QaResult = {
    ...CLEAN_CHROMIUM_SHARD,
    problems: ['firefox shard 2/4 did not report.'],
    flaky,
  }

  // Act
  const sound = runVerdict({ ...CLEAN_CHROMIUM_SHARD, flaky })
  const unsound = runVerdict(failing)

  // Assert
  expect(sound).toEqual({
    isSound: true,
    text: 'Every page is sound: 8 page loads in 40 s. 1 page loads failed once and passed on a second look (listed as flaky in the result).',
  })
  expect(unsound.isSound).toBe(false)
  expect(unsound.text).toBe(
    'firefox shard 2/4 did not report.\n1 page loads failed once and passed on a second look (listed as flaky in the result).',
  )
})

test('reads a result file that has no flaky list, which a file of an earlier run lacks, as one with none', () => {
  // Arrange
  const text = JSON.stringify({ ...CLEAN_CHROMIUM_SHARD, flaky: undefined })

  // Act
  const result = parseQaResult(text)

  // Assert
  expect(result.flaky).toEqual([])
})

test("reads the command line of the QA with its defaults, the engines of the run's scope among them, and with every option given", () => {
  // Arrange
  const given = [
    '--engine',
    'webkit',
    '--engine',
    'firefox',
    '--shard',
    '2/4',
    '--origin',
    'https://example.org/',
    '--out',
    'result.json',
    '--concurrency',
    '2',
    '--wait-minutes',
    '10',
    '--commit',
    'abc',
    '--plan',
    'plan.json',
  ]

  // Act
  const defaults = parseQaOptions([])
  const options = parseQaOptions(given)

  // Assert
  expect(defaults).toEqual({
    origin: 'https://design-world-two.vercel.app',
    engines: null,
    shard: { index: 1, count: 1 },
    out: '.qa-production/result.json',
    concurrency: 2,
    waitMinutes: 0,
    commit: null,
    plan: null,
  })
  expect(options).toEqual({
    origin: 'https://example.org',
    engines: ['webkit', 'firefox'],
    shard: { index: 2, count: 4 },
    out: 'result.json',
    concurrency: 2,
    waitMinutes: 10,
    commit: 'abc',
    plan: 'plan.json',
  })
})

test('refuses an engine that is none of the three, an option it does not know and a count that is no whole number', () => {
  // Arrange
  const wrongEngine = ['--engine', 'opera']
  const unknownOption = ['--browser', 'chromium']
  const wrongCount = ['--concurrency', 'many']

  // Act
  const readWrongEngine = (): unknown => parseQaOptions(wrongEngine)
  const readUnknownOption = (): unknown => parseQaOptions(unknownOption)
  const readWrongCount = (): unknown => parseQaOptions(wrongCount)

  // Assert
  expect(readWrongEngine).toThrow()
  expect(readUnknownOption).toThrow()
  expect(readWrongCount).toThrow()
})

test('runs nothing and ends for no items', async () => {
  // Arrange
  const seen: string[] = []

  // Act
  await inParallel([], 4, async (item: string) => {
    seen.push(item)
  })

  // Assert
  expect(seen).toEqual([])
})

test("opens the phone's window of Chromium and WebKit as a phone: a mobile window with a touch screen, as a coarse pointer needs", () => {
  // Arrange
  const phone = {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  }

  // Act
  const chromium = contextOptionsOf('chromium', {
    width: 390,
    pointer: 'touch',
  })
  const webkit = contextOptionsOf('webkit', { width: 390, pointer: 'touch' })

  // Assert
  expect([chromium, webkit]).toEqual([phone, phone])
})

test("opens the phone's window of Firefox with a touch screen alone, since its Playwright build has no mobile mode", () => {
  // Arrange

  // Act
  const firefox = contextOptionsOf('firefox', { width: 390, pointer: 'touch' })

  // Assert
  expect(firefox).toEqual({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  })
})

test("opens the tablet's window as a touch screen in every engine so coarse-pointer rules run at 768 px", () => {
  // Arrange
  const tablet = { viewport: { width: 768, height: 844 }, hasTouch: true }

  // Act
  const windows = (['chromium', 'firefox', 'webkit'] as const).map((engine) =>
    contextOptionsOf(engine, { width: 768, pointer: 'touch' }),
  )

  // Assert
  expect(windows).toEqual([tablet, tablet, tablet])
})

test("opens the laptop's window as a desktop window in every engine, with a fine pointer", () => {
  // Arrange

  // Act
  const windows = (['chromium', 'firefox', 'webkit'] as const).map((engine) =>
    contextOptionsOf(engine, { width: 1280, pointer: 'mouse' }),
  )

  // Assert
  expect(windows).toEqual([
    { viewport: { width: 1280, height: 844 } },
    { viewport: { width: 1280, height: 844 } },
    { viewport: { width: 1280, height: 844 } },
  ])
})

test('opens 768 px both ways in every engine, as a tablet with a touch screen and as a narrow desktop window with a mouse, so that a page that fits with one pointer and not with the other is caught (#507)', () => {
  // Arrange
  const tablet = { viewport: { width: 768, height: 844 }, hasTouch: true }
  const narrowDesktop = { viewport: { width: 768, height: 844 } }

  // Act
  const windowsAt768 = QA_WINDOWS.filter((qaWindow) => qaWindow.width === 768)
  const opened = (['chromium', 'firefox', 'webkit'] as const).map((engine) =>
    windowsAt768.map((qaWindow) => contextOptionsOf(engine, qaWindow)),
  )

  // Assert
  expect(windowsAt768.map(windowName)).toEqual(['768 px touch', '768 px mouse'])
  expect(opened).toEqual([
    [tablet, narrowDesktop],
    [tablet, narrowDesktop],
    [tablet, narrowDesktop],
  ])
})

test('opens every address in four windows: a phone, a tablet, a desktop window as narrow as the tablet, and a laptop', () => {
  // Arrange
  const windows = QA_WINDOWS

  // Act
  const names = windows.map(windowName)

  // Assert
  expect(names).toEqual([
    '390 px touch',
    '768 px touch',
    '768 px mouse',
    '1280 px mouse',
  ])
})
