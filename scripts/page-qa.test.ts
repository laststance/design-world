import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import {
  contextOptionsOf,
  deployedRequestProblems,
  deployedSiteRequestProblem,
  errorSentence,
  expectedLoads,
  HOSTED_BUILD_SITEMAP,
  inParallel,
  judgeSecondLook,
  observationProblems,
  originProblem,
  pagesMissingFromBuild,
  parseQaOptions,
  parseShard,
  QA_WINDOWS,
  qaAddresses,
  readBuildSitemap,
  resultProblems,
  runVerdict,
  shardOf,
  sitemapPaths,
  sitemapReading,
  staleBuildProblems,
  statusOf,
  unreadablePage,
  windowName,
} from './page-qa.ts'
import type { QaResult } from './page-qa.ts'

/** The result of one shard of one engine that found nothing wrong: 2 addresses in 4 windows of 1 engine. */
const CLEAN_CHROMIUM_SHARD: QaResult = {
  origin: 'http://127.0.0.1:8825',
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

test("finds the pages of the checkout that the build's sitemap lacks, which means the build is older than the checkout", () => {
  // Arrange
  const built = ['/', '/atlas/color/hue']
  const expected = ['/atlas/color/hue', '/atlas/color/tint', '/atlas/ux/hick']

  // Act
  const missing = pagesMissingFromBuild(built, expected)
  const problems = staleBuildProblems(missing)

  // Assert
  expect(missing).toEqual(['/atlas/color/tint', '/atlas/ux/hick'])
  expect(problems).toEqual([
    "The build's sitemap lacks 2 pages of this checkout (/atlas/color/tint, /atlas/ux/hick): it is older than the checkout; build again (pnpm build:e2e).",
  ])
})

test('names five missing pages and counts the rest, and says nothing of a build that has every page', () => {
  // Arrange
  const missing = ['/1', '/2', '/3', '/4', '/5', '/6', '/7']

  // Act
  const problems = staleBuildProblems(missing)
  const none = staleBuildProblems([])
  const one = staleBuildProblems(['/1'])

  // Assert
  expect(problems).toEqual([
    "The build's sitemap lacks 7 pages of this checkout (/1, /2, /3, /4, /5 and 2 more): it is older than the checkout; build again (pnpm build:e2e).",
  ])
  expect(none).toEqual([])
  expect(one).toEqual([
    "The build's sitemap lacks 1 page of this checkout (/1): it is older than the checkout; build again (pnpm build:e2e).",
  ])
})

test('finds no fault in a page that answers 200 and fits the window, with no error', () => {
  // Arrange
  const observation = {
    status: 200,
    overflowPx: 0,
    furthest: null,
    errors: [],
    deployedRequests: [],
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
    deployedRequests: [],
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
    deployedRequests: [],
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
    deployedRequests: [],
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
    deployedRequests: [],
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
    deployedRequests: [],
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
    deployedRequests: [],
  })
  const second = observationProblems(
    {
      status: 304,
      overflowPx: 0,
      furthest: null,
      errors: [],
      deployedRequests: [],
    },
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
      "The build's sitemap lacks 1 page of this checkout (/x): it is older than the checkout; build again (pnpm build:e2e).",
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
    "The build's sitemap lacks 1 page of this checkout (/x): it is older than the checkout; build again (pnpm build:e2e).",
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
    deployedRequests: [],
  })
})

test("reads the paths of a build's sitemap that holds every page of the checkout as sound", () => {
  // Arrange
  const text =
    '<loc>https://design-world.example/a</loc><loc>https://design-world.example/b</loc>'

  // Act
  const reading = sitemapReading(text, HOSTED_BUILD_SITEMAP, ['/a'])

  // Assert
  expect(reading).toEqual({ paths: ['/a', '/b'], problems: [] })
})

test('names a build with no sitemap, saying how to make it, and a sitemap that lacks a page of the checkout', () => {
  // Arrange
  const stale = '<loc>https://design-world.example/a</loc>'

  // Act
  const readingOfMissing = sitemapReading(undefined, HOSTED_BUILD_SITEMAP, [
    '/a',
  ])
  const readingOfStale = sitemapReading(stale, HOSTED_BUILD_SITEMAP, [
    '/a',
    '/b',
  ])

  // Assert
  expect(readingOfMissing).toEqual({
    paths: [],
    problems: [
      'There is no sitemap at .hosted-build/dist/sitemap.xml: make the hosted build of this checkout first (pnpm build:hosted; pnpm build:e2e makes it with the build Page QA serves).',
    ],
  })
  expect(readingOfStale.problems).toEqual([
    "The build's sitemap lacks 1 page of this checkout (/b): it is older than the checkout; build again (pnpm build:e2e).",
  ])
})

test("reads a build's sitemap from its file, and names the file when it is not there", () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'page-qa-sitemap-'))
  const file = join(folder, 'sitemap.xml')
  const absent = join(folder, 'absent.xml')
  writeFileSync(file, '<loc>https://design-world.example/atlas</loc>')

  // Act
  const reading = readBuildSitemap(file, ['/atlas'])
  const readingOfAbsent = readBuildSitemap(absent, ['/atlas'])
  rmSync(folder, { recursive: true })

  // Assert
  expect(reading).toEqual({ paths: ['/atlas'], problems: [] })
  expect(readingOfAbsent.problems).toEqual([
    `There is no sitemap at ${absent}: make the hosted build of this checkout first (pnpm build:hosted; pnpm build:e2e makes it with the build Page QA serves).`,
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

test('reads the command line of Page QA with its defaults, which open no server but its own of this checkout, and with every option given', () => {
  // Arrange
  const given = [
    '--engine',
    'webkit',
    '--engine',
    'firefox',
    '--shard',
    '2/4',
    '--port',
    '9300',
    '--origin',
    'http://127.0.0.1:9301/',
    '--sitemap',
    'sitemap.xml',
    '--out',
    'result.json',
    '--concurrency',
    '4',
  ]

  // Act
  const defaults = parseQaOptions([])
  const options = parseQaOptions(given)

  // Assert
  expect(defaults).toEqual({
    origin: null,
    port: 8825,
    engines: ['chromium', 'firefox', 'webkit'],
    shard: { index: 1, count: 1 },
    sitemap: '.hosted-build/dist/sitemap.xml',
    out: '.qa-pages/result.json',
    concurrency: 2,
  })
  expect(options).toEqual({
    origin: 'http://127.0.0.1:9301',
    port: 9300,
    engines: ['webkit', 'firefox'],
    shard: { index: 2, count: 4 },
    sitemap: 'sitemap.xml',
    out: 'result.json',
    concurrency: 4,
  })
})

test('refuses the deployed site as a server to open, before any request, with a sentence that names the bill', () => {
  // Arrange
  const deployed = ['--origin', 'https://design-world-two.vercel.app']

  // Act
  const readDeployed = (): unknown => parseQaOptions(deployed)

  // Assert
  expect(readDeployed).toThrow(
    "Page QA opens a local build only: https://design-world-two.vercel.app is the deployed site, and each request to it is billed (over 40 dollars by 2026-12-15). Leave --origin out, and Page QA serves this checkout's build itself.",
  )
})

test('takes a server of this machine and refuses any other host, a preview deployment among them, and a text that is no address', () => {
  // Arrange
  const ofThisMachine = [
    'http://127.0.0.1:9300',
    'http://localhost:4321',
    'http://[::1]:8825',
  ]

  // Act
  const refusalsOfThisMachine = ofThisMachine.map(originProblem)
  const refusalOfPreview = originProblem(
    'https://design-world-abc123-laststance.vercel.app',
  )
  const refusalOfNoAddress = originProblem('the local build')

  // Assert
  expect(refusalsOfThisMachine).toEqual([undefined, undefined, undefined])
  expect(refusalOfPreview).toBe(
    "Page QA opens a local build only: https://design-world-abc123-laststance.vercel.app is no address of this machine. Leave --origin out, and Page QA serves this checkout's build itself.",
  )
  expect(refusalOfNoAddress).toBe(
    '"the local build" is no address. Leave --origin out, and Page QA serves this checkout\'s build itself.',
  )
})

test("fails a page that asks the deployed site for anything, and lets the page's own server and any other host be", () => {
  // Arrange
  const toTheDeployedSite = 'https://design-world-two.vercel.app/og/atlas.png'

  // Act
  const problem = deployedSiteRequestProblem(toTheDeployedSite)
  const ownServer = deployedSiteRequestProblem('http://127.0.0.1:8825/atlas')
  const otherHost = deployedSiteRequestProblem('https://example.org/a.css')

  // Assert
  expect(problem).toBe(
    'The page asked the deployed site for https://design-world-two.vercel.app/og/atlas.png: Page QA aborted it, since each request there is billed. A local build asks its own server.',
  )
  expect(ownServer).toBeUndefined()
  expect(otherHost).toBeUndefined()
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

test('fails a page that asked the deployed site for a file at its first look though its second look is clean: a billed request is never flaky', () => {
  // Arrange
  const billed =
    'The page asked the deployed site for https://design-world-two.vercel.app/og/a.png: Page QA aborted it, since each request there is billed. A local build asks its own server.'
  const first = ['Error in the page: Failed to load resource', billed]

  // Act
  const withCleanSecond = judgeSecondLook(first, [], [billed])
  const withFaultySecond = judgeSecondLook(
    first,
    ['The page answered 500, not 200.'],
    [billed],
  )

  // Assert
  expect(withCleanSecond).toEqual({
    problems: [billed],
    flaky: ['Error in the page: Failed to load resource'],
  })
  expect(withFaultySecond).toEqual({
    problems: [billed, 'The page answered 500, not 200.'],
    flaky: [],
  })
})

test("names each request a page made to the deployed site among the page's faults, one sentence for each address", () => {
  // Arrange
  const observation = {
    status: 200,
    overflowPx: 0,
    furthest: null,
    errors: [],
    deployedRequests: ['https://design-world-two.vercel.app/og/a.png'],
  }

  // Act
  const lasting = deployedRequestProblems(observation)
  const problems = observationProblems(observation)

  // Assert
  expect(lasting).toEqual([
    'The page asked the deployed site for https://design-world-two.vercel.app/og/a.png: Page QA aborted it, since each request there is billed. A local build asks its own server.',
  ])
  expect(problems).toEqual(lasting)
})

test('refuses a server of this machine given with a path, a query, a name or a scheme other than http and https, which every page address would carry, and takes one with a closing slash', () => {
  // Arrange
  const withQuery = 'http://127.0.0.1:9300/?mode=review'
  const withPath = 'http://localhost:4321/atlas'
  const withName = 'http://someone@127.0.0.1:9300'
  const ofAnotherScheme = 'ftp://127.0.0.1:9300'

  // Act
  const refusals = [withQuery, withPath, withName, ofAnotherScheme].map(
    originProblem,
  )
  const withSlash = parseQaOptions(['--origin', 'http://127.0.0.1:9300/'])

  // Assert
  expect(refusals).toEqual([
    `"http://127.0.0.1:9300/?mode=review" is no origin: give its scheme, host and port alone, such as http://127.0.0.1:9300. Leave --origin out, and Page QA serves this checkout's build itself.`,
    `"http://localhost:4321/atlas" is no origin: give its scheme, host and port alone, such as http://127.0.0.1:9300. Leave --origin out, and Page QA serves this checkout's build itself.`,
    `"http://someone@127.0.0.1:9300" is no origin: give its scheme, host and port alone, such as http://127.0.0.1:9300. Leave --origin out, and Page QA serves this checkout's build itself.`,
    `"ftp://127.0.0.1:9300" is no origin: give its scheme, host and port alone, such as http://127.0.0.1:9300. Leave --origin out, and Page QA serves this checkout's build itself.`,
  ])
  expect(withSlash.origin).toBe('http://127.0.0.1:9300')
})
