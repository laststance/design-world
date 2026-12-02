import { readFileSync } from 'node:fs'

import { projectFiles } from './git-files.ts'

/** A rule of a style sheet: its selector as written, on one line, and its declarations. */
interface StyleRule {
  readonly file: string
  readonly selector: string
  readonly declarations: readonly StyleDeclaration[]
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
 * Reads the rules of the site's own style sheets: theme.css, the style sheets of the features, and the style blocks
 * of the Astro components of the chrome, the features and the custom pages. The specimens are left out: each runs in
 * a document of its own, on Tailwind's classes and without the theme.
 *
 * The root guard tests call it to hold the style sheets to the theme's tokens. A rule is a selector and the block of
 * declarations after it; an at-rule is read through, so a rule inside `@media` is listed like any other.
 *
 * @returns Every rule, in the order of the files and of each file's text.
 *
 * @example
 * ```ts
 * ownStyleRules().find((rule) => rule.selector === '.pill:hover')
 * // => { file: 'theme.css', selector: '.pill:hover', declarations: [{ property: 'background', value: 'var(--line-2)' }] }
 * ```
 */
export function ownStyleRules(): StyleRule[] {
  return projectFiles()
    .filter((file) => OWN_STYLE_FILE.test(file))
    .flatMap((file) =>
      [
        ...cssOf(file).matchAll(/(?<selector>[^{}]+)\{(?<block>[^{}]*)\}/gu),
      ].map((rule) => ({
        file,
        selector: (rule.groups?.selector ?? '').replaceAll(/\s+/gu, ' ').trim(),
        declarations: [
          ...(rule.groups?.block ?? '').matchAll(
            /(?<property>[\w-]+)\s*:\s*(?<value>[^;]+)/gu,
          ),
        ].map((declaration) => ({
          property: declaration.groups?.property ?? '',
          value: (declaration.groups?.value ?? '')
            .replaceAll(/\s+/gu, ' ')
            .trim(),
        })),
      })),
    )
}
