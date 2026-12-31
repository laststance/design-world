import type { WorkedExample } from './home-view.ts'

/**
 * Shows one of the worked examples in place of the one the server drew: the site is static, so the page itself picks
 * another on each arrival (#1157). The still leaves its lazy loading only once it has the picked address, so that the
 * browser never fetches the server's still beside it.
 *
 * Its own source is the inline line right after the example's markup ({@link randomExampleLine}), which runs before the
 * browser paints the example, so it reads nothing from outside its body and its arguments.
 *
 * @param page - The page's document.
 * @param examples - The examples to pick from, all with a still of the same size.
 *
 * @example
 * ```ts
 * showRandomExample(document, examples) // the block reads "popup that blocks the page", Modal
 * ```
 */
export function showRandomExample(
  page: Document,
  examples: readonly WorkedExample[],
): void {
  const example = examples[Math.floor(Math.random() * examples.length)]
  const block = page.querySelector('[data-home-example]')
  const description = block?.querySelector('.home-example-description')
  const link = block?.querySelector('a')
  const name = block?.querySelector('.home-example-name')
  const still = block?.querySelector('img')
  // Without an example, or with a part of the block missing, the server's example stays whole
  if (!example || !description || !link || !name || !still) {
    return
  }
  description.textContent = `"${example.description}"`
  link.setAttribute('href', example.address)
  name.textContent = example.name
  still.setAttribute('src', example.still)
  still.setAttribute('loading', 'eager')
}

/**
 * Writes the inline script that picks the worked example: {@link showRandomExample} applied to the page and the
 * examples. A module script would run after the first paint and show the server's example first.
 *
 * `HomePage.astro` puts it right after the example's markup while the page builds.
 *
 * @param examples - The examples to pick from.
 * @returns The script. A `<` in a word of the catalog is escaped, so that no phrase can end the script early.
 *
 * @example
 * ```ts
 * randomExampleLine(examples).startsWith('(function showRandomExample(') // => true
 * ```
 */
export function randomExampleLine(examples: readonly WorkedExample[]): string {
  const data = JSON.stringify(examples).replaceAll('<', String.raw`\u003c`)
  return `(${showRandomExample.toString()})(document, ${data})`
}
