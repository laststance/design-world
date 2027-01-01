import { readdirSync, readFileSync } from 'node:fs'

import { Window } from 'happy-dom'
import type { Element as ParsedElement } from 'happy-dom'
import { expect, test } from 'vitest'

import { mayHold } from '../tests/guards/code/text-words.ts'

/**
 * What a static specimen's text says when it sets code in a style that keeps the source's white space: a `white-space`
 * of `pre`, `pre-wrap`, `pre-line` or `break-spaces`, or a `<pre>` element. A file without either prints every run of
 * white space as one space, so it has nothing to check.
 */
const KEEPS_WHITE_SPACE = /white-space\s*:\s*(?:pre|break-spaces)|<pre[\s>]/u

/**
 * The longest run of spaces that a line of a printed `<pre>` may begin with. A sample indents its own markup by a few
 * levels (the sample of `accessibility-grouping` stands at 6); the indentation that a formatter gives a line of the
 * source starts at 8 inside `main > section`, where the five samples of the visual review of #128 (finding Y4) printed it.
 */
const LONGEST_SAMPLE_INDENT = 7

/** Reads markup as a browser does, and runs none of it. */
const PARSING_WINDOW = new Window()

/**
 * Lists what a static specimen prints of its source's own white space instead of the sample's: a `code` set in a line of
 * text that keeps white space and holds a line break (a formatter wrapped the source at the width of the file, and every
 * wrap prints as a line break with the indentation of the source), and a line of a `<pre>` that begins with the
 * indentation of the source. A sample of code that needs lines is a `<pre>` whose lines are written as they are read.
 *
 * Called by the tests below with every static specimen in the folder, and with a wrong sample of each kind.
 *
 * @param markup - The text of a static specimen (`.html`): markup with an optional `<style>`.
 * @returns One line for each fault, naming the first words of the sample; none for a file that prints what it means.
 *
 * @example
 * ```ts
 * printedSourceWhiteSpaceIn('<code class="m">a;\n        b;</code><style>.m { white-space: pre-wrap }</style>')
 * // => ['a code of a line of text prints the source\'s line breaks: "a; b;"']
 * ```
 */
function printedSourceWhiteSpaceIn(markup: string): string[] {
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  return Array.from(document.querySelectorAll('code, pre'))
    .filter(keepsWhiteSpace)
    .map(faultOfSample)
    .filter((fault) => fault !== null)
}

/**
 * Tells whether a `code` or a `pre` keeps the white space of its source when it is drawn.
 *
 * @param element - A `code` or a `pre` of a fragment.
 * @returns Whether its `white-space` is `pre`, `pre-wrap`, `pre-line` or `break-spaces`, or it is a `pre` that names none
 * (a browser's own sheet keeps it).
 */
function keepsWhiteSpace(element: ParsedElement): boolean {
  const whiteSpace = PARSING_WINDOW.getComputedStyle(element).whiteSpace
  return (
    whiteSpace.startsWith('pre') ||
    whiteSpace === 'break-spaces' ||
    (element.localName === 'pre' && whiteSpace === '')
  )
}

/**
 * Judges one sample that keeps white space: a `code` in a line of text holds no line break, and no line of a `pre`
 * begins with the indentation of the source.
 *
 * @param element - A `code` or a `pre` that keeps white space.
 * @returns The line of the fault, none for a sample that prints what it means (a `code` in a `pre` is judged with it).
 */
function faultOfSample(element: ParsedElement): string | null {
  const text = element.textContent ?? ''
  const words = text.replaceAll(/\s+/gu, ' ').trim().slice(0, 40)
  const deepest = Math.max(
    0,
    ...text
      .split('\n')
      .slice(1)
      .map((line) => line.length - line.trimStart().length),
  )
  // A line break inside a code that sits in a line of text is the source's, not the sample's
  if (
    element.localName === 'code' &&
    element.closest('pre') === null &&
    text.includes('\n')
  ) {
    return `a code of a line of text prints the source's line breaks: "${words}"`
  }
  // A line that begins with the indentation the source gave it, not the sample
  return element.localName === 'pre' && deepest > LONGEST_SAMPLE_INDENT
    ? `a line of a pre begins with ${String(deepest)} spaces, the source's indentation: "${words}"`
    : null
}

/**
 * Lists the static specimens' files, as paths from the project root.
 *
 * @returns The `.html` files under `specimens/`.
 */
function staticSpecimenFiles(): string[] {
  return readdirSync('specimens', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.html'))
    .toSorted()
    .map((file) => `specimens/${file}`)
}

test('prints no source indentation or source line break in any code sample of a static specimen, so that the code reads as the lines the sample means', () => {
  // Arrange
  const files = staticSpecimenFiles()

  // Act
  const faults = files.flatMap((file) => {
    const text = readFileSync(file, 'utf8')
    // Only a file that can keep white space is parsed: the parser is the cost
    return mayHold(text, KEEPS_WHITE_SPACE)
      ? printedSourceWhiteSpaceIn(text).map((fault) => `${file}: ${fault}`)
      : []
  })

  // Assert
  expect(files.length).toBeGreaterThan(300)
  expect(faults).toEqual([])
})

test('finds a code that a formatter wrapped and a pre whose lines carry the source indentation, and none in a pre whose lines are written as read', () => {
  // Arrange
  const wrappedCode =
    '<code class="m">display: -webkit-box;\n        -webkit-line-clamp: 3;</code><style>.m { white-space: pre-wrap; }</style>'
  const indentedPre =
    '<main><pre><code>a {\n        color: red;\n      }</code></pre></main>'
  const writtenPre =
    '<pre><code>&lt;figure&gt;\n  &lt;blockquote&gt;\n    &lt;p&gt;Words&lt;/p&gt;\n  &lt;/blockquote&gt;\n&lt;/figure&gt;</code></pre>'
  const collapsedCode =
    '<p><code>display: -webkit-box;\n        -webkit-line-clamp: 3;</code></p>'

  // Act
  const found = {
    wrappedCode: printedSourceWhiteSpaceIn(wrappedCode),
    indentedPre: printedSourceWhiteSpaceIn(indentedPre),
    writtenPre: printedSourceWhiteSpaceIn(writtenPre),
    collapsedCode: printedSourceWhiteSpaceIn(collapsedCode),
  }

  // Assert
  expect(found).toEqual({
    wrappedCode: [
      'a code of a line of text prints the source\'s line breaks: "display: -webkit-box; -webkit-line-clamp"',
    ],
    indentedPre: [
      'a line of a pre begins with 8 spaces, the source\'s indentation: "a { color: red; }"',
    ],
    writtenPre: [],
    collapsedCode: [],
  })
})
