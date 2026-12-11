import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { decodePng } from '../../lib/png-pixels.ts'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/** The command of the page For agents that adds the MCP server, as its block writes it and its copy button copies it. */
const MCP_COMMAND =
  'claude mcp add --transport http design-world https://design-world-two.vercel.app/api/mcp'

/** The command of the page For agents that installs a variant. */
const INSTALL_COMMAND =
  'npx shadcn@latest add https://design-world-two.vercel.app/r/drawer--overlay.json'

/** What a code block's line shows at its two edges: whether it goes on past them, and whether each fade is drawn. */
interface LineEdges {
  /** The line's words. */
  readonly text: string
  /** Whether the line is longer than its block. */
  readonly goesOn: boolean
  /** Whether the start's fade is drawn, however little of it (a line a few px too long draws a part of each). */
  readonly startFade: boolean
  /** Whether the end's fade is drawn. */
  readonly endFade: boolean
  /** Whether the box draws its fade through a mask at all: the numbers alone would pass with a mask the browser dropped. */
  readonly masked: boolean
}

/**
 * Reads the edges of every code block of the page, once the block's fades follow its scroll.
 *
 * @param page - The page.
 * @returns Each block's line and its fades, in the order of the page.
 */
async function lineEdgesOf(page: Page): Promise<LineEdges[]> {
  return page.locator('pre.astro-code > code').evaluateAll(async (codes) => {
    // The frame after the last scroll, where the scroll timeline has moved the fades
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    return codes.map((code) => {
      const style = getComputedStyle(code)
      return {
        text: code.textContent.trim(),
        goesOn: code.scrollWidth > code.clientWidth + 1,
        startFade: Number(style.getPropertyValue('--code-start-fade')) > 0,
        endFade: Number(style.getPropertyValue('--code-end-fade')) > 0,
        masked: style.maskImage.startsWith('linear-gradient('),
      }
    })
  })
}

/** Which of the two commands is longer than its block at each width: at 768px, with no page tree, the install line fits. */
const LINES_THAT_GO_ON = [
  { width: 390, mcp: true, install: true },
  { width: 768, mcp: true, install: false },
  { width: 1280, mcp: true, install: true },
] as const

// Each width, with the lines that are longer than their block there
for (const { width, mcp, install } of LINES_THAT_GO_ON) {
  // protects=a command longer than its block says that it goes on (#812: For agents' commands stopped mid-word at the
  // block's edge with nothing to say they scroll, at 390 and 1280px); fails_when=the block's mask or its fades are gone,
  // or the end's fade stays over the line's last letters once it is scrolled to its end; no_claim=how the fade looks,
  // which the pull request's pictures show
  test(`on the page For agents a command longer than its block fades out at the block's end, and once scrolled to its end shows its last letters and fades out at its start (${String(width)}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/agents')

    // Act
    const atRest = await lineEdgesOf(page)
    await page.locator('pre.astro-code > code').evaluateAll((codes) => {
      // Each line goes to its end, as a finger or the arrow keys take it there
      for (const code of codes) {
        code.scrollLeft = code.scrollWidth
      }
    })
    const atTheEnd = await lineEdgesOf(page)

    // Assert
    // A line that goes on fades at its end at rest and at its start at its end; a line that fits draws neither
    expect(atRest).toEqual([
      {
        text: MCP_COMMAND,
        goesOn: mcp,
        startFade: false,
        endFade: mcp,
        masked: true,
      },
      {
        text: INSTALL_COMMAND,
        goesOn: install,
        startFade: false,
        endFade: install,
        masked: true,
      },
    ])
    expect(atTheEnd).toEqual([
      {
        text: MCP_COMMAND,
        goesOn: mcp,
        startFade: mcp,
        endFade: false,
        masked: true,
      },
      {
        text: INSTALL_COMMAND,
        goesOn: install,
        startFade: install,
        endFade: false,
        masked: true,
      },
    ])
  })
}

// protects=the keyboard's ring of a block stands whole at the edge its fade covers (a mask cuts what the box paints,
// its ring too: the review of this pull request found the ring's side gone under the fade); fails_when=the focused box's
// mask leaves out the band of the ring; no_claim=the ring's colours, which tests/site/site-rules.spec.ts reads
test('the focus ring of a command on the page For agents stands whole at the end its fade covers (390px)', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/agents')
  // The page's blocks rise and fade in as it arrives: the ring is read once they stand still
  await waitForArrivalToEnd(page)
  const code = page.locator('pre.astro-code > code').first()
  await code.focus()
  const box = await code.boundingBox()
  // The block is on the screen once it has the focus
  if (box === null) {
    throw new Error('The first command has no box on the screen.')
  }

  // Act
  // The column where the ring's white stands, 2 to 4px in from the box's end, over the line's height
  const column = decodePng(
    await page.screenshot({
      clip: {
        x: box.x + box.width - 4,
        y: box.y + 6,
        width: 2,
        height: box.height - 12,
      },
    }),
  )
  const pixels = column.width * column.height
  const light = Array.from({ length: pixels }, (_unused, pixel) => {
    const at = pixel * column.channels
    return Math.min(
      column.data[at] ?? 0,
      column.data[at + 1] ?? 0,
      column.data[at + 2] ?? 0,
    )
  }).filter((least) => least > 200).length

  // Assert
  expect(
    await code.evaluate((element) => element.matches(':focus-visible')),
  ).toBe(true)
  expect(light / pixels).toBeGreaterThan(0.9)
})

// protects=the fade is no part of what a person copies (#812); fails_when=the copy button copies less than the whole
// line; no_claim=the clipboard of a browser that lets no page read it back
test('the copy button of a command on the page For agents copies the whole line, the part under the fade too (390px)', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/agents')
  const block = page.locator('pre.astro-code').first()

  // Act
  await block.getByRole('button', { name: 'Copy code' }).click()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied).toBe(MCP_COMMAND)
})

// A phone, a tablet and a laptop
for (const width of [390, 768, 1280]) {
  // protects=a name of a library's code in a system page's sentences is code and one unit (#812: on a phone
  // "--mui-palette-primary-" broke from "main" and "--" ended a line as a dash); fails_when=a name is written as plain
  // words again, or a name in code breaks inside itself; no_claim=the token cards' headings, which
  // tests/site/frame-fit.spec.ts reads
  test(`on Material Design every name of MUI's code in the library's sentences is set as code and stands on one line (${String(width)}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })

    // Act
    await page.goto('/systems/material-design')
    const names = await page
      .locator('section[aria-labelledby="mui"] p code')
      .evaluateAll(async (codes) => {
        await document.fonts.ready
        return codes.map((code) => {
          const range = document.createRange()
          range.selectNodeContents(code)
          // A name that broke inside itself has its letters on two lines or more
          const lines = new Set(
            [...range.getClientRects()].map((box) => Math.round(box.top)),
          )
          return { name: code.textContent, lines: lines.size }
        })
      })

    // Assert
    expect(names).toEqual(
      [
        'createTheme',
        'ThemeProvider',
        'main',
        'light',
        'dark',
        'contrastText',
        'main',
        'h1',
        'h6',
        'body1',
        'button',
        'caption',
        'overline',
        'theme.spacing(2)',
        'xs',
        'sm',
        'md',
        'lg',
        'xl',
        'theme.breakpoints.up("md")',
        '--mui',
        '--mui-palette-primary-main',
        'm: 2',
        'bgcolor: "primary.main"',
      ].map((name) => ({ name, lines: 1 })),
    )
  })
}
