import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  truncateSync,
  unlinkSync,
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
  const oldFiles = [
    '/project/variants/drawer/drawer--push.png',
    '/project/tests/review/still-looks.json',
  ]
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // A file is told apart by where the run wrote it, and keeps that identity under every name it gets
  const identities = new Map<string, string>()

  // Act
  putInPlace(files, '/project', {
    makeFolder: (prefix) => {
      happened.push(`make ${prefix}`)
      return `${prefix}1`
    },
    // Each folder the run makes is the one it finds from inside it
    identityOfNewFolder: (path) => `the folder at ${path}`,
    write: (path, content, { flag }) => {
      happened.push(`write ${path} ${String(content)} ${flag}`)
      identities.set(path, `the file written at ${path}`)
      return `the file written at ${path}`
    },
    link: (existing, secondName) => {
      happened.push(`link ${existing} to ${secondName}`)
      identities.set(secondName, identities.get(existing) ?? existing)
    },
    rename: (from, to) => {
      happened.push(`rename ${from} to ${to}`)
      identities.set(to, identities.get(from) ?? from)
    },
    // Each place has its old file, and every other path is a folder
    whatIsAt: (path) => (oldFiles.includes(path) ? 'file' : 'folder'),
    // Every old file is told apart by its place
    identityOf: (path) => identities.get(path) ?? `the file at ${path}`,
    fingerprintOf: () => null,
    removeFile: (path) => happened.push(`remove file ${path}`),
    // Nothing but what the run made is in its folders
    namesIn: () => [],
    removeFolder: (path) => happened.push(`remove folder ${path}`),
    // Nothing else writes here: each folder stays the one the run looked at, and each file it holds stays where it is
    within: (_folder, action) => action(),
    // Nothing is opened here: what holds and reads files is told apart by its path
    open: (name) => {
      throw new Error(`${name} is not opened here`)
    },
    hold: (path) => ({
      identity: `the file at ${path}`,
      isAt: () => true,
      release: () => undefined,
    }),
  })

  // Assert
  expect(happened).toEqual([
    'make /project/variants/drawer/.recording-',
    'write /project/variants/drawer/.recording-1/new-0-drawer--push.png picture wx',
    'link /project/variants/drawer/.recording-1/new-0-drawer--push.png to /project/variants/drawer/.recording-1/move-0-drawer--push.png',
    'write /project/variants/drawer/.recording-1/out-0-drawer--push.png  wx',
    'make /project/tests/review/.recording-',
    'write /project/tests/review/.recording-1/new-1-still-looks.json {} wx',
    'link /project/tests/review/.recording-1/new-1-still-looks.json to /project/tests/review/.recording-1/move-1-still-looks.json',
    'write /project/tests/review/.recording-1/out-1-still-looks.json  wx',
    'link /project/variants/drawer/drawer--push.png to /project/variants/drawer/.recording-1/old-0-drawer--push.png',
    'rename /project/variants/drawer/.recording-1/move-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
    'link /project/tests/review/still-looks.json to /project/tests/review/.recording-1/old-1-still-looks.json',
    'rename /project/tests/review/.recording-1/move-1-still-looks.json to /project/tests/review/still-looks.json',
    'remove file /project/variants/drawer/.recording-1/new-0-drawer--push.png',
    'remove file /project/variants/drawer/.recording-1/out-0-drawer--push.png',
    'remove file /project/variants/drawer/.recording-1/old-0-drawer--push.png',
    'remove folder /project/variants/drawer/.recording-1',
    'remove file /project/tests/review/.recording-1/new-1-still-looks.json',
    'remove file /project/tests/review/.recording-1/out-1-still-looks.json',
    'remove file /project/tests/review/.recording-1/old-1-still-looks.json',
    'remove folder /project/tests/review/.recording-1',
  ])
})

test('leaves every old file as it was when a recorded file cannot be written', () => {
  // Arrange
  const happened: string[] = []
  const oldFiles = [
    '/project/variants/drawer/drawer--push.png',
    '/project/tests/review/still-looks.json',
  ]
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // Act
  const put = (): void => {
    putInPlace(files, '/project', {
      makeFolder: (prefix) => `${prefix}1`,
      // Each folder the run makes is the one it finds from inside it
      identityOfNewFolder: (path) => `the folder at ${path}`,
      write: (path) => {
        // The disk is full once the first file is written
        if (path.endsWith('still-looks.json')) {
          throw new Error('ENOSPC')
        }
        return `the file written at ${path}`
      },
      link: (existing, secondName) =>
        happened.push(`link ${existing} to ${secondName}`),
      rename: (from, to) => happened.push(`rename ${from} to ${to}`),
      // Each place has its old file, and every other path is a folder
      whatIsAt: (path) => (oldFiles.includes(path) ? 'file' : 'folder'),
      // Every place here keeps a file, so a file is told apart by its place
      identityOf: (path) => `the file at ${path}`,
      fingerprintOf: () => null,
      removeFile: (path) => happened.push(`remove file ${path}`),
      // Nothing but what the run made is in its folders
      namesIn: () => [],
      removeFolder: (path) => happened.push(`remove folder ${path}`),
      // Nothing else writes here: each folder stays the one the run looked at, and each file it holds stays where it is
      within: (_folder, action) => action(),
      // Nothing is opened here: what holds and reads files is told apart by its path
      open: (name) => {
        throw new Error(`${name} is not opened here`)
      },
      hold: (path) => ({
        identity: `the file at ${path}`,
        isAt: () => true,
        release: () => undefined,
      }),
    })
  }

  // Assert
  expect(put).toThrow('ENOSPC')
  expect(happened).toEqual([
    'link /project/variants/drawer/.recording-1/new-0-drawer--push.png to /project/variants/drawer/.recording-1/move-0-drawer--push.png',
    'remove file /project/variants/drawer/.recording-1/new-0-drawer--push.png',
    'remove file /project/variants/drawer/.recording-1/move-0-drawer--push.png',
    'remove file /project/variants/drawer/.recording-1/out-0-drawer--push.png',
    'remove folder /project/variants/drawer/.recording-1',
    'remove folder /project/tests/review/.recording-1',
  ])
})

test('refuses the whole run, writing and moving nothing, when the folder of a place is a link that leads out of the project', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests'))
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(sharedFolder, 'still-looks.json'), '{"theirs":1}')
  symlinkSync(sharedFolder, join(projectRoot, 'tests/review'))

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
    `${join(projectRoot, 'tests/review')} is a link, not a folder of the project: no recorded file goes through it, and none was written.`,
  )
  expect([
    readFileSync(join(sharedFolder, 'still-looks.json'), 'utf8'),
    readdirSync(sharedFolder).toSorted(),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([
    '{"theirs":1}',
    ['still-looks.json'],
    'old picture',
    ['drawer--push.png'],
  ])
})

test("refuses the whole run when a folder higher up on the way to a place is a link, though the place's own folder behind it is a real one", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(sharedFolder, 'drawer'))
  writeFileSync(join(sharedFolder, 'drawer/drawer--push.png'), 'their picture')
  symlinkSync(sharedFolder, join(projectRoot, 'variants'))
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')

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
    `${join(projectRoot, 'variants')} is a link, not a folder of the project: no recorded file goes through it, and none was written.`,
  )
  expect([
    readFileSync(join(sharedFolder, 'drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(sharedFolder, 'drawer')).toSorted(),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their picture',
    ['drawer--push.png'],
    '{"a":1}',
    ['still-looks.json'],
  ])
})

test('refuses the whole run, writing and moving nothing, when the path of a recorded file climbs out of the project with ..', () => {
  // Arrange
  const parentFolder = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(parentFolder, { recursive: true })
  })
  const projectRoot = join(parentFolder, 'project')
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(parentFolder, 'shared'))
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(parentFolder, 'shared/still-looks.json'), '{"theirs":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: '../shared/still-looks.json', content: '{}' },
      ],
      projectRoot,
      NODE_DISK,
    )
  }

  // Assert
  expect(put).toThrow(
    `../shared/still-looks.json does not stay inside the project: a recorded file goes only to a place below ${projectRoot}, and none was written.`,
  )
  expect([
    readFileSync(join(parentFolder, 'shared/still-looks.json'), 'utf8'),
    readdirSync(join(parentFolder, 'shared')).toSorted(),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([
    '{"theirs":1}',
    ['still-looks.json'],
    'old picture',
    ['drawer--push.png'],
  ])
})

test("refuses the whole run when the path of a recorded file is absolute, instead of taking it for a path from the project's folder", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: '/variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      NODE_DISK,
    )
  }

  // Assert
  expect(put).toThrow(
    `/variants/drawer/drawer--push.png does not stay inside the project: a recorded file goes only to a place below ${projectRoot}, and none was written.`,
  )
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['old picture', ['drawer--push.png']])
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
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'my notes',
    '{}',
    true,
    ['notes.txt', 'tests'],
    ['still-looks.json', 'still-looks.json.recording'],
  ])
})

test("replaces no link in a file's place: the run stops, naming it, and the link, the file it points to and every place stay as they were", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'notes.png'), 'my picture')
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  symlinkSync(join(projectRoot, 'notes.png'), stillPlace)
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${stillPlace} is a link, not a file of the project: the run replaces no link. Remove it, then record again.`,
    ),
  )
  expect([
    lstatSync(stillPlace).isSymbolicLink(),
    readlinkSync(stillPlace),
    readFileSync(join(projectRoot, 'notes.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    true,
    join(projectRoot, 'notes.png'),
    'my picture',
    '{"a":1}',
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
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
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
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
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    false,
    '{"a":1}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('keeps each old file in its place until its new file replaces it in one step, so that a run cut off at any moment leaves every place its old file or its new one', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const moments: string[] = []
  const notePlaces = (step: string): void => {
    const contents = [stillPlace, looksPlace].map((place) =>
      // A place without its file is what a run cut off right then would leave
      existsSync(place) ? readFileSync(place, 'utf8') : 'nothing',
    )
    moments.push(`after ${step}: ${contents.join(' and ')}`)
  }

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/review/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
      link: (existing, secondName) => {
        NODE_DISK.link(existing, secondName)
        notePlaces('a second name')
      },
      rename: (from, to) => {
        NODE_DISK.rename(from, to)
        notePlaces('a move')
      },
    },
  )

  // Assert
  expect(moments).toEqual([
    'after a second name: old picture and {"a":1}',
    'after a second name: old picture and {"a":1}',
    'after a second name: old picture and {"a":1}',
    'after a move: new picture and {"a":1}',
    'after a second name: new picture and {"a":1}',
    'after a move: new picture and {}',
  ])
})

test('puts every file in its place when the folder of one is a volume of its own, each file waiting in a folder of the run beside its place', () => {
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
  // variants/drawer is mounted from another disk: no file moves across its edge, nor gets a second name across it
  const volume = `${join(projectRoot, 'variants/drawer')}/`

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/review/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
      link: (existing, secondName) => {
        // A second name on another disk than the file is refused
        if (existing.startsWith(volume) !== secondName.startsWith(volume)) {
          throw new Error(
            `EXDEV: cross-device link not permitted, link '${existing}' -> '${secondName}'`,
          )
        }
        NODE_DISK.link(existing, secondName)
      },
      rename: (from, to) => {
        // A move from one disk to another is refused
        if (from.startsWith(volume) !== to.startsWith(volume)) {
          throw new Error(
            `EXDEV: cross-device link not permitted, rename '${from}' -> '${to}'`,
          )
        }
        NODE_DISK.rename(from, to)
      },
    },
  )

  // Assert
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'new picture',
    '{}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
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
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    'mine',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('leaves a folder that another writer has put where a new file went, and names it, when the places are given back', () => {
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
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')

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
          // The new fingerprints cannot take their place, and by then another writer has put a folder of its own where
          // the new tree went
          if (to === looksPlace) {
            rmSync(treePlace)
            mkdirSync(treePlace)
            writeFileSync(join(treePlace, 'theirs.txt'), 'theirs')
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
  )
  expect([
    readFileSync(join(treePlace, 'theirs.txt'), 'utf8'),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'theirs',
    'old picture',
    '{"a":1}',
    ['drawer--push.aria.yml', 'drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('leaves a file that another writer has put where a new file went, and names it, when the places are given back', () => {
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
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')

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
          // The new fingerprints cannot take their place, and by then another writer has moved a tree of its own over
          // the new one, in one step
          if (to === looksPlace) {
            writeFileSync(join(projectRoot, 'their-tree.yml'), 'their tree')
            renameSync(join(projectRoot, 'their-tree.yml'), treePlace)
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their tree',
    'old picture',
    '{"a":1}',
    ['tests', 'variants'],
    ['drawer--push.aria.yml', 'drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('leaves a folder that another writer has put where a new file went also on a disk that gives the folder the inode the new file had, as Linux gives a freed inode to the next file at once', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  // The identity the disk gives the other writer's folder: the new tree's, once no name keeps the tree's inode
  let reusedIdentity: string | null = null

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        identityOf: (path) =>
          path === treePlace && reusedIdentity !== null
            ? reusedIdentity
            : NODE_DISK.identityOf(path),
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then another writer has put a folder of its own where
          // the new tree went: the disk frees the tree's inode when its last name goes, and gives it to that folder
          if (to === looksPlace) {
            const isLastName = lstatSync(treePlace).nlink === 1
            const treeIdentity = NODE_DISK.identityOf(treePlace)
            rmSync(treePlace)
            mkdirSync(treePlace)
            writeFileSync(join(treePlace, 'theirs.txt'), 'theirs')
            reusedIdentity = isLastName ? treeIdentity : null
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
  )
  expect([
    readFileSync(join(treePlace, 'theirs.txt'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'theirs',
    '{"a":1}',
    ['drawer--push.aria.yml'],
    ['still-looks.json'],
  ])
})

test('leaves a file that another writer has written where a new file went also on a disk that gives that file the inode the new file had, as Linux gives a freed inode to the next file at once', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  // The identity the disk gives the other writer's file: the new tree's, once no name keeps the tree's inode
  let reusedIdentity: string | null = null

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        identityOf: (path) =>
          path === treePlace && reusedIdentity !== null
            ? reusedIdentity
            : NODE_DISK.identityOf(path),
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then another writer has removed the new tree and
          // written a tree of its own there: the disk frees the new tree's inode when its last name goes, and gives it
          // to that file
          if (to === looksPlace) {
            const isLastName = lstatSync(treePlace).nlink === 1
            const treeIdentity = NODE_DISK.identityOf(treePlace)
            rmSync(treePlace)
            writeFileSync(treePlace, 'their tree')
            reusedIdentity = isLastName ? treeIdentity : null
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their tree',
    '{"a":1}',
    ['drawer--push.aria.yml'],
    ['still-looks.json'],
  ])
})

test('never replaces a file that another writer puts in an empty place between the look at it and the move into it: the run stops, and the file stays theirs', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' }],
      projectRoot,
      {
        ...NODE_DISK,
        whatIsAt: (path) => {
          const found = NODE_DISK.whatIsAt(path)
          // Right after the run has seen the place empty, another writer writes a tree of its own there
          if (path === treePlace) {
            writeFileSync(treePlace, 'their tree')
          }
          return found
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(/^EEXIST: file already exists, link /u)
  expect([
    readFileSync(treePlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['their tree', ['drawer--push.aria.yml']])
})

test('gives back every old file it can when one cannot go back, and says where that one waits, keeping it there', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'variants/modal'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const modalPlace = join(projectRoot, 'variants/modal/modal--confirm.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(modalPlace, 'old modal')
  writeFileSync(looksPlace, '{"a":1}')
  const modalRunFolder = join(projectRoot, 'variants/modal/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'variants/modal/modal--confirm.png', content: 'new modal' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EIO: i/o error')
          }
          NODE_DISK.rename(from, to)
        },
        link: (existing, secondName) => {
          // Nor can the old still of the modal go back to its own
          if (
            existing === join(modalRunFolder, 'old-1-modal--confirm.png') &&
            secondName === modalPlace
          ) {
            throw new Error('EIO: i/o error')
          }
          NODE_DISK.link(existing, secondName)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: EIO: i/o error), and not every place could be given back what it had (Error: ${modalPlace} could not get back what waits in ${join(modalRunFolder, 'old-1-modal--confirm.png')} (Error: EIO: i/o error): it stays there.). The old files still away are in ${modalRunFolder}.`,
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    existsSync(modalPlace),
    readFileSync(join(modalRunFolder, 'old-1-modal--confirm.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'variants/modal')).toSorted(),
    readdirSync(modalRunFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    false,
    'old modal',
    '{"a":1}',
    ['drawer--push.png'],
    ['.recording-1'],
    ['old-1-modal--confirm.png'],
    ['still-looks.json'],
  ])
})

test('gives every place back what it had when the disk becomes full right after the first new file has taken its place: taking a file back out of a place needs no new name', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(treePlace, 'old tree')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  let isFull = false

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
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          NODE_DISK.rename(from, to)
          // Once the new still is in its place, the disk is full
          if (to === stillPlace) {
            isFull = true
          }
        },
        write: (path, content, options) => {
          // A full disk makes no new file
          if (isFull) {
            throw new Error(`ENOSPC: no space left on device, open '${path}'`)
          }
          return NODE_DISK.write(path, content, options)
        },
        link: (existing, secondName) => {
          // Nor a new name in a folder of the run, though a place a file has just left has room for its old file again
          if (isFull && secondName.startsWith(runFolder)) {
            throw new Error(
              `ENOSPC: no space left on device, link '${existing}' -> '${secondName}'`,
            )
          }
          NODE_DISK.link(existing, secondName)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `ENOSPC: no space left on device, link '${treePlace}' -> '${join(runFolder, 'old-1-drawer--push.aria.yml')}'`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(treePlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    'old tree',
    '{"a":1}',
    ['drawer--push.aria.yml', 'drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('writes nothing through the folder of a place that has become a link since the run looked at it, and stops before it puts anything there', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  writeFileSync(join(sharedFolder, 'still-looks.json'), '{"theirs":1}')
  const reviewFolder = join(projectRoot, 'tests/review')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // Once the run has looked at every folder and written the new still, another writer moves the folder of the
          // fingerprints aside and puts a link to a folder outside the project in its place
          if (path.endsWith('new-0-drawer--push.png')) {
            renameSync(reviewFolder, join(projectRoot, 'tests/review-moved'))
            symlinkSync(sharedFolder, reviewFolder)
          }
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `${reviewFolder} is a link, not a folder of the project now, though the run found a folder there: no recorded file goes through it.`,
  )
  expect([
    readFileSync(join(sharedFolder, 'still-looks.json'), 'utf8'),
    readdirSync(sharedFolder).toSorted(),
    readFileSync(
      join(projectRoot, 'tests/review-moved/still-looks.json'),
      'utf8',
    ),
    readdirSync(join(projectRoot, 'tests/review-moved')).toSorted(),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([
    '{"theirs":1}',
    ['still-looks.json'],
    '{"a":1}',
    ['still-looks.json'],
    'old picture',
    ['drawer--push.png'],
  ])
})

test('puts nothing into a folder that another writer has put in place of the one the run looked at, and stops', () => {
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
  const reviewFolder = join(projectRoot, 'tests/review')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // Once the run has looked at every folder and written the new still, another writer moves the folder of the
          // fingerprints aside and puts a folder of its own in its place
          if (path.endsWith('new-0-drawer--push.png')) {
            renameSync(reviewFolder, join(projectRoot, 'tests/review-moved'))
            mkdirSync(reviewFolder)
            writeFileSync(
              join(reviewFolder, 'still-looks.json'),
              '{"theirs":1}',
            )
          }
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `${reviewFolder} is no longer the folder the run found there: no recorded file goes into it.`,
  )
  expect([
    readFileSync(join(reviewFolder, 'still-looks.json'), 'utf8'),
    readdirSync(reviewFolder).toSorted(),
    readFileSync(
      join(projectRoot, 'tests/review-moved/still-looks.json'),
      'utf8',
    ),
    readdirSync(join(projectRoot, 'tests/review-moved')).toSorted(),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([
    '{"theirs":1}',
    ['still-looks.json'],
    '{"a":1}',
    ['still-looks.json'],
    'old picture',
    ['drawer--push.png'],
  ])
})

test('moves a new file into the very folder the run looked at, also while the path of that folder leads elsewhere through a link', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  writeFileSync(join(sharedFolder, 'drawer--push.png'), 'their picture')
  const drawerFolder = join(projectRoot, 'variants/drawer')
  const stillPlace = join(drawerFolder, 'drawer--push.png')

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/review/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
      link: (existing, secondName) => {
        NODE_DISK.link(existing, secondName)
        // Right after the old still gets its second name, another writer moves the folder of the still aside and puts a
        // link to a folder outside the project in its place
        if (existing === stillPlace) {
          renameSync(drawerFolder, join(projectRoot, 'variants/drawer-moved'))
          symlinkSync(sharedFolder, drawerFolder)
        }
      },
      rename: (from, to) => {
        NODE_DISK.rename(from, to)
        // Once the new still has moved, the other writer gives the folder its place back
        if (to === stillPlace) {
          unlinkSync(drawerFolder)
          renameSync(join(projectRoot, 'variants/drawer-moved'), drawerFolder)
        }
      },
    },
  )

  // Assert
  expect([
    readFileSync(join(sharedFolder, 'drawer--push.png'), 'utf8'),
    readdirSync(sharedFolder).toSorted(),
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'variants')).toSorted(),
    readdirSync(drawerFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their picture',
    ['drawer--push.png'],
    'new picture',
    '{}',
    ['drawer'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('keeps a still that an editor has saved over a recorded one when the places are given back, and keeps the old still too, naming where each is', () => {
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
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then an editor has saved a still of its own over the
          // new one, in one step
          if (to === looksPlace) {
            writeFileSync(
              join(projectRoot, 'their-picture.png'),
              'their picture',
            )
            renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${stillPlace} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${join(projectRoot, 'variants/drawer/.recording-1/old-0-drawer--push.png')}.). The old files still away are in ${join(projectRoot, 'variants/drawer/.recording-1')}.`,
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(
      join(projectRoot, 'variants/drawer/.recording-1/old-0-drawer--push.png'),
      'utf8',
    ),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer/.recording-1')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their picture',
    'old picture',
    '{"a":1}',
    ['tests', 'variants'],
    ['.recording-1', 'drawer--push.png'],
    ['old-0-drawer--push.png'],
    ['still-looks.json'],
  ])
})

test("replaces nothing where an editor saves a still over the old one while the run puts its new still there, and stops, the editor's still staying", () => {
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
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        link: (existing, secondName) => {
          NODE_DISK.link(existing, secondName)
          // Right after the old still gets its second name, an editor saves a still of its own over it, in one step
          if (existing === stillPlace) {
            writeFileSync(
              join(projectRoot, 'their-picture.png'),
              'their picture',
            )
            renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `${stillPlace} no longer holds the file the run found there: another writer has changed it, and the run replaces nothing there.`,
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their picture',
    '{"a":1}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('stops on a disk that gives no file a second name before it touches any place, one with a file and one with none, and says that the recorder needs a disk with hard links', () => {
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
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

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
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.png')}' -> '${join(runFolder, 'move-0-drawer--push.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    existsSync(join(projectRoot, 'variants/drawer/drawer--push.aria.yml')),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    false,
    '{"a":1}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('stops on a disk that gives no file a second name before any place is emptied for a new file that could not have been written there: every place keeps what it had', () => {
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
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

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
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
        write: (path, content, options) => {
          // The new fingerprints cannot be written into their place, once the old ones have moved aside for them
          if (path === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          return NODE_DISK.write(path, content, options)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.png')}' -> '${join(runFolder, 'move-0-drawer--push.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    existsSync(join(projectRoot, 'variants/drawer/drawer--push.aria.yml')),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    false,
    '{"a":1}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('stops on a disk that gives no file a second name before it looks at an empty place that another writer could fill: the place stays as it was', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
        whatIsAt: (path) => {
          const found = NODE_DISK.whatIsAt(path)
          // Right after the run has first seen the place empty, another writer writes a tree of its own there
          if (path === treePlace && found === 'nothing') {
            writeFileSync(treePlace, 'their tree')
          }
          return found
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.aria.yml')}' -> '${join(runFolder, 'move-0-drawer--push.aria.yml')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    existsSync(treePlace),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([false, []])
})

test('stops on a disk that gives no file a second name before it touches an old still, which keeps what an editor saves over it meanwhile', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // As the run asks for a second name, an editor saves a still of its own over the old one, in one step; and an
        // exFAT drive gives no file a second name
        link: (existing, secondName) => {
          writeFileSync(join(projectRoot, 'their-picture.png'), 'their picture')
          renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.png')}' -> '${join(runFolder, 'move-0-drawer--push.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['their picture', ['variants'], ['drawer--push.png']])
})

test("stops on a disk that gives no file a second name before it moves anything out of a place, so that no folder another writer puts there can go into the run's folder", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // Right as the old still is about to move aside, another writer puts a folder of its own in its place
          if (path.endsWith('old-0-drawer--push.png')) {
            rmSync(stillPlace)
            mkdirSync(stillPlace)
            writeFileSync(join(stillPlace, 'theirs.txt'), 'theirs')
          }
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.png')}' -> '${join(runFolder, 'move-0-drawer--push.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['old picture', ['drawer--push.png']])
})

test('stops, giving every place back what it had, when an old file cannot get its second name for another reason than a disk without second names, and moves no old file aside', () => {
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

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        link: (existing, secondName) => {
          // The disk cannot read the old fingerprints to give them a second name
          if (existing === looksPlace) {
            throw Object.assign(
              new Error(
                `EIO: i/o error, link '${existing}' -> '${secondName}'`,
              ),
              { code: 'EIO' },
            )
          }
          NODE_DISK.link(existing, secondName)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(/^EIO: i\/o error, link /u)
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'old picture',
    '{"a":1}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('ends with what kept the files from their places and each place it could not give back, naming the folder of the run that could not go inside that error, when a folder changes after empty places in it were taken', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  writeFileSync(join(sharedFolder, 'theirs.txt'), 'theirs')
  const drawerFolder = join(projectRoot, 'variants/drawer')
  const treePlace = join(drawerFolder, 'drawer--push.aria.yml')
  const linkReason = `${drawerFolder} is a link, not a folder of the project now, though the run found a folder there: no recorded file goes through it.`

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        link: (existing, secondName) => {
          NODE_DISK.link(existing, secondName)
          // Once the new tree has taken its empty place, another writer moves the folder of the still and the tree
          // aside, and puts a link to a folder outside the project in its place
          if (secondName === treePlace) {
            renameSync(drawerFolder, join(projectRoot, 'variants/drawer-moved'))
            symlinkSync(sharedFolder, drawerFolder)
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: ${linkReason}), and not every place could be given back what it had (Error: ${treePlace} could not be given back what it had: ${linkReason}). Not every folder of the run could be removed (Error: ${join(drawerFolder, '.recording-1')} could not be removed: Error: ${linkReason}).`,
  )
  expect([
    readdirSync(sharedFolder).toSorted(),
    readFileSync(join(sharedFolder, 'theirs.txt'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer-moved')).toSorted(),
    readFileSync(
      join(projectRoot, 'variants/drawer-moved/drawer--push.aria.yml'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer-moved/drawer--push.png'),
      'utf8',
    ),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    ['theirs.txt'],
    'theirs',
    ['.recording-1', 'drawer--push.aria.yml', 'drawer--push.png'],
    'new tree',
    'old picture',
    '{"a":1}',
    ['still-looks.json'],
  ])
})

test('gives nothing to a folder of the run that another writer has swapped for a link between the writing and the moving, and stops, naming it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  writeFileSync(join(sharedFolder, 'theirs.txt'), 'theirs')
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const changedReason = `${runFolder} is no longer the folder the run made there: nothing goes into it, and nothing comes out of it.`

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        whatIsAt: (path) => {
          // Once every file is written, as the run looks at the place of the still, another writer moves the folder of
          // the run beside it aside and puts a link to a folder outside the project in its place
          if (path === stillPlace) {
            renameSync(runFolder, `${runFolder}-moved`)
            symlinkSync(sharedFolder, runFolder)
          }
          return NODE_DISK.whatIsAt(path)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not take their places (Error: ${changedReason}). Not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: ${changedReason}).`,
  )
  expect([
    readdirSync(sharedFolder).toSorted(),
    readFileSync(join(sharedFolder, 'theirs.txt'), 'utf8'),
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    lstatSync(runFolder).isSymbolicLink(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(`${runFolder}-moved`).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    ['theirs.txt'],
    'theirs',
    'old picture',
    '{"a":1}',
    true,
    ['.recording-1', '.recording-1-moved', 'drawer--push.png'],
    [
      'move-0-drawer--push.png',
      'new-0-drawer--push.png',
      'out-0-drawer--push.png',
    ],
    ['still-looks.json'],
  ])
})

test('writes nothing into a folder of the run that another writer has swapped for a link while the files are written, and stops, naming it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  writeFileSync(join(sharedFolder, 'theirs.txt'), 'theirs')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const changedReason = `${runFolder} is no longer the folder the run made there: nothing goes into it, and nothing comes out of it.`
  const sharedFolderAfterEachWrite: string[][] = []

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
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        write: (path, content, options) => {
          // Right before the new tree is written, another writer moves the folder of the run aside and puts a link to
          // a folder outside the project in its place
          if (path.endsWith('new-1-drawer--push.aria.yml')) {
            renameSync(runFolder, `${runFolder}-moved`)
            symlinkSync(sharedFolder, runFolder)
          }
          const identity = NODE_DISK.write(path, content, options)
          // What the folder outside the project holds once each write the run makes is done
          sharedFolderAfterEachWrite.push(readdirSync(sharedFolder).toSorted())
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files could not be written (Error: ${changedReason}). Not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: ${changedReason}).`,
  )
  expect([
    sharedFolderAfterEachWrite,
    readdirSync(sharedFolder).toSorted(),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(`${runFolder}-moved`).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    [['theirs.txt'], ['theirs.txt']],
    ['theirs.txt'],
    'old picture',
    '{"a":1}',
    ['.recording-1', '.recording-1-moved', 'drawer--push.png'],
    [
      'move-0-drawer--push.png',
      'new-0-drawer--push.png',
      'out-0-drawer--push.png',
    ],
    ['still-looks.json'],
  ])
})

test('gives no second name through a folder of the run that another writer swaps for a link right before, and names that folder, not the disk', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(sharedFolder, 'theirs.txt'), 'theirs')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const changedReason = `${runFolder} is no longer the folder the run made there: nothing goes into it, and nothing comes out of it.`

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        link: (existing, secondName) => {
          // Right before the new still gets its second name, another writer moves the folder of the run aside and puts a
          // link to a folder outside the project in its place
          if (secondName.endsWith('move-0-drawer--push.png')) {
            renameSync(runFolder, `${runFolder}-moved`)
            symlinkSync(sharedFolder, runFolder)
          }
          NODE_DISK.link(existing, secondName)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not be written (Error: ${changedReason}). Not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: ${changedReason}).`,
    ),
  )
  expect([
    readdirSync(sharedFolder).toSorted(),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(`${runFolder}-moved`).toSorted(),
  ]).toEqual([
    ['theirs.txt'],
    'old picture',
    ['.recording-1', '.recording-1-moved', 'drawer--push.png'],
    ['new-0-drawer--push.png'],
  ])
})

test('removes nothing through a folder of the run that another writer has swapped for a link once every file is in its place, and says that the files are in their places but that folder stays', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  writeFileSync(join(sharedFolder, 'theirs.txt'), 'theirs')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          NODE_DISK.rename(from, to)
          // Once the last file is in its place, another writer moves the folder of the run beside the still aside and
          // puts a link to a folder outside the project in its place
          if (to === looksPlace) {
            renameSync(runFolder, `${runFolder}-moved`)
            symlinkSync(sharedFolder, runFolder)
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files are in their places, but not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: ${runFolder} is no longer the folder the run made there: nothing goes into it, and nothing comes out of it.).`,
  )
  expect([
    readdirSync(sharedFolder).toSorted(),
    readFileSync(join(sharedFolder, 'theirs.txt'), 'utf8'),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    lstatSync(runFolder).isSymbolicLink(),
    readdirSync(`${runFolder}-moved`).toSorted(),
    readFileSync(join(`${runFolder}-moved`, 'old-0-drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    ['theirs.txt'],
    'theirs',
    'new picture',
    '{}',
    true,
    [
      'new-0-drawer--push.png',
      'old-0-drawer--push.png',
      'out-0-drawer--push.png',
    ],
    'old picture',
    ['still-looks.json'],
  ])
})

test("removes nothing of a folder that another writer has put in place of a folder of the run, and says that the files are in their places but the run's folder stays", () => {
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
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          NODE_DISK.rename(from, to)
          // Once the last file is in its place, another writer moves the folder of the run beside the still aside and
          // puts a folder of its own, with a file of its own, in its place
          if (to === looksPlace) {
            renameSync(runFolder, `${runFolder}-moved`)
            mkdirSync(runFolder)
            writeFileSync(join(runFolder, 'theirs.txt'), 'theirs')
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    `The recorded files are in their places, but not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: ${runFolder} is no longer the folder the run made there: nothing goes into it, and nothing comes out of it.).`,
  )
  expect([
    readdirSync(runFolder).toSorted(),
    readFileSync(join(runFolder, 'theirs.txt'), 'utf8'),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(`${runFolder}-moved`).toSorted(),
  ]).toEqual([
    ['theirs.txt'],
    'theirs',
    'new picture',
    '{}',
    [
      'new-0-drawer--push.png',
      'old-0-drawer--push.png',
      'out-0-drawer--push.png',
    ],
  ])
})

test("never removes a folder that is not the run's own folder of the step it works in: that folder stays as it was", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  const drawerFolder = join(projectRoot, 'variants/drawer')

  // Act
  const remove = (): void => {
    NODE_DISK.removeFolder(drawerFolder)
  }

  // Assert
  expect(remove).toThrow(
    `${drawerFolder} is not the run's own folder here: it stays.`,
  )
  expect([
    readdirSync(drawerFolder).toSorted(),
    readFileSync(join(drawerFolder, 'drawer--push.png'), 'utf8'),
  ]).toEqual([['drawer--push.png'], 'old picture'])
})

test('keeps a tree that its author has changed in place after the run put it there, when the places are given back, and keeps the old tree too, naming where each is', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(treePlace, 'old tree')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then the tree's author has saved a change straight
          // into the new tree, which stays the very file the run put there
          if (to === looksPlace) {
            writeFileSync(treePlace, 'tree as its author changed it')
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${join(runFolder, 'old-0-drawer--push.aria.yml')}.). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(join(runFolder, 'old-0-drawer--push.aria.yml'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'tree as its author changed it',
    'old tree',
    '{"a":1}',
    ['.recording-1', 'drawer--push.aria.yml'],
    ['old-0-drawer--push.aria.yml'],
    ['still-looks.json'],
  ])
})

test('keeps a tree that its author has changed in place after the run put it in an empty place, when the places are given back, naming it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then the tree's author has saved a change straight
          // into the new tree, which stays the very file the run put there
          if (to === looksPlace) {
            writeFileSync(treePlace, 'tree as its author changed it')
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'tree as its author changed it',
    '{"a":1}',
    ['drawer--push.aria.yml'],
    ['still-looks.json'],
  ])
})

test("puts back a tree that its author changes in place while the run takes its own tree out of the place to give the place back, keeps a second name of it in the run's folder, and names both", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          // The run has looked at its new tree and is about to take it out of the place: right then, its author saves
          // a change straight into it
          if (from === treePlace) {
            writeFileSync(treePlace, 'tree as its author changed it')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it went back as it is, and a second name of it waits in ${join(runFolder, 'out-0-drawer--push.aria.yml')}.).`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(join(runFolder, 'out-0-drawer--push.aria.yml'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'tree as its author changed it',
    'tree as its author changed it',
    '{"a":1}',
    ['.recording-1', 'drawer--push.aria.yml'],
    ['out-0-drawer--push.aria.yml'],
    ['still-looks.json'],
  ])
})

test('keeps in its folder what it took out of a place, naming it, when its author changed it in place and something else came into the place before the run could put it back', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          // The run has looked at its new tree and is about to take it out of the place: right then, its author saves
          // a change straight into it
          if (from === treePlace) {
            writeFileSync(treePlace, 'tree as its author changed it')
          }
          NODE_DISK.rename(from, to)
          // Right after the run has taken the tree out, another writer puts a tree of its own in the empty place
          if (from === treePlace) {
            writeFileSync(treePlace, 'another tree')
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} has had something put in it while the run took its own file out: that stays, and what the place held waits in ${join(runFolder, 'out-0-drawer--push.aria.yml')}.).`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(join(runFolder, 'out-0-drawer--push.aria.yml'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
  ]).toEqual([
    'another tree',
    'tree as its author changed it',
    '{"a":1}',
    ['.recording-1', 'drawer--push.aria.yml'],
    ['out-0-drawer--push.aria.yml'],
  ])
})

test('keeps in its folder what it took out of a place, naming both, when another writer fills the place between the run looking at it empty and putting that back', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const takenOut = join(runFolder, 'out-0-drawer--push.aria.yml')
  let isTakingOut = false

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          // The run has looked at its new tree and is about to take it out of the place: right then, its author saves
          // a change straight into it
          if (from === treePlace) {
            writeFileSync(treePlace, 'tree as its author changed it')
            isTakingOut = true
          }
          NODE_DISK.rename(from, to)
        },
        whatIsAt: (path) => {
          const found = NODE_DISK.whatIsAt(path)
          // Right after the run has seen the place empty, to put back what it took out, another writer puts a tree of
          // its own there
          if (isTakingOut && path === treePlace && found === 'nothing') {
            writeFileSync(treePlace, 'another tree')
          }
          return found
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} could not get back what waits in ${takenOut} (Error: EEXIST: file already exists, link '.recording-1/out-0-drawer--push.aria.yml' -> 'drawer--push.aria.yml'): it stays there.).`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(takenOut, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
  ]).toEqual([
    'another tree',
    'tree as its author changed it',
    '{"a":1}',
    ['.recording-1', 'drawer--push.aria.yml'],
    ['out-0-drawer--push.aria.yml'],
  ])
})

test("never moves a folder that another writer puts in a place into the run's folder as the run takes its own file out of that place: the folder stays", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          // The run has looked at its new tree and is about to take it out of the place: right then, another writer
          // puts a folder of its own there
          if (from === treePlace) {
            rmSync(treePlace)
            mkdirSync(treePlace)
            writeFileSync(join(treePlace, 'theirs.txt'), 'theirs')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ENOTDIR: not a directory, rename 'drawer--push.aria.yml' -> '.recording-1/out-0-drawer--push.aria.yml').`,
    ),
  )
  expect([
    readdirSync(treePlace).toSorted(),
    readFileSync(join(treePlace, 'theirs.txt'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([['theirs.txt'], 'theirs', '{"a":1}', ['drawer--push.aria.yml']])
})

test("never gives a link back as a second name: a link that another writer puts in a place as the run takes its own file out of it waits in the run's folder, named", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'notes.txt'), 'my notes')
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const takenOut = join(runFolder, 'out-0-drawer--push.aria.yml')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          // The run has looked at its new tree and is about to take it out of the place: right then, another writer
          // puts a link to a file of its own there
          if (from === treePlace) {
            rmSync(treePlace)
            symlinkSync(join(projectRoot, 'notes.txt'), treePlace)
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} cannot get back what waits in ${takenOut}, a link, as it was: it stays there.).`,
    ),
  )
  expect([
    existsSync(treePlace),
    readlinkSync(takenOut),
    readFileSync(join(projectRoot, 'notes.txt'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(runFolder).toSorted(),
  ]).toEqual([
    false,
    join(projectRoot, 'notes.txt'),
    'my notes',
    '{"a":1}',
    ['out-0-drawer--push.aria.yml'],
  ])
})

test('gives no old still back over what another writer puts in its place in the moment the run gives it back: that stays, and the old still waits in the run folder', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
        whatIsAt: (path) => {
          const found = NODE_DISK.whatIsAt(path)
          // Right after the run has seen the place of the still empty, as it gives the old still back, another writer
          // puts a still of its own there
          if (path === stillPlace && found === 'nothing') {
            writeFileSync(stillPlace, 'their picture')
          }
          return found
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${stillPlace} could not get back what waits in ${join(runFolder, 'old-0-drawer--push.png')} (Error: EEXIST: file already exists, link '.recording-1/old-0-drawer--push.png' -> 'drawer--push.png'): it stays there.). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(runFolder, 'old-0-drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
  ]).toEqual([
    'their picture',
    'old picture',
    '{"a":1}',
    ['.recording-1', 'drawer--push.png'],
    ['old-0-drawer--push.png'],
  ])
})

test('stops on a disk that gives no file a second name before it moves an old still aside: the still stays as it was', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  writeFileSync(stillPlace, 'old picture')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // The run has looked at the old still and is about to move it aside: right then, an editor saves a still of
          // its own over it, in one step
          if (path.endsWith('old-0-drawer--push.png')) {
            writeFileSync(
              join(projectRoot, 'their-picture.png'),
              'their picture',
            )
            renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
          }
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.png')}' -> '${join(runFolder, 'move-0-drawer--push.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['old picture', ['variants'], ['drawer--push.png']])
})

test('stops on a disk that gives no file a second name before it moves an old still aside, leaving the place as it was and nothing of the run behind', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  writeFileSync(stillPlace, 'old picture')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // The run has looked at the old still and is about to move it aside: right then, an editor saves a still of
          // its own over it, in one step
          if (path.endsWith('old-0-drawer--push.png')) {
            writeFileSync(
              join(projectRoot, 'their-picture.png'),
              'their picture',
            )
            renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
          }
          return identity
        },
        rename: (from, to) => {
          NODE_DISK.rename(from, to)
          // Right after the move, another writer puts yet another still in the empty place
          if (from === stillPlace) {
            writeFileSync(stillPlace, 'their second picture')
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.png')}' -> '${join(runFolder, 'move-0-drawer--push.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['old picture', ['drawer--push.png']])
})

test('stops on a disk that gives no file a second name before it writes anything into an empty place: the place stays empty', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' }],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // An exFAT drive gives no file a second name
        link: (existing, secondName) => {
          throw Object.assign(
            new Error(
              `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
            ),
            { code: 'ENOTSUP' },
          )
        },
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // Right after the run has written its new tree into the empty place, another writer moves a tree of its own
          // over it, in one step
          if (path === treePlace) {
            writeFileSync(join(projectRoot, 'their-tree.yml'), 'their tree')
            renameSync(join(projectRoot, 'their-tree.yml'), treePlace)
          }
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--push.aria.yml')}' -> '${join(runFolder, 'move-0-drawer--push.aria.yml')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    existsSync(treePlace),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([false, ['variants'], []])
})

test("keeps what comes into a place instead of the run's new still, as a move through a folder put in place of the run's own would bring, and keeps the old still too, naming both", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  writeFileSync(join(projectRoot, 'their-picture.png'), 'their picture')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The move of the new still finds the folder of the run by its name, which another writer has just swapped
          // for a link to a folder of its own: it brings that folder's still instead
          if (to === stillPlace) {
            renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
            return
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: ${stillPlace} holds something else than the run's new file once the run has put it there: it stays as it is.), and not every place could be given back what it had (Error: ${stillPlace} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${join(runFolder, 'old-0-drawer--push.png')}.). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(runFolder, 'old-0-drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(runFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their picture',
    'old picture',
    '{"a":1}',
    ['tests', 'variants'],
    ['old-0-drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('keeps a still that an editor saves over the new one right as it comes into its place, and keeps the old still too, naming both', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          NODE_DISK.rename(from, to)
          // Right as the new still comes into its place, an editor saves a still of its own over it, in one step
          if (to === stillPlace) {
            writeFileSync(
              join(projectRoot, 'their-picture.png'),
              'their picture',
            )
            renameSync(join(projectRoot, 'their-picture.png'), stillPlace)
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: ${stillPlace} holds something else than the run's new file once the run has put it there: it stays as it is.), and not every place could be given back what it had (Error: ${stillPlace} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${join(runFolder, 'old-0-drawer--push.png')}.). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(runFolder, 'old-0-drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(runFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'their picture',
    'old picture',
    '{"a":1}',
    ['old-0-drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('leaves a link that another writer has put where a new file went, and names it, when the places are given back', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(join(projectRoot, 'notes.txt'), 'my notes')
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then another writer has put a link to a file of its
          // own where the new tree went
          if (to === looksPlace) {
            rmSync(treePlace)
            symlinkSync(join(projectRoot, 'notes.txt'), treePlace)
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
    ),
  )
  expect([
    lstatSync(treePlace).isSymbolicLink(),
    readlinkSync(treePlace),
    readFileSync(join(projectRoot, 'notes.txt'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual([
    true,
    join(projectRoot, 'notes.txt'),
    'my notes',
    '{"a":1}',
    ['drawer--push.aria.yml'],
  ])
})

test("tells a large file that another writer has put where a new file went from the run's own by its size, without reading it, when the places are given back", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        rename: (from, to) => {
          // The new fingerprints cannot take their place, and by then another writer has moved a file of three
          // gibibytes over the new tree, more than a process may read at once
          if (to === looksPlace) {
            writeFileSync(join(projectRoot, 'their-tree.yml'), '')
            truncateSync(join(projectRoot, 'their-tree.yml'), 3 * 1024 ** 3)
            renameSync(join(projectRoot, 'their-tree.yml'), treePlace)
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${treePlace} is no longer the file the run put there: it stays as it is.).`,
    ),
  )
  expect([
    statSync(treePlace).size,
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    3_221_225_472,
    '{"a":1}',
    ['drawer--push.aria.yml'],
    ['still-looks.json'],
  ])
})

test("gives no old still back to a place that another writer fills right after the run has taken its own still out: that stays, and the old still waits in the run's folder, both named", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
          // Right after the run has taken its own still out of the place, another writer puts a still of its own there
          if (from === stillPlace) {
            writeFileSync(stillPlace, 'their picture')
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied), and not every place could be given back what it had (Error: ${stillPlace} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${join(runFolder, 'old-0-drawer--push.png')}.). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(runFolder, 'old-0-drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
  ]).toEqual([
    'their picture',
    'old picture',
    '{"a":1}',
    ['.recording-1', 'drawer--push.png'],
    ['old-0-drawer--push.png'],
  ])
})

test("never removes a file that another writer saves where the run's own file, taken out of a place, waits to go once the place has its old file back: that file stays, named", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const takenOut = join(runFolder, 'out-0-drawer--push.png')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EACCES: permission denied')
          }
          NODE_DISK.rename(from, to)
        },
        link: (existing, secondName) => {
          NODE_DISK.link(existing, secondName)
          // Right after the old still is back in its place, another writer saves a file of its own, in one step, where
          // the run's own still waits to go
          if (secondName === stillPlace) {
            writeFileSync(join(projectRoot, 'their-file.png'), 'their file')
            renameSync(join(projectRoot, 'their-file.png'), takenOut)
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied). Not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: it holds out-0-drawer--push.png, which the run did not put there: they stay, and so does the folder.).`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(takenOut, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(runFolder).toSorted(),
  ]).toEqual([
    'old picture',
    'their file',
    '{"a":1}',
    ['out-0-drawer--push.png'],
  ])
})

test('stops on a place it cannot read when it gives the places back, never taking it for an empty one: that place stays as it is, every other place gets what it had, and the error names it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  let isGivingBack = false

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place: from then on the run gives the places back
          if (to === looksPlace) {
            isGivingBack = true
            throw new Error('EIO: i/o error')
          }
          NODE_DISK.rename(from, to)
        },
        open: (name) => {
          // The disk refuses to open the new still when the run reads it to give its place back
          if (isGivingBack && name === 'drawer--push.png') {
            throw Object.assign(
              new Error(`EACCES: permission denied, open '${name}'`),
              { code: 'EACCES' },
            )
          }
          return NODE_DISK.open(name)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EIO: i/o error), and not every place could be given back what it had (Error: ${stillPlace} cannot be read, so the run cannot tell whether it holds the file the run put there: it stays as it is (Error: EACCES: permission denied, open 'drawer--push.png').). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(join(runFolder, 'old-1-drawer--push.png'), 'utf8'),
    existsSync(treePlace),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'new picture',
    'old picture',
    false,
    '{"a":1}',
    ['.recording-1', 'drawer--push.png'],
    ['old-1-drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('keeps in its folder what it took out of a place and cannot read, never removing it, and names the place and where that waits', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const takenOut = join(runFolder, 'out-0-drawer--push.png')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          // The new fingerprints cannot take their place
          if (to === looksPlace) {
            throw new Error('EIO: i/o error')
          }
          NODE_DISK.rename(from, to)
        },
        open: (name) => {
          // The disk refuses to open what the run has taken out of the place of the still, as it looks at it again
          if (name === 'out-0-drawer--push.png') {
            throw Object.assign(
              new Error(`EACCES: permission denied, open '${name}'`),
              { code: 'EACCES' },
            )
          }
          return NODE_DISK.open(name)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EIO: i/o error), and not every place could be given back what it had (Error: ${stillPlace} has nothing now: what the run took out of it cannot be read, and waits in ${takenOut} (Error: EACCES: permission denied, open 'out-0-drawer--push.png').). The old files still away are in ${runFolder}.`,
    ),
  )
  expect([
    existsSync(stillPlace),
    readFileSync(takenOut, 'utf8'),
    readFileSync(join(runFolder, 'old-0-drawer--push.png'), 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(runFolder).toSorted(),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    false,
    'new picture',
    'old picture',
    '{"a":1}',
    ['old-0-drawer--push.png', 'out-0-drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('removes only what the run made from its folder, and leaves the folder with a file another writer has put in it, naming that file', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        write: (path, content, options) => {
          const identity = NODE_DISK.write(path, content, options)
          // Once the run has written its new still, another writer puts a file of its own in the run's folder
          if (path.endsWith('new-0-drawer--push.png')) {
            writeFileSync(join(runFolder, 'theirs.txt'), 'theirs')
          }
          return identity
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files are in their places, but not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: it holds theirs.txt, which the run did not put there: they stay, and so does the folder.).`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
    readFileSync(join(runFolder, 'theirs.txt'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
  ]).toEqual([
    'new picture',
    '{}',
    ['.recording-1', 'drawer--push.png'],
    ['theirs.txt'],
    'theirs',
    ['still-looks.json'],
  ])
})

test('removes no name of its folder whose file another writer has replaced since the run made it: that file stays, with the folder, named', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/review/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/review/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        rename: (from, to) => {
          NODE_DISK.rename(from, to)
          // Once the last file is in its place, another writer saves a file of its own, in one step, over the name the
          // new still was written under
          if (to === looksPlace) {
            writeFileSync(join(projectRoot, 'their-file.png'), 'their file')
            renameSync(
              join(projectRoot, 'their-file.png'),
              join(runFolder, 'new-0-drawer--push.png'),
            )
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files are in their places, but not every folder of the run could be removed (Error: ${runFolder} could not be removed: Error: it holds new-0-drawer--push.png, which the run did not put there: they stay, and so does the folder.).`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(runFolder).toSorted(),
    readFileSync(join(runFolder, 'new-0-drawer--push.png'), 'utf8'),
  ]).toEqual(['new picture', '{}', ['new-0-drawer--push.png'], 'their file'])
})

test('writes nothing into a folder that another writer puts, with a file of its own, in place of the folder the run has just made, and stops, naming it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  writeFileSync(stillPlace, 'old picture')
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // The run makes its folder; right then, another writer moves it aside and puts a folder of its own, with a file
        // of its own, in its place
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          renameSync(`${prefix}1`, `${prefix}1-moved`)
          mkdirSync(`${prefix}1`)
          writeFileSync(join(`${prefix}1`, 'theirs.txt'), 'theirs')
          return `${prefix}1`
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${runFolder} is not the folder the run made: it holds theirs.txt, and nothing goes into it.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(runFolder).toSorted(),
    readFileSync(join(runFolder, 'theirs.txt'), 'utf8'),
    readdirSync(`${runFolder}-moved`).toSorted(),
  ]).toEqual([
    'old picture',
    ['.recording-1', '.recording-1-moved', 'drawer--push.png'],
    ['theirs.txt'],
    'theirs',
    [],
  ])
})

test('writes nothing into an empty folder elsewhere that another writer links in place of the folder the run has just made, and stops, naming it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  const sharedFolder = mkdtempSync(join(tmpdir(), 'design-world-shared-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
    rmSync(sharedFolder, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const drawerFolder = join(projectRoot, 'variants/drawer')
  const stillPlace = join(drawerFolder, 'drawer--push.png')
  writeFileSync(stillPlace, 'old picture')
  const runFolder = join(drawerFolder, '.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [{ path: 'variants/drawer/drawer--push.png', content: 'new picture' }],
      projectRoot,
      {
        ...NODE_DISK,
        // The run makes its folder; right then, another writer moves it aside and puts a link to an empty folder outside
        // the project in its place
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          renameSync(`${prefix}1`, `${prefix}1-moved`)
          symlinkSync(sharedFolder, `${prefix}1`)
          return `${prefix}1`
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${runFolder} is not the folder the run made: it is not in ${drawerFolder}, and nothing goes into it.`,
    ),
  )
  expect([
    readdirSync(sharedFolder).toSorted(),
    readFileSync(stillPlace, 'utf8'),
    lstatSync(runFolder).isSymbolicLink(),
    readdirSync(`${runFolder}-moved`).toSorted(),
  ]).toEqual([[], 'old picture', true, []])
})

test('puts every file in its place on a disk that keeps no more than two files open at once: where the disk gives second names, the run holds none of its new files open', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/review'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'old overlay',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old push',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--inline.png'),
    'old inline',
  )
  writeFileSync(join(projectRoot, 'tests/review/still-looks.json'), '{"a":1}')
  let openFiles = 0

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--overlay.png', content: 'new overlay' },
      { path: 'variants/drawer/drawer--overlay.aria.yml', content: 'tree 1' },
      {
        path: 'variants/drawer/drawer--overlay.narrow.png',
        content: 'narrow 1',
      },
      { path: 'variants/drawer/drawer--push.png', content: 'new push' },
      { path: 'variants/drawer/drawer--push.aria.yml', content: 'tree 2' },
      { path: 'variants/drawer/drawer--push.narrow.png', content: 'narrow 2' },
      { path: 'variants/drawer/drawer--inline.png', content: 'new inline' },
      { path: 'variants/drawer/drawer--inline.aria.yml', content: 'tree 3' },
      {
        path: 'variants/drawer/drawer--inline.narrow.png',
        content: 'narrow 3',
      },
      { path: 'tests/review/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
      hold: (path) => {
        // The disk keeps no more than two files open at once
        if (openFiles >= 2) {
          throw Object.assign(
            new Error(`EMFILE: too many open files, open '${path}'`),
            { code: 'EMFILE' },
          )
        }
        const held = NODE_DISK.hold(path)
        openFiles += 1
        return {
          ...held,
          release: (): void => {
            openFiles -= 1
            held.release()
          },
        }
      },
    },
  )

  // Assert
  expect([
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--overlay.png'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--overlay.aria.yml'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--overlay.narrow.png'),
      'utf8',
    ),
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--push.aria.yml'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--push.narrow.png'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--inline.png'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--inline.aria.yml'),
      'utf8',
    ),
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--inline.narrow.png'),
      'utf8',
    ),
    readFileSync(join(projectRoot, 'tests/review/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).length,
    readdirSync(join(projectRoot, 'tests/review')).toSorted(),
    openFiles,
  ]).toEqual([
    'new overlay',
    'tree 1',
    'narrow 1',
    'new push',
    'tree 2',
    'narrow 2',
    'new inline',
    'tree 3',
    'narrow 3',
    '{}',
    9,
    ['still-looks.json'],
    0,
  ])
})

test('stops on a disk that gives no file a second name before it holds any file open or touches any place, however many files there are', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  const runFolder = join(projectRoot, 'variants/drawer/.recording-1')
  // A hundred and thirty first recordings: more than a disk lets a process hold open
  const files = Array.from({ length: 130 }, (_, index) => ({
    path: `variants/drawer/drawer--v${String(index)}.png`,
    content: `picture ${String(index)}`,
  }))
  let openFiles = 0
  const refuseBeyondTheDisk = (path: string): void => {
    // The disk keeps no more than 129 files open at once
    if (openFiles >= 129) {
      throw Object.assign(
        new Error(`EMFILE: too many open files, open '${path}'`),
        { code: 'EMFILE' },
      )
    }
  }

  // Act
  const put = (): void => {
    putInPlace(files, projectRoot, {
      ...NODE_DISK,
      // Each folder of the run gets a name known in advance, which the error names
      makeFolder: (prefix) => {
        mkdirSync(`${prefix}1`)
        return `${prefix}1`
      },
      // An exFAT drive gives no file a second name
      link: (existing, secondName) => {
        throw Object.assign(
          new Error(
            `ENOTSUP: operation not supported on socket, link '${existing}' -> '${secondName}'`,
          ),
          { code: 'ENOTSUP' },
        )
      },
      write: (path, content, options) => {
        refuseBeyondTheDisk(path)
        return NODE_DISK.write(path, content, options)
      },
      fingerprintOf: (path, size) => {
        refuseBeyondTheDisk(path)
        return NODE_DISK.fingerprintOf(path, size)
      },
      hold: (path) => {
        refuseBeyondTheDisk(path)
        const held = NODE_DISK.hold(path)
        openFiles += 1
        return {
          ...held,
          release: (): void => {
            openFiles -= 1
            held.release()
          },
        }
      },
    })
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${join(projectRoot, 'variants/drawer')} cannot give a file a second name (Error: ENOTSUP: operation not supported on socket, link '${join(runFolder, 'new-0-drawer--v0.png')}' -> '${join(runFolder, 'move-0-drawer--v0.png')}'): the recorder needs a disk with hard links. Move the checkout to such a disk and record again; no place was touched.`,
    ),
  )
  expect([
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    openFiles,
  ]).toEqual([[], 0])
})

test('takes away again a file it could not write whole, so that a failed write leaves nothing where it wrote', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  // A picture the disk cannot take: the write fails once the file is made
  const unwritablePicture = new Proxy(new Uint8Array([1, 2, 3]), {})

  // Act
  const write = (): void => {
    NODE_DISK.write(join(projectRoot, 'drawer--push.png'), unwritablePicture, {
      flag: 'wx',
    })
  }

  // Assert
  expect(write).toThrow(
    'The "data" argument must be of type string or an instance of Buffer, TypedArray, or DataView.',
  )
  expect(readdirSync(projectRoot)).toEqual([])
})

test('never takes away a file that another writer saves over one the run could not write whole: that file stays, and the error names it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  const stillPath = join(projectRoot, 'drawer--push.png')
  writeFileSync(join(projectRoot, 'their-picture.png'), 'their picture')
  let isSaved = false
  // A picture the disk cannot take: the write fails once the file is made, and right then an editor saves a picture of
  // its own over that file, in one step
  const unwritablePicture = new Proxy(new Uint8Array([1, 2, 3]), {
    get: (target, property) => {
      // The editor saves once
      if (!isSaved) {
        isSaved = true
        renameSync(join(projectRoot, 'their-picture.png'), stillPath)
      }
      return Reflect.get(target, property)
    },
  })

  // Act
  const write = (): void => {
    NODE_DISK.write(stillPath, unwritablePicture, { flag: 'wx' })
  }

  // Assert
  expect(write).toThrow(
    new Error(
      `${stillPath} could not be written (TypeError [ERR_INVALID_ARG_TYPE]: The "data" argument must be of type string or an instance of Buffer, TypedArray, or DataView. Received an instance of Uint8Array), and holds another writer's file by now, which stays.`,
    ),
  )
  expect([readFileSync(stillPath, 'utf8'), readdirSync(projectRoot)]).toEqual([
    'their picture',
    ['drawer--push.png'],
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
