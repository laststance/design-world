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

/** Where the installed Blume renders social card text (`#198`). */
const BLUME_OG_CARD = new URL(
  '../node_modules/blume/src/og/card.ts',
  import.meta.url,
)

test("Blume's social card description truncation cuts at the last whole word within 140 code points and never mid-word", async () => {
  // Arrange
  const card: { truncate: (value: string, max: number) => string } =
    await import(BLUME_OG_CARD.href)
  const longSentence =
    'A stepper lets a person raise or lower a small whole number one step at a time, with minus and plus buttons beside the value so it runs the variant cleanly.'
  const singleLongToken = 'A'.repeat(20)

  // Act
  const cut = card.truncate(longSentence, 140)
  const shortKept = card.truncate('Short description.', 140)
  const hardCut = card.truncate(singleLongToken, 10)

  // Assert
  expect(cut).toBe(
    'A stepper lets a person raise or lower a small whole number one step at a time, with minus and plus buttons beside the value so it runs the…',
  )
  expect([...cut].length).toBeLessThanOrEqual(140)
  expect(shortKept).toBe('Short description.')
  expect(hardCut).toBe('AAAAAAAAA…')
})

test("Blume's patched styles wrap :hover rules in @media (hover: hover) so taps on touch screens never stay lit", () => {
  // Arrange
  const files = [
    '../node_modules/blume/src/theme/entry.ts',
    '../node_modules/blume/src/theme/twoslash.ts',
    '../node_modules/blume/dist/cli/chunk-8qc6p7b7.js',
    '../node_modules/blume/src/components/content/Tooltip.astro',
    '../node_modules/blume/src/components/layout/PageActions.astro',
    '../node_modules/blume/src/components/layout/NarrationPlayer.astro',
    '../node_modules/blume/src/components/islands/assistant.tsx',
  ]

  // Act
  const texts = files.map((file) =>
    readFileSync(new URL(file, import.meta.url), 'utf8'),
  )
  const checks = {
    entryGuardsHover:
      texts[0]?.includes('@media (hover: hover)') &&
      !texts[0]?.includes('\n[data-blume-code-expand]:hover {'),
    twoslashGuardsHover: texts[1]?.includes('guardHoverRules('),
    cliGuardsHover:
      texts[2]?.includes('@media (hover: hover)') &&
      texts[2]?.includes('guardHoverRules('),
    tooltipGuardsHover: texts[3]?.includes(
      '@media (hover: hover) {\n    [data-blume-tooltip]:hover [data-blume-tooltip-panel]',
    ),
    pageActionsGuardsHover: texts[4]?.includes(
      '@media (hover: hover) {\n    [data-blume-page-actions-mount] [data-blume-menu] > :hover',
    ),
    narrationGuardsHover: texts[5]?.includes(
      '@media (hover: hover) {\n    [data-blume-narration-player]:not(.is-playing) [data-narration-shell]:hover',
    ),
    assistantGuardsHover: texts[6]?.includes(
      '[@media(hover:hover)]:[&_a:hover]:text-foreground!',
    ),
  }

  // Assert
  expect(checks).toEqual({
    entryGuardsHover: true,
    twoslashGuardsHover: true,
    cliGuardsHover: true,
    tooltipGuardsHover: true,
    pageActionsGuardsHover: true,
    narrationGuardsHover: true,
    assistantGuardsHover: true,
  })
})
