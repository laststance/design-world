// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'

import { CopyControl } from './CopyControl.tsx'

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
  vi.useRealTimers()
  document.body.replaceChildren()
})

/**
 * Puts a stand-in clipboard on the page's navigator.
 *
 * @param writeText - What writing to the clipboard does.
 */
function stubClipboard(writeText: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
}

test('reads "Copied" with a tick, and says so in a polite live region, once the text is on the clipboard', async () => {
  // Arrange
  const written: string[] = []
  stubClipboard(async (text) => {
    written.push(text)
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Push and 4 checks."
        label="Copy prompt for Push + 4 checks"
        text="Open the details in a drawer that pushes the list."
        tone="primary"
      />,
    )
  })

  // Act
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Assert
  expect([
    written,
    container.querySelector('.copy-face:not([aria-hidden])')?.textContent,
    container.querySelector('.copy-face:not([aria-hidden]) svg') === null,
    container.querySelector('[aria-live="polite"]')?.textContent,
  ]).toEqual([
    ['Open the details in a drawer that pushes the list.'],
    'Copied',
    false,
    'Copied the Prompt for Push and 4 checks.',
  ])
})

test('keeps both its label and "Copied" in the button, the one not shown hidden from assistive technology, so its width never changes', async () => {
  // Arrange
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy prompt for Push + 4 checks"
        text="Open the details."
        tone="primary"
      />,
    )
  })
  const facesBefore = [...container.querySelectorAll('.copy-face')].map(
    (face) => `${face.textContent}:${face.getAttribute('aria-hidden')}`,
  )

  // Act
  await act(async () => {
    container.querySelector('button')?.click()
  })
  const facesAfter = [...container.querySelectorAll('.copy-face')].map(
    (face) => `${face.textContent}:${face.getAttribute('aria-hidden')}`,
  )

  // Assert
  expect([facesBefore, facesAfter]).toEqual([
    ['Copy prompt for Push + 4 checks:null', 'Copied:true'],
    ['Copy prompt for Push + 4 checks:true', 'Copied:null'],
  ])
})

test('shows its label again, and empties its live region, two seconds after copying', async () => {
  // Arrange
  vi.useFakeTimers()
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Act
  await act(async () => {
    vi.advanceTimersByTime(2000)
  })

  // Assert
  expect([
    container.querySelector('.copy-face:not([aria-hidden])')?.textContent,
    container.querySelector('[aria-live="polite"]')?.textContent,
  ]).toEqual(['Copy', ''])
})

test('shows the text on the spot, selected, with one line asking to copy it by hand, when the clipboard refuses', async () => {
  // Arrange
  stubClipboard(async () => {
    throw new DOMException('Write permission denied.', 'NotAllowedError')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })

  // Act
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Assert
  const field = container.querySelector('textarea')
  expect([
    field?.value,
    document.activeElement === field,
    field?.selectionStart,
    field?.selectionEnd,
    container.querySelector('.copy-by-hand-line')?.textContent,
    container.querySelector('[aria-live="polite"]')?.textContent,
  ]).toEqual([
    'Open the details.',
    true,
    0,
    17,
    'The browser did not let the page copy. The text is selected: copy it with Ctrl+C, or ⌘C on a Mac.',
    '',
  ])
})

test('puts the text to copy by hand away when the reader closes it', async () => {
  // Arrange
  stubClipboard(async () => {
    throw new DOMException('Write permission denied.', 'NotAllowedError')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Act
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.copy-by-hand-close')?.click()
  })

  // Assert
  expect(container.querySelector('textarea')).toBeNull()
})

test('completes its name with what it copies, in words that are not shown, so that controls reading "Copy" can be told apart', async () => {
  // Arrange
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Push."
        label="Copy"
        nameDetail="the Prompt for Push"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  const labelFace = container.querySelector('.copy-face[data-face="label"]')
  const hiddenWords = labelFace?.querySelector('.entry-visually-hidden')

  // Assert
  expect([labelFace?.textContent, hiddenWords?.textContent]).toEqual([
    'Copy the Prompt for Push',
    ' the Prompt for Push',
  ])
})

test('adds no hidden words to a control whose label already says what it copies', async () => {
  // Arrange
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)

  // Act
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Push and 4 checks."
        label="Copy prompt for Push + 4 checks"
        text="Open the details."
        tone="primary"
      />,
    )
  })
  const labelFace = container.querySelector('.copy-face[data-face="label"]')

  // Assert
  expect([
    labelFace?.textContent,
    labelFace?.querySelector('.entry-visually-hidden'),
  ]).toEqual(['Copy prompt for Push + 4 checks', null])
})

test('stops reading "Copied" when it is given another text: the clipboard still holds the first one', async () => {
  // Arrange
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Overlay and 4 checks."
        label="Copy prompt for Overlay + 4 checks"
        text="Open the details in a drawer that covers the page."
        tone="primary"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Act
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Push and 4 checks."
        label="Copy prompt for Push + 4 checks"
        text="Open the details in a drawer that pushes the list."
        tone="primary"
      />,
    )
  })
  const copiedFace = container.querySelector('.copy-face[data-face="copied"]')
  const liveRegion = container.querySelector('[aria-live="polite"]')

  // Assert
  expect([
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
    copiedFace?.getAttribute('aria-hidden'),
    liveRegion?.textContent,
  ]).toEqual(['none', 'true', ''])
})

test('the text to copy by hand of one text does not come back, or take focus, when the reader returns to that text', async () => {
  // Arrange
  stubClipboard(async () => {
    throw new DOMException('Write permission denied.', 'NotAllowedError')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const tab = document.body.appendChild(document.createElement('button'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Overlay and 4 checks."
        label="Copy prompt for Overlay + 4 checks"
        text="Open the details in a drawer that covers the page."
        tone="primary"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  const wasShownAfterTheRefusal = container.querySelector('textarea') !== null

  // Act
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Push and 4 checks."
        label="Copy prompt for Push + 4 checks"
        text="Open the details in a drawer that pushes the list."
        tone="primary"
      />,
    )
  })
  tab.focus()
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Overlay and 4 checks."
        label="Copy prompt for Overlay + 4 checks"
        text="Open the details in a drawer that covers the page."
        tone="primary"
      />,
    )
  })

  // Assert
  expect([
    wasShownAfterTheRefusal,
    container.querySelector('textarea'),
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
    document.activeElement === tab,
  ]).toEqual([true, null, 'none', true])
})

test('a refusal that comes after the reader has moved on shows the text to copy by hand, and leaves focus where they are', async () => {
  // Arrange
  let refuse: (() => void) | undefined
  stubClipboard(
    async () =>
      new Promise((_, reject) => {
        refuse = (): void => {
          reject(
            new DOMException('Write permission denied.', 'NotAllowedError'),
          )
        }
      }),
  )
  const container = document.body.appendChild(document.createElement('div'))
  const tab = document.body.appendChild(document.createElement('button'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt for Overlay and 4 checks."
        label="Copy prompt for Overlay + 4 checks"
        text="Open the details in a drawer that covers the page."
        tone="primary"
      />,
    )
  })
  container.querySelector('button')?.focus()
  await act(async () => {
    container.querySelector('button')?.click()
  })
  tab.focus()

  // Act
  await act(async () => {
    refuse?.()
  })

  // Assert
  expect([
    container.querySelector('textarea')?.value,
    document.activeElement === tab,
    container.querySelector('.copy-by-hand-line')?.textContent,
  ]).toEqual([
    'Open the details in a drawer that covers the page.',
    true,
    'The browser did not let the page copy. Press the text to select it: copy it with Ctrl+C, or ⌘C on a Mac.',
  ])
})

test('a refusal that comes after the reader went to another text and back is an answer to nothing', async () => {
  // Arrange
  let refuse: (() => void) | undefined
  stubClipboard(
    async () =>
      new Promise((_, reject) => {
        refuse = (): void => {
          reject(
            new DOMException('Write permission denied.', 'NotAllowedError'),
          )
        }
      }),
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  const texts = [
    'Open the details in a drawer that covers the page.',
    'Open the details in a drawer that pushes the list.',
    'Open the details in a drawer that covers the page.',
  ]
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied."
        label="Copy"
        text={texts[0] ?? ''}
        tone="primary"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  // The reader goes to the other text, and comes back
  for (const text of texts.slice(1)) {
    await act(async () => {
      root.render(
        <CopyControl
          announcement="Copied."
          label="Copy"
          text={text}
          tone="primary"
        />,
      )
    })
  }

  // Act
  await act(async () => {
    refuse?.()
  })

  // Assert
  expect([
    container.querySelector('textarea'),
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ]).toEqual([null, 'none'])
})

test('a late refusal of an earlier press does not replace what a later press led to', async () => {
  // Arrange
  let refuse: (() => void) | undefined
  let presses = 0
  stubClipboard(async () => {
    presses += 1
    // The first press is answered late, the second at once
    if (presses === 1) {
      return new Promise((_, reject) => {
        refuse = (): void => {
          reject(
            new DOMException('Write permission denied.', 'NotAllowedError'),
          )
        }
      })
    }
    return undefined
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Act
  await act(async () => {
    refuse?.()
  })

  // Assert
  expect(
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ).toBe('copied')
})

test('a second refusal of the same text selects the text to copy by hand again', async () => {
  // Arrange
  stubClipboard(async () => {
    throw new DOMException('Write permission denied.', 'NotAllowedError')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  container.querySelector('button')?.focus()

  // Act
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Assert
  const field = container.querySelector('textarea')
  expect([
    document.activeElement === field,
    field?.selectionStart,
    field?.selectionEnd,
  ]).toEqual([true, 0, 17])
})

test('a second copy of the same text reads "Copied" for two seconds of its own', async () => {
  // Arrange
  vi.useFakeTimers()
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  await act(async () => {
    vi.advanceTimersByTime(1900)
  })

  // Act
  await act(async () => {
    container.querySelector('button')?.click()
  })
  await act(async () => {
    vi.advanceTimersByTime(1900)
  })
  const wordsBeforeItsTwoSeconds = container.querySelector(
    '.copy-face:not([aria-hidden])',
  )?.textContent
  await act(async () => {
    vi.advanceTimersByTime(100)
  })
  const wordsAfterItsTwoSeconds = container.querySelector(
    '.copy-face:not([aria-hidden])',
  )?.textContent

  // Assert
  expect([wordsBeforeItsTwoSeconds, wordsAfterItsTwoSeconds]).toEqual([
    'Copied',
    'Copy',
  ])
})

test('a refusal still on its way does not open the text to copy by hand again once the reader has closed it', async () => {
  // Arrange
  let refuse: (() => void) | undefined
  let presses = 0
  stubClipboard(async () => {
    presses += 1
    // The first press is refused at once, the second only after the reader has closed the box
    if (presses === 1) {
      throw new DOMException('Write permission denied.', 'NotAllowedError')
    }
    return new Promise((_, reject) => {
      refuse = (): void => {
        reject(new DOMException('Write permission denied.', 'NotAllowedError'))
      }
    })
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.copy-by-hand-close')?.click()
  })

  // Act
  await act(async () => {
    refuse?.()
  })

  // Assert
  expect([
    container.querySelector('.copy-by-hand'),
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ]).toEqual([null, 'none'])
})

// The two ways a reader puts the text away
for (const way of ['Close', 'Escape']) {
  test(`${way} puts the text to copy by hand away, and focus is back on the control the reader pressed`, async () => {
    // Arrange
    stubClipboard(async () => {
      throw new DOMException('Write permission denied.', 'NotAllowedError')
    })
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    mountedRoots.push(root)
    await act(async () => {
      root.render(
        <CopyControl
          announcement="Copied the Prompt."
          label="Copy"
          text="Open the details."
          tone="quiet"
        />,
      )
    })
    await act(async () => {
      container.querySelector('button')?.click()
    })

    // Act
    await act(async () => {
      // The reader puts the text away by pressing Close, or by pressing Escape on the focused control
      if (way === 'Close') {
        container
          .querySelector<HTMLButtonElement>('.copy-by-hand-close')
          ?.click()
      } else {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        )
      }
    })

    // Assert
    expect([
      container.querySelector('.copy-by-hand'),
      document.activeElement?.className,
    ]).toEqual([null, 'copy-button pill'])
  })
}

test('any other key leaves the text to copy by hand where it is', async () => {
  // Arrange
  stubClipboard(async () => {
    throw new DOMException('Write permission denied.', 'NotAllowedError')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Act
  await act(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true }),
    )
  })

  // Assert
  expect(container.querySelector('.copy-by-hand')).not.toBeNull()
})

test('Escape puts the text to copy by hand away also when focus is back on the control that opened it', async () => {
  // Arrange
  stubClipboard(async () => {
    throw new DOMException('Write permission denied.', 'NotAllowedError')
  })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  const button = container.querySelector<HTMLButtonElement>('.copy-button')
  await act(async () => {
    button?.click()
  })

  // Act
  await act(async () => {
    button?.focus()
    button?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect([
    container.querySelector('.copy-by-hand'),
    document.activeElement === button,
  ]).toEqual([null, true])
})

test('an answer belongs to its variant: one with the same Prompt does not read "Copied", nor say that it was copied', async () => {
  // Arrange
  stubClipboard(async () => undefined)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  const showVariant = async (variant: 'Push' | 'Inline'): Promise<void> =>
    act(async () => {
      root.render(
        <CopyControl
          announcement={`Copied the Prompt for ${variant}.`}
          label="Copy"
          subject={`drawer--${variant.toLowerCase()}`}
          text="Open the details."
          tone="primary"
        />,
      )
    })
  await showVariant('Push')
  await act(async () => {
    container.querySelector('button')?.click()
  })
  const wordsOfPush = container.querySelector('[aria-live]')?.textContent

  // Act
  await showVariant('Inline')

  // Assert
  expect([
    wordsOfPush,
    container.querySelector('[aria-live]')?.textContent,
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ]).toEqual(['Copied the Prompt for Push.', '', 'none'])
})

test('a late answer for one variant is an answer to nothing once another with the same Prompt is shown', async () => {
  // Arrange
  let accept: (() => void) | undefined
  stubClipboard(
    async () =>
      new Promise((resolve) => {
        accept = (): void => {
          resolve(undefined)
        }
      }),
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  const showVariant = async (variantId: string): Promise<void> =>
    act(async () => {
      root.render(
        <CopyControl
          announcement="Copied the Prompt."
          label="Copy"
          subject={variantId}
          text="Open the details."
          tone="primary"
        />,
      )
    })
  await showVariant('drawer--push')
  await act(async () => {
    container.querySelector('button')?.click()
  })

  // Act
  await showVariant('drawer--inline')
  await act(async () => {
    accept?.()
  })

  // Assert
  expect(
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ).toBe('none')
})

test('a late answer that comes after the reader went to another variant with the same Prompt and back is an answer to nothing', async () => {
  // Arrange
  let accept: (() => void) | undefined
  stubClipboard(
    async () =>
      new Promise((resolve) => {
        accept = (): void => {
          resolve(undefined)
        }
      }),
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  const showVariant = async (variantId: string): Promise<void> =>
    act(async () => {
      root.render(
        <CopyControl
          announcement="Copied the Prompt."
          label="Copy"
          subject={variantId}
          text="Open the details."
          tone="primary"
        />,
      )
    })
  await showVariant('drawer--push')
  await act(async () => {
    container.querySelector('button')?.click()
  })
  // The reader goes to the other variant, whose Prompt is the same, and comes back
  await showVariant('drawer--inline')
  await showVariant('drawer--push')

  // Act
  await act(async () => {
    accept?.()
  })

  // Assert
  expect(
    container.querySelector('.copy-control')?.getAttribute('data-outcome'),
  ).toBe('none')
})

test('reads "Copied" for two seconds from when the text is on the clipboard, however late the browser answers', async () => {
  // Arrange
  vi.useFakeTimers()
  stubClipboard(
    async () =>
      new Promise((resolve) => {
        setTimeout(resolve, 1500)
      }),
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  mountedRoots.push(root)
  await act(async () => {
    root.render(
      <CopyControl
        announcement="Copied the Prompt."
        label="Copy"
        text="Open the details."
        tone="quiet"
      />,
    )
  })
  const words = (): string | undefined =>
    container.querySelector('.copy-face:not([aria-hidden])')?.textContent
  const seen: (string | undefined)[] = []

  // Act
  await act(async () => {
    container.querySelector('button')?.click()
  })
  // The clock stops a millisecond either side of the browser's answer (1500) and of the end of the two seconds (3500)
  for (const waitMs of [1499, 1, 1999, 1]) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(waitMs)
    })
    seen.push(words())
  }

  // Assert
  expect(seen).toEqual(['Copy', 'Copied', 'Copied', 'Copy'])
})
