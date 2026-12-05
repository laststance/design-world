import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { OffCanvas } from './OffCanvas.tsx'

/**
 * Off canvas, Desktop: in a wide window the same menu is a plain sidebar beside the content, with no button, no scrim
 * and no trap. The state a specimen starts in makes no difference here, since nothing in the sidebar opens or closes.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `off-canvas--desktop`.
 *
 * @param props - The state the specimen starts in, which this layout does not need.
 * @returns The fake application with the made-up app in a wide window.
 *
 * @example
 * ```tsx
 * <Desktop initialState="closed" />
 * ```
 */
export default function Desktop({ initialState }: SpecimenProps): ReactElement {
  return (
    <AppScreen>
      <OffCanvas initialState={initialState} layout="desktop" />
    </AppScreen>
  )
}
