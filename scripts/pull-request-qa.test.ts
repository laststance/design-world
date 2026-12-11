import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, expect, test } from 'vitest'

import { parseVisualReview } from '../lib/review-record.ts'

import type { QaResult } from './production-qa.ts'
import {
  changedFilesOfCommit,
  changesWhatAPageShows,
  commentUnder,
  ensureVisualPendingLabel,
  groupedFailures,
  libImportsOf,
  mechanicalComment,
  mergedPullRequestOf,
  pageRenderingLibFiles,
  pullRequestFiles,
  readResultFolder,
  recordArguments,
  recordVisualReview,
  removeVisualPendingLabel,
  reportProductionQa,
  reportRun,
  repositoryOf,
  upsertComment,
  writeReportFiles,
} from './pull-request-qa.ts'

/** The folders the tests built, removed after each test. */
const folders: string[] = []

afterEach(() => {
  // Each folder the test built goes, so that none is left in the temporary folder
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true })
  }
})

/**
 * Builds a folder that holds the given files.
 *
 * @param files - Each file's path from the folder, and its text.
 * @returns The folder's path.
 */
function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'design-world-pr-qa-'))
  folders.push(folder)
  // Each file is written under its folders
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
  return folder
}

/** A merged result of a run that found nothing wrong. */
const CLEAN_RUN: QaResult = {
  origin: 'https://example.org',
  commit: 'e'.repeat(40),
  shard: { index: 1, count: 1 },
  engines: ['chromium', 'firefox', 'webkit'],
  windows: [
    { width: 390, pointer: 'touch' },
    { width: 768, pointer: 'touch' },
    { width: 768, pointer: 'mouse' },
    { width: 1280, pointer: 'mouse' },
  ],
  addresses: 2,
  checked: 24,
  seconds: 61.4,
  problems: [],
  failures: [],
  flaky: [],
}

/**
 * A merged result of a run in which the licence page was wider than a phone's window in two engines, and wider than a
 * narrow desktop window in one of them.
 */
const FAILING_RUN: QaResult = {
  ...CLEAN_RUN,
  failures: [
    {
      engine: 'chromium',
      width: 390,
      pointer: 'touch',
      address: '/licence',
      problems: ['The page is 13px wider than the window.'],
    },
    {
      engine: 'firefox',
      width: 768,
      pointer: 'mouse',
      address: '/licence',
      problems: ['The page is 13px wider than the window.'],
    },
    {
      engine: 'firefox',
      width: 390,
      pointer: 'touch',
      address: '/licence',
      problems: ['The page is 13px wider than the window.'],
    },
  ],
}

test('counts a change to the theme, a component, a feature, a specimen, a page, the content or a variant as a change of what a page shows', () => {
  // Arrange
  const changes = [
    ['theme.css'],
    ['components/SiteHeader.astro'],
    ['features/entry/EntryPage.astro'],
    ['specimens/drawer/Push.tsx'],
    ['pages/404.astro'],
    ['content/atlas/components/drawer.mdx'],
    ['variants/drawer/drawer--push.png'],
  ]

  // Act
  const shown = changes.map((files) =>
    changesWhatAPageShows(files, new Set<string>()),
  )

  // Assert
  expect(shown).toEqual([true, true, true, true, true, true, true])
})

test('puts the visual review on a merge that changes a patch of Blume, Astro, its React renderer or Base UI, which change the search dialog, the page tree, the social cards and the hover of every page (#545)', () => {
  // Arrange
  const changes = [
    ['scripts/patches/blume@2.2.7.patch'],
    ['scripts/patches/astro@7.4.13.patch'],
    ['scripts/patches/@astrojs__react-renderer@0.1.3.patch'],
    ['scripts/patches/@base-ui__react@1.9.0.patch'],
  ]

  // Act
  const shown = changes.map((files) =>
    changesWhatAPageShows(files, new Set<string>()),
  )

  // Assert
  expect(shown).toEqual([true, true, true, true])
})

test('counts a change to a file of lib/ that a page is rendered from, and not one to a file of lib/ that no page reads', () => {
  // Arrange
  const rendering = new Set(['lib/catalog.ts'])

  // Act
  const catalogChanged = changesWhatAPageShows(['lib/catalog.ts'], rendering)
  const inventoryChanged = changesWhatAPageShows(
    ['lib/inventory.json'],
    rendering,
  )

  // Assert
  expect(catalogChanged).toBe(true)
  expect(inventoryChanged).toBe(false)
})

test('counts no change to a document, a script, a workflow or a unit test as a change of what a page shows, wherever the test stands', () => {
  // Arrange
  const changes = [
    ['README.md', 'PR_CYCLE.md', 'DESIGN.md'],
    ['scripts/production-qa.ts'],
    ['.github/workflows/live.yml'],
    ['features/entry/entry-view.test.ts', 'lib/catalog.test.ts'],
    ['specimens/specimen-styles.test.ts'],
  ]

  // Act
  const shown = changes.map((files) =>
    changesWhatAPageShows(files, new Set(['lib/catalog.ts'])),
  )

  // Assert
  expect(shown).toEqual([false, false, false, false, false])
})

test('counts the site’s configuration and the registry of its tags as files that shape a page', () => {
  // Arrange
  const configuration = ['blume.config.ts']
  const registry = ['components.ts']

  // Act
  const shownByConfiguration = changesWhatAPageShows(
    configuration,
    new Set<string>(),
  )
  const shownByRegistry = changesWhatAPageShows(registry, new Set<string>())

  // Assert
  expect(shownByConfiguration).toBe(true)
  expect(shownByRegistry).toBe(true)
})

test('reads the files of lib/ that a module imports, however it imports them, and nothing else', () => {
  // Arrange
  const text = [
    "import { a } from '../../lib/catalog.ts'",
    "import '../../lib/side-effect.ts'",
    "const later = await import('../../lib/lazy.ts')",
    "import { b } from '../../lib/helper.js'",
    "import { c } from '../shared/other.ts'",
    "import { d } from '../../lib/catalog.test.ts'",
    "import { e } from '../../lib/missing.ts'",
    "import { f } from '../../lib/data.json'",
    "import { g } from 'zod'",
  ].join('\n')
  const exists = (path: string): boolean => path !== 'lib/missing.ts'

  // Act
  const imports = libImportsOf('features/entry/EntryPage.astro', text, exists)

  // Assert
  expect(imports).toEqual([
    'lib/catalog.ts',
    'lib/side-effect.ts',
    'lib/lazy.ts',
    'lib/helper.ts',
  ])
})

test('finds the files of lib/ that a page is rendered from by following imports through lib/, once each, also round a cycle', () => {
  // Arrange
  const project = folderWith({
    'components/Header.astro': "---\nimport { a } from '../lib/a.ts'\n---\n",
    'features/entry/entry-view.test.ts': "import { e } from '../../lib/e.ts'\n",
    'features/entry/entry-view.ts': "import { f } from '../../lib/f.ts'\n",
    'specimens/drawer/Push.tsx': "import { g } from '../../lib/g.ts'\n",
    'pages/404.astro': "---\nimport { a } from '../lib/a.ts'\n---\n",
    'blume.config.ts': "import { h } from './lib/h.ts'\n",
    'scripts/check.ts': "import { d } from '../lib/d.ts'\n",
    'lib/a.ts': "import { b } from './b.ts'\n",
    'lib/b.ts': "import { a } from './a.ts'\nimport { c } from './c.ts'\n",
    'lib/c.ts': 'export const c = 1\n',
    'lib/d.ts': 'export const d = 1\n',
    'lib/e.ts': 'export const e = 1\n',
    'lib/f.ts': 'export const f = 1\n',
    'lib/g.ts': 'export const g = 1\n',
    'lib/h.ts': 'export const h = 1\n',
    'lib/unused.ts': 'export const unused = 1\n',
  })

  // Act
  const found = pageRenderingLibFiles(project)

  // Assert
  expect([...found].toSorted()).toEqual([
    'lib/a.ts',
    'lib/b.ts',
    'lib/c.ts',
    'lib/f.ts',
    'lib/g.ts',
    'lib/h.ts',
  ])
})

test('finds no file of lib/ in a project that has none of the folders a page is made from', () => {
  // Arrange
  const project = folderWith({ 'lib/a.ts': 'export const a = 1\n' })

  // Act
  const found = pageRenderingLibFiles(project)

  // Assert
  expect([...found]).toEqual([])
})

test('groups the failures by page and problem, with each engine and the windows it failed in, in the order the QA opens them', () => {
  // Arrange
  const failures = FAILING_RUN.failures

  // Act
  const groups = groupedFailures(failures)

  // Assert
  expect(groups).toEqual([
    {
      address: '/licence',
      problem: 'The page is 13px wider than the window.',
      where: 'chromium 390 px touch; firefox 390 px touch, 768 px mouse',
    },
  ])
})

test("tells the two windows of 768 px apart in the comment, so that a fault of the narrow desktop window is not read as the tablet's (#507)", () => {
  // Arrange
  const failures = [
    {
      engine: 'webkit' as const,
      width: 768,
      pointer: 'mouse' as const,
      address: '/atlas',
      problems: ['The page is 4px wider than the window.'],
    },
  ]

  // Act
  const comment = mechanicalComment({ ...CLEAN_RUN, failures }, false)

  // Assert
  expect(comment).toContain(
    '| `/atlas` | webkit 768 px mouse | The page is 4px wider than the window. |',
  )
})

test('writes a passing comment under the fixed heading with the size of the run', () => {
  // Arrange
  const result = CLEAN_RUN

  // Act
  const comment = mechanicalComment(result, false)

  // Assert
  expect(comment).toBe(
    [
      '## Production QA (mechanical)',
      '',
      '**Pass.** Every address answered 200, with no horizontal overflow and no console error.',
      '',
      `https://example.org, commit ${'e'.repeat(40)}: 2 addresses in chromium, firefox, webkit in windows of 390 px touch, 768 px touch, 768 px mouse, 1280 px mouse, 24 page loads, the longest part took 61 s.`,
      '',
    ].join('\n'),
  )
})

test('writes a failing comment with a row for each failing page, and asks for the visual review when the merge changed a page', () => {
  // Arrange
  const result = FAILING_RUN

  // Act
  const comment = mechanicalComment(result, true)

  // Assert
  expect(comment).toContain('**Fail.** 3 problems.')
  expect(comment).toContain(
    '| `/licence` | chromium 390 px touch; firefox 390 px touch, 768 px mouse | The page is 13px wider than the window. |',
  )
  expect(comment).toContain(
    'the pull request now carries the label `qa: visual pending`. Record its visual review (`PR_CYCLE.md`, steps 5 and 6).',
  )
})

test('lists the pages that failed once and passed under a table of their own, apart from the failures', () => {
  // Arrange
  const result: QaResult = {
    ...CLEAN_RUN,
    flaky: [
      {
        engine: 'firefox',
        width: 390,
        pointer: 'touch',
        address: '/atlas/components/lightbox',
        problems: ['Error in the page: a module was blocked'],
      },
    ],
  }

  // Act
  const comment = mechanicalComment(result, false)

  // Assert
  expect(comment).toContain('**Pass.**')
  expect(comment).toContain(
    'Failed at a first look and passed at a second (a moment of the host; not counted as failures):',
  )
  expect(comment).toContain(
    '| `/atlas/components/lightbox` | firefox 390 px touch | Error in the page: a module was blocked |',
  )
})

test('lists the problems of the run itself above the table, and escapes a bar in a problem so that the table holds', () => {
  // Arrange
  const result: QaResult = {
    ...FAILING_RUN,
    problems: ['firefox shard 2/4 did not report.'],
    failures: [
      {
        engine: 'webkit',
        width: 1280,
        pointer: 'mouse',
        address: '/atlas',
        problems: ['Error in the page: a | b is no expression'],
      },
    ],
  }

  // Act
  const comment = mechanicalComment(result, false)

  // Assert
  expect(comment).toContain('- firefox shard 2/4 did not report.')
  expect(comment).toContain('Error in the page: a \\| b is no expression')
})

test('counts the failing pages it does not list when there are more than thirty', () => {
  // Arrange
  const failures = Array.from({ length: 32 }, (_unused, position) => ({
    engine: 'chromium' as const,
    width: 390,
    pointer: 'touch' as const,
    address: `/page-${String(position).padStart(2, '0')}`,
    problems: ['The page answered 404, not 200.'],
  }))

  // Act
  const comment = mechanicalComment({ ...CLEAN_RUN, failures }, false)

  // Assert
  expect(comment).toContain('And 2 more.')
  expect(comment).toContain('/page-29')
  expect(comment).not.toContain('/page-30')
})

/**
 * Makes a fake GitHub command line that answers each call from a function and keeps the calls.
 *
 * @param answer - Gives the printed text for a call's arguments, or throws to fail it.
 * @returns The command line and the calls it got.
 */
function fakeGitHub(answer: (args: readonly string[]) => string): {
  gh: (args: readonly string[]) => string
  calls: string[][]
} {
  const calls: string[][] = []
  return {
    calls,
    gh: (args) => {
      calls.push([...args])
      return answer(args)
    },
  }
}

test('finds the pull request that was merged into main with a commit, and none for a commit that came in alone or a pull request that is not merged', () => {
  // Arrange
  const merged = fakeGitHub(() =>
    JSON.stringify([
      { number: 5, merged_at: null, base: { ref: 'main' } },
      { number: 6, merged_at: '2026-12-05T10:00:00Z', base: { ref: 'other' } },
      { number: 7, merged_at: '2026-12-05T10:00:00Z', base: { ref: 'main' } },
    ]),
  )
  const alone = fakeGitHub(() => '[]')

  // Act
  const pullRequest = mergedPullRequestOf(
    merged.gh,
    'laststance/design-world',
    'abc',
  )
  const none = mergedPullRequestOf(alone.gh, 'laststance/design-world', 'abc')

  // Assert
  expect(pullRequest).toBe(7)
  expect(none).toBeNull()
  expect(merged.calls).toEqual([
    ['api', 'repos/laststance/design-world/commits/abc/pulls'],
  ])
})

test('finds the comment under a heading by asking GitHub for the ids of the comments that open with it', () => {
  // Arrange
  const { gh, calls } = fakeGitHub(() => '\n4411\n4512\n')

  // Act
  const id = commentUnder(gh, 'laststance/design-world', 9, '## Heading')

  // Assert
  expect(id).toBe('4411')
  expect(calls).toEqual([
    [
      'api',
      'repos/laststance/design-world/issues/9/comments',
      '--paginate',
      '--jq',
      '.[] | select(.body | startswith("## Heading")) | .id',
    ],
  ])
})

test('posts a new comment when the pull request has none under the heading', () => {
  // Arrange
  const { gh, calls } = fakeGitHub(() => '')

  // Act
  const wasWrittenOver = upsertComment(
    gh,
    'laststance/design-world',
    9,
    '## Heading',
    '## Heading\n\nText.',
  )

  // Assert
  expect(wasWrittenOver).toBe(false)
  expect(calls.at(-1)).toEqual([
    'api',
    'repos/laststance/design-world/issues/9/comments',
    '-f',
    'body=## Heading\n\nText.',
  ])
})

test('writes over the comment under the heading, so that a rerun does not stack a second', () => {
  // Arrange
  const { gh, calls } = fakeGitHub((args) =>
    args.includes('--paginate') ? '4411\n' : '',
  )

  // Act
  const wasWrittenOver = upsertComment(
    gh,
    'laststance/design-world',
    9,
    '## Heading',
    '## Heading\n\nNew text.',
  )

  // Assert
  expect(wasWrittenOver).toBe(true)
  expect(calls.at(-1)).toEqual([
    'api',
    '--method',
    'PATCH',
    'repos/laststance/design-world/issues/comments/4411',
    '-f',
    'body=## Heading\n\nNew text.',
  ])
})

test('makes the label with its colour and its words when GitHub has none, and makes nothing when it has the label already', () => {
  // Arrange
  const missing = fakeGitHub((args) => {
    // The question for the label is answered as gh answers a missing one
    if (
      args[1] ===
      'repos/laststance/design-world/labels/qa%3A%20visual%20pending'
    ) {
      throw new Error('gh api failed: gh: Not Found (HTTP 404)')
    }
    return ''
  })
  const there = fakeGitHub(() => '{"name":"qa: visual pending"}')

  // Act
  ensureVisualPendingLabel(missing.gh, 'laststance/design-world')
  ensureVisualPendingLabel(there.gh, 'laststance/design-world')

  // Assert
  expect(missing.calls).toEqual([
    ['api', 'repos/laststance/design-world/labels/qa%3A%20visual%20pending'],
    [
      'api',
      'repos/laststance/design-world/labels',
      '-f',
      'name=qa: visual pending',
      '-f',
      'color=fbca04',
      '-f',
      'description=Merged and deployed; its visual review is not recorded yet (PR_CYCLE.md, steps 5 and 6)',
    ],
  ])
  expect(there.calls).toEqual([
    ['api', 'repos/laststance/design-world/labels/qa%3A%20visual%20pending'],
  ])
})

test('lets any other refusal of GitHub through, whether it asks for the label or makes it', () => {
  // Arrange
  const refusedQuestion = fakeGitHub(() => {
    throw new Error(
      'gh api failed: gh: Resource not accessible by integration (HTTP 403)',
    )
  })
  const refusedCreation = fakeGitHub((args) => {
    // The label is missing, and GitHub refuses to make it
    if (args.length === 2) {
      throw new Error('gh api failed: gh: Not Found (HTTP 404)')
    }
    throw new Error('gh api failed: gh: Validation Failed (HTTP 422)')
  })

  // Act
  const ask = (): void => {
    ensureVisualPendingLabel(refusedQuestion.gh, 'laststance/design-world')
  }
  const make = (): void => {
    ensureVisualPendingLabel(refusedCreation.gh, 'laststance/design-world')
  }

  // Assert
  expect(ask).toThrow('Resource not accessible by integration')
  expect(make).toThrow('Validation Failed (HTTP 422)')
})

/**
 * Makes a fake GitHub for the report of a commit: the pull request it came in with, that pull request's files and the
 * comments it already has.
 *
 * @param input - The pull request's number (`null` for none), its files and the ids of its comments under any heading.
 * @returns The command line and the calls it got.
 */
function fakeRepository(input: {
  pullRequest: number | null
  files: string[]
  existingComment: string
}): { gh: (args: readonly string[]) => string; calls: string[][] } {
  return fakeGitHub((args) => {
    const path = args[1] ?? ''
    // The commit's pull requests: the one it came in with
    if (path.endsWith('/pulls') && input.pullRequest !== null) {
      return JSON.stringify([
        {
          number: input.pullRequest,
          merged_at: '2026-12-05T10:00:00Z',
          base: { ref: 'main' },
        },
      ])
    }
    // A commit that came in alone has none
    if (path.endsWith('/pulls')) {
      return '[]'
    }
    // The pull request's files
    if (path.endsWith('/files')) {
      return input.files.join('\n')
    }
    // Only the lookup of comments under a heading carries --paginate and the heading's text
    return args.some((arg) => arg.includes('Visual review'))
      ? input.existingComment
      : ''
  })
}

test('tells the pull request what the run found and labels it when the merge changed a page', () => {
  // Arrange
  const { gh, calls } = fakeRepository({
    pullRequest: 73,
    files: ['features/entry/EntryPage.astro', 'README.md'],
    existingComment: '',
  })

  // Act
  const outcome = reportProductionQa({
    gh,
    repo: 'laststance/design-world',
    sha: 'abc',
    result: CLEAN_RUN,
    renderingLibFiles: new Set<string>(),
  })

  // Assert
  expect(outcome).toEqual({ pullRequest: 73, labelled: true })
  expect(calls).toContainEqual([
    'api',
    'repos/laststance/design-world/issues/73/labels',
    '-f',
    'labels[]=qa: visual pending',
  ])
  expect(
    calls.some((call) =>
      call.some((argument) =>
        argument.startsWith('body=## Production QA (mechanical)'),
      ),
    ),
  ).toBe(true)
})

test('tells a pull request that changed only documents what the run found and puts no label on it', () => {
  // Arrange
  const { gh, calls } = fakeRepository({
    pullRequest: 74,
    files: ['README.md', 'scripts/production-qa.ts'],
    existingComment: '',
  })

  // Act
  const outcome = reportProductionQa({
    gh,
    repo: 'laststance/design-world',
    sha: 'abc',
    result: CLEAN_RUN,
    renderingLibFiles: new Set<string>(),
  })

  // Assert
  expect(outcome).toEqual({ pullRequest: 74, labelled: false })
  expect(calls.some((call) => call.join(' ').includes('/labels'))).toBe(false)
})

test('puts the label back on no pull request whose visual review is recorded already, when a run is run again', () => {
  // Arrange
  const { gh, calls } = fakeRepository({
    pullRequest: 75,
    files: ['theme.css'],
    existingComment: '9001',
  })

  // Act
  const outcome = reportProductionQa({
    gh,
    repo: 'laststance/design-world',
    sha: 'abc',
    result: CLEAN_RUN,
    renderingLibFiles: new Set<string>(),
  })

  // Assert
  expect(outcome).toEqual({ pullRequest: 75, labelled: false })
  expect(calls.some((call) => call.join(' ').includes('/labels'))).toBe(false)
})

test('posts nothing for a commit that came in with no pull request', () => {
  // Arrange
  const { gh, calls } = fakeRepository({
    pullRequest: null,
    files: [],
    existingComment: '',
  })

  // Act
  const outcome = reportProductionQa({
    gh,
    repo: 'laststance/design-world',
    sha: 'abc',
    result: CLEAN_RUN,
    renderingLibFiles: new Set<string>(),
  })

  // Assert
  expect(outcome).toEqual({ pullRequest: null, labelled: false })
  expect(calls).toHaveLength(1)
})

test('reads the result files of a folder and names each file that is no result', () => {
  // Arrange
  const folder = folderWith({
    'qa-chromium-1.json': JSON.stringify(CLEAN_RUN),
    'qa-firefox-1.json': '{"origin": 3}',
    'qa-webkit-1.json': 'not json',
    'notes.txt': 'ignored',
  })

  // Act
  const { results, problems } = readResultFolder(folder)

  // Assert
  expect(results).toHaveLength(1)
  expect(problems).toHaveLength(2)
  expect(problems[0]).toContain(
    'qa-firefox-1.json is no result: A QA result file:',
  )
  expect(problems[1]).toContain('qa-webkit-1.json is no result:')
})

test('writes the merged result as JSON into folders it makes, and the comment into the workflow summary where there is one', () => {
  // Arrange
  const folder = folderWith({ 'summary.md': 'Earlier words.\n' })
  const resultFile = join(folder, 'out', 'merged.json')
  const summaryFile = join(folder, 'summary.md')

  // Act
  const wroteSummary = writeReportFiles(CLEAN_RUN, resultFile, summaryFile)
  const written = JSON.parse(readFileSync(resultFile, 'utf8'))
  const summary = readFileSync(summaryFile, 'utf8')

  // Assert
  expect(wroteSummary).toBe(true)
  expect(written.checked).toBe(24)
  expect(
    summary.startsWith('Earlier words.\n## Production QA (mechanical)'),
  ).toBe(true)
})

test('writes the merged result and no summary outside a workflow', () => {
  // Arrange
  const folder = folderWith({})
  const resultFile = join(folder, 'merged.json')

  // Act
  const wroteSummary = writeReportFiles(CLEAN_RUN, resultFile, undefined)

  // Assert
  expect(wroteSummary).toBe(false)
  expect(JSON.parse(readFileSync(resultFile, 'utf8')).origin).toBe(
    'https://example.org',
  )
})

test('lists the files of a pull request by asking GitHub for their names', () => {
  // Arrange
  const { gh, calls } = fakeGitHub(() => 'theme.css\n\nPR_CYCLE.md\n')

  // Act
  const files = pullRequestFiles(gh, 'laststance/design-world', 73)

  // Assert
  expect(files).toEqual(['theme.css', 'PR_CYCLE.md'])
  expect(calls).toEqual([
    [
      'api',
      'repos/laststance/design-world/pulls/73/files',
      '--paginate',
      '--jq',
      '.[].filename',
    ],
  ])
})

test('lists the files of the pull request merged with a commit, and none for a commit that came in alone, a run on a schedule or a run outside a workflow', () => {
  // Arrange
  const withPullRequest = fakeRepository({
    pullRequest: 81,
    files: ['content/atlas/color/hue.mdx'],
    existingComment: '',
  })
  const alone = fakeRepository({
    pullRequest: null,
    files: [],
    existingComment: '',
  })

  // Act
  const files = changedFilesOfCommit(withPullRequest.gh, 'o/r', 'abc')
  const noPullRequest = changedFilesOfCommit(alone.gh, 'o/r', 'abc')
  const onASchedule = changedFilesOfCommit(withPullRequest.gh, 'o/r', undefined)
  const outside = changedFilesOfCommit(withPullRequest.gh, undefined, 'abc')

  // Assert
  expect(files).toEqual(['content/atlas/color/hue.mdx'])
  expect(noPullRequest).toEqual([])
  expect(onASchedule).toEqual([])
  expect(outside).toEqual([])
})

test('reads no result from a folder that does not exist, which a run whose page jobs all died leaves', () => {
  // Arrange
  const folder = join(tmpdir(), 'design-world-pr-qa-no-such-folder')

  // Act
  const { results, problems } = readResultFolder(folder)

  // Assert
  expect(results).toEqual([])
  expect(problems).toEqual([])
})

test('takes the visual pending label off a pull request by its encoded name, and takes a pull request that has no such label as done', () => {
  // Arrange
  const labelled = fakeGitHub(() => '')
  const unlabelled = fakeGitHub(() => {
    throw new Error('gh: Label does not exist (HTTP 404)')
  })

  // Act
  const wasLabelled = removeVisualPendingLabel(
    labelled.gh,
    'laststance/design-world',
    73,
  )
  const wasNotLabelled = removeVisualPendingLabel(
    unlabelled.gh,
    'laststance/design-world',
    73,
  )

  // Assert
  expect(wasLabelled).toBe(true)
  expect(wasNotLabelled).toBe(false)
  expect(labelled.calls).toEqual([
    [
      'api',
      '--method',
      'DELETE',
      'repos/laststance/design-world/issues/73/labels/qa%3A%20visual%20pending',
    ],
  ])
})

test('lets another refusal of GitHub through when it takes the label off', () => {
  // Arrange
  const { gh } = fakeGitHub(() => {
    throw new Error('gh: Resource not accessible by integration (HTTP 403)')
  })

  // Act
  const takeOff = (): boolean =>
    removeVisualPendingLabel(gh, 'laststance/design-world', 73)

  // Assert
  expect(takeOff).toThrow('Resource not accessible by integration')
})

/** A visual review of a merged pull request, sound, with no finding. */
const REVIEW_WITH_NO_FINDING = parseVisualReview(
  JSON.stringify({
    commit: 'f'.repeat(40),
    pages: ['/atlas'],
    reviews: {
      'design-review': { count: 0, findings: [] },
      'visual-lint': { count: 0, findings: [] },
      'web-designer': { count: 0, findings: [] },
      'make-interfaces-feel-better': { count: 0, findings: [] },
    },
  }),
)

test('records the visual review of a merged pull request as one comment under the fixed heading and takes the label off', () => {
  // Arrange
  const { gh, calls } = fakeGitHub((args) =>
    args.at(-1) === '.merged' ? 'true\n' : '',
  )

  // Act
  const outcome = recordVisualReview({
    gh,
    repo: 'laststance/design-world',
    pullRequest: 73,
    review: REVIEW_WITH_NO_FINDING,
  })

  // Assert
  expect(outcome).toEqual({ wasWrittenOver: false, wasLabelled: true })
  expect(
    calls.some((call) =>
      call.some((argument) =>
        argument.startsWith('body=## Visual review of the deployed pages\n'),
      ),
    ),
  ).toBe(true)
  expect(calls.at(-1)).toEqual([
    'api',
    '--method',
    'DELETE',
    'repos/laststance/design-world/issues/73/labels/qa%3A%20visual%20pending',
  ])
})

test('reads the pull request and the file that qa:record is given, and refuses any other arguments', () => {
  // Arrange
  const wrong = [[], ['73'], ['abc', 'review.json'], ['73', 'a.json', 'b.json']]

  // Act
  const read = recordArguments(['73', 'review.json'])
  const refusals = wrong.map((args) => {
    try {
      return recordArguments(args)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(read).toEqual({ pullRequest: 73, file: 'review.json' })
  expect(refusals).toEqual([
    'Give the pull request and the file of its review: pnpm qa:record <pull request> <review.json>.',
    'Give the pull request and the file of its review: pnpm qa:record <pull request> <review.json>.',
    'Give the pull request and the file of its review: pnpm qa:record <pull request> <review.json>.',
    'Give the pull request and the file of its review: pnpm qa:record <pull request> <review.json>.',
  ])
})

test('takes the repository from the environment when the workflow gives it, and asks the GitHub command line when it does not', () => {
  // Arrange
  const { gh, calls } = fakeGitHub(() => 'laststance/design-world\n')

  // Act
  const fromEnvironment = repositoryOf('owner/name', gh)
  const fromGitHub = repositoryOf(undefined, gh)

  // Assert
  expect(fromEnvironment).toBe('owner/name')
  expect(fromGitHub).toBe('laststance/design-world')
  expect(calls).toEqual([
    ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'],
  ])
})

test('reports a run from its result files: merges them, tells the pull request and says it is sound', () => {
  // Arrange
  const folder = folderWith({
    'chromium.json': JSON.stringify(CLEAN_RUN),
  })
  const { gh } = fakeRepository({
    pullRequest: 76,
    files: ['README.md'],
    existingComment: '',
  })

  // Act
  const run = reportRun({
    folder,
    plan: undefined,
    commit: 'abc',
    origin: 'https://example.org',
    repo: 'laststance/design-world',
    gh,
    renderingLibFiles: () => new Set<string>(),
  })

  // Assert
  expect(run.isSound).toBe(true)
  expect(run.lines).toEqual([
    'Every page is sound: 24 page loads in 61 s.',
    'Posted on pull request 76.',
  ])
})

test("reports a deploy's run from the results of Chromium's shards alone, in its two windows, as sound and tells the pull request so (#794)", () => {
  // Arrange
  const deployShard = (index: number): QaResult => ({
    ...CLEAN_RUN,
    shard: { index, count: 2 },
    engines: ['chromium'],
    windows: [
      { width: 390, pointer: 'touch' },
      { width: 1280, pointer: 'mouse' },
    ],
    addresses: 3,
    checked: 6,
  })
  const folder = folderWith({
    'chromium-1.json': JSON.stringify(deployShard(1)),
    'chromium-2.json': JSON.stringify(deployShard(2)),
  })
  const planFolder = folderWith({
    'plan.json': JSON.stringify({ scope: 'changed', addresses: ['/'] }),
  })
  const { gh } = fakeRepository({
    pullRequest: 78,
    files: ['README.md'],
    existingComment: '',
  })

  // Act
  const run = reportRun({
    folder,
    plan: join(planFolder, 'plan.json'),
    commit: 'abc',
    origin: 'https://example.org',
    repo: 'laststance/design-world',
    gh,
    renderingLibFiles: () => new Set<string>(),
  })

  // Assert
  expect(run.isSound).toBe(true)
  expect(run.lines).toEqual([
    'Every page is sound: 12 page loads in 61 s.',
    'Posted on pull request 78.',
  ])
  expect(mechanicalComment(run.result, false)).toContain(
    `https://example.org, commit ${'e'.repeat(40)}: 6 addresses in chromium in windows of 390 px touch, 1280 px mouse, 12 page loads, the longest part took 61 s.`,
  )
})

test('fails a run whose result files are missing or are no result, and says where a pull request waits for its visual review', () => {
  // Arrange
  const folder = folderWith({ 'firefox.json': 'not json' })
  const { gh } = fakeRepository({
    pullRequest: 77,
    files: ['theme.css'],
    existingComment: '',
  })

  // Act
  const run = reportRun({
    folder,
    plan: undefined,
    commit: 'abc',
    origin: 'https://example.org',
    repo: 'laststance/design-world',
    gh,
    renderingLibFiles: () => new Set<string>(),
  })

  // Assert
  expect(run.isSound).toBe(false)
  expect(run.lines[0]).toContain('No page job reported a result.')
  expect(run.lines[0]).toContain('firefox.json is no result:')
  expect(run.lines[1]).toBe(
    'Posted on pull request 77, which now waits for its visual review.',
  )
})

test('reports a run outside the workflow without telling any pull request', () => {
  // Arrange
  const folder = folderWith({ 'chromium.json': JSON.stringify(CLEAN_RUN) })
  const { gh, calls } = fakeGitHub(() => '')

  // Act
  const run = reportRun({
    folder,
    plan: undefined,
    commit: null,
    origin: 'https://example.org',
    repo: undefined,
    gh,
    renderingLibFiles: () => new Set<string>(),
  })

  // Assert
  expect(run.lines).toEqual(['Every page is sound: 24 page loads in 61 s.'])
  expect(calls).toEqual([])
})

test('names a commit that came in with no pull request, and posts nothing', () => {
  // Arrange
  const folder = folderWith({ 'chromium.json': JSON.stringify(CLEAN_RUN) })
  const { gh } = fakeRepository({
    pullRequest: null,
    files: [],
    existingComment: '',
  })

  // Act
  const run = reportRun({
    folder,
    plan: undefined,
    commit: 'abc',
    origin: 'https://example.org',
    repo: 'laststance/design-world',
    gh,
    renderingLibFiles: () => new Set<string>(),
  })

  // Assert
  expect(run.lines[1]).toBe(
    'The commit came in with no pull request: nothing was posted.',
  )
})

test('refuses to record the visual review of a pull request that is not merged, and posts nothing', () => {
  // Arrange
  const { gh, calls } = fakeGitHub(() => 'false\n')

  // Act
  const record = (): unknown =>
    recordVisualReview({
      gh,
      repo: 'laststance/design-world',
      pullRequest: 80,
      review: REVIEW_WITH_NO_FINDING,
    })

  // Assert
  expect(record).toThrow('Pull request 80 is not merged')
  expect(calls).toHaveLength(1)
})
