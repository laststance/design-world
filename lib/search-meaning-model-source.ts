import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { join } from 'node:path'

/** What the table maker reads of a Model2Vec model folder (`model.safetensors` and `tokenizer.json`). */
interface ModelSource {
  /** Every piece of the model's vocabulary with its log probability, in the model's order. */
  readonly vocabulary: readonly (readonly [string, number])[]
  /** The number of numbers in each vector. */
  readonly dim: number
  /**
   * Reads the vector of one piece.
   *
   * @param index - The piece's place in {@link ModelSource.vocabulary}.
   * @returns The vector, as the model stores it.
   */
  readonly readRow: (index: number) => Float32Array
  /** Closes the file the vectors are read from. */
  readonly close: () => void
}

/** The width of a Float32 in bytes. */
const FLOAT32_BYTES = 4

/** The bytes at the start of a safetensors file that give the length of its JSON head. */
const HEAD_LENGTH_BYTES = 8

/** What a safetensors head says of the one tensor of a Model2Vec model. */
interface TensorHead {
  readonly dtype: string
  readonly shape: readonly [number, number]
  readonly data_offsets: readonly [number, number]
}

/**
 * Opens a Model2Vec model folder: the vocabulary of its Unigram tokenizer, and a reader of single rows of its table of
 * vectors, so that the maker never holds the whole table (500,353 pieces of 256 floats, 512 MB) in memory.
 *
 * The folder is the one `hf download minishlab/potion-multilingual-128M` writes, kept outside the repository
 * (`scripts/make-search-meaning.ts` says where). Only `pnpm meaning:make` calls it.
 *
 * @param folder - The model folder.
 * @returns The vocabulary and the row reader.
 * @throws When the folder holds no such files, or the vectors are no Float32 table of one tensor.
 *
 * @example
 * ```ts
 * const model = openModel('/cache/potion-multilingual-128M')
 * model.readRow(1234).length // => 256
 * model.close()
 * ```
 */
export function openModel(folder: string): ModelSource {
  const tokenizer: { model: { vocab: [string, number][] } } = JSON.parse(
    readFileSync(join(folder, 'tokenizer.json'), 'utf8'),
  )
  const file = openSync(join(folder, 'model.safetensors'), 'r')
  const lengthBytes = Buffer.alloc(HEAD_LENGTH_BYTES)
  readSync(file, lengthBytes, 0, HEAD_LENGTH_BYTES, 0)
  const headLength = Number(lengthBytes.readBigUInt64LE(0))
  const headBytes = Buffer.alloc(headLength)
  readSync(file, headBytes, 0, headLength, HEAD_LENGTH_BYTES)
  const heads: Record<string, TensorHead> = JSON.parse(headBytes.toString())
  const [name, ...others] = Object.keys(heads)
  const head = name === undefined ? undefined : heads[name]
  // A model of one table of Float32 vectors is the only kind the maker reads
  if (
    head === undefined ||
    others.length > 0 ||
    head.dtype !== 'F32' ||
    head.shape[0] !== tokenizer.model.vocab.length
  ) {
    closeSync(file)
    throw new Error(
      `${folder} holds no one Float32 table with a vector for each piece`,
    )
  }
  const [count, dim] = head.shape
  const dataStart = HEAD_LENGTH_BYTES + headLength + head.data_offsets[0]
  return {
    close: (): void => closeSync(file),
    dim,
    readRow: (index) => {
      // A row outside the table is a mistake of the caller
      if (index < 0 || index >= count) {
        throw new RangeError(`Piece ${index} is outside the table`)
      }
      const row = Buffer.alloc(dim * FLOAT32_BYTES)
      readSync(file, row, 0, row.length, dataStart + index * row.length)
      return new Float32Array(
        row.buffer.slice(row.byteOffset, row.byteOffset + row.length),
      )
    },
    vocabulary: tokenizer.model.vocab,
  }
}
