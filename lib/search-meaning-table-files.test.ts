import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, test } from 'vitest'

import {
  readTableFiles,
  writeTableFiles,
} from './search-meaning-table-files.ts'

test('reads back the pieces, the int8 rows and the scales that were written', () => {
  // Arrange
  const folder = pathToFileURL(
    `${mkdtempSync(join(tmpdir(), 'meaning-table-'))}/`,
  )
  const table = {
    dim: 2,
    pieces: [
      ['▁toast', -2.5],
      ['ド', -7.25],
    ] as const,
    scales: new Float32Array([0.5, 0.25]),
    table: new Int8Array([1, -2, 127, -127]),
  }

  // Act
  writeTableFiles(table, folder)
  const read = readTableFiles(folder)

  // Assert
  expect(read.dim).toBe(2)
  expect(read.pieces).toEqual([
    ['▁toast', -2.5],
    ['ド', -7.25],
  ])
  expect([...read.table]).toEqual([1, -2, 127, -127])
  expect([...read.scales]).toEqual([0.5, 0.25])
})
