// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { installMenuToggle } from './menu-toggle.ts'

test('opens the menu when the Menu button is pressed', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector('button')?.click()

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    true,
  )
})

test('hangs the open menu from the bottom edge of the header', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.documentElement.style.removeProperty('--blume-drawer-top')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector('button')?.click()

  // Assert
  expect(
    document.documentElement.style.getPropertyValue('--blume-drawer-top'),
  ).toBe('0px')
})

test('opens the menu at its top, though the page tree inside it was scrolled to the current row', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header><aside data-blume-nav-drawer></aside>'
  const drawer = document.querySelector('aside')
  // The drawer is there: the markup above puts it in
  if (drawer) {
    // Blume's own script centres the current row of the tree when the page loads
    drawer.scrollTop = 4896
  }
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector('button')?.click()

  // Assert
  expect(document.querySelector('aside')?.scrollTop).toBe(0)
})

test('leaves the drawer where the reader scrolled it when the menu is closed again', () => {
  // Arrange
  document.documentElement.setAttribute('data-blume-nav-open', '')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header><aside data-blume-nav-drawer></aside>'
  const drawer = document.querySelector('aside')
  // The drawer is there: the markup above puts it in
  if (drawer) {
    drawer.scrollTop = 300
  }
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector('button')?.click()

  // Assert
  expect(document.querySelector('aside')?.scrollTop).toBe(300)
})

test('closes the menu when the Menu button is pressed again', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => false))
  const menuButton = document.querySelector('button')
  menuButton?.click()

  // Act
  menuButton?.click()

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})

test('closes the menu when the overlay behind it is pressed', () => {
  // Arrange
  document.documentElement.setAttribute('data-blume-nav-open', '')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header><button data-blume-nav-toggle id="overlay" type="button"></button>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector<HTMLButtonElement>('#overlay')?.click()

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})

test('leaves the menu alone when anything else on the page is pressed', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header><button id="other" type="button">Other</button>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector<HTMLButtonElement>('#other')?.click()

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})

test('opens the menu without a header to hang it from, leaving the drawer where Blume puts it', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.documentElement.style.removeProperty('--blume-drawer-top')
  document.body.innerHTML =
    '<button data-blume-nav-toggle type="button">Menu</button>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.querySelector('button')?.click()

  // Assert
  expect([
    document.documentElement.hasAttribute('data-blume-nav-open'),
    document.documentElement.style.getPropertyValue('--blume-drawer-top'),
  ]).toEqual([true, ''])
})

test('closes the open menu when the window widens to the desktop layout', () => {
  // Arrange
  document.documentElement.setAttribute('data-blume-nav-open', '')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => true))

  // Act
  window.dispatchEvent(new Event('resize'))

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})

test('keeps the menu open and hangs it from the header again when a narrow window is resized', () => {
  // Arrange
  document.documentElement.setAttribute('data-blume-nav-open', '')
  document.documentElement.style.removeProperty('--blume-drawer-top')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  window.dispatchEvent(new Event('resize'))

  // Assert
  expect([
    document.documentElement.hasAttribute('data-blume-nav-open'),
    document.documentElement.style.getPropertyValue('--blume-drawer-top'),
  ]).toEqual([true, '0px'])
})

test('keeps a closed menu closed when the window is resized', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => true))

  // Act
  window.dispatchEvent(new Event('resize'))

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})

test('reads the desktop width from the media query of the window by default', () => {
  // Arrange
  document.documentElement.setAttribute('data-blume-nav-open', '')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window))
  const isDesktopWidth = window.matchMedia('(min-width: 64rem)').matches

  // Act
  window.dispatchEvent(new Event('resize'))

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    !isDesktopWidth,
  )
})

test('stops following clicks once removed', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  const uninstall = installMenuToggle(window, () => false)
  uninstall()

  // Act
  document.querySelector('button')?.click()

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})

test('leaves the menu alone when a click reaches the document without a target element', () => {
  // Arrange
  document.documentElement.removeAttribute('data-blume-nav-open')
  document.body.innerHTML =
    '<header data-blume-header><button data-blume-nav-toggle type="button">Menu</button></header>'
  onTestFinished(installMenuToggle(window, () => false))

  // Act
  document.dispatchEvent(new MouseEvent('click', { bubbles: true }))

  // Assert
  expect(document.documentElement.hasAttribute('data-blume-nav-open')).toBe(
    false,
  )
})
