import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { loadCatalog } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'

import {
  assertNothingAnswers,
  NODE_DISK,
  putInPlace,
  recordingJobs,
  recordJobs,
  stopServerOnSignal,
  waitForOwnServer,
} from './specimen-recording.ts'
import type { RecordingJob } from './specimen-recording.ts'

test("records every variant the review build shows, at its window size and at a phone's stage, in its forced still state", () => {
  // Arrange
  const reviewCatalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })

  // Act
  const jobs = recordingJobs(reviewCatalog)

  // Assert
  expect(jobs).toEqual([
    {
      variantId: 'drawer--overlay',
      address: '/specimens/drawer--overlay?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--overlay.png',
      treePath: 'variants/drawer/drawer--overlay.aria.yml',
    },
    {
      variantId: 'drawer--overlay',
      address: '/specimens/drawer--overlay?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--overlay.narrow.png',
      treePath: null,
    },
    {
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--push.png',
      treePath: 'variants/drawer/drawer--push.aria.yml',
    },
    {
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--push.narrow.png',
      treePath: null,
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--inline.png',
      treePath: 'variants/drawer/drawer--inline.aria.yml',
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--inline.narrow.png',
      treePath: null,
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/modal/modal--confirm.png',
      treePath: 'variants/modal/modal--confirm.aria.yml',
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/modal/modal--confirm.narrow.png',
      treePath: null,
    },
  ])
})

test('records nothing of the production build while every variant is a draft', () => {
  // Arrange
  const reviewCatalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })
  // Whatever the owner has published since: here everything is a draft
  const productionCatalog: Catalog = {
    showDrafts: false,
    entries: reviewCatalog.entries.map((entry) => ({ ...entry, draft: true })),
    variants: reviewCatalog.variants.map((variant) => ({
      ...variant,
      status: 'draft',
    })),
  }

  // Act
  const jobs = recordingJobs(productionCatalog)

  // Assert
  expect(jobs).toEqual([])
})

test('refuses to record while something already answers on its port: only its own server may be recorded', async () => {
  // Arrange
  const leftOverServer = async (): Promise<string> => 'another build'

  // Act
  const check = assertNothingAnswers(
    'http://127.0.0.1:8823',
    leftOverServer,
    1000,
  )

  // Assert
  await expect(check).rejects.toThrow(
    'Something already answers at http://127.0.0.1:8823. Stop it first: the script records only the server it starts itself.',
  )
})

test('goes on to start its server when nothing answers on its port', async () => {
  // Arrange
  const nothingListens = async (): Promise<never> => {
    throw new TypeError('fetch failed')
  }

  // Act
  const check = assertNothingAnswers(
    'http://127.0.0.1:8823',
    nothingListens,
    1000,
  )

  // Assert
  await expect(check).resolves.toBeUndefined()
})

test('takes a port for held when something takes the connection and never answers', async () => {
  // Arrange
  const silentServer = async (
    address: string,
    { signal }: { readonly signal: AbortSignal },
  ): Promise<never> =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        reject(new Error(`No answer from ${address}.`))
      })
    })

  // Act
  const check = assertNothingAnswers('http://127.0.0.1:8823', silentServer, 20)

  // Assert
  await expect(check).rejects.toThrow('Something already answers at')
})

test('gives up in time on a server that begins its answer and never ends it', async () => {
  // Arrange
  let asked = 0
  const request = async (): Promise<{ text: () => Promise<string> }> => {
    asked += 1
    return { text: async () => new Promise(() => undefined) }
  }

  // Act
  const wait = waitForOwnServer({
    address: 'http://127.0.0.1:8823/recording-1.txt',
    text: '1',
    request,
    ended: () => null,
    timeoutMs: 30,
    pauseMs: 1,
  })

  // Assert
  await expect(wait).rejects.toThrow('did not answer at http://127.0.0.1:8823')
  expect(asked).toBe(1)
})

test('puts the recorded files in their places only once the last one is written, each written only where nothing is yet', () => {
  // Arrange
  const happened: string[] = []
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // Act
  putInPlace(files, '/project', {
    makeFolder: (prefix) => {
      happened.push(`make ${prefix}`)
      return '/project/.recording-1'
    },
    write: (path, content, { flag }) =>
      happened.push(`write ${path} ${String(content)} ${flag}`),
    rename: (from, to) => happened.push(`rename ${from} to ${to}`),
    whatIsAt: () => 'file',
    remove: (path) => happened.push(`remove ${path}`),
  })

  // Assert
  expect(happened).toEqual([
    'make /project/.recording-',
    'write /project/.recording-1/new-0-drawer--push.png picture wx',
    'write /project/.recording-1/new-1-still-looks.json {} wx',
    'rename /project/variants/drawer/drawer--push.png to /project/.recording-1/old-0-drawer--push.png',
    'rename /project/.recording-1/new-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
    'rename /project/tests/review/still-looks.json to /project/.recording-1/old-1-still-looks.json',
    'rename /project/.recording-1/new-1-still-looks.json to /project/tests/review/still-looks.json',
    'remove /project/.recording-1',
  ])
})

test('leaves every old file as it was when a recorded file cannot be written', () => {
  // Arrange
  const happened: string[] = []
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // Act
  const put = (): void => {
    putInPlace(files, '/project', {
      makeFolder: () => '/project/.recording-1',
      write: (path) => {
        // The disk is full once the first file is written
        if (path.endsWith('still-looks.json')) {
          throw new Error('ENOSPC')
        }
      },
      rename: (from, to) => happened.push(`rename ${from} to ${to}`),
      whatIsAt: () => 'file',
      remove: (path) => happened.push(`remove ${path}`),
    })
  }

  // Assert
  expect(put).toThrow('ENOSPC')
  expect(happened).toEqual(['remove /project/.recording-1'])
})

test('never writes through a link left where an earlier run kept a recording: the file it points to and the link stay as they were', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'notes.txt'), 'my notes')
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  symlinkSync(
    join(projectRoot, 'notes.txt'),
    join(projectRoot, 'tests/review/still-looks.json.recording'),
  )

  // Act
  putInPlace(
    [{ path: 'tests/review/still-looks.json', content: '{}' }],
    projectRoot,
    NODE_DISK,
  )

  // Assert
  expect([
    readFileSync(join(projectRoot, 'notes.txt'), 'utf8'),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    lstatSync(join(projectRoot, 'tests/review/still-looks.json.recording'), {
      throwIfNoEntry: false,
    })?.isSymbolicLink(),
    readdirSync(projectRoot).toSorted(),
  ]).toEqual(['my notes', '{}', true, ['notes.txt', 'tests']])
})

test('gives every place its old file back when a later file cannot take its place, and leaves nothing of the run behind', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  let isLooksMoveRefused = false

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        rename: (from, to) => {
          // The new fingerprints cannot take their place; their old file can go back to it
          if (to === looksPlace && !isLooksMoveRefused) {
            isLooksMoveRefused = true
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow('EACCES: permission denied')
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    existsSync(join(projectRoot, 'variants/drawer/drawer--push.aria.yml')),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
  ]).toEqual(['old picture', false, '{"a":1}', ['tests', 'variants']])
})

test('puts no recorded file where a folder is, and leaves that folder and every old file as they were', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review/still-looks.json'), {
    recursive: true,
  })
  writeFileSync(
    join(projectRoot, 'tests/review/still-looks.json/mine.txt'),
    'mine',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      NODE_DISK,
    )
  }

  // Assert
  expect(put).toThrow(
    `${join(projectRoot, 'tests/review/still-looks.json')} is a folder: a recorded file goes there.`,
  )
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(
      join(projectRoot, 'tests/review/still-looks.json/mine.txt'),
      'utf8',
    ),
    readdirSync(projectRoot).toSorted(),
  ]).toEqual(['old picture', 'mine', ['tests', 'variants']])
})

test('gives back every old file it can when one cannot go back, and says where that one waits, keeping it there', () => {
  // Arrange
  const happened: string[] = []
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // Act
  const put = (): void => {
    putInPlace(files, '/project', {
      makeFolder: () => '/project/.recording-1',
      write: () => undefined,
      rename: (from, to) => {
        // The new fingerprints cannot take their place, nor their old file go back to it
        if (
          from.endsWith('-still-looks.json') &&
          to.endsWith('/review/still-looks.json')
        ) {
          throw new Error('EIO: i/o error')
        }
        happened.push(`rename ${from} to ${to}`)
      },
      whatIsAt: () => 'file',
      remove: (path) => happened.push(`remove ${path}`),
    })
  }

  // Assert
  expect(put).toThrow(
    'The recorded files could not take their places (Error: EIO: i/o error), and the old ones could not all go back: those still away are in /project/.recording-1.',
  )
  expect(happened).toEqual([
    'rename /project/variants/drawer/drawer--push.png to /project/.recording-1/old-0-drawer--push.png',
    'rename /project/.recording-1/new-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
    'rename /project/tests/review/still-looks.json to /project/.recording-1/old-1-still-looks.json',
    'rename /project/.recording-1/old-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
  ])
})

test('stops its server and leaves as failed when the script is interrupted or told to stop', () => {
  // Arrange
  const handlers = new Map<string, () => void>()
  const happened: string[] = []
  stopServerOnSignal({
    runner: {
      once: (signal, handler) => handlers.set(signal, handler),
    },
    stop: () => happened.push('server stopped'),
    exit: (code) => happened.push(`left with ${code}`),
  })

  // Act
  handlers.get('SIGINT')?.()
  handlers.get('SIGTERM')?.()

  // Assert
  expect([[...handlers.keys()], happened]).toEqual([
    ['SIGINT', 'SIGTERM'],
    ['server stopped', 'left with 1', 'server stopped', 'left with 1'],
  ])
})

test('goes on once its own server hands out the text the script has put into its build', async () => {
  // Arrange
  const answers = ['', 'the token']
  const request = async (): Promise<{ text: () => Promise<string> }> => {
    const answer = answers.shift() ?? ''
    return { text: async () => answer }
  }

  // Act
  const wait = waitForOwnServer({
    address: 'http://127.0.0.1:8823/recording-1.txt',
    text: 'the token',
    request,
    ended: () => null,
    timeoutMs: 1000,
    pauseMs: 1,
  })

  // Assert
  await expect(wait).resolves.toBeUndefined()
})

test('records no other server: one that answers without the text of this build is not its own', async () => {
  // Arrange
  const otherCheckout = async (): Promise<{ text: () => Promise<string> }> => ({
    text: async () => 'Not found',
  })

  // Act
  const wait = waitForOwnServer({
    address: 'http://127.0.0.1:8823/recording-1.txt',
    text: 'the token',
    request: otherCheckout,
    ended: () => null,
    timeoutMs: 20,
    pauseMs: 1,
  })

  // Assert
  await expect(wait).rejects.toThrow(
    "This checkout's review build did not answer at http://127.0.0.1:8823 in time: its server is slow, or another server has taken the port.",
  )
})

test('says at once why its server ended, instead of waiting for one that never answers', async () => {
  // Arrange
  const nothingListens = async (): Promise<never> => {
    throw new TypeError('fetch failed')
  }

  // Act
  const wait = waitForOwnServer({
    address: 'http://127.0.0.1:8823/recording-1.txt',
    text: 'the token',
    request: nothingListens,
    ended: () => 'It left with 1, and said:\nCannot find the review build.',
    timeoutMs: 60_000,
    pauseMs: 1,
  })

  // Assert
  await expect(wait).rejects.toThrow(
    'The preview server ended before it answered. It left with 1, and said:\nCannot find the review build.',
  )
})

/** Two recordings of one variant, as the script makes them. */
const TWO_JOBS: readonly RecordingJob[] = [
  {
    variantId: 'drawer--push',
    address: '/specimens/drawer--push?state=open',
    window: { widthPx: 1024, heightPx: 576 },
    stillPath: 'variants/drawer/drawer--push.png',
    treePath: 'variants/drawer/drawer--push.aria.yml',
  },
  {
    variantId: 'drawer--push',
    address: '/specimens/drawer--push?state=open',
    window: { widthPx: 342, heightPx: 576 },
    stillPath: 'variants/drawer/drawer--push.narrow.png',
    treePath: null,
  },
]

test('gives every still, the tree once, and the fingerprints of all looks in one file', async () => {
  // Arrange
  const take = async (
    job: RecordingJob,
  ): Promise<{ still: Uint8Array; look: string; tree: string }> => ({
    still: new Uint8Array([job.window.widthPx % 256]),
    look: `look at ${job.window.widthPx}`,
    tree: '- button "Close"\n',
  })

  // Act
  const files = await recordJobs(TWO_JOBS, take)

  // Assert
  expect(files).toEqual([
    { path: 'variants/drawer/drawer--push.png', content: new Uint8Array([0]) },
    {
      path: 'variants/drawer/drawer--push.aria.yml',
      content: '- button "Close"\n',
    },
    {
      path: 'variants/drawer/drawer--push.narrow.png',
      content: new Uint8Array([86]),
    },
    {
      path: 'tests/review/still-looks.json',
      content:
        '{\n  "variants/drawer/drawer--push.png": "look at 1024",\n  "variants/drawer/drawer--push.narrow.png": "look at 342"\n}\n',
    },
  ])
})

test('gives no file at all when a later specimen never becomes ready, so that old and new recordings never mix', async () => {
  // Arrange
  const take = async (
    job: RecordingJob,
  ): Promise<{ still: Uint8Array; look: string; tree: string }> => {
    if (job.treePath === null) {
      throw new Error('Timeout 30000ms exceeded.')
    }
    return { still: new Uint8Array([1]), look: 'a look', tree: '' }
  }

  // Act
  const files = recordJobs(TWO_JOBS, take)

  // Assert
  await expect(files).rejects.toThrow('Timeout 30000ms exceeded.')
})
