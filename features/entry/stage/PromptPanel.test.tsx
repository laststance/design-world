// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test } from 'vitest'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { PromptPanel } from './PromptPanel.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The roots the tests mounted, taken down after each test: a root left mounted keeps its listeners and timers. */
const mountedRoots: Root[] = []

afterEach(() => {
  act(() => {
    // Every root a test mounted goes with the test
    for (const root of mountedRoots.splice(0)) {
      root.unmount()
    }
  })
  document.body.replaceChildren()
})

/** Push as the stage shows it. */
const PUSH: StageVariantView = {
  id: 'drawer--push',
  title: 'Push',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The list stays readable.',
  prompt: 'Open the details in a drawer that pushes the list.',
  copyLabel: 'Copy prompt for Push + 6 checks',
  copyText:
    'Open the details in a drawer that pushes the list.\n\nChecks:\n- One.\n- Two.\n- Three.\n- Four.\n- Five.\n- Six.',
  copiedAnnouncement: 'Copied the Prompt for Push and 6 checks.',
  stillAddress: '/stills/drawer--push.png',
  narrowStill: {
    address: '/stills/drawer--push.narrow.png',
    window: { widthPx: 342, heightPx: 576 },
  },
  stillDescription: 'Drawer, the Push variant, in its open state',
  specimenAddress: '/specimens/drawer--push',
  frameTitle: 'Drawer, the Push variant, running',
  accessibilityTree: null,
  window: { widthPx: 1024, heightPx: 576 },
  movesByItself: false,
}

/** Drawer's first screen with six checks, of which five show. */
const VIEW: FirstScreenView = {
  subjectId: 'drawer',
  subjectTitle: 'Drawer',
  variants: [PUSH],
  prompt: 'Open the details in a drawer anchored to the right edge.',
  copyLabel: 'Copy prompt + 6 checks',
  copyText: 'Open the details in a drawer anchored to the right edge.',
  copiedAnnouncement: 'Copied the Prompt and 6 checks.',
  checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
  checkCount: '6 checks',
  moreChecks: '1 more',
  checksAddress: '#check',
}

test('lists the first five checks and links the rest in the Check section', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<PromptPanel selected={PUSH} view={view} />)

  // Assert
  expect([
    (html.match(/<li>/gu) ?? []).length,
    html.includes('<a class="first-screen-more" href="#check">1 more</a>'),
  ]).toEqual([5, true])
})

test('shows no link to more checks when every check is listed', () => {
  // Arrange
  const view = { ...VIEW, moreChecks: null }

  // Act
  const html = renderToString(<PromptPanel selected={PUSH} view={view} />)

  // Assert
  expect(html.includes('first-screen-more')).toBe(false)
})

test('copies the Prompt of the variant on the stage and every check', async () => {
  // Arrange
  const written: string[] = []
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text: string): Promise<void> => {
        written.push(text)
      },
    },
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<PromptPanel selected={PUSH} view={VIEW} />)
  })

  // Act
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.copy-button')?.click()
  })

  // Assert
  expect(written).toEqual([
    'Open the details in a drawer that pushes the list.\n\nChecks:\n- One.\n- Two.\n- Three.\n- Four.\n- Five.\n- Six.',
  ])
})

test('two variants with the same Prompt share no "Copied": it belongs to the one that was copied', async () => {
  // Arrange
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (): Promise<void> => undefined },
  })
  const inline = { ...PUSH, id: 'drawer--inline', title: 'Inline' }
  const view = { ...VIEW, variants: [PUSH, inline] }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(<PromptPanel selected={PUSH} view={view} />)
  })
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.copy-button')?.click()
  })
  const outcomeOfPush = container
    .querySelector('.copy-control')
    ?.getAttribute('data-outcome')

  // Act
  await act(async () => {
    root.render(<PromptPanel selected={inline} view={view} />)
  })

  // Assert
  expect([
    outcomeOfPush,
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ]).toEqual(['copied', 'none'])
})

test("copies the entry's own Prompt when the build shows no variant", async () => {
  // Arrange
  const written: string[] = []
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text: string): Promise<void> => {
        written.push(text)
      },
    },
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <PromptPanel selected={undefined} view={{ ...VIEW, variants: [] }} />,
    )
  })

  // Act
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.copy-button')?.click()
  })

  // Assert
  expect([
    written,
    container.querySelector('.first-screen-prompt-text')?.textContent,
  ]).toEqual([
    ['Open the details in a drawer anchored to the right edge.'],
    'Open the details in a drawer anchored to the right edge.',
  ])
})
