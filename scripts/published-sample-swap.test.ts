import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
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

/** The swaps to make, each once, right after the code under test first looks at the file. */
const plannedSwaps = vi.hoisted((): Swap[] => [])

/** The swaps to make, each once, around the open of the file. */
const plannedSwapsDuringOpen = vi.hoisted((): SwapDuringOpen[] => [])

/** The turns to make, each once and in their order, right after the look each names. */
const plannedTurns = vi.hoisted((): Turn[] => [])

// Every look at a file through node:fs (a check, an open, a read) is followed at once by the swap planned for that
// file, as another process could make it in the moment between two calls; an open can also go through a folder that
// another process has swapped for a link just before it and puts back just after it; and a look at a path can be
// followed at once by the next turn of a place on the way, a folder or the file, into a link or back into itself
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof NodeFs>()
  const turnAfter = (look: Turn['look'], path: unknown): void => {
    const [turn] = plannedTurns
    // Only the next turn of the plan, and only after the look it names
    if (turn?.look !== look || turn.path !== path) {
      return
    }
    plannedTurns.shift()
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
  return {
    ...fs,
    accessSync: thenSwap(fs.accessSync),
    existsSync: thenSwap(fs.existsSync),
    lstatSync: thenSwap(fs.lstatSync, 'lstatSync'),
    openSync: thenSwap(openThroughSwappedFolder),
    readFileSync: thenSwap(fs.readFileSync),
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

test('reads the file it opened, not a link that another process puts in its place right after the look at its place and takes away again before the next look', () => {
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
  const copy = String(
    sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png'),
  )

  // Assert
  // The link stood in the file's place while it was read, and the sample got the file itself
  expect([copy, plannedTurns.length]).toEqual(['the still', 0])
})
