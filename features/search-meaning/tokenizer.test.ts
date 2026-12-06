import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readTableFiles } from '../../lib/search-meaning-table-files.ts'
import {
  createUnigram,
  prepareMeaningText,
  tokenizeMeaning,
} from '../../lib/search-meaning.ts'

/** A sentence of the catalog with the pieces that the model's own tokenizer (Hugging Face `tokenizers`) cuts it into. */
interface FixtureSentence {
  readonly text: string
  readonly pieces: readonly string[]
}

/**
 * The committed table's tokenizer over its pieces, which the build step and the search dialog run.
 *
 * @returns The sentences of the fixture cut by the table's tokenizer, with the pieces the model gave them.
 */
function sentencesCutByTheTable(): {
  readonly text: string
  readonly expected: readonly string[]
  readonly cut: readonly (string | undefined)[]
}[] {
  const table = readTableFiles()
  const unigram = createUnigram(
    table.pieces.map(([piece]) => piece),
    table.pieces.map(([, score]) => score),
  )
  const fixture: FixtureSentence[] = JSON.parse(
    readFileSync(new URL('./tokenizer-fixture.json', import.meta.url), 'utf8'),
  )
  return fixture.map(({ text, pieces }) => ({
    cut: tokenizeMeaning(unigram, text).map((index) => unigram.pieces[index]),
    expected: pieces,
    text,
  }))
}

test('cuts 142 sentences of the catalog, in English and Japanese, into the very pieces the model gives them', () => {
  // Arrange
  const sentences = sentencesCutByTheTable()

  // Act
  const differing = sentences.filter(
    ({ cut, expected }) => cut.join('|') !== expected.join('|'),
  )

  // Assert
  expect(sentences).toHaveLength(142)
  expect(differing.map(({ text }) => text)).toEqual([])
})

test('cuts "Tooltip" into two pieces and "tooltip" into one, as the model does, since the model keeps the case', () => {
  // Arrange
  const sentences = sentencesCutByTheTable()

  // Act
  const capital = sentences.find(({ text }) => text === 'Tooltip')
  const small = sentences.find(({ text }) => text === 'tooltip')

  // Assert
  expect(capital?.cut).toEqual(['▁Tool', 'tip'])
  expect(small?.cut).toEqual(['▁tooltip'])
})

test('sets each mark of ASCII apart and joins the words with the space mark, as the model prepares a text', () => {
  // Arrange
  const text = 'Drag-and-drop  list (3 items)'

  // Act
  const prepared = prepareMeaningText(text)

  // Assert
  expect(prepared).toBe('▁Drag▁-▁and▁-▁drop▁list▁(▁3▁items▁)')
})

test('folds a full-width letter and a half-width katakana to the plain form before it cuts, as the model does', () => {
  // Arrange
  const text = 'ＡＢ ｶﾀｶﾅ'

  // Act
  const prepared = prepareMeaningText(text)

  // Assert
  expect(prepared).toBe('▁AB▁カタカナ')
})

test('takes the cut of the highest total score, not the longest first piece', () => {
  // Arrange
  const unigram = createUnigram(
    ['▁ab', '▁a', 'b', 'bc', 'c'],
    [-5, -1, -1, -1.5, -1],
  )

  // Act
  const cut = tokenizeMeaning(unigram, 'abc').map(
    (index) => unigram.pieces[index],
  )

  // Assert
  expect(cut).toEqual(['▁a', 'bc'])
})

test('skips a character that no piece holds and cuts the rest', () => {
  // Arrange
  const unigram = createUnigram(['▁a', 'b'], [-1, -1])

  // Act
  const cut = tokenizeMeaning(unigram, 'a★b').map(
    (index) => unigram.pieces[index],
  )

  // Assert
  expect(cut).toEqual(['▁a', 'b'])
})
