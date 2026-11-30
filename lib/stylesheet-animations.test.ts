import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

/** The folders that hold the site's own styles, and the stylesheet at the root. */
const STYLE_FOLDERS = ['components', 'features', 'pages', 'specimens']

/** Lists the site's stylesheets and the components that hold styles, by their paths from the project root. */
function styleFiles(): string[] {
  return [
    'theme.css',
    ...STYLE_FOLDERS.flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((path) =>
        join(folder, path),
      ),
    ),
  ].filter((path) => /\.(?:css|astro)$/u.test(path))
}

test('every animation a style names is defined: one without its keyframes never runs, and what it draws stays hidden', () => {
  // Arrange
  const styles = styleFiles()
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n')
  const defined = new Set(
    [...styles.matchAll(/@keyframes\s+(?<name>[\w-]+)/gu)].map(
      (match) => match.groups?.name,
    ),
  )

  // Act
  const named = [...styles.matchAll(/\banimation(?:-name)?:(?<value>[^;]+);/gu)]
    .flatMap((match) => [
      ...(match.groups?.value ?? '').matchAll(/\b(?:site|entry)-[\w-]+/gu),
    ])
    .map(([name]) => name)
  const undefinedNames = named.filter((name) => !defined.has(name))

  // Assert
  expect(named.length).toBeGreaterThan(5)
  expect(undefinedNames).toEqual([])
})
