import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { ensureModelFiles, openModel } from './search-meaning-model-source.ts'

/** The SHA-256 of the five letters "alpha". */
const ALPHA_HASH =
  '8ed3f6ad685b959ead7022518e1af76cd816f8e8ec7ccdda1ed4018e8f2223f8'

/**
 * Makes an empty folder for one test and removes it when the test ends, passed or failed, so that a run leaves nothing
 * in the machine's temporary folder. Every test of this file calls it, some through {@link modelFolderOf}.
 *
 * @param prefix - The start of the folder's name: what the test keeps in it.
 * @returns The folder.
 */
function folderOfTheTest(prefix: string): string {
  const folder = mkdtempSync(join(tmpdir(), prefix))
  onTestFinished(() => {
    rmSync(folder, { force: true, recursive: true })
  })
  return folder
}

/**
 * Writes a model folder of two files, as `hf download` leaves one: a Unigram tokenizer with three pieces, and a
 * safetensors file with one table of Float32 vectors.
 *
 * @param dtype - The type the head names for the table.
 * @param rows - The table's rows, one vector for each piece.
 * @returns The folder.
 */
function modelFolderOf(dtype: string, rows: number[][]): string {
  const folder = folderOfTheTest('meaning-model-')
  writeFileSync(
    join(folder, 'tokenizer.json'),
    JSON.stringify({
      model: {
        vocab: [
          ['▁a', -1.5],
          ['▁b', -2.5],
          ['▁c', -3.5],
        ],
      },
    }),
  )
  const dim = rows[0]?.length ?? 0
  const head = Buffer.from(
    JSON.stringify({
      embeddings: {
        data_offsets: [0, rows.length * dim * 4],
        dtype,
        shape: [rows.length, dim],
      },
    }),
  )
  const length = Buffer.alloc(8)
  length.writeBigUInt64LE(BigInt(head.length))
  writeFileSync(
    join(folder, 'model.safetensors'),
    Buffer.concat([
      length,
      head,
      Buffer.from(new Float32Array(rows.flat()).buffer),
    ]),
  )
  return folder
}

test('reads one row of the table and the vocabulary of a model folder, without loading the whole table', () => {
  // Arrange
  const folder = modelFolderOf('F32', [
    [1, 2],
    [3, 4],
    [5, 6],
  ])

  // Act
  const model = openModel(folder)
  const row = model.readRow(1)
  model.close()

  // Assert
  expect(model.dim).toBe(2)
  expect([...row]).toEqual([3, 4])
  expect(model.vocabulary).toEqual([
    ['▁a', -1.5],
    ['▁b', -2.5],
    ['▁c', -3.5],
  ])
})

test('refuses a model whose table is no Float32 table, since the maker reads no other kind', () => {
  // Arrange
  const folder = modelFolderOf('F16', [
    [1, 2],
    [3, 4],
    [5, 6],
  ])

  // Act
  const open = (): unknown => openModel(folder)

  // Assert
  expect(open).toThrow(
    'holds no one Float32 table with a vector for each piece',
  )
})

test('refuses a model whose table has no vector for some piece of the vocabulary', () => {
  // Arrange
  const folder = modelFolderOf('F32', [
    [1, 2],
    [3, 4],
  ])

  // Act
  const open = (): unknown => openModel(folder)

  // Assert
  expect(open).toThrow(
    'holds no one Float32 table with a vector for each piece',
  )
})

test('reads a model whose table holds spare rows past its vocabulary, as the Japanese model does (32,768 rows for 32,702 pieces)', () => {
  // Arrange
  const folder = modelFolderOf('F32', [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
  ])

  // Act
  const model = openModel(folder)
  const row = model.readRow(2)
  model.close()

  // Assert
  expect(model.vocabulary).toHaveLength(3)
  expect([...row]).toEqual([5, 6])
})

test('refuses to read a row outside the table', () => {
  // Arrange
  const model = openModel(
    modelFolderOf('F32', [
      [1, 2],
      [3, 4],
      [5, 6],
    ]),
  )

  // Act
  const readPast = (): unknown => model.readRow(3)
  const readBefore = (): unknown => model.readRow(-1)

  // Assert
  expect(readPast).toThrow('Piece 3 is outside the table')
  expect(readBefore).toThrow('Piece -1 is outside the table')
  model.close()
})

test('fetches a file that is missing, keeps it, and does not fetch it again on the next run', async () => {
  // Arrange
  const folder = join(folderOfTheTest('meaning-cache-'), 'model')
  const asked: string[] = []
  const fetchFile = async (address: string): Promise<Response> => {
    asked.push(address)
    return new Response('alpha')
  }
  const model = {
    address: 'https://models.example/potion',
    files: { 'tokenizer.json': ALPHA_HASH },
  }

  // Act
  await ensureModelFiles(folder, model, fetchFile)
  await ensureModelFiles(folder, model, fetchFile)

  // Assert
  expect(asked).toEqual(['https://models.example/potion/tokenizer.json'])
  expect(readFileSync(join(folder, 'tokenizer.json'), 'utf8')).toBe('alpha')
})

test('refuses a file whose hash is not the one the maker was written for, so that another model never makes another table', async () => {
  // Arrange
  const folder = folderOfTheTest('meaning-cache-')
  const model = {
    address: 'https://models.example/potion',
    files: { 'tokenizer.json': ALPHA_HASH },
  }

  // Act
  const ensure = ensureModelFiles(
    folder,
    model,
    async () => new Response('beta'),
  )

  // Assert
  await expect(ensure).rejects.toThrow(
    `${join(folder, 'tokenizer.json')} has the hash f44e64e75f3948e9f73f8dfa94721c4ce8cbb4f265c4790c702b2d41cfbf2753, not ${ALPHA_HASH}`,
  )
})

test('refuses a download that failed and leaves no half file behind', async () => {
  // Arrange
  const folder = folderOfTheTest('meaning-cache-')
  const model = {
    address: 'https://models.example/potion',
    files: { 'tokenizer.json': ALPHA_HASH },
  }

  // Act
  const ensure = ensureModelFiles(
    folder,
    model,
    async () => new Response('missing', { status: 404 }),
  )

  // Assert
  await expect(ensure).rejects.toThrow(
    'tokenizer.json: 404 from https://models.example/potion',
  )
  expect(existsSync(join(folder, 'tokenizer.json'))).toBe(false)
})
