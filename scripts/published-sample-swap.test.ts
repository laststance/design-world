import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import type * as NodeFs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test, vi } from 'vitest'

import { sampleFileOf } from './published-sample.ts'

/** A file of the project that another process swaps for a link, and the file of the machine the link points to. */
interface Swap {
  readonly file: string
  readonly target: string
}

/**
 * A folder on a file's way that another process swaps for a link to a folder elsewhere for just as long as the file is
 * being opened, then puts back: the file, the folder, and the folder the link points to.
 */
interface SwapDuringOpen {
  readonly file: string
  readonly folder: string
  readonly target: string
}

/**
 * A place on a file's way, a folder or the file itself, that another process turns into a link to one elsewhere, or
 * back into itself, right after one look of the code under test at a path: the look (the name of its node:fs call),
 * the path, the place and what the link points to.
 */
interface Turn {
  readonly look: 'lstatSync' | 'realpathSync'
  readonly path: string
  readonly place: string
  readonly target: string
}

/**
 * A file that another process writes again in its own place (the same file, as a program that saves over it does) as
 * the code under test reads it through its descriptor: the file, what it holds once written, and the modification time
 * the writer gives it back afterwards, if any, as a copy that keeps the original's times does.
 */
interface WriteDuringRead {
  readonly file: string
  readonly content: string
  readonly modifiedAt?: Date
}

/** The swaps to make, each once, right after the code under test first looks at the file. */
const plannedSwaps = vi.hoisted((): Swap[] => [])

/** The swaps to make, each once, around the open of the file. */
const plannedSwapsDuringOpen = vi.hoisted((): SwapDuringOpen[] => [])

/** The turns to make, each once and in their order, right after the look each names. */
const plannedTurns = vi.hoisted((): Turn[] => [])

/** The writes to make, each once and in their order, as the code under test reads a file through its descriptor. */
const plannedWritesDuringRead = vi.hoisted((): WriteDuringRead[] => [])

/**
 * How many bytes each read of a file through its descriptor gives, in their order, the file left as it is: a read that
 * comes back short, as from a disk whose sizes and times lag behind its content.
 */
const plannedShortReads = vi.hoisted((): number[] => [])

/**
 * What each read of a file's second reading gives in place of the bytes it read, in their order, the file left as it
 * is: a write that came between the two readings within one tick of the clock by which a disk keeps a file's times, so
 * that its size and times say it did not change.
 */
const plannedSecondReadings = vi.hoisted((): string[] => [])

/**
 * How many bytes each read of a file's second reading gives at most, in their order, the file left as it is: a read
 * through a descriptor may give fewer bytes than it asked for and leave the rest to the next one.
 */
const plannedReadLimits = vi.hoisted((): number[] => [])

/**
 * What each read of a file's second reading that has room for more than the file's bytes gives after them, in their
 * order: bytes the file holds at the second reading and did not at the first, its size and times the same.
 */
const plannedExtraBytes = vi.hoisted((): string[] => [])

// Every look at a file through node:fs (a check, an open, a read) is followed at once by the swap planned for that
// file, as another process could make it in the moment between two calls; an open can also go through a folder that
// another process has swapped for a link just before it and puts back just after it; a look at a path can be followed
// at once by the next turn of a place on the way, a folder or the file, into a link or back into itself; a read
// through a descriptor can find its file written again in place, or come back short; and a read of the second reading
// can give other bytes than the first reading, fewer than it asked for, or more than the file had, though the file's
// size and times did not change
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof NodeFs>()
  // Another process acts a moment after the file's last change: later than a tick of the clock by which a disk keeps a
  // file's times (Linux moves it in ticks of up to 10 ms), so that the file's change time says it changed
  const MOMENT_MS = 20
  const waitAMoment = (): void => {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, MOMENT_MS)
  }
  const turnAfter = (look: Turn['look'], path: unknown): void => {
    const [turn] = plannedTurns
    // Only the next turn of the plan, and only after the look it names
    if (turn?.look !== look || turn.path !== path) {
      return
    }
    plannedTurns.shift()
    waitAMoment()
    // A place that is itself becomes a link to the one elsewhere, kept aside; a link becomes the very same place again
    if (fs.lstatSync(turn.place).isSymbolicLink()) {
      fs.rmSync(turn.place)
      fs.renameSync(`${turn.place}.away`, turn.place)
    } else {
      fs.renameSync(turn.place, `${turn.place}.away`)
      fs.symlinkSync(turn.target, turn.place)
    }
  }
  const thenSwap =
    <Arguments extends unknown[], Result>(
      look: (...args: Arguments) => Result,
      name?: Turn['look'],
    ) =>
    (...args: Arguments): Result => {
      const result = look(...args)
      const swap = plannedSwaps.find(({ file }) => file === args[0])
      // The planned file becomes a link to the other file, once
      if (swap !== undefined) {
        plannedSwaps.splice(plannedSwaps.indexOf(swap), 1)
        fs.rmSync(swap.file)
        fs.symlinkSync(swap.target, swap.file)
      }
      // A look that a turn is planned after
      if (name !== undefined) {
        turnAfter(name, args[0])
      }
      return result
    }
  const openThroughSwappedFolder = (
    ...args: Parameters<typeof fs.openSync>
  ): number => {
    const swap = plannedSwapsDuringOpen.find(({ file }) => file === args[0])
    // No folder of this file's way is swapped: the open as it is
    if (swap === undefined) {
      return fs.openSync(...args)
    }
    plannedSwapsDuringOpen.splice(plannedSwapsDuringOpen.indexOf(swap), 1)
    fs.renameSync(swap.folder, `${swap.folder}.away`)
    fs.symlinkSync(swap.target, swap.folder)
    try {
      return fs.openSync(...args)
    } finally {
      // The folder is back in its place before the code under test takes another step
      fs.rmSync(swap.folder)
      fs.renameSync(`${swap.folder}.away`, swap.folder)
    }
  }
  const readWhileChanged = (
    ...args: Parameters<typeof fs.readFileSync>
  ): ReturnType<typeof fs.readFileSync> => {
    const isThroughDescriptor = typeof args[0] === 'number'
    const write = isThroughDescriptor
      ? plannedWritesDuringRead.shift()
      : undefined
    // Another process writes the file again in its own place as the read begins
    if (write !== undefined) {
      waitAMoment()
      fs.writeFileSync(write.file, write.content)
      // A writer that keeps the original's times gives the file its modification time back
      if (write.modifiedAt !== undefined) {
        fs.utimesSync(write.file, write.modifiedAt, write.modifiedAt)
      }
    }
    const content = fs.readFileSync(...args)
    const shortTo = isThroughDescriptor ? plannedShortReads.shift() : undefined
    // A read that comes back short gives only the first of the file's bytes
    return shortTo === undefined || typeof content === 'string'
      ? content
      : content.subarray(0, shortTo)
  }
  const readWithPlans = (
    descriptor: number,
    into: NodeJS.ArrayBufferView,
    offset: number,
    length: number,
    position: NodeFs.ReadPosition | null,
  ): number => {
    const limit = plannedReadLimits.shift()
    const bytesRead = fs.readSync(
      descriptor,
      into,
      offset,
      Math.min(length, limit ?? length),
      position,
    )
    const view = new Uint8Array(into.buffer, into.byteOffset, into.byteLength)
    const other = plannedSecondReadings.shift()
    // Other bytes in place of those the file holds, as many as were read
    if (other !== undefined) {
      view.set(Buffer.from(other).subarray(0, bytesRead), offset)
    }
    const extra = bytesRead < length ? plannedExtraBytes.shift() : undefined
    // Without bytes past the file's end, the read gives what it read
    if (extra === undefined) {
      return bytesRead
    }
    const added = Buffer.from(extra).subarray(0, length - bytesRead)
    view.set(added, offset + bytesRead)
    return bytesRead + added.length
  }
  return {
    ...fs,
    accessSync: thenSwap(fs.accessSync),
    existsSync: thenSwap(fs.existsSync),
    lstatSync: thenSwap(fs.lstatSync, 'lstatSync'),
    openSync: thenSwap(openThroughSwappedFolder),
    readFileSync: thenSwap(readWhileChanged),
    readSync: readWithPlans,
    realpathSync: thenSwap(fs.realpathSync, 'realpathSync'),
    statSync: thenSwap(fs.statSync),
  }
})

test('refuses, naming it, a file another process swaps for a link right after the first look at it, instead of reading through the link', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedSwaps.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'outside.png'),
    'a picture from outside the checkout',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedSwaps.push({
    file: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    target: join(projectRoot, 'outside.png'),
  })

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The swap was made, and the sample got nothing: the place now leads out through a link
  expect([copy, plannedSwaps.length]).toEqual([
    'variants/drawer/drawer--overlay.png is reached through a link: put each folder on its way, and the file, there themselves.',
    0,
  ])
})

test("refuses, naming it, a file whose folder another process swaps for a link to a folder elsewhere just while the file is opened, instead of the other folder's file of the same name", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedSwapsDuringOpen.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'outside'))
  writeFileSync(
    join(projectRoot, 'outside/drawer--overlay.png'),
    'a picture from outside the checkout',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedSwapsDuringOpen.push({
    file: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    folder: join(projectRoot, 'variants/drawer'),
    target: join(projectRoot, 'outside'),
  })

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The swap was made and undone, and the sample got nothing: the file at the place is not the one opened
  expect([copy, plannedSwapsDuringOpen.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was opened: build the sample again once nothing else changes the project.',
    0,
  ])
})

test("refuses, naming it, a file whose folder another process turns into a link at the open, back for the look at its path and into a link again for the look at its place, instead of the other folder's file of the same name", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedSwapsDuringOpen.splice(0)
    plannedTurns.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'outside'))
  writeFileSync(
    join(projectRoot, 'outside/drawer--overlay.png'),
    'a picture from outside the checkout',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  // The place as the code under test finds it, through the real folders of the temporary folder
  const place = join(
    realpathSync(projectRoot),
    'variants/drawer/drawer--overlay.png',
  )
  plannedSwapsDuringOpen.push({
    file: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    folder: join(projectRoot, 'variants/drawer'),
    target: join(projectRoot, 'outside'),
  })
  plannedTurns.push(
    {
      look: 'realpathSync',
      path: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
      place: join(projectRoot, 'variants/drawer'),
      target: join(projectRoot, 'outside'),
    },
    {
      look: 'lstatSync',
      path: place,
      place: join(projectRoot, 'variants/drawer'),
      target: join(projectRoot, 'outside'),
    },
  )

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // Every swap was made and the folder is back, and the sample got nothing: the looks after the read found the file
  // at the place to be another than the one opened
  expect([copy, plannedSwapsDuringOpen.length, plannedTurns.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was opened: build the sample again once nothing else changes the project.',
    0,
    0,
  ])
})

test('refuses, naming it, a file that another process moves aside for a link right after the look at its place and puts back before the next look, since the move changed the file while it was read', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedTurns.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'outside.png'),
    'a picture from outside the checkout',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  // The place as the code under test finds it, through the real folders of the temporary folder
  const place = join(
    realpathSync(projectRoot),
    'variants/drawer/drawer--overlay.png',
  )
  plannedTurns.push(
    {
      look: 'lstatSync',
      path: place,
      place: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
      target: join(projectRoot, 'outside.png'),
    },
    {
      look: 'realpathSync',
      path: projectRoot,
      place: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
      target: join(projectRoot, 'outside.png'),
    },
  )

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The link stood in the file's place while it was read, and the sample got nothing: the move gave the file it read a
  // new change time, so the sample stopped before its next look, whose turn back was never needed
  expect([copy, plannedTurns.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    1,
  ])
})

test('reads the file it opened, not the file of the same name in a folder elsewhere that another process links in place of its folder right after the look at its place and takes away again before the next look', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedTurns.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'outside'))
  writeFileSync(join(projectRoot, 'outside/drawer--overlay.png'), 'the other')
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  // The place as the code under test finds it, through the real folders of the temporary folder
  const place = join(
    realpathSync(projectRoot),
    'variants/drawer/drawer--overlay.png',
  )
  plannedTurns.push(
    {
      look: 'lstatSync',
      path: place,
      place: join(projectRoot, 'variants/drawer'),
      target: join(projectRoot, 'outside'),
    },
    {
      look: 'realpathSync',
      path: projectRoot,
      place: join(projectRoot, 'variants/drawer'),
      target: join(projectRoot, 'outside'),
    },
  )

  // Act
  const copy = String(
    sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
  )

  // Assert
  // The link stood in its folder's place while it was read, as long as the file itself, and the sample got the file
  expect([copy, plannedTurns.length]).toEqual(['the still', 0])
})

test('refuses, naming it, a still that another process cuts short while it is read, instead of copying what is left of it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedWritesDuringRead.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    Buffer.alloc(12_000, 0x89),
  )
  plannedWritesDuringRead.push({
    file: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    content: '',
  })

  // Act
  const copy = (() => {
    try {
      return sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png')
        .length
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The still was cut short as it was read, and the sample got none of it, not even its first bytes
  expect([copy, plannedWritesDuringRead.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    0,
  ])
})

test('refuses, naming it, a still that another process writes again with as many bytes while it is read, instead of copying a mix of the two', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedWritesDuringRead.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedWritesDuringRead.push({
    file: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    content: 'the other',
  })

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The still was written again as it was read, its size the same, and the sample got neither picture
  expect([copy, plannedWritesDuringRead.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    0,
  ])
})

test('refuses, naming it, a still that another process writes again with as many bytes while it is read and gives its modification time back, by the change time no writer can give back', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedWritesDuringRead.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  // A whole second, which a writer can give back to the nanosecond
  utimesSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    new Date('2026-11-01T09:00:00.000Z'),
    new Date('2026-11-01T09:00:00.000Z'),
  )
  plannedWritesDuringRead.push({
    file: join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    content: 'the other',
    modifiedAt: new Date('2026-11-01T09:00:00.000Z'),
  })

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The still was written again as it was read, its size and modification time the same, and the sample got neither
  expect([copy, plannedWritesDuringRead.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    0,
  ])
})

test('refuses, naming it, a still whose read gives fewer bytes than its size though its size and times say it did not change, as a disk whose times lag behind its content gives it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedShortReads.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedShortReads.push(4)

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The read came back with the first 4 of the still's 9 bytes, and the sample got none of them
  expect([copy, plannedShortReads.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    0,
  ])
})

test("refuses, naming it, a still whose second reading gives other bytes though its size and times say it did not change, as a write within one tick of a disk's clock leaves them, instead of copying either reading", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedSecondReadings.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedSecondReadings.push('the other')

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The second reading gave 9 other bytes for the still's 9, its size and times unchanged, and the sample got neither
  expect([copy, plannedSecondReadings.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    0,
  ])
})

test('copies a still whose second reading comes back in two parts, as a read through a descriptor may, instead of taking its first part for a change', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedReadLimits.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedReadLimits.push(4)

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The second reading's first read gave 4 of the still's 9 bytes and the next the other 5: the sample got all 9
  expect([copy, plannedReadLimits.length]).toEqual(['the still', 0])
})

test('refuses, naming it, a still whose second reading gives a byte more than the first though its size and times say it did not change, instead of copying the first bytes alone', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sample-'))
  onTestFinished(() => {
    plannedExtraBytes.splice(0)
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.png'),
    'the still',
  )
  plannedExtraBytes.push('!')

  // Act
  const copy = (() => {
    try {
      return String(
        sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
      )
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  // The second reading found a tenth byte after the still's 9, its size and times unchanged, and the sample got none
  expect([copy, plannedExtraBytes.length]).toEqual([
    'variants/drawer/drawer--overlay.png changed while it was read: build the sample again once nothing else changes the project.',
    0,
  ])
})
