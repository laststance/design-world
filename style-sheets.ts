import { readFileSync } from 'node:fs'

import { projectFiles } from './git-files.ts'

/** A rule of a style sheet: its selector as written, on one line, what it stands under, and its declarations. */
interface StyleRule {
  readonly file: string
  readonly selector: string
  /** What stands before each block the rule is inside, outermost first: `@media (…)`, `@keyframes …`. */
  readonly conditions: readonly string[]
  readonly declarations: readonly StyleDeclaration[]
}

/** A block of a style sheet whose `}` has not been read yet. */
interface OpenBlock {
  /** What stands before the block's `{`, on one line: a selector, or an at-rule with its condition. */
  readonly prelude: string
  /** Where the block's own text starts, after its `{`. */
  readonly bodyStart: number
  /** Whether another block was found inside it: such a block holds rules, not declarations. */
  hasBlockInside: boolean
}

/** One declaration of a style rule: a property and its value, on one line. */
interface StyleDeclaration {
  readonly property: string
  readonly value: string
}

/** The site's own style sheets: the theme, and what the chrome, the features and the custom pages add to it. */
const OWN_STYLE_FILE =
  /^(?:theme\.css|(?:components|features|pages)\/.+\.(?:css|astro))$/u

/**
 * Gives the CSS a file of the project holds: a style sheet's own text, or the style blocks of an Astro component,
 * in both cases without its comments.
 *
 * @param file - The file's path from the project's root.
 * @returns The CSS, with no comment in it.
 */
function cssOf(file: string): string {
  const text = readFileSync(file, 'utf8')
  const css = file.endsWith('.astro')
    ? [...text.matchAll(/<style[^>]*>(?<css>[\s\S]*?)<\/style>/gu)]
        .map((block) => block.groups?.css ?? '')
        .join('\n')
    : text
  return css.replaceAll(/\/\*[\s\S]*?\*\//gu, '')
}

/**
 * Reads the declarations of a rule's block.
 *
 * @param block - The text between a rule's braces, without comments.
 * @returns Each declaration, its value on one line.
 */
function declarationsIn(block: string): StyleDeclaration[] {
  return [...block.matchAll(/(?<property>[\w-]+)\s*:\s*(?<value>[^;]+)/gu)].map(
    (declaration) => ({
      property: declaration.groups?.property ?? '',
      value: (declaration.groups?.value ?? '').replaceAll(/\s+/gu, ' ').trim(),
    }),
  )
}

/**
 * Reads the rules of one style sheet, each with the at-rules it stands inside. A block that holds no other block
 * is a rule; a block that holds blocks (`@media`, `@keyframes`) is what its rules stand under, and declarations of
 * its own, which the site's style sheets do not write there, would not be read.
 *
 * @param css - The style sheet's text, without comments.
 * @param file - The file it is from, which each rule is given.
 * @returns The rules, in the order their blocks close.
 */
function rulesIn(css: string, file: string): StyleRule[] {
  const rules: StyleRule[] = []
  const openBlocks: OpenBlock[] = []
  let preludeStart = 0
  // Each brace opens a block or closes the innermost open one
  for (const brace of css.matchAll(/[{}]/gu)) {
    const closedBlock = brace[0] === '}' ? openBlocks.pop() : undefined
    // An opening brace: what stands before it is the block's prelude, and the block around it now holds a block
    if (brace[0] === '{') {
      const blockAround = openBlocks.at(-1)
      // The outermost block has none around it
      if (blockAround !== undefined) {
        blockAround.hasBlockInside = true
      }
      openBlocks.push({
        prelude: css
          .slice(preludeStart, brace.index)
          .replaceAll(/\s+/gu, ' ')
          .trim(),
        bodyStart: brace.index + 1,
        hasBlockInside: false,
      })
    }
    // A closed block with no block inside is a rule: its prelude is a selector, its text the declarations
    if (closedBlock !== undefined && !closedBlock.hasBlockInside) {
      rules.push({
        file,
        selector: closedBlock.prelude,
        conditions: openBlocks.map((block) => block.prelude),
        declarations: declarationsIn(
          css.slice(closedBlock.bodyStart, brace.index),
        ),
      })
    }
    preludeStart = brace.index + 1
  }
  return rules
}

/**
 * Reads the rules of the site's own style sheets: theme.css, the style sheets of the features, and the style blocks
 * of the Astro components of the chrome, the features and the custom pages. The specimens are left out: each runs in
 * a document of its own, on Tailwind's classes and without the theme.
 *
 * The root guard tests call it to hold the style sheets to the theme's tokens and their motion to the reader's
 * preference. A rule is a selector and the block of declarations after it; a rule inside `@media` is listed like any
 * other, with the at-rule as what it stands under.
 *
 * @returns Every rule, in the order of the files and of each file's text.
 *
 * @example
 * ```ts
 * ownStyleRules().find((rule) => rule.selector === '.pill:hover')
 * // => { file: 'theme.css', selector: '.pill:hover', conditions: [],
 * //      declarations: [{ property: 'background-color', value: 'var(--line-2)' }] }
 * ```
 */
export function ownStyleRules(): StyleRule[] {
  return projectFiles()
    .filter((file) => OWN_STYLE_FILE.test(file))
    .flatMap((file) => rulesIn(cssOf(file), file))
}
