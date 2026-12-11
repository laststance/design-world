// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import {
  keepTabInOpenDialogs,
  returnFocusFromPopovers,
} from './popover-focus.ts'

/**
 * Builds a static specimen's bar: a note, a settings button that opens a popover card, a switch in the card and a Stop
 * button beside the settings button, and connects the rule to the document.
 *
 * @param kind - The kind of popover: `auto` closes on Escape and on a press outside, `manual` only by its button.
 * @returns The parts of the page.
 */
function barWithCard(kind: 'auto' | 'manual'): {
  note: HTMLParagraphElement
  settings: HTMLButtonElement
  stop: HTMLButtonElement
  card: HTMLDivElement
  cardSwitch: HTMLInputElement
} {
  document.body.innerHTML = `
    <p class="note">Press the settings button.</p>
    <button type="button" class="set" popovertarget="settings-card">Settings</button>
    <button type="button" class="stop">Stop</button>
    <div id="settings-card">
      <input type="checkbox" role="switch" aria-label="Show transcript">
    </div>`
  document.getElementById('settings-card')?.setAttribute('popover', kind)
  onTestFinished(returnFocusFromPopovers(window))
  onTestFinished(() => {
    document.body.innerHTML = ''
  })
  const find = <Found extends Element>(selector: string): Found => {
    const found = document.querySelector<Found>(selector)
    // Every part is in the markup above
    if (found === null) {
      throw new Error(`No ${selector} on the page`)
    }
    return found
  }
  const settings = find<HTMLButtonElement>('.set')
  const card = find<HTMLDivElement>('#settings-card')
  // happy-dom does not read `popovertarget` into the button's target, as a browser does
  settings.popoverTargetElement = card
  return {
    note: find<HTMLParagraphElement>('.note'),
    settings,
    stop: find<HTMLButtonElement>('.stop'),
    card,
    cardSwitch: find<HTMLInputElement>('input'),
  }
}

/**
 * Says to the document that a popover has opened or closed, as a browser does with the `toggle` event of a popover
 * (happy-dom has no `ToggleEvent`, so the state rides on a plain event).
 *
 * @param popover - The popover.
 * @param newState - Its state after the change.
 */
function toggle(popover: HTMLElement, newState: 'open' | 'closed'): void {
  const event = new Event('toggle')
  Object.defineProperty(event, 'newState', { value: newState })
  popover.dispatchEvent(event)
}

/**
 * Presses the pointer down on an element, as the first half of a press.
 *
 * @param element - Where the press lands.
 */
function pressDown(element: Element): void {
  element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
}

test('gives the focus back to the settings button when a press on the note outside the card folds it and the focus fell to the page body', () => {
  // Arrange
  const { note, settings, card } = barWithCard('auto')
  settings.click()
  toggle(card, 'open')
  settings.blur()

  // Act
  pressDown(note)
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(settings)
})

test('gives the focus back to the settings button with no keyboard ring when a press outside folds the card', () => {
  // Arrange
  const { note, settings, card } = barWithCard('auto')
  settings.click()
  toggle(card, 'open')
  settings.blur()
  const focusOfSettings = vi.spyOn(settings, 'focus')

  // Act
  pressDown(note)
  toggle(card, 'closed')

  // Assert
  expect(focusOfSettings).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: false,
  })
})

test('gives the focus back to the settings button with the keyboard ring when Escape from inside folds the card', () => {
  // Arrange
  const { settings, card, cardSwitch } = barWithCard('auto')
  settings.click()
  toggle(card, 'open')
  cardSwitch.focus()
  const focusOfSettings = vi.spyOn(settings, 'focus')

  // Act
  cardSwitch.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  )
  toggle(card, 'closed')

  // Assert
  expect(focusOfSettings).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: true,
  })
})

test('gives the focus back to the settings button when a press on a switch in the card had it and the card then folded', () => {
  // Arrange
  const { settings, card, cardSwitch } = barWithCard('auto')
  settings.click()
  toggle(card, 'open')
  pressDown(cardSwitch)
  cardSwitch.focus()

  // Act
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(settings)
})

test('gives the focus to the button that opened the card, not to Done, when Done inside the card closes it in a browser that leaves the focus on the page body', () => {
  // Arrange
  const { settings, card } = barWithCard('auto')
  const done = document.createElement('button')
  done.type = 'button'
  done.textContent = 'Done'
  done.setAttribute('popovertarget', 'settings-card')
  done.setAttribute('popovertargetaction', 'hide')
  done.popoverTargetElement = card
  card.append(done)
  settings.click()
  toggle(card, 'open')

  // Act
  pressDown(done)
  done.click()
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(settings)
})

test('gives the focus back to the settings button when a press on the empty space of a scrolling area focused the area and folded the card', () => {
  // Arrange
  const { settings, card } = barWithCard('auto')
  const area = document.createElement('div')
  area.tabIndex = -1
  document.body.append(area)
  settings.click()
  toggle(card, 'open')

  // Act
  pressDown(area)
  area.focus()
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(settings)
})

test('leaves the focus on Stop when the press that folded the card chose Stop', () => {
  // Arrange
  const { settings, stop, card } = barWithCard('auto')
  settings.click()
  toggle(card, 'open')

  // Act
  pressDown(stop)
  stop.focus()
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(stop)
})

test('leaves the focus where it was when a popover that only its button closes (a state that Stop holds) closes', () => {
  // Arrange
  const { note, card } = barWithCard('manual')
  toggle(card, 'open')

  // Act
  pressDown(note)
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(document.body)
})

test('leaves the focus where a press on the note put it when a popover that only holds a state, drawn as nothing, closes', () => {
  // Arrange
  const { note, settings, card } = barWithCard('auto')
  card.style.display = 'none'
  settings.click()
  toggle(card, 'open')

  // Act
  pressDown(note)
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(document.body)
})

test('leaves the focus where it was as the card opens', () => {
  // Arrange
  const { note, card } = barWithCard('auto')

  // Act
  pressDown(note)
  toggle(card, 'open')

  // Assert
  expect(document.activeElement).toBe(document.body)
})

test('brings the settings button into the window when Escape folds the card and the keyboard focus lands on the button below a 800 px window', () => {
  // Arrange
  const { settings, card } = barWithCard('auto')
  window.innerWidth = 1280
  window.innerHeight = 800
  settings.getBoundingClientRect = (): DOMRect =>
    ({
      left: 600,
      top: 783,
      right: 644,
      bottom: 827,
      x: 600,
      y: 783,
      width: 44,
      height: 44,
      toJSON: () => ({}),
    }) satisfies DOMRect
  // happy-dom draws no ring: the button says it matches `:focus-visible`, as a browser does after a key
  Object.defineProperty(settings, 'matches', {
    value: (selectors: string): boolean => selectors === ':focus-visible',
  })
  const scrolls = vi.fn()
  settings.scrollIntoView = scrolls
  settings.click()
  toggle(card, 'open')

  // Act
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  settings.focus()
  toggle(card, 'closed')

  // Assert
  expect(scrolls).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
})

test('stops handing the focus on once it is disconnected', () => {
  // Arrange
  document.body.innerHTML = `
    <p class="note">Press the settings button.</p>
    <button type="button" popovertarget="settings-card">Settings</button>
    <div id="settings-card" popover="auto"></div>`
  onTestFinished(() => {
    document.body.innerHTML = ''
  })
  const disconnect = returnFocusFromPopovers(window)
  const card = document.getElementById('settings-card')
  const note = document.querySelector('.note')
  const settings = document.querySelector('button')
  // The markup above holds all three
  if (card === null || note === null || settings === null) {
    throw new Error('The page lacks its card, its note or its button')
  }
  // happy-dom does not read `popovertarget` into the button's target, as a browser does
  settings.popoverTargetElement = card

  // Act
  disconnect()
  pressDown(note)
  toggle(card, 'closed')

  // Assert
  expect(document.activeElement).toBe(document.body)
})

/**
 * Builds a static specimen's wall of two pictures and a larger view of the first, a popover that is a dialog with a Close
 * button and, when asked, a Share link before it, and connects the Tab rule to the document.
 *
 * @param isOpen - Whether the view says it is open, as `:popover-open` does in a browser (happy-dom has no popover state).
 * @param hasShare - Whether the view holds a second stop before Close.
 * @returns The parts of the page.
 */
function wallWithView(
  isOpen: boolean,
  hasShare: boolean,
): {
  view: HTMLElement
  close: HTMLButtonElement
  next: HTMLButtonElement
  share: HTMLElement | null
} {
  document.body.innerHTML = `
    <button type="button" class="tile" popovertarget="zoom">Moon dust</button>
    <button type="button" class="next">Slow tide</button>
    <div id="zoom" popover="auto" role="dialog" aria-label="Moon dust">
      ${hasShare ? '<a class="share" href="#moon">Share</a>' : ''}
      <button type="button" class="close" popovertarget="zoom" popovertargetaction="hide">Close</button>
    </div>`
  onTestFinished(keepTabInOpenDialogs(window))
  onTestFinished(() => {
    document.body.innerHTML = ''
  })
  const view = document.getElementById('zoom')
  const close = document.querySelector<HTMLButtonElement>('.close')
  const next = document.querySelector<HTMLButtonElement>('.next')
  // The markup above holds all three
  if (view === null || close === null || next === null) {
    throw new Error('The page lacks its view, its Close or the next picture')
  }
  const matches = view.matches.bind(view)
  // happy-dom knows no popover state: the view answers `:popover-open` as the test asks
  Object.defineProperty(view, 'matches', {
    value: (selectors: string): boolean =>
      selectors === ':popover-open' ? isOpen : matches(selectors),
  })
  return {
    view,
    close,
    next,
    share: document.querySelector<HTMLElement>('.share'),
  }
}

/**
 * Presses Tab, or Shift+Tab, on the focused element, as a browser sends it to the document.
 *
 * @param isShifted - Whether Shift is held.
 * @returns Whether the rule kept the key from moving the focus on its own.
 */
function pressTab(isShifted: boolean): boolean {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey: isShifted,
    bubbles: true,
    cancelable: true,
  })
  document.activeElement?.dispatchEvent(event)
  return event.defaultPrevented
}

test('keeps the focus on Close when Tab is pressed in an open larger view whose one control is Close', () => {
  // Arrange
  const { close } = wallWithView(true, false)
  close.focus()

  // Act
  const isKept = pressTab(false)

  // Assert
  expect([isKept, document.activeElement]).toEqual([true, close])
})

test('sends Tab from the last control of an open view to its first, and Shift+Tab from its first to its last', () => {
  // Arrange
  const { close, share } = wallWithView(true, true)
  close.focus()

  // Act
  pressTab(false)
  const afterTab = document.activeElement
  pressTab(true)
  const afterShiftTab = document.activeElement

  // Assert
  expect([afterTab, afterShiftTab]).toEqual([share, close])
})

test('leaves Tab to the browser between two controls inside an open view', () => {
  // Arrange
  const { share } = wallWithView(true, true)
  share?.focus()

  // Act
  const isKept = pressTab(false)

  // Assert
  expect(isKept).toBe(false)
})

test('leaves Tab to the browser on the wall and in a view that is closed', () => {
  // Arrange
  const { close, next } = wallWithView(false, false)

  // Act
  next.focus()
  const isKeptOnTheWall = pressTab(false)
  close.focus()
  const isKeptInAClosedView = pressTab(false)

  // Assert
  expect([isKeptOnTheWall, isKeptInAClosedView]).toEqual([false, false])
})

test('stops keeping Tab once it is disconnected, though the view is still open', () => {
  // Arrange
  document.body.innerHTML = `
    <div id="zoom" popover="auto" role="dialog"><button type="button">Close</button></div>`
  onTestFinished(() => {
    document.body.innerHTML = ''
  })
  const view = document.getElementById('zoom')
  const close = document.querySelector('button')
  // The markup above holds the view and its button
  if (view === null || close === null) {
    throw new Error('The view lacks its Close')
  }
  const matches = view.matches.bind(view)
  // happy-dom knows no popover state: the view says it is open, as `:popover-open` does in a browser
  Object.defineProperty(view, 'matches', {
    value: (selectors: string): boolean =>
      selectors === ':popover-open' || matches(selectors),
  })
  const disconnect = keepTabInOpenDialogs(window)
  close.focus()
  const isKeptWhileConnected = pressTab(false)

  // Act
  disconnect()
  const isKeptOnceDisconnected = pressTab(false)

  // Assert
  expect([isKeptWhileConnected, isKeptOnceDisconnected]).toEqual([true, false])
})
