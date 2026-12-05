import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { OffCanvas } from './OffCanvas.tsx'

/**
 * Off canvas, Phone: in a narrow window the menu sits off the canvas and the Menu button slides it in over the page
 * with a scrim, with focus moving in, Tab kept inside, and Escape, the scrim, Close and a destination shutting it.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `off-canvas--phone`. The variant
 * starts closed (its `stillState`), so the first screen is the page with its Menu button and not a scrim; the open panel
 * is one press away, and `?state=open` draws it open.
 *
 * @param props - The state the specimen starts in: `closed` draws the panel away, `open` draws it in.
 * @returns The fake application with the made-up app in a narrow window.
 *
 * @example
 * ```tsx
 * <Phone initialState="closed" />
 * ```
 */
export default function Phone({ initialState }: SpecimenProps): ReactElement {
  return (
    <AppScreen>
      <OffCanvas initialState={initialState} layout="phone" />
    </AppScreen>
  )
}
