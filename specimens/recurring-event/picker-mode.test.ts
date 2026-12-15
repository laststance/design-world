import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * The picker's saved line, which its style sheet writes with a counter: "1 task will be added every day from tomorrow."
 * and "2 tasks …" (#1032). A browser's accessibility tree does not hold the words a counter writes, so the test reads
 * the two counter styles and the line as the file writes them, and resolves them as CSS Counter Styles 3 does.
 */

/** The picker's markup and style, as the file writes them. */
const PICKER = readFileSync(
  new URL('picker-mode.html', import.meta.url),
  'utf8',
)

/** The body of each `@counter-style` rule of the picker, by its name. */
const COUNTER_STYLES = new Map(
  [...PICKER.matchAll(/@counter-style ([\w-]+) \{([^}]*)\}/gu)].map(
    ([, name = '', body = '']) => [name, body],
  ),
)

/**
 * Writes the word that a counter style of the picker gives a count: a `fixed` style names the counts from its first
 * value, one symbol each, and leaves every other count to its fallback; a `cyclic` style names every count with its one
 * symbol.
 *
 * @param style - The counter style's name.
 * @param count - The counter's value.
 * @returns The word, without its quotes.
 */
function counterWord(style: string, count: number): string {
  const body = COUNTER_STYLES.get(style) ?? ''
  const system = /system:\s*(\w+)\s*(\d*)/u.exec(body)
  const symbol = /symbols:\s*'([^']*)'/u.exec(body)?.[1] ?? ''
  const fallback = /fallback:\s*([\w-]+)/u.exec(body)?.[1] ?? ''
  // A fixed style with one symbol names its first value alone
  return system?.[1] === 'fixed' && count !== Number(system[2] || '1')
    ? counterWord(fallback, count)
    : symbol
}

// None ticked never shows the line; one and two tasks do
for (const [count, sentence] of [
  [1, '1 task will be added every day from tomorrow.'],
  [2, '2 tasks will be added every day from tomorrow.'],
] as const) {
  test(`the saved line says "${sentence}" when ${String(count)} ${count === 1 ? 'task is' : 'tasks are'} ticked (#1032)`, () => {
    // Arrange
    const line = /\.done \.n::after \{\s*content:([^;]*);/u.exec(PICKER)?.[1]

    // Act
    const written = `${String(count)} ${counterWord('sp-task-noun', count)} will be added every day from tomorrow.`

    // Assert
    expect(line?.replaceAll(/\s+/gu, ' ').trim()).toBe(
      "counter(n) ' ' counter(n, sp-task-noun) ' will be added every day from tomorrow.'",
    )
    expect(written).toBe(sentence)
  })
}
