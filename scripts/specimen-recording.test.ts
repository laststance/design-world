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
  const oldFiles = [
    '/project/variants/drawer/drawer--push.png',
    '/project/tests/review/still-looks.json',
  ]
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // Act
  putInPlace(files, '/project', {
    makeFolder: (prefix) => {
      happened.push(`make ${prefix}`)
      return `${prefix}1`
    },
    write: (path, content, { flag }) =>
      happened.push(`write ${path} ${String(content)} ${flag}`),
    link: (existing, secondName) =>
      happened.push(`link ${existing} to ${secondName}`),
    rename: (from, to) => happened.push(`rename ${from} to ${to}`),
    // Each place has its old file, and every other path is a folder
    whatIsAt: (path) => (oldFiles.includes(path) ? 'file' : 'folder'),
    // Every place here keeps a file, so a file is told apart by its place
    identityOf: (path) => `the file at ${path}`,
    removeFile: (path) => happened.push(`remove file ${path}`),
    removeFolder: (path) => happened.push(`remove folder ${path}`),
  })

  // Assert
  expect(happened).toEqual([
    'make /project/variants/drawer/.recording-',
    'write /project/variants/drawer/.recording-1/new-0-drawer--push.png picture wx',
    'make /project/tests/review/.recording-',
    'write /project/tests/review/.recording-1/new-1-still-looks.json {} wx',
    'link /project/variants/drawer/drawer--push.png to /project/variants/drawer/.recording-1/old-0-drawer--push.png',
    'rename /project/variants/drawer/.recording-1/new-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
    'link /project/tests/review/still-looks.json to /project/tests/review/.recording-1/old-1-still-looks.json',
    'rename /project/tests/review/.recording-1/new-1-still-looks.json to /project/tests/review/still-looks.json',
    'remove folder /project/variants/drawer/.recording-1',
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
      write: (path) => {
        // The disk is full once the first file is written
        if (path.endsWith('still-looks.json')) {
          throw new Error('ENOSPC')
        }
      },
      link: (existing, secondName) =>
        happened.push(`link ${existing} to ${secondName}`),
      rename: (from, to) => happened.push(`rename ${from} to ${to}`),
      // Each place has its old file, and every other path is a folder
      whatIsAt: (path) => (oldFiles.includes(path) ? 'file' : 'folder'),
      // Every place here keeps a file, so a file is told apart by its place
      identityOf: (path) => `the file at ${path}`,
      removeFile: (path) => happened.push(`remove file ${path}`),
      removeFolder: (path) => happened.push(`remove folder ${path}`),
    })
  }

  // Assert
  expect(put).toThrow('ENOSPC')
  expect(happened).toEqual([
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

test("gives a link in a file's place back as the link it was when a later file cannot take its place, the file it points to as it was", () => {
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
  expect(put).toThrow('EACCES: permission denied')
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
  const happened: string[] = []
  const oldFiles = [
    '/project/variants/drawer/drawer--push.png',
    '/project/variants/modal/modal--confirm.png',
    '/project/tests/review/still-looks.json',
  ]
  const files = [
    { path: 'variants/drawer/drawer--push.png', content: 'picture' },
    { path: 'variants/modal/modal--confirm.png', content: 'picture' },
    { path: 'tests/review/still-looks.json', content: '{}' },
  ]

  // Act
  const put = (): void => {
    putInPlace(files, '/project', {
      makeFolder: (prefix) => `${prefix}1`,
      write: () => undefined,
      link: (existing, secondName) =>
        happened.push(`link ${existing} to ${secondName}`),
      rename: (from, to) => {
        // The new fingerprints cannot take their place, nor the old still of the modal go back to its own
        if (
          to === '/project/tests/review/still-looks.json' ||
          from ===
            '/project/variants/modal/.recording-1/old-1-modal--confirm.png'
        ) {
          throw new Error('EIO: i/o error')
        }
        happened.push(`rename ${from} to ${to}`)
      },
      // Each place has its old file, and every other path is a folder
      whatIsAt: (path) => (oldFiles.includes(path) ? 'file' : 'folder'),
      // Every place here keeps a file, so a file is told apart by its place
      identityOf: (path) => `the file at ${path}`,
      removeFile: (path) => happened.push(`remove file ${path}`),
      removeFolder: (path) => happened.push(`remove folder ${path}`),
    })
  }

  // Assert
  expect(put).toThrow(
    'The recorded files could not take their places (Error: EIO: i/o error), and not every place could be given back what it had (Error: EIO: i/o error). The old files still away are in /project/variants/modal/.recording-1.',
  )
  expect(happened).toEqual([
    'link /project/variants/drawer/drawer--push.png to /project/variants/drawer/.recording-1/old-0-drawer--push.png',
    'rename /project/variants/drawer/.recording-1/new-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
    'link /project/variants/modal/modal--confirm.png to /project/variants/modal/.recording-1/old-1-modal--confirm.png',
    'rename /project/variants/modal/.recording-1/new-1-modal--confirm.png to /project/variants/modal/modal--confirm.png',
    'link /project/tests/review/still-looks.json to /project/tests/review/.recording-1/old-2-still-looks.json',
    'rename /project/variants/drawer/.recording-1/old-0-drawer--push.png to /project/variants/drawer/drawer--push.png',
    'remove folder /project/variants/drawer/.recording-1',
    'remove folder /project/tests/review/.recording-1',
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
