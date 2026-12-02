/** A custom property declaration: its name, a colon, and its value up to the next semicolon or closing brace. */
const DECLARATION = /(?<name>--[\w-]+)\s*:\s*(?<value>[^;}]+)/gu

/** A CSS comment, which can hold text that looks like a declaration. */
const COMMENT = /\/\*[\s\S]*?\*\//gu

/**
 * Reads the value a stylesheet declares for one custom property, so that a value written once in `theme.css` can
 * also reach settings that cannot read CSS.
 *
 * `blume.config.ts` calls it when Blume loads the configuration, for the colours Blume's own settings take; the
 * test of `DESIGN.md` calls it for every colour of the palette.
 *
 * @param stylesheet - The text of a stylesheet, such as `theme.css`.
 * @param name - The custom property, with its two leading dashes.
 * @returns
 * - The value of the first declaration of `name`, trimmed, as written (`#000`, `var(--line)`)
 * @throws When the stylesheet declares no `name` outside comments; the message names the property.
 *
 * @example
 * ```ts
 * readCustomProperty(':root { --bg: #000; }', '--bg') // => '#000'
 * readCustomProperty(':root { --bg: #000; }', '--fg') // throws "The stylesheet declares no --fg."
 * ```
 */
export function readCustomProperty(
  stylesheet: string,
  name: `--${string}`,
): string {
  const declarations = stylesheet.replaceAll(COMMENT, '').matchAll(DECLARATION)
  // The first declaration is the one that defines the property
  for (const declaration of declarations) {
    // A declaration of another property is passed over
    if (
      declaration.groups?.name === name &&
      declaration.groups.value !== undefined
    ) {
      return declaration.groups.value.trim()
    }
  }
  throw new Error(`The stylesheet declares no ${name}.`)
}
