import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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

/** The swaps to make, each once, right after the code under test first looks at the file. */
const plannedSwaps = vi.hoisted((): Swap[] => [])

// Every look at a file through node:fs (a check, an open, a read) is followed at once by the swap planned for that
// file, as another process could make it in the moment between two calls
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof NodeFs>()
  const thenSwap =
    <Arguments extends unknown[], Result>(
      look: (...args: Arguments) => Result,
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
      return result
    }
  return {
    ...fs,
    accessSync: thenSwap(fs.accessSync),
    existsSync: thenSwap(fs.existsSync),
    lstatSync: thenSwap(fs.lstatSync),
    openSync: thenSwap(fs.openSync),
    readFileSync: thenSwap(fs.readFileSync),
    statSync: thenSwap(fs.statSync),
  }
})

test("reads the file it opened, not a link another process puts in that file's place right after the first look at it", () => {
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
  const still = sampleFileOf(projectRoot, 'variants/drawer/drawer--overlay.png')

  // Assert
  // The swap was made, and what the sample got is the still itself
  expect([String(still), plannedSwaps.length]).toEqual(['the still', 0])
})
