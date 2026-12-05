import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { OffCanvas } from './OffCanvas.tsx'

/**
 * Off canvas, Phone: in a narrow window the menu sits off the canvas and the Menu button slides it in over the page
 * with a scrim, with focus moving in, Tab kept inside, and Escape, the scrim, Close and a destination shutting it.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `off-canvas--phone`.
 *
 * @param props - The state the specimen starts in: `open` draws the panel in, `closed` draws it away.
 * @returns The fake application with the made-up app in a narrow window.
 *
 * @example
 * ```tsx
 * <Phone initialState="open" />
 * ```
 */
export default function Phone({ initialState }: SpecimenProps): ReactElement {
  return (
    <AppScreen>
      <OffCanvas initialState={initialState} layout="phone" />
    </AppScreen>
  )
}
