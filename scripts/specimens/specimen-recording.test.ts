import { execFileSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

import {
  acquireRecordingLock,
  assertNothingAnswers,
  NODE_DISK,
  putInPlace,
  recordingJobs,
  recordJobs,
  stopAndCleanUp,
  stopServerOnSignal,
  waitForOwnServer,
} from './specimen-recording.ts'
import type { RecordingJob } from './specimen-recording.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

test("records every variant the review build shows, at its window size and at a phone's stage, in its forced still state", () => {
  // Arrange
  const reviewCatalog = catalogOnce()

  // Act
  const allJobs = recordingJobs(reviewCatalog)
  // The fixed, named variants keep their hard-coded jobs; every other variant is covered by the count below
  const jobs = allJobs.filter(({ variantId }) =>
    [
      'drawer--overlay',
      'drawer--push',
      'drawer--inline',
      'modal--confirm',
    ].includes(variantId),
  )

  // Assert
  // Every variant has a job for its own window and one for a phone's stage, a phone's variant too, whatever entries are added
  expect(allJobs).toHaveLength(reviewCatalog.variants.length * 2)
  expect(jobs).toEqual([
    {
      variantId: 'drawer--overlay',
      address: '/specimens/drawer--overlay?state=open&framed=1',
      window: { widthPx: 1024, heightPx: 576 },
      context: { viewport: { width: 1024, height: 576 } },
      stillPath: 'variants/drawer/drawer--overlay.png',
      treePath: 'variants/drawer/drawer--overlay.aria.yml',
    },
    {
      variantId: 'drawer--overlay',
      address: '/specimens/drawer--overlay?state=open&framed=1',
      window: { widthPx: 342, heightPx: 576 },
      context: {
        viewport: { width: 342, height: 576 },
        isMobile: true,
        hasTouch: true,
      },
      stillPath: 'variants/drawer/drawer--overlay.narrow.png',
      treePath: null,
    },
    {
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open&framed=1',
      window: { widthPx: 1024, heightPx: 576 },
      context: { viewport: { width: 1024, height: 576 } },
      stillPath: 'variants/drawer/drawer--push.png',
      treePath: 'variants/drawer/drawer--push.aria.yml',
    },
    {
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open&framed=1',
      window: { widthPx: 342, heightPx: 576 },
      context: {
        viewport: { width: 342, height: 576 },
        isMobile: true,
        hasTouch: true,
      },
      stillPath: 'variants/drawer/drawer--push.narrow.png',
      treePath: null,
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open&framed=1',
      window: { widthPx: 1024, heightPx: 576 },
      context: { viewport: { width: 1024, height: 576 } },
      stillPath: 'variants/drawer/drawer--inline.png',
      treePath: 'variants/drawer/drawer--inline.aria.yml',
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open&framed=1',
      window: { widthPx: 342, heightPx: 576 },
      context: {
        viewport: { width: 342, height: 576 },
        isMobile: true,
        hasTouch: true,
      },
      stillPath: 'variants/drawer/drawer--inline.narrow.png',
      treePath: null,
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open&framed=1',
      window: { widthPx: 1024, heightPx: 576 },
      context: { viewport: { width: 1024, height: 576 } },
      stillPath: 'variants/modal/modal--confirm.png',
      treePath: 'variants/modal/modal--confirm.aria.yml',
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open&framed=1',
      window: { widthPx: 342, heightPx: 576 },
      context: {
        viewport: { width: 342, height: 576 },
        isMobile: true,
        hasTouch: true,
      },
      stillPath: 'variants/modal/modal--confirm.narrow.png',
      treePath: null,
    },
  ])
})

test("records the still of a phone's stage as a phone, with a touch screen, and a variant's own still with a mouse, for a mobile variant as for a wide one", () => {
  // Arrange
  const reviewCatalog = catalogOnce()

  // Act
  const jobs = recordingJobs(reviewCatalog).filter(
    ({ variantId }) =>
      variantId === 'action-sheet--note-actions' ||
      variantId === 'modal--confirm',
  )

  // Assert
  expect(
    jobs.map(({ variantId, stillPath, context }) => ({
      variantId,
      stillPath,
      context,
    })),
  ).toEqual([
    {
      variantId: 'action-sheet--note-actions',
      stillPath: 'variants/action-sheet/action-sheet--note-actions.png',
      context: { viewport: { width: 390, height: 844 } },
    },
    {
      variantId: 'action-sheet--note-actions',
      stillPath: 'variants/action-sheet/action-sheet--note-actions.narrow.png',
      context: {
        viewport: { width: 342, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      variantId: 'modal--confirm',
      stillPath: 'variants/modal/modal--confirm.png',
      context: { viewport: { width: 1024, height: 576 } },
    },
    {
      variantId: 'modal--confirm',
      stillPath: 'variants/modal/modal--confirm.narrow.png',
      context: {
        viewport: { width: 342, height: 576 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ])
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
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')
  const happened: string[] = []
  // Each path the run gives the disk, from the project's folder
  const fromRoot = (path: string): string => relative(projectRoot, path)

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/site/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
      // Each folder of the run gets a name known in advance
      makeFolder: (prefix) => {
        happened.push(`make ${fromRoot(prefix)}1`)
        mkdirSync(`${prefix}1`)
        return `${prefix}1`
      },
      write: (path, content, options) => {
        happened.push(`write ${fromRoot(path)} ${options.flag}`)
        NODE_DISK.write(path, content, options)
      },
      rename: (from, to) => {
        happened.push(`move ${fromRoot(from)} over ${fromRoot(to)}`)
        NODE_DISK.rename(from, to)
      },
      removeFolder: (path) => {
        happened.push(`remove the empty folder ${fromRoot(path)}`)
        NODE_DISK.removeFolder(path)
      },
    },
  )

  // Assert
  expect(happened).toEqual([
    'make variants/drawer/.recording-1',
    'write variants/drawer/.recording-1/drawer--push.png wx',
    'make tests/site/.recording-1',
    'write tests/site/.recording-1/still-looks.json wx',
    'move variants/drawer/.recording-1/drawer--push.png over variants/drawer/drawer--push.png',
    'move tests/site/.recording-1/still-looks.json over tests/site/still-looks.json',
    'remove the empty folder variants/drawer/.recording-1',
    'remove the empty folder tests/site/.recording-1',
  ])
})

test('puts each recorded file in its place with the very bytes it was given, its first recording too, and leaves no folder of its own behind', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')

  // Act
  putInPlace(
    [
      {
        path: 'variants/drawer/drawer--push.png',
        content: new Uint8Array([137, 80, 78, 71, 0, 255]),
      },
      {
        path: 'variants/drawer/drawer--push.aria.yml',
        content: '- button "Close"\n',
      },
      { path: 'tests/site/still-looks.json', content: '{}\n' },
    ],
    projectRoot,
    NODE_DISK,
  )

  // Assert
  expect([
    [...readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'))],
    readFileSync(
      join(projectRoot, 'variants/drawer/drawer--push.aria.yml'),
      'utf8',
    ),
    readFileSync(join(projectRoot, 'tests/site/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([
    [137, 80, 78, 71, 0, 255],
    '- button "Close"\n',
    '{}\n',
    ['drawer--push.aria.yml', 'drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('touches no place when a recorded file cannot be written, and names the folders of the run that stay with what it wrote, which may be deleted', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const drawerRunFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const reviewRunFolder = join(projectRoot, 'tests/site/.recording-1')
  let writes = 0

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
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
          writes += 1
          // The disk is full once the new still is written
          if (writes === 2) {
            throw new Error(`ENOSPC: no space left on device, open '${path}'`)
          }
          NODE_DISK.write(path, content, options)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not be written (Error: ENOSPC: no space left on device, open '${join(reviewRunFolder, 'still-looks.json')}'): no place was touched. These folders of the run stay: ${drawerRunFolder} (Error: ENOTEMPTY: directory not empty, rmdir '${drawerRunFolder}'). They hold nothing but the files written so far, and may be deleted.`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readFileSync(join(drawerRunFolder, 'drawer--push.png'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([
    'old picture',
    '{"a":1}',
    ['.recording-1', 'drawer--push.png'],
    'new picture',
    ['still-looks.json'],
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
  symlinkSync(sharedFolder, join(projectRoot, 'tests/site'))

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
      ],
      projectRoot,
      NODE_DISK,
    )
  }

  // Assert
  expect(put).toThrow(
    `${join(projectRoot, 'tests/site')} is a link, not a folder of the project: no recorded file goes through it, and none was written.`,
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
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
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
    readFileSync(join(projectRoot, 'tests/site/still-looks.json'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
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
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(join(projectRoot, 'notes.txt'), 'my notes')
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')
  symlinkSync(
    join(projectRoot, 'notes.txt'),
    join(projectRoot, 'tests/site/still-looks.json.recording'),
  )

  // Act
  putInPlace(
    [{ path: 'tests/site/still-looks.json', content: '{}' }],
    projectRoot,
    NODE_DISK,
  )

  // Assert
  expect([
    readFileSync(join(projectRoot, 'notes.txt'), 'utf8'),
    readFileSync(join(projectRoot, 'tests/site/still-looks.json'), 'utf8'),
    lstatSync(join(projectRoot, 'tests/site/still-looks.json.recording'), {
      throwIfNoEntry: false,
    })?.isSymbolicLink(),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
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
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(join(projectRoot, 'notes.png'), 'my picture')
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  symlinkSync(join(projectRoot, 'notes.png'), stillPlace)
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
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
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([
    true,
    join(projectRoot, 'notes.png'),
    'my picture',
    '{"a":1}',
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('stops before it writes anything when the place of a recorded file holds a pipe, which is no file the run recorded, and names it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  execFileSync('mkfifo', [stillPlace])
  writeFileSync(looksPlace, '{"a":1}')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
      ],
      projectRoot,
      NODE_DISK,
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `${stillPlace} is no regular file but a pipe, a socket or a device: the run replaces only a file. Remove it, then record again.`,
    ),
  )
  expect([
    lstatSync(stillPlace).isFIFO(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([true, ['drawer--push.png'], '{"a":1}', ['still-looks.json']])
})

test('puts no recorded file where a folder is, and leaves that folder and every old file as they were', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site/still-looks.json'), {
    recursive: true,
  })
  writeFileSync(
    join(projectRoot, 'tests/site/still-looks.json/mine.txt'),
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
        { path: 'tests/site/still-looks.json', content: '{}' },
      ],
      projectRoot,
      NODE_DISK,
    )
  }

  // Assert
  expect(put).toThrow(
    `${join(projectRoot, 'tests/site/still-looks.json')} is a folder: a recorded file goes there.`,
  )
  expect([
    readFileSync(join(projectRoot, 'variants/drawer/drawer--push.png'), 'utf8'),
    readFileSync(
      join(projectRoot, 'tests/site/still-looks.json/mine.txt'),
      'utf8',
    ),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([
    'old picture',
    'mine',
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
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const moments: string[] = []
  const notePlaces = (moment: string): void => {
    const contents = [stillPlace, looksPlace].map((place) =>
      // A place without its file is what a run cut off right then would leave
      existsSync(place) ? readFileSync(place, 'utf8') : 'nothing',
    )
    moments.push(`${moment}: ${contents.join(' and ')}`)
  }

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/site/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
      write: (path, content, options) => {
        NODE_DISK.write(path, content, options)
        notePlaces('after a write')
      },
      rename: (from, to) => {
        notePlaces('before a move')
        NODE_DISK.rename(from, to)
        notePlaces('after a move')
      },
    },
  )

  // Assert
  expect(moments).toEqual([
    'after a write: old picture and {"a":1}',
    'after a write: old picture and {"a":1}',
    'before a move: old picture and {"a":1}',
    'after a move: new picture and {"a":1}',
    'before a move: new picture and {"a":1}',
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
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')
  // variants/drawer is mounted from another disk: no file moves across its edge
  const volume = `${join(projectRoot, 'variants/drawer')}/`

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/site/still-looks.json', content: '{}' },
    ],
    projectRoot,
    {
      ...NODE_DISK,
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
    readFileSync(join(projectRoot, 'tests/site/still-looks.json'), 'utf8'),
    readdirSync(projectRoot).toSorted(),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([
    'new picture',
    '{}',
    ['tests', 'variants'],
    ['drawer--push.png'],
    ['still-looks.json'],
  ])
})

test('touches no place when the first file cannot take its place, and names the folders of the run that stay with what it wrote', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const drawerRunFolder = join(projectRoot, 'variants/drawer/.recording-1')
  const reviewRunFolder = join(projectRoot, 'tests/site/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
      ],
      projectRoot,
      {
        ...NODE_DISK,
        // Each folder of the run gets a name known in advance, which the error names
        makeFolder: (prefix) => {
          mkdirSync(`${prefix}1`)
          return `${prefix}1`
        },
        // The new still cannot take its place
        rename: (from, to) => {
          throw new Error(
            `EACCES: permission denied, rename '${from}' -> '${to}'`,
          )
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not take their places (Error: EACCES: permission denied, rename '${join(drawerRunFolder, 'drawer--push.png')}' -> '${stillPlace}'): no place was touched. These folders of the run stay: ${drawerRunFolder} (Error: ENOTEMPTY: directory not empty, rmdir '${drawerRunFolder}'); ${reviewRunFolder} (Error: ENOTEMPTY: directory not empty, rmdir '${reviewRunFolder}').`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readFileSync(join(drawerRunFolder, 'drawer--push.png'), 'utf8'),
    readFileSync(join(reviewRunFolder, 'still-looks.json'), 'utf8'),
  ]).toEqual(['old picture', '{"a":1}', 'new picture', '{}'])
})

test('says which places already hold their new files and which are as they were when a file cannot take its place, that the set is mixed and how to get a whole one back, with no git command that one path git does not track would make it refuse, and names the folders that stay', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const reviewRunFolder = join(projectRoot, 'tests/site/.recording-1')
  let moves = 0

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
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
          moves += 1
          // The new fingerprints cannot take their place
          if (moves === 3) {
            throw new Error(
              `EACCES: permission denied, rename '${from}' -> '${to}'`,
            )
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not all take their places (Error: EACCES: permission denied, rename '${join(reviewRunFolder, 'still-looks.json')}' -> '${looksPlace}'), so the set is mixed. Already new: ${treePlace}, ${stillPlace}. Still as they were: ${looksPlace}. Where git tracks a place listed above as already new, \`git restore -- <path>\`, in the project's folder, gives it back the file git has for it, committed or staged: one such place at a time and no other path, since git refuses the whole command over one path it does not track and takes back whatever was changed at any other path it is given. \`pnpm specimens:record\` records a whole new set. These folders of the run stay: ${reviewRunFolder} (Error: ENOTEMPTY: directory not empty, rmdir '${reviewRunFolder}').`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(stillPlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
    readFileSync(join(reviewRunFolder, 'still-looks.json'), 'utf8'),
  ]).toEqual([
    'new tree',
    'new picture',
    '{"a":1}',
    ['drawer--push.aria.yml', 'drawer--push.png'],
    '{}',
  ])
})

test('gives no git command when the places that already hold their new files had none before, which git cannot give back, and says that a new run records a whole set', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const treePlace = join(projectRoot, 'variants/drawer/drawer--push.aria.yml')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  writeFileSync(looksPlace, '{"a":1}')
  const reviewRunFolder = join(projectRoot, 'tests/site/.recording-1')
  let moves = 0

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.aria.yml', content: 'new tree' },
        { path: 'tests/site/still-looks.json', content: '{}' },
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
          moves += 1
          // The new fingerprints cannot take their place
          if (moves === 2) {
            throw new Error(
              `EACCES: permission denied, rename '${from}' -> '${to}'`,
            )
          }
          NODE_DISK.rename(from, to)
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files could not all take their places (Error: EACCES: permission denied, rename '${join(reviewRunFolder, 'still-looks.json')}' -> '${looksPlace}'), so the set is mixed. Already new: ${treePlace}. Still as they were: ${looksPlace}. \`pnpm specimens:record\` records a whole new set. These folders of the run stay: ${reviewRunFolder} (Error: ENOTEMPTY: directory not empty, rmdir '${reviewRunFolder}').`,
    ),
  )
  expect([
    readFileSync(treePlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(join(projectRoot, 'variants/drawer')).toSorted(),
  ]).toEqual(['new tree', '{"a":1}', ['drawer--push.aria.yml']])
})

test('leaves a folder of its own that another writer has put a file in, with that file, and names it once every recorded file is in its place', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  const stillPlace = join(projectRoot, 'variants/drawer/drawer--push.png')
  const looksPlace = join(projectRoot, 'tests/site/still-looks.json')
  writeFileSync(stillPlace, 'old picture')
  writeFileSync(looksPlace, '{"a":1}')
  const drawerRunFolder = join(projectRoot, 'variants/drawer/.recording-1')

  // Act
  const put = (): void => {
    putInPlace(
      [
        { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
        { path: 'tests/site/still-looks.json', content: '{}' },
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
          NODE_DISK.write(path, content, options)
          // Once the run has written its new still, another writer puts a file of its own in the run's folder
          if (path === join(drawerRunFolder, 'drawer--push.png')) {
            writeFileSync(join(drawerRunFolder, 'theirs.txt'), 'theirs')
          }
        },
      },
    )
  }

  // Assert
  expect(put).toThrow(
    new Error(
      `The recorded files are in their places. These folders of the run stay: ${drawerRunFolder} (Error: ENOTEMPTY: directory not empty, rmdir '${drawerRunFolder}').`,
    ),
  )
  expect([
    readFileSync(stillPlace, 'utf8'),
    readFileSync(looksPlace, 'utf8'),
    readdirSync(drawerRunFolder),
    readFileSync(join(drawerRunFolder, 'theirs.txt'), 'utf8'),
    readdirSync(join(projectRoot, 'tests/site')).toSorted(),
  ]).toEqual([
    'new picture',
    '{}',
    ['theirs.txt'],
    'theirs',
    ['still-looks.json'],
  ])
})

test('works with a disk that has no means to remove a file: it looks at paths, makes its folders, writes new files, moves them and removes empty folders, and asks for nothing more', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-recording-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'tests/site'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--push.png'),
    'old picture',
  )
  writeFileSync(join(projectRoot, 'tests/site/still-looks.json'), '{"a":1}')
  const asked = new Set<string>()
  // Notes the name of every function the run takes from its disk
  const disk = new Proxy(NODE_DISK, {
    get: (target, name) => {
      asked.add(String(name))
      return Reflect.get(target, name)
    },
  })

  // Act
  putInPlace(
    [
      { path: 'variants/drawer/drawer--push.png', content: 'new picture' },
      { path: 'tests/site/still-looks.json', content: '{}' },
    ],
    projectRoot,
    disk,
  )

  // Assert
  expect([Object.keys(NODE_DISK).toSorted(), [...asked].toSorted()]).toEqual([
    ['makeFolder', 'removeFolder', 'rename', 'whatIsAt', 'write'],
    ['makeFolder', 'removeFolder', 'rename', 'whatIsAt', 'write'],
  ])
})

test('stops its server and leaves as failed when the script is interrupted, told to stop, or loses its terminal', () => {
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
  handlers.get('SIGHUP')?.()

  // Assert
  expect([[...handlers.keys()], happened]).toEqual([
    ['SIGINT', 'SIGTERM', 'SIGHUP'],
    [
      'server stopped',
      'left with 1',
      'server stopped',
      'left with 1',
      'server stopped',
      'left with 1',
    ],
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
    "This checkout's build did not answer at http://127.0.0.1:8823 in time: its server is slow, or another server has taken the port.",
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
    address: '/specimens/drawer--push?state=open&framed=1',
    window: { widthPx: 1024, heightPx: 576 },
    context: { viewport: { width: 1024, height: 576 } },
    stillPath: 'variants/drawer/drawer--push.png',
    treePath: 'variants/drawer/drawer--push.aria.yml',
  },
  {
    variantId: 'drawer--push',
    address: '/specimens/drawer--push?state=open&framed=1',
    window: { widthPx: 342, heightPx: 576 },
    context: {
      viewport: { width: 342, height: 576 },
      isMobile: true,
      hasTouch: true,
    },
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
      path: 'tests/site/still-looks.json',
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
    // The later job, the narrow still, is the one whose specimen never becomes ready, so it times out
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

test('blocks a second concurrent recording while a live recording holds the lock, and reclaims a stale lock after a dead process', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-rec-lock-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  const lockPath = join(folder, '.recording-server.lock')

  // Act
  const releaseFirst = acquireRecordingLock(lockPath, {
    pid: 1111,
    isAlive: () => true,
  })
  let liveLockError = ''
  try {
    acquireRecordingLock(lockPath, { pid: 2222, isAlive: () => true })
  } catch (error) {
    liveLockError = error instanceof Error ? error.message : String(error)
  }
  const releaseAfterStale = acquireRecordingLock(lockPath, {
    pid: 3333,
    isAlive: () => false,
  })
  const staleOwner = readFileSync(lockPath, 'utf8').trim()
  releaseAfterStale()
  releaseFirst()

  // Assert
  expect(liveLockError).toContain('PID 1111')
  expect(staleOwner).toBe('3333')
  expect(existsSync(lockPath)).toBe(false)
})

test('still stops the preview server when removing the proof file throws', () => {
  // Arrange
  let serverStopped = false

  // Act
  const run = (): void => {
    stopAndCleanUp(
      () => {
        throw new Error('EACCES: cannot remove proof file')
      },
      () => {
        serverStopped = true
      },
    )
  }

  // Assert
  expect(run).toThrow('EACCES: cannot remove proof file')
  expect(serverStopped).toBe(true)
})
