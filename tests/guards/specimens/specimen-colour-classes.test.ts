import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'

/**
 * Two colour utilities of the same CSS property (`bg-`, `border-`, `text-`) outside a variant on one element fight in
 * CSS source order rather than class-list order, so the second colour can silently lose (issue #395: `border-white/20`
 * beat `border-rose-400/60` on destructive Delete buttons in `bulk-action-bar` and `combobox`).
 */

/** A specimen's own code: a React file or a class list, never a test. */
const SPECIMEN_CODE = /^specimens\/.+\.tsx?$/u

/** A test beside a specimen's code: it is no part of the specimen. */
const TEST_FILE = /\.test\.tsx?$/u

/** The strings of a source file: a quoted string, a double-quoted one or a template. */
const STRING_LITERAL = /'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/gu

/** A top-level constant assigned a quoted or template string, used to resolve composed class lists. */
const CONST_STRING =
  /(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*(?:'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`)/gu

/** A relative named import, used to resolve class constants imported from sibling class-names files. */
const NAMED_IMPORT = /import\s*\{([^}]+)\}\s*from\s*'(\.[^']+)'/gu

/** The colour part of a Tailwind `bg-`, `border-` or `text-` utility (named palette, keyword or arbitrary colour). */
const COLOUR_VALUE =
  /^(?:inherit|current|transparent|black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d+)?(?:\/\d+)?$|^\[(?:#|rgb|hsl|oklch|oklab|color-mix|var\()/u

/** The three colour utility prefixes whose unvaried values collide when two appear on one element. */
const COLOUR_PREFIXES = ['bg-', 'border-', 'text-'] as const

/**
 * Returns the colour property prefix (`bg-`, `border-` or `text-`) of an unvaried Tailwind colour utility, or `null`
 * for variants (`hover:`, `data-*:`, `aria-*:`) and non-colour utilities (`text-sm`, `border-2`, `border-dashed`).
 *
 * @param token - One class token.
 * @returns The property prefix, or `null`.
 */
function colourPropertyOf(token: string): string | null {
  // Variant-prefixed utilities apply in distinct states and do not collide with the resting colour
  if (token.includes(':')) {
    return null
  }
  // Check each colour property prefix
  for (const prefix of COLOUR_PREFIXES) {
    // Only utilities whose suffix is a colour value count
    if (
      token.startsWith(prefix) &&
      COLOUR_VALUE.test(token.slice(prefix.length))
    ) {
      return prefix
    }
  }
  return null
}

/**
 * Finds colour properties that appear with two different unvaried colour utilities in one class list.
 *
 * @param classes - Space-separated class tokens.
 * @returns One description per conflicting property, e.g. `border- (border-white/20 vs border-rose-400/60)`.
 */
function colourConflictsIn(classes: string): string[] {
  const firstByProp = new Map<string, string>()
  const conflicts: string[] = []
  // Check each token in order
  for (const token of classes.split(/\s+/u)) {
    const prop = colourPropertyOf(token)
    // Skip non-colour tokens and variant tokens
    if (prop === null) {
      continue
    }
    const previous = firstByProp.get(prop)
    // A second distinct colour for the same property is a CSS-order conflict
    if (previous !== undefined && previous !== token) {
      conflicts.push(`${prop} (${previous} vs ${token})`)
    } else {
      firstByProp.set(prop, token)
    }
  }
  return conflicts
}

/**
 * Expands `${UPPER_CASE}` constant references in a template string against an environment map, repeating until
 * chained constants settle (up to a small fixed cap to avoid cycles).
 *
 * @param raw - The raw string or template body.
 * @param env - Known constant values.
 * @returns The expanded string with unresolved expressions blanked.
 */
function expandTemplate(raw: string, env: ReadonlyMap<string, string>): string {
  let current = raw
  // Repeat substitution so chained template constants (A -> B -> C) resolve fully
  for (let pass = 0; pass < 6; pass += 1) {
    const next = current.replaceAll(
      /\$\{([A-Z][A-Z0-9_]*)\}/gu,
      (match, name: string) => env.get(name) ?? match,
    )
    // Stop once a pass makes no further substitutions
    if (next === current) {
      break
    }
    current = next
  }
  return current.replaceAll(/\$\{[^}]*\}/gu, ' ')
}

/**
 * Collects top-level `UPPER_CASE` string and template constants from a source file and expands chained references.
 *
 * @param source - The file's text.
 * @returns A map from constant name to its expanded string value.
 */
function stringConstantsOf(source: string): Map<string, string> {
  const map = new Map<string, string>()
  // Record every single-quoted, double-quoted, or template string constant
  for (const match of source.matchAll(CONST_STRING)) {
    const name = match[1]
    const value = match[2] ?? match[3] ?? match[4]
    // Guard regex capture groups before inserting
    if (name !== undefined && value !== undefined) {
      map.set(name, value)
    }
  }
  // Expand chained template constants in place so importers see resolved class tokens
  for (const [name, value] of map) {
    // Only template values containing `${` need expansion
    if (value.includes('${')) {
      map.set(name, expandTemplate(value, map))
    }
  }
  return map
}

/**
 * Builds the constant lookup environment for a file: its own string constants plus any imported from relative files.
 *
 * @param source - The file's text.
 * @param filePath - The file's path.
 * @param constantsByPath - Map of resolved file paths to their string constants.
 * @returns The combined constant lookup map.
 */
function constantEnvFor(
  source: string,
  filePath: string,
  constantsByPath: ReadonlyMap<string, ReadonlyMap<string, string>>,
): Map<string, string> {
  const abs = resolve(filePath)
  const env = new Map(constantsByPath.get(abs) ?? stringConstantsOf(source))
  // Add named imports whose source file has recorded constants
  for (const match of source.matchAll(NAMED_IMPORT)) {
    const specifiers = match[1] ?? ''
    const relPath = match[2] ?? ''
    const targetMap = constantsByPath.get(resolve(dirname(abs), relPath))
    // Skip imports outside the scanned specimen files
    if (targetMap === undefined) {
      continue
    }
    // Map each imported constant (honouring `as` aliases)
    for (const part of specifiers.split(',')) {
      const [orig = '', alias] = part.trim().split(/\s+as\s+/u)
      const val = targetMap.get(orig)
      // Only bind constants whose string values are known
      if (val !== undefined) {
        env.set(alias ?? orig, val)
      }
    }
  }
  return env
}

/**
 * Lists every class string in a source file (including template strings expanded with known constants) that holds two
 * unvaried colour utilities of the same property.
 *
 * @param source - The text of a file.
 * @param file - The file's path, which each finding names.
 * @param constantsByPath - Optional map of resolved file paths to their string constants for cross-file resolution.
 * @returns One line per conflict found.
 */
function colourConflictFindings(
  source: string,
  file: string,
  constantsByPath: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(),
): string[] {
  const env = constantEnvFor(source, file, constantsByPath)
  return [...source.matchAll(STRING_LITERAL)].flatMap((match) => {
    const raw = match[1] ?? match[2] ?? match[3] ?? ''
    const expanded = expandTemplate(raw, env)
    return colourConflictsIn(expanded).map((conflict) => `${file}: ${conflict}`)
  })
}

test('no specimen class string holds two unvaried colour utilities of the same property, so CSS order never hides a destructive or override colour', () => {
  // Arrange
  const files = projectFiles().filter(
    (file) => SPECIMEN_CODE.test(file) && !TEST_FILE.test(file),
  )
  const sources = new Map(
    files.map((file) => [file, readFileSync(file, 'utf8')]),
  )
  const constantsByPath = new Map(
    [...sources].map(([file, source]) => [
      resolve(file),
      stringConstantsOf(source),
    ]),
  )

  // Act
  const found = files.flatMap((file) =>
    colourConflictFindings(sources.get(file) ?? '', file, constantsByPath),
  )

  // Assert
  // A scan that read no file would pass on nothing
  expect(files.length).toBeGreaterThan(500)
  expect(found).toEqual([])
})

test('the colour-class scan catches two unvaried colour utilities of one property in a literal or composed template and ignores variants and non-colour utilities', () => {
  // Arrange
  const source = `
    const BASE = 'rounded-md border bg-white/5 text-sm text-neutral-50 hover:bg-white/15'
    const DERIVED = \`\${BASE} border-white/20\`
    const CONFLICT_LITERAL = 'border border-white/20 border-rose-400/60 bg-neutral-950 bg-amber-300'
    const CONFLICT_CHAINED = \`\${DERIVED} border-rose-400/60\`
    const CLEAN = 'rounded-md border border-rose-400/60 bg-white/5 text-sm text-neutral-50 data-selected:bg-amber-300 aria-disabled:border-white/20'
  `

  // Act
  const found = colourConflictFindings(source, 'specimens/sample/Button.tsx')

  // Assert
  expect(found).toEqual([
    'specimens/sample/Button.tsx: border- (border-white/20 vs border-rose-400/60)',
    'specimens/sample/Button.tsx: bg- (bg-neutral-950 vs bg-amber-300)',
    'specimens/sample/Button.tsx: border- (border-white/20 vs border-rose-400/60)',
  ])
})
