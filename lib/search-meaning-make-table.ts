import {
  createUnigram,
  quantiseVectors,
  tokenizeMeaning,
} from './search-meaning.ts'

/** The table of the meaning layer as the maker writes it and the build step reads it. */
export interface MeaningTable {
  /** The number of numbers in each vector. */
  readonly dim: number
  /** The pieces of the cut, in the model's order, each with its log probability rounded to four places. */
  readonly pieces: readonly (readonly [string, number])[]
  /** One int8 row of {@link MeaningTable.dim} numbers for each piece. */
  readonly table: Int8Array
  /** The scale of each row. */
  readonly scales: Float32Array
}

/** What {@link cutTable} reads of a model. */
export interface CutSource {
  readonly vocabulary: readonly (readonly [string, number])[]
  readonly dim: number
  readonly readRow: (index: number) => Float32Array
}

/** A single character that every cut keeps whole, so that a word the table does not know can still be spelled. */
const SPELLED_CHARACTER = /^[A-Za-z0-9!-/:-@[-`{-~ぁ-ゖァ-ヺー]$/u

/** The mark that stands for a space at the start of a piece. */
const SPACE_MARK = '▁'

/** How many places of a log probability the cut keeps: a tie of the cut's own would be broken by noise below them. */
const SCORE_PLACES = 4

/**
 * Lists the pieces of a model's vocabulary that a list of texts is cut into, and the pieces that spell a word out
 * letter by letter (each ASCII letter, digit and mark, and each kana, alone and after the space mark).
 *
 * The texts are cut by the model's own Unigram pass over the whole vocabulary, so a cut that uses only these pieces
 * gives the pieces the model gives these texts.
 *
 * @param vocabulary - The model's pieces with their log probabilities.
 * @param texts - Every text the table has to be able to cut.
 * @returns The places of the kept pieces in the vocabulary, in ascending order.
 *
 * @example
 * ```ts
 * piecesUsedBy([['▁a', -3], ['▁b', -4], ['x', -9]], ['a']) // => [0]
 * ```
 */
export function piecesUsedBy(
  vocabulary: readonly (readonly [string, number])[],
  texts: readonly string[],
): number[] {
  const unigram = createUnigram(
    vocabulary.map(([piece]) => piece),
    vocabulary.map(([, score]) => score),
  )
  const used = new Set<number>()
  // Each text is cut as a query would be, and every piece of the cut is kept
  for (const text of texts) {
    // Every piece of the cut is kept
    for (const index of tokenizeMeaning(unigram, text)) {
      used.add(index)
    }
  }
  // The pieces that spell a word out, whether or not a text used them
  for (const [index, [piece]] of vocabulary.entries()) {
    // A piece that is one letter, digit, mark or kana is kept
    if (SPELLED_CHARACTER.test(piece.replace(SPACE_MARK, ''))) {
      used.add(index)
    }
  }
  return [...used].toSorted((first, second) => first - second)
}

/**
 * Cuts a model to the pieces of a list of texts and takes its vectors to int8 with one scale for each row.
 *
 * `pnpm meaning:make` calls it with the model folder and the catalog's texts; the result is written byte for byte
 * the same on every run, since the pieces keep the model's order and nothing in it is random.
 *
 * @param source - The model's vocabulary and its row reader.
 * @param texts - Every text the table has to be able to cut.
 * @returns The cut table.
 *
 * @example
 * ```ts
 * const { pieces, table } = cutTable(openModel(folder), catalogTexts(catalog))
 * pieces.length * 256 === table.length // => true
 * ```
 */
export function cutTable(
  source: CutSource,
  texts: readonly string[],
): MeaningTable {
  const kept = piecesUsedBy(source.vocabulary, texts)
  const rows = kept.map((index) => source.readRow(index))
  const { rows: table, scales } = quantiseVectors(rows)
  const factor = 10 ** SCORE_PLACES
  return {
    dim: source.dim,
    pieces: kept.map((index) => {
      const [piece, score] = source.vocabulary[index] ?? ['', 0]
      return [piece, Math.round(score * factor) / factor] as const
    }),
    scales,
    table,
  }
}
