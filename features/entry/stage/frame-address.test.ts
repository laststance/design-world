import { expect, test } from 'vitest'

import { framedSpecimenAddress } from '../../../lib/specimen-messages.ts'

import { giveFrameItsAddress } from './frame-address.ts'

/** The address the stage gives its frame. */
const OWN_ADDRESS = framedSpecimenAddress(
  'https://design-world.example/specimens/drawer--push',
  'b7',
)

test('gives the frame its own address again when the browser has put the one of an earlier visit into it', () => {
  // Arrange
  const loaded: (string | URL)[] = []
  const frame = {
    src: OWN_ADDRESS,
    contentWindow: {
      location: {
        href: framedSpecimenAddress(
          'https://design-world.example/specimens/drawer--overlay',
          'a1',
        ),
        replace: (address: string | URL): void => {
          loaded.push(address)
        },
      },
    },
  }

  // Act
  giveFrameItsAddress(frame)

  // Assert
  expect(loaded).toEqual([OWN_ADDRESS])
})

test('does it once: an address that always answers with another page is not loaded for ever', () => {
  // Arrange
  const loaded: (string | URL)[] = []
  const frame = {
    src: OWN_ADDRESS,
    contentWindow: {
      location: {
        href: 'https://design-world.example/specimens/drawer--push',
        replace: (address: string | URL): void => {
          loaded.push(address)
        },
      },
    },
  }

  // Act
  giveFrameItsAddress(frame)
  giveFrameItsAddress(frame)

  // Assert
  expect(loaded).toHaveLength(1)
})

test('leaves a frame alone that runs its own page, at whatever address the server has it', () => {
  // Arrange
  const loaded: (string | URL)[] = []
  const addresses = [
    OWN_ADDRESS,
    framedSpecimenAddress(
      'https://design-world.example/specimens/drawer--push/',
      'b7',
    ),
  ]

  // Act
  for (const href of addresses) {
    giveFrameItsAddress({
      src: OWN_ADDRESS,
      contentWindow: {
        location: {
          href,
          replace: (address): void => {
            loaded.push(address)
          },
        },
      },
    })
  }

  // Assert
  expect(loaded).toEqual([])
})

test('leaves a frame alone that is empty, out of the page, or shows a page that does not say where it is', () => {
  // Arrange
  const loaded: (string | URL)[] = []
  const replace = (address: string | URL): void => {
    loaded.push(address)
  }
  const frames = [
    {
      src: OWN_ADDRESS,
      contentWindow: { location: { href: 'about:blank', replace } },
    },
    { src: OWN_ADDRESS, contentWindow: null },
    {
      src: OWN_ADDRESS,
      contentWindow: {
        location: {
          replace,
          get href(): string {
            throw new Error('Blocked a frame from accessing another origin.')
          },
        },
      },
    },
  ]

  // Act
  for (const frame of frames) {
    giveFrameItsAddress(frame)
  }

  // Assert
  expect(loaded).toEqual([])
})
