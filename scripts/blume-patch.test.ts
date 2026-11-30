import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** Where the installed Blume's command line is. */
const BLUME_CODE = new URL('../node_modules/blume/dist/cli/', import.meta.url)

/** A look of Blume's through the whole project, from its root, with what it leaves out. */
const LOOK_FROM_THE_ROOT =
  /glob\(\["\*\*\/\*[^\]]*\], \{\s*cwd: root,\s*ignore: \[(?<leftOut>[^\]]*)\]/gu

test("each of Blume's two looks through the whole project, for Markdown with math and for components, leaves reference/ out", () => {
  // Arrange
  const code = readdirSync(BLUME_CODE)
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFileSync(new URL(name, BLUME_CODE), 'utf8'))
    .join('\n')

  // Act
  const looks = [...code.matchAll(LOOK_FROM_THE_ROOT)].map(
    ({ 0: look, groups }) => ({
      for: /\{[^}]*\}/u.exec(look)?.[0],
      leavesOutReference: groups?.leftOut?.includes('"**/reference/**"'),
    }),
  )

  // Assert
  expect(looks).toEqual([
    { for: '{tsx,jsx}', leavesOutReference: true },
    { for: '{md,mdx}', leavesOutReference: true },
  ])
})
