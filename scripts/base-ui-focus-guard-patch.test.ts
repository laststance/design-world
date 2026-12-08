// @vitest-environment happy-dom
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { createElement } from 'react'
import type { ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'

/** The props of Base UI's `FocusGuard` that the tests pass. */
interface GuardProps {
  readonly 'aria-label'?: string
}

/** What each of the two copies of Base UI's `utils/FocusGuard` exports. */
interface GuardModule {
  readonly FocusGuard: ComponentType<GuardProps>
}

/**
 * Tells the module of `FocusGuard` from anything else a load gives.
 *
 * @param loaded - What the load gave.
 * @returns Whether it is an object with a `FocusGuard` component.
 */
function isGuardModule(loaded: unknown): loaded is GuardModule {
  return (
    typeof loaded === 'object' &&
    loaded !== null &&
    'FocusGuard' in loaded &&
    typeof loaded.FocusGuard === 'object'
  )
}

/**
 * Makes the page look like Safari on a Mac to Base UI's platform check (`@base-ui/utils/platform`), which reads
 * `navigator` and `CSS` once, when it loads: an Apple OS and WebKit, the two things that make `FocusGuard` a button.
 */
function stubSafariOnAMac(): void {
  vi.stubGlobal('navigator', {
    platform: 'MacIntel',
    userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Safari/605.1.15',
    maxTouchPoints: 0,
  })
  vi.stubGlobal('CSS', { supports: () => true })
}

/**
 * Where Base UI's package is installed, as the project resolves it.
 *
 * @returns A `require` that resolves from Base UI's own folder.
 */
function requireFromBaseUi(): NodeJS.Require {
  const fromProject = createRequire(join(process.cwd(), 'package.json'))
  return createRequire(fromProject.resolve('@base-ui/react/package.json'))
}

/**
 * Loads the ESM copy of Base UI's `FocusGuard`, which the build's bundler takes for `import`.
 *
 * @returns The module, with the patch in `scripts/patches/` applied.
 * @throws When the copy exports no `FocusGuard` component.
 */
async function loadEsmCopy(): Promise<GuardModule> {
  const loaded: unknown = await import(
    pathToFileURL(requireFromBaseUi().resolve('./utils/FocusGuard.mjs')).href
  )
  // Anything else is not the module this test is about
  if (!isGuardModule(loaded)) {
    throw new Error('The ESM copy of FocusGuard has no FocusGuard component.')
  }
  return loaded
}

/**
 * Loads the CommonJS copy of Base UI's `FocusGuard`, which a tool that `require`s the package takes.
 *
 * @returns The module, with the patch in `scripts/patches/` applied.
 * @throws When the copy exports no `FocusGuard` component.
 */
function loadCommonJsCopy(): GuardModule {
  const loaded: unknown = requireFromBaseUi()('./utils/FocusGuard.js')
  // Anything else is not the module this test is about
  if (!isGuardModule(loaded)) {
    throw new Error(
      'The CommonJS copy of FocusGuard has no FocusGuard component.',
    )
  }
  return loaded
}

/**
 * Puts the guard in a page (optionally inside a parent element with a role) and gives back the element React made,
 * once its layout effect has run.
 *
 * @param guard - The component of the copy under test.
 * @param props - The props the guard gets.
 * @param ownerRole - Optional ARIA role on the enclosing container, such as `menubar` or `menu`.
 * @returns The guard's `span`.
 * @throws When the page holds no guard.
 */
function guardInThePage(
  guard: ComponentType<GuardProps>,
  props: GuardProps,
  ownerRole?: string,
): HTMLElement {
  const container = document.createElement('div')
  // Tests for menubar and menu portals mount the guard inside a container with that role
  if (ownerRole !== undefined) {
    container.setAttribute('role', ownerRole)
  }
  document.body.replaceChildren(container)
  flushSync(() => {
    createRoot(container).render(createElement(guard, props))
  })
  const span = container.querySelector<HTMLElement>(
    '[data-base-ui-focus-guard]',
  )
  // A page without the guard cannot say anything about it
  if (span === null) {
    throw new Error('The page holds no focus guard.')
  }
  return span
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('the ESM copy of the focus guard that VoiceOver reaches is a button with a name, so the focus trap still catches the cursor and axe finds no nameless button', async () => {
  // Arrange
  stubSafariOnAMac()
  const { FocusGuard } = await loadEsmCopy()

  // Act
  const guard = guardInThePage(FocusGuard, {})

  // Assert
  expect(guard.getAttribute('role')).toBe('button')
  expect(guard.getAttribute('aria-label')).toBe('Focus boundary')
  expect(guard.hasAttribute('aria-hidden')).toBe(false)
  expect(guard.getAttribute('tabindex')).toBe('0')
})

test('the CommonJS copy of the focus guard that VoiceOver reaches is a button with a name, so the focus trap still catches the cursor and axe finds no nameless button', () => {
  // Arrange
  stubSafariOnAMac()
  const { FocusGuard } = loadCommonJsCopy()

  // Act
  const guard = guardInThePage(FocusGuard, {})

  // Assert
  expect(guard.getAttribute('role')).toBe('button')
  expect(guard.getAttribute('aria-label')).toBe('Focus boundary')
  expect(guard.hasAttribute('aria-hidden')).toBe(false)
  expect(guard.getAttribute('tabindex')).toBe('0')
})

test('a name that a popup passes to the focus guard replaces the default name', async () => {
  // Arrange
  stubSafariOnAMac()
  const { FocusGuard } = await loadEsmCopy()

  // Act
  const guard = guardInThePage(FocusGuard, {
    'aria-label': 'End of the dialog',
  })

  // Assert
  expect(guard.getAttribute('aria-label')).toBe('End of the dialog')
})

test('the focus guard that no screen reader reaches stays hidden from the accessibility tree and carries no name', async () => {
  // Arrange
  const { FocusGuard } = await loadEsmCopy()

  // Act
  const html = renderToString(createElement(FocusGuard, {}))

  // Assert
  expect(html).toContain('aria-hidden="true"')
  expect(html).not.toContain('role=')
  expect(html).not.toContain('aria-label=')
})

test('a focus guard inside a menubar stays aria-hidden without role=button on WebKit in both ESM and CommonJS copies, so aria-required-children passes (#239)', async () => {
  // Arrange
  stubSafariOnAMac()
  const { FocusGuard: EsmGuard } = await loadEsmCopy()
  const { FocusGuard: CjsGuard } = loadCommonJsCopy()

  // Act
  const esmGuard = guardInThePage(EsmGuard, {}, 'menubar')
  const cjsGuard = guardInThePage(CjsGuard, {}, 'menubar')

  // Assert
  expect(esmGuard.hasAttribute('role')).toBe(false)
  expect(esmGuard.hasAttribute('aria-label')).toBe(false)
  expect(esmGuard.getAttribute('aria-hidden')).toBe('true')
  expect(esmGuard.getAttribute('tabindex')).toBe('0')
  expect(cjsGuard.hasAttribute('role')).toBe(false)
  expect(cjsGuard.hasAttribute('aria-label')).toBe(false)
  expect(cjsGuard.getAttribute('aria-hidden')).toBe('true')
  expect(cjsGuard.getAttribute('tabindex')).toBe('0')
})

test('a focus guard inside a menu stays aria-hidden without role=button on WebKit, so submenus satisfy aria-required-children (#239)', async () => {
  // Arrange
  stubSafariOnAMac()
  const { FocusGuard } = await loadEsmCopy()

  // Act
  const guard = guardInThePage(FocusGuard, {}, 'menu')

  // Assert
  expect(guard.hasAttribute('role')).toBe(false)
  expect(guard.hasAttribute('aria-label')).toBe(false)
  expect(guard.getAttribute('aria-hidden')).toBe('true')
})
