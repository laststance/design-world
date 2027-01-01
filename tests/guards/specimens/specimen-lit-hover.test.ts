import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'

/**
 * The states in which a control stays lit, as Tailwind variants: a pressed toggle, a chosen choice, a selected row, the
 * trigger of an open popup, the current page. A lit control already stands on a lit ground, so a hover written as the
 * same ground shows nothing (`DESIGN.md`, "Specimens: feedback, motion and states", "A control that stays lit shows a
 * hover of its own"; the review of round 3, `pr272-mi-101`: the shared choice switch wrote
 * `data-checked:hover:bg-neutral-100` under `data-checked:bg-neutral-100`, and 24 pages showed a chosen pill that did
 * not answer the pointer).
 */
const LIT_VARIANT =
  /^(?:data-checked|aria-checked|aria-pressed|aria-selected|data-pressed|data-selected|data-on|data-popup-open|data-open|aria-expanded|aria-\[current=page\]|aria-current|data-active|data-current)$/u

/** A specimen's own code: a React file or a class list, never a test. */
const SPECIMEN_CODE = /^specimens\/.+\.tsx?$/u

/** A test beside a specimen's code: it is no part of the specimen. */
const TEST_FILE = /\.test\.tsx?$/u

/** The strings of a source file: a quoted string, a double-quoted one or a template (its parts apart). */
const STRING_LITERAL = /'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/gu

/**
 * Splits a Tailwind class into its variants and its utility, at the colons that stand outside square brackets.
 *
 * @param token - One class, such as `data-checked:hover:bg-white` or `[&_svg]:fill-white`.
 * @returns The variants in order, then the utility last.
 *
 * @example
 * ```ts
 * variantsOf('data-checked:hover:bg-white') // => ['data-checked', 'hover', 'bg-white']
 * ```
 */
function variantsOf(token: string): string[] {
  const parts: string[] = []
  let current = ''
  let depth = 0
  // Each character: a colon inside brackets belongs to the bracket's text
  for (const character of token) {
    // A bracket opens a part whose colons are its own
    if (character === '[') {
      depth += 1
    }
    // A closing bracket ends that part
    if (character === ']') {
      depth -= 1
    }
    // A colon outside every bracket ends a variant
    if (character === ':' && depth === 0) {
      parts.push(current)
      current = ''
    } else {
      current += character
    }
  }
  parts.push(current)
  return parts
}

/**
 * Names the lit variants of a class list whose hover is the lit look again: every `V:hover:utility` the list writes
 * is also written as `V:utility`, and nothing else in the hover differs, so the pointer changes nothing.
 *
 * @param classes - One class list, the classes apart by white space.
 * @returns The lit variants whose hover equals their rest, one name each.
 *
 * @example
 * ```ts
 * litHoversEqualToRest('data-checked:bg-white data-checked:hover:bg-white') // => ['data-checked']
 * litHoversEqualToRest('data-checked:bg-white data-checked:hover:bg-neutral-50') // => []
 * ```
 */
function litHoversEqualToRest(classes: string): string[] {
  const written = new Set(classes.split(/\s+/u).filter((token) => token !== ''))
  const hoverByVariant = new Map<string, string[]>()
  // Each class that writes a lit variant's hover
  for (const token of written) {
    const [first, second, ...rest] = variantsOf(token)
    // `V:hover:utility` has exactly the lit variant, hover and the utility
    if (
      first !== undefined &&
      second === 'hover' &&
      rest.length === 1 &&
      LIT_VARIANT.test(first)
    ) {
      hoverByVariant.set(first, [
        ...(hoverByVariant.get(first) ?? []),
        `${first}:${rest[0] ?? ''}`,
      ])
    }
  }
  return [...hoverByVariant]
    .filter(([, atRest]) => atRest.every((rest) => written.has(rest)))
    .map(([variant]) => variant)
}

/**
 * Lists the class lists of a source whose lit variant hovers as it rests.
 *
 * @param source - The text of a file.
 * @param file - The file's path, which each finding names.
 * @returns One line for each lit variant of a class list that writes a hover equal to its rest.
 *
 * @example
 * ```ts
 * litHoverFindings("const A = 'data-checked:bg-white data-checked:hover:bg-white'", 'a.ts')
 * // => ['a.ts: data-checked']
 * ```
 */
function litHoverFindings(source: string, file: string): string[] {
  // A file with no hover on a lit variant has nothing to read
  if (!source.includes(':hover:')) {
    return []
  }
  return [...source.matchAll(STRING_LITERAL)].flatMap((match) =>
    litHoversEqualToRest(
      (match[1] ?? match[2] ?? match[3] ?? '').replaceAll(/\$\{[^}]*\}/gu, ' '),
    ).map((variant) => `${file}: ${variant}`),
  )
}

test('no specimen writes the hover of a lit control as its lit look again, so that a chosen, pressed, selected or open control answers the pointer', () => {
  // Arrange
  const files = projectFiles().filter(
    (file) => SPECIMEN_CODE.test(file) && !TEST_FILE.test(file),
  )

  // Act
  const found = files.flatMap((file) =>
    litHoverFindings(readFileSync(file, 'utf8'), file),
  )

  // Assert
  // A scan that read no file would pass on nothing
  expect(files.length).toBeGreaterThan(500)
  expect(found).toEqual([])
})

test('the scan of lit hovers names a chosen pill whose hover is its lit colour again and passes one whose hover is a shade lighter, a disabled one and a hover on an unlit control', () => {
  // Arrange
  const source = `
    export const WRONG = 'min-h-11 hover:bg-white/10 data-checked:bg-neutral-100 data-checked:hover:bg-neutral-100'
    export const RIGHT = 'min-h-11 hover:bg-white/10 data-checked:bg-neutral-100 data-checked:hover:bg-white'
    export const TRIGGER = \`rounded-full data-popup-open:bg-white/20 data-popup-open:hover:bg-white/20 \${'x'}\`
    export const DISABLED = 'aria-disabled:bg-transparent aria-disabled:hover:bg-transparent'
    export const UNLIT = 'hover:bg-white/10 active:bg-white/20'
    export const ARBITRARY = 'aria-pressed:border-[#7cb7ff] aria-pressed:hover:border-[#7cb7ff] aria-pressed:hover:bg-[#1c3350]'
  `

  // Act
  const found = litHoverFindings(source, 'specimens/wrong/class-names.ts')

  // Assert
  expect(found).toEqual([
    'specimens/wrong/class-names.ts: data-checked',
    'specimens/wrong/class-names.ts: data-popup-open',
  ])
})
