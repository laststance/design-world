// @vitest-environment happy-dom
import { runInNewContext } from 'node:vm'

import { expect, onTestFinished, test } from 'vitest'

import {
  coverKeyframes,
  cutStretchOf,
  edgeCoverKeyframes,
  installTreeCovers,
  TREE_COVERS_LINE,
  writeTreeCovers,
} from './tree-covers.ts'

// happy-dom has no set of the page's faces, which every browser has: the covers listen for its faces to load
Object.defineProperty(document, 'fonts', {
  configurable: true,
  value: new EventTarget(),
})

test('a row of an area is cut by the names from the scroll at which their foot reaches its words until the one at which its own foot does', () => {
  // Arrange
  const row = { top: 2575, height: 40, wordsOffset: 10 }

  // Act
  const stretch = cutStretchOf(row, 80)

  // Assert
  expect(stretch).toEqual({ from: 2505, to: 2535, shownAtFrom: 30 })
})

test('the cover appears at once at the start of a cut, at the height of what the names leave of the row, and shrinks to nothing at its end', () => {
  // Arrange
  const stretches = [{ from: 100, to: 130, shownAtFrom: 30 }]

  // Act
  const frames = coverKeyframes(stretches, 1000, 40)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '10.0000%{transform:scaleY(0.7500);animation-timing-function:linear}' +
      '13.0000%{transform:scaleY(0);animation-timing-function:step-end}' +
      '100%{transform:scaleY(0)}',
  )
})

test('the cover takes the cuts of a group in the order of the scroll, whatever order the rows came in', () => {
  // Arrange
  const stretches = [
    { from: 300, to: 330, shownAtFrom: 30 },
    { from: 100, to: 130, shownAtFrom: 30 },
  ]

  // Act
  const frames = coverKeyframes(stretches, 1000, 40)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '10.0000%{transform:scaleY(0.7500);animation-timing-function:linear}' +
      '13.0000%{transform:scaleY(0);animation-timing-function:step-end}' +
      '30.0000%{transform:scaleY(0.7500);animation-timing-function:linear}' +
      '33.0000%{transform:scaleY(0);animation-timing-function:step-end}' +
      '100%{transform:scaleY(0)}',
  )
})

test('a row already cut where the scroll begins is covered from the first place of the scroll, as far as the names leave it there', () => {
  // Arrange
  const stretches = [{ from: -10, to: 20, shownAtFrom: 30 }]

  // Act
  const frames = coverKeyframes(stretches, 1000, 40)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '0.0000%{transform:scaleY(0.5000);animation-timing-function:linear}' +
      '2.0000%{transform:scaleY(0);animation-timing-function:step-end}' +
      '100%{transform:scaleY(0)}',
  )
})

test('a row that has gone under the names before the scroll can begin gets no cover', () => {
  // Arrange
  const stretches = [{ from: -50, to: -20, shownAtFrom: 30 }]

  // Act
  const frames = coverKeyframes(stretches, 1000, 40)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}100%{transform:scaleY(0)}',
  )
})

/**
 * Gives an element the box a browser would lay out for it, which happy-dom does not: a position and a size in the
 * window, and the same box for the range of its words.
 *
 * @param element - The element to give a box.
 * @param box - Where the box starts and how high it is.
 */
function placeBox(
  element: Element,
  box: { readonly top: number; readonly height: number },
): void {
  const rect = new DOMRect(0, box.top, 200, box.height)
  element.getBoundingClientRect = () => rect
  // A list of one box, which is what a drawn element has
  Object.defineProperty(element, 'getClientRects', {
    configurable: true,
    value: () => [rect],
  })
}

/**
 * Builds a tree as the sidebar has it, scrolled 1000px into its content: the panel that scrolls, the Atlas's name stuck
 * at its top, Components' name under it, and three rows of Components, the first of which the names cut through its
 * words. A range of a row's words starts 10px below the row, as a row's padding puts it.
 *
 * @returns The Atlas's name and Components' name.
 */
function buildSidebarTree(): { atlasName: HTMLElement; areaName: HTMLElement } {
  document.head.innerHTML = `<style>
    summary { position: sticky; top: 0 } details details > summary { top: 40px }
  </style>`
  document.body.innerHTML = `<aside data-blume-nav-drawer style="overflow-y: auto">
    <nav data-blume-nav-tree><div><ul><li><details open><summary class="blume-nav-summary">Atlas</summary>
      <div><ul><li><details open><summary class="blume-nav-summary">Components</summary>
        <div><ul>
          <li><a class="blume-nav-link" href="/atlas/components/dock">Dock</a></li>
          <li><a class="blume-nav-link" href="/atlas/components/drawer">Drawer</a></li>
          <li><a class="blume-nav-link" href="/atlas/components/dropdown">Dropdown</a></li>
        </ul></div>
      </details></li></ul></div>
    </details></li></ul></div></nav></aside>`
  const panel = document.querySelector('aside')
  const [atlasName, areaName] = [
    ...document.querySelectorAll<HTMLElement>('summary'),
  ]
  // A tree that did not build has nothing to measure
  if (!panel || !atlasName || !areaName) {
    throw new Error('The tree did not build')
  }
  Object.defineProperty(panel, 'scrollHeight', { value: 4000 })
  Object.defineProperty(panel, 'clientHeight', { value: 656 })
  panel.scrollTop = 1000
  placeBox(panel, { top: 64, height: 656 })
  placeBox(atlasName, { top: 64, height: 40 })
  placeBox(areaName, { top: 104, height: 40 })
  const words = new DOMRect(0, 0, 100, 20)
  // Each row, from 20px into the Atlas's foot: 41px apart, its words 10px below its top
  for (const [index, row] of document.querySelectorAll('a').entries()) {
    placeBox(row, { top: 124 + index * 41, height: 40 })
  }
  Range.prototype.getBoundingClientRect = function boxOfWords(this: Range) {
    const row = this.startContainer
    return row instanceof Element
      ? new DOMRect(0, row.getBoundingClientRect().top + 10, 100, 20)
      : words
  }
  return { atlasName, areaName }
}

test('the stuck name of an area carries the keyframes of its rows on the scroll of the panel, which the page’s head holds', () => {
  // Arrange
  const { areaName } = buildSidebarTree()

  // Act
  writeTreeCovers(document)
  const style = document.head.querySelector('style[data-tree-covers]')

  // Assert
  // Dock stands 1060px into the panel's content: the names' foot, 80px down, reaches its words at 990 and its foot at 1020
  expect(areaName.dataset.treeCover).toBe('2')
  expect(style?.textContent).toContain(
    '[data-tree-cover="2"]::after{animation-name:tree-cover-2;animation-range:0px 4000px}',
  )
  expect(style?.textContent).toContain(
    '@keyframes tree-cover-2{0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '24.7500%{transform:scaleY(0.7500);animation-timing-function:linear}' +
      '25.5000%{transform:scaleY(0);animation-timing-function:step-end}',
  )
})

test('the Atlas’s name carries the cut of the area’s name as the end of the area pushes it up under the Atlas', () => {
  // Arrange
  const { atlasName } = buildSidebarTree()
  const area = document.querySelectorAll('details')[1]
  // The area's three rows end at 246px in the window, 1182px into the panel's content: its name, pushed up, stands from 1142
  placeBox(area ?? document.body, { top: 104, height: 142 })

  // Act
  writeTreeCovers(document)
  const style = document.head.querySelector('style[data-tree-covers]')

  // Assert
  // Under the Atlas's foot, 40px down: the name's words reach it at 1112 and its foot at 1142
  expect(atlasName.dataset.treeCover).toBe('1')
  expect(style?.textContent).toContain(
    '@keyframes tree-cover-1{0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '27.8000%{transform:scaleY(0.7500);animation-timing-function:linear}' +
      '28.5500%{transform:scaleY(0);animation-timing-function:step-end}100%{transform:scaleY(0)}}',
  )
})

// protects=the covers' keyframes, which a script writes and no style sheet holds, change only the cover's height, never
// its place or its turn (DESIGN.md, "Focus and motion": an animation that a scroll drives moves nothing but with the
// content); fails_when=a keyframe of a cover sets any property but a `scaleY` transform and its timing
test('the keyframes of every cover change only its height, which follows the foot of the row the content carries', () => {
  // Arrange
  buildSidebarTree()

  // Act
  writeTreeCovers(document)
  const text =
    document.head.querySelector('style[data-tree-covers]')?.textContent ?? ''
  const declarations = [...text.matchAll(/@keyframes [\w-]+\{(.*?)\}\}/gu)]
    .flatMap(([, frames = '']) => [...frames.matchAll(/\{([^}]*)/gu)])
    .flatMap(([, block = '']) => block.split(';'))
  const kinds = [
    ...new Set(
      declarations.map((declaration) =>
        declaration.replace(/scaleY\([\d.]+\)/u, 'scaleY(n)'),
      ),
    ),
  ].toSorted()

  // Assert
  expect(kinds).toEqual([
    'animation-timing-function:linear',
    'animation-timing-function:step-end',
    'transform:scaleY(n)',
  ])
})

test('a copy of the tree that is not drawn gets no cover', () => {
  // Arrange
  const { atlasName, areaName } = buildSidebarTree()
  // The copy is out of the page's layout, as the menu's is on a wide window
  for (const name of [atlasName, areaName]) {
    Object.defineProperty(name, 'getClientRects', { value: () => [] })
  }

  // Act
  writeTreeCovers(document)

  // Assert
  expect(
    document.head.querySelector('style[data-tree-covers]')?.textContent,
  ).toBe('')
  expect(areaName.dataset.treeCover).toBeUndefined()
})

test('the inline line after the tree writes the same covers as the page’s module does, before anything else of the page runs', () => {
  // Arrange
  buildSidebarTree()
  writeTreeCovers(document)
  const fromTheModule = document.head.querySelector(
    'style[data-tree-covers]',
  )?.textContent
  document.head.querySelector('style[data-tree-covers]')?.remove()

  // Act
  // The line runs with the page's own globals and nothing of this module: a name it read from the module would throw
  runInNewContext(TREE_COVERS_LINE, {
    document,
    getComputedStyle,
    HTMLDetailsElement,
  })
  const fromTheLine = document.head.querySelector(
    'style[data-tree-covers]',
  )?.textContent

  // Assert
  expect(fromTheLine).toBe(fromTheModule)
  expect(fromTheLine).toContain('@keyframes tree-cover-2')
})

test('a press of a pointer on the cover under a stuck name opens and closes nothing and gives the name no focus', () => {
  // Arrange
  const { areaName } = buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  // Components' name ends at 144px in the window, and the band under it is its cover
  const pressDown = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
    clientY: 150,
  })
  const press = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    clientY: 150,
    detail: 1,
  })

  // Act
  areaName.dispatchEvent(pressDown)
  areaName.dispatchEvent(press)

  // Assert
  expect(pressDown.defaultPrevented).toBe(true)
  expect(press.defaultPrevented).toBe(true)
})

test('a press on a stuck name itself, and a key’s press on it, open and close its group as before', () => {
  // Arrange
  const { areaName } = buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const pressOnTheName = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    clientY: 120,
    detail: 1,
  })
  const keyPress = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    clientY: 150,
    detail: 0,
  })

  // Act
  areaName.dispatchEvent(pressOnTheName)
  areaName.dispatchEvent(keyPress)

  // Assert
  expect(pressOnTheName.defaultPrevented).toBe(false)
  expect(keyPress.defaultPrevented).toBe(false)
})

test('the pointer on the cover marks the stuck name above it, so that it takes no shade, and the pointer on the name unmarks it', () => {
  // Arrange
  const { areaName } = buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)

  // Act
  areaName.dispatchEvent(
    new MouseEvent('pointermove', { bubbles: true, clientY: 150 }),
  )
  const isMarkedOnTheCover = areaName.hasAttribute('data-pointer-on-cover')
  areaName.dispatchEvent(
    new MouseEvent('pointermove', { bubbles: true, clientY: 120 }),
  )

  // Assert
  expect(isMarkedOnTheCover).toBe(true)
  expect(areaName.hasAttribute('data-pointer-on-cover')).toBe(false)
})

test('a scroll of the tree that slides a cover under a pointer at rest marks the name above it, so that it takes no shade', async () => {
  // Arrange
  const { areaName } = buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const panel = document.querySelector('aside')
  // The pointer rests on a row 6px under Components' foot, where the scroll brings the cover
  document.body.dispatchEvent(
    new MouseEvent('pointermove', { bubbles: true, clientX: 60, clientY: 150 }),
  )
  document.elementFromPoint = () => areaName

  // Act
  panel?.dispatchEvent(new Event('scroll'))
  // The mark follows in the frame after the scroll, once the covers have followed it
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })

  // Assert
  expect(areaName.hasAttribute('data-pointer-on-cover')).toBe(true)
})

test('the keyframes are written again once a box of the tree has come to rest after a transition that moved it', () => {
  // Arrange
  buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const style = document.head.querySelector('style[data-tree-covers]')
  const before = style?.textContent
  // Dock now stands 8px lower than it was measured, as the menu's tree box stands once it has come down
  const dock = document.querySelector('a')
  Object.defineProperty(dock, 'getBoundingClientRect', {
    value: () => new DOMRect(0, 132, 200, 40),
  })
  const moved = new Event('transitionend', { bubbles: true })
  Object.defineProperty(moved, 'propertyName', { value: 'translate' })

  // Act
  document.querySelector('nav')?.dispatchEvent(moved)

  // Assert
  expect(before).toContain('24.7500%{transform:scaleY(0.7500)')
  expect(style?.textContent).toContain('24.9500%{transform:scaleY(0.7500)')
})

test('the keyframes are written again once the page’s faces have loaded, which move the rows’ words within their rows', () => {
  // Arrange
  buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const style = document.head.querySelector('style[data-tree-covers]')
  // The late face sets Dock's words 1px lower in its row
  Range.prototype.getBoundingClientRect = function boxOfLaterWords(
    this: Range,
  ) {
    const row = this.startContainer
    return row instanceof Element
      ? new DOMRect(0, row.getBoundingClientRect().top + 11, 100, 20)
      : new DOMRect(0, 0, 100, 20)
  }

  // Act
  document.fonts.dispatchEvent(new Event('loadingdone'))

  // Assert
  // Dock's words now reach the names' foot at 991, a pixel later
  expect(style?.textContent).toContain('24.7750%{transform:scaleY(0.7250)')
})

/**
 * Builds the first level of a sidebar's tree, scrolled 100px into its content: the panel that scrolls from 64px in the
 * window, and a link of the first level, Variants, whose top stands at a place in the window. Its words start 10px
 * below its top.
 *
 * @param rowTop - Where Variants stands in the window.
 * @returns The link.
 */
function buildFirstLevel(rowTop: number): HTMLElement {
  document.head.innerHTML = ''
  document.body.innerHTML = `<aside data-blume-nav-drawer style="overflow-y: auto">
    <nav data-blume-nav-tree><div><ul>
      <li><a class="blume-nav-link" href="/variants">Variants</a></li>
    </ul></div></nav></aside>`
  const panel = document.querySelector('aside')
  const row = document.querySelector<HTMLElement>('a')
  // A tree that did not build has nothing to measure
  if (!panel || !row) {
    throw new Error('The tree did not build')
  }
  Object.defineProperty(panel, 'scrollHeight', { value: 4000 })
  panel.scrollTop = 100
  placeBox(panel, { top: 64, height: 656 })
  placeBox(row, { top: rowTop, height: 40 })
  Range.prototype.getBoundingClientRect = function boxOfWords(this: Range) {
    return new DOMRect(0, rowTop + 10, 100, 20)
  }
  return row
}

test('a row of the first level, under no name, covers itself whole from the scroll at which the top edge of its box reaches its words until it has gone', () => {
  // Arrange
  const row = buildFirstLevel(50)

  // Act
  writeTreeCovers(document)
  const style = document.head.querySelector('style[data-tree-covers]')

  // Assert
  // Variants stands 86px into the content: the edge reaches its words at 96 and its foot at 126
  expect(row.dataset.treeEdgeCover).toBe('1')
  expect(style?.textContent).toBe(
    '[data-tree-edge-cover="1"]::after{animation-name:tree-edge-cover-1;animation-range:0px 4000px}' +
      '@keyframes tree-edge-cover-1{0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '2.4000%{transform:scaleY(1);animation-timing-function:step-end}' +
      '3.1500%{transform:scaleY(0);animation-timing-function:step-end}100%{transform:scaleY(0)}}',
  )
})

test('the cover of a row of the first level is the whole row all the way through its cut, so that its top stands above the edge it hides the words at, never on it (#901)', () => {
  // Arrange
  const stretch = { from: 14, to: 48, shownAtFrom: 34 }

  // Act
  const frames = edgeCoverKeyframes(stretch, 1000)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '1.4000%{transform:scaleY(1);animation-timing-function:step-end}' +
      '4.8000%{transform:scaleY(0);animation-timing-function:step-end}' +
      '100%{transform:scaleY(0)}',
  )
})

test('a row of the first level already cut where the scroll begins is covered whole from the first place of the scroll', () => {
  // Arrange
  const stretch = { from: -10, to: 20, shownAtFrom: 30 }

  // Act
  const frames = edgeCoverKeyframes(stretch, 1000)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}' +
      '0.0000%{transform:scaleY(1);animation-timing-function:step-end}' +
      '2.0000%{transform:scaleY(0);animation-timing-function:step-end}' +
      '100%{transform:scaleY(0)}',
  )
})

test('a row of the first level that has gone past the edge before the scroll can begin gets no cover', () => {
  // Arrange
  const stretch = { from: -50, to: -20, shownAtFrom: 30 }

  // Act
  const frames = edgeCoverKeyframes(stretch, 1000)

  // Assert
  expect(frames).toBe(
    '0%{transform:scaleY(0);animation-timing-function:step-end}100%{transform:scaleY(0)}',
  )
})

test('a press on a row of the first level while the top edge of its box cuts it, and so its cover hides it, opens nothing', () => {
  // Arrange
  // Variants's words start at 60px, above the panel's top edge at 64px
  const row = buildFirstLevel(50)
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const press = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    clientY: 80,
    detail: 1,
  })

  // Act
  row.dispatchEvent(press)

  // Assert
  expect(press.defaultPrevented).toBe(true)
})

test('a press on a row of the first level whose words stand whole below the top edge of its box opens it', () => {
  // Arrange
  // Variants's words start at 64px, at the panel's top edge, with only the room above them past it
  const row = buildFirstLevel(54)
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const press = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    clientY: 80,
    detail: 1,
  })

  // Act
  row.dispatchEvent(press)

  // Assert
  expect(press.defaultPrevented).toBe(false)
})

test('a scroll of the tree that takes a stuck name away from the box’s top leaves its cover no cover until the next frame, when the cover follows the scroll again', async () => {
  // Arrange
  const { areaName } = buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  // A script scrolled the panel: Components' name stands 300px down, away from where it sticks (104px)
  placeBox(areaName, { top: 404, height: 40 })

  // Act
  document.querySelector('aside')?.dispatchEvent(new Event('scroll'))
  const isPausedInTheTask = areaName.hasAttribute('data-tree-cover-paused')
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })

  // Assert
  expect(isPausedInTheTask).toBe(true)
  expect(areaName.hasAttribute('data-tree-cover-paused')).toBe(false)
})

test('a scroll of the tree that leaves a name stuck at the box’s top keeps its cover', () => {
  // Arrange
  const { areaName } = buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)

  // Act
  document.querySelector('aside')?.dispatchEvent(new Event('scroll'))

  // Assert
  // Components' name stands at 104px, 40px under the panel's top: where it sticks
  expect(areaName.hasAttribute('data-tree-cover-paused')).toBe(false)
})

/** The boxes a recording `ResizeObserver` follows, by the words that name each: what the covers measure from. */
const followed = new Set<string>()

/**
 * A `ResizeObserver` that records what it follows instead of measuring it, which happy-dom cannot: the boxes go into
 * {@link followed} by their tag and stay there until the observer lets them go.
 */
class RecordingResizeObserver {
  /** The boxes this observer follows. */
  private readonly own = new Set<string>()

  /**
   * Follows a box.
   *
   * @param box - The box to follow.
   */
  observe(box: Element): void {
    const name = `${box.localName}${box.hasAttribute('data-blume-nav-drawer') ? '[data-blume-nav-drawer]' : ''}`
    this.own.add(name)
    followed.add(name)
  }

  /** Lets every box go. */
  disconnect(): void {
    // Each box this observer followed
    for (const name of this.own) {
      followed.delete(name)
    }
    this.own.clear()
  }
}

// protects=the covers follow no box's size while the entry stage's frame loads its specimen page, since Firefox lays out
// every document of the tab, the loading frame's too, before each turn of any ResizeObserver of the page (#542, #776);
// fails_when=a box is followed while the stage's view is in its loading phase, or none once its frame has loaded;
// no_claim=Firefox's warning itself, which tests/site/stage.spec.ts reads
test('while the stage’s frame loads its specimen page the covers follow no box’s size, and follow the tree’s boxes again once it has loaded', async () => {
  // Arrange
  buildSidebarTree()
  const view = document.createElement('div')
  view.className = 'stage-view'
  view.dataset.phase = 'idle'
  document.body.append(view)
  const pageObserver = window.ResizeObserver
  Reflect.set(window, 'ResizeObserver', RecordingResizeObserver)
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
    Reflect.set(window, 'ResizeObserver', pageObserver)
    followed.clear()
  })
  installTreeCovers(window, listeners.signal)
  const atRest = [...followed]
  const settled = async (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, 0)
    })

  // Act
  view.dataset.phase = 'loading'
  await settled()
  const whileLoading = [...followed]
  view.dataset.phase = 'ready'
  await settled()

  // Assert
  expect(atRest).toEqual(['aside[data-blume-nav-drawer]', 'ul'])
  expect(whileLoading).toEqual([])
  expect([...followed]).toEqual(['aside[data-blume-nav-drawer]', 'ul'])
})

// protects=a press on a row that its group's stuck name covers opens nothing in the frame of a scroll too, before the
// browser has moved the cover there (#773: WebKit draws a cover's new height from the next frame on, and a tap in the
// menu at 390px reached the hidden row "Drawer"); fails_when=a press on a row that the names' foot cuts through its words
// opens it or takes the focus, or a press on a row below the foot does not open it; no_claim=the cover's own drawing
test('a press of a pointer on a row that the stuck names cut opens nothing and gives it no focus, while a row below their foot opens', () => {
  // Arrange
  buildSidebarTree()
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  // Dock's words begin at 134px, above the names' foot at 144px; Drawer's at 175px, below it
  const [dock, drawer] = [...document.querySelectorAll('a')]
  const pressOn = (row: Element | undefined): readonly boolean[] => {
    const pressDown = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientY: 150,
    })
    const press = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      clientY: 150,
      detail: 1,
    })
    row?.dispatchEvent(pressDown)
    row?.dispatchEvent(press)
    return [pressDown.defaultPrevented, press.defaultPrevented]
  }

  // Act
  const onDock = pressOn(dock)
  const onDrawer = pressOn(drawer)

  // Assert
  expect(onDock).toEqual([true, true])
  expect(onDrawer).toEqual([false, false])
})

// protects=the covers follow the tree while the stage's frame loads and no size is followed: a press that opens a group
// brings its rows from a fragment then (page-tree.spec.ts, "after a press opens another area"); fails_when=a row added to
// the tree while the frame loads leaves the keyframes as they were; no_claim=the sizes the observer follows otherwise
test('while the stage’s frame loads, a row added to the tree writes the covers’ keyframes anew', async () => {
  // Arrange
  buildSidebarTree()
  const view = document.createElement('div')
  view.className = 'stage-view'
  view.dataset.phase = 'loading'
  document.body.append(view)
  const listeners = new AbortController()
  onTestFinished(() => {
    listeners.abort()
  })
  installTreeCovers(window, listeners.signal)
  const style = document.head.querySelector('style[data-tree-covers]')
  const before = style?.textContent
  // A fourth row of Components arrives from a fragment, 41px under Dropdown
  const row = document.createElement('li')
  row.innerHTML =
    '<a class="blume-nav-link" href="/atlas/components/drop-zone">Drop zone</a>'
  const link = row.querySelector('a')
  placeBox(link ?? row, { top: 247, height: 40 })

  // Act
  document.querySelector('details details ul')?.append(row)
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })

  // Assert
  expect(style?.textContent).not.toBe(before)
  expect(style?.textContent).toContain('@keyframes tree-cover-2')
})
