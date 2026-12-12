// @vitest-environment happy-dom
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { createElement } from 'react'
import type { ReactElement } from 'react'
import { expect, test, vi } from 'vitest'

/** The props of {@link Label}. */
interface LabelProps {
  readonly words: string
}

/** What Astro's React renderer gives an island: hydrate it with its component, its props, its slots and its directive. */
type IslandHydrator = (
  element: HTMLElement,
) => (
  component: (props: LabelProps) => ReactElement,
  props: LabelProps,
  slots: Record<string, string>,
  directive: { readonly client: string },
) => void

// How React reports a recoverable error in a browser; read once, when React loads (below, with the renderer)
const reported = vi.fn()
vi.stubGlobal('reportError', reported)

/**
 * Tells the renderer's module from anything else a dynamic import gives.
 *
 * @param loaded - What the import gave.
 * @returns Whether it is a module whose default export is a function, as the renderer's is.
 */
function isRendererModule(
  loaded: unknown,
): loaded is { readonly default: IslandHydrator } {
  return (
    typeof loaded === 'object' &&
    loaded !== null &&
    'default' in loaded &&
    typeof loaded.default === 'function'
  )
}

/**
 * Loads the React renderer that hydrates the site's islands: the copy that Blume's React integration installs, with
 * the patch in `scripts/patches/` applied.
 *
 * @returns What the renderer gives each island.
 * @throws When the installed renderer is not a module with a default function.
 */
async function loadRenderer(): Promise<IslandHydrator> {
  // Paths, not URLs: the page's own URL stands in for Node's in a test with a DOM
  const fromProject = createRequire(join(process.cwd(), 'package.json'))
  const fromBlume = createRequire(fromProject.resolve('blume/package.json'))
  const fromIntegration = createRequire(
    fromBlume.resolve('@astrojs/react/package.json'),
  )
  const loaded: unknown = await import(
    pathToFileURL(fromIntegration.resolve('@astrojs/react-renderer/client.js'))
      .href
  )
  // Anything else is not the renderer this test is about
  if (!isRendererModule(loaded)) {
    throw new Error('The installed React renderer has no default function.')
  }
  return loaded.default
}

/**
 * A component as small as an island's can be.
 *
 * @param props - The words it shows.
 * @returns A span with the words.
 */
function Label({ words }: LabelProps): ReactElement {
  return createElement('span', null, words)
}

/**
 * An island as the server sent it: marked `ssr`, with the component's markup inside.
 *
 * @param words - The words the server's markup shows.
 * @returns The island, in the page.
 */
function islandFromTheServer(words: string): HTMLElement {
  const island = document.createElement('astro-island')
  island.setAttribute('ssr', '')
  const label = document.createElement('span')
  label.textContent = words
  island.append(label)
  document.body.replaceChildren(island)
  return island
}

test('an island that a page swap takes out while React still hydrates it reports no error: the page it was on is gone', async () => {
  // Arrange
  const hydrate = await loadRenderer()
  const island = islandFromTheServer('Copy')
  reported.mockClear()

  // Act
  hydrate(island)(Label, { words: 'Copy' }, {}, { client: 'load' })
  island.remove()
  island.dispatchEvent(new CustomEvent('astro:unmount'))
  await new Promise((resolve) => {
    setTimeout(resolve, 50)
  })

  // Assert
  expect(reported.mock.calls.map(([error]) => String(error))).toEqual([])
})

test("an island whose markup is not the server's still reports that as React does, once", async () => {
  // Arrange
  const hydrate = await loadRenderer()
  const island = islandFromTheServer('Copy')
  reported.mockClear()

  // Act
  hydrate(island)(Label, { words: 'Copied' }, {}, { client: 'load' })
  // React reports in a task of its own, which a loaded machine stretches past any fixed time: wait for the report (#915)
  await expect
    .poll(() => reported.mock.calls.length, {
      message: "React's report of the hydration",
    })
    .toBeGreaterThan(0)

  // Assert
  expect(
    reported.mock.calls.map(([error]) =>
      String(error).startsWith('Error: Hydration failed'),
    ),
  ).toEqual([true])
  await expect.poll(() => island.textContent).toBe('Copied')
})
