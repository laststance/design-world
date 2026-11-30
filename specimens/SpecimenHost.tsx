import { Suspense, useEffect, useLayoutEffect } from 'react'
import type { ReactElement } from 'react'
import { SPECIMENS } from 'virtual:design-world/specimen-registry'

import { connectSpecimenFrame, holdFramedPage } from './frame-bridge.ts'
import { readSpecimenAddress } from './specimen-state.ts'
import { SpecimenBoundary } from './SpecimenBoundary.tsx'

/** What the specimen route hands the host. */
interface SpecimenHostProps {
  /** The variant whose specimen the page runs. */
  readonly variantId: string
  /** The variant's still state, which the specimen starts in unless the address forces another. */
  readonly stillState: string
}

/**
 * The one island of a specimen page: it takes the variant's specimen from the registry ({@link SPECIMENS}), which
 * loads it as a chunk of its own, starts it in the state the address or the variant names, and connects the page to
 * the stage that frames it ({@link connectSpecimenFrame}) once the specimen has mounted. A framed page is held out
 * of the reader's reach from before its specimen exists ({@link holdFramedPage}), and a specimen that cannot load says
 * so on the page ({@link SpecimenBoundary}). The registry is a module the build
 * generates ({@link specimenRegistrySource}) with the specimens of the variants it shows and no others, so the host
 * bundles no specimen that the build leaves out.
 *
 * Rendered by the specimen route (`pages/_specimens/[id].astro`) with `client:only="react"`: a specimen page shows
 * nothing until its specimen runs, and the stage keeps showing the still until it does.
 *
 * @param props - The variant's id and its still state.
 * @returns The running specimen.
 *
 * @example
 * ```astro
 * <SpecimenHost client:only="react" variantId="drawer--overlay" stillState="open" />
 * ```
 */
export default function SpecimenHost({
  variantId,
  stillState,
}: SpecimenHostProps): ReactElement {
  const Specimen = SPECIMENS[variantId]
  const address = readSpecimenAddress(window.location.search, stillState)
  // Before the specimen exists: nothing in a framed page takes focus until the reader enters it
  useLayoutEffect(
    () =>
      holdFramedPage({
        view: window,
        parentWindow: window.parent,
        token: address.token,
      }),
    [address.token],
  )
  // The route builds pages only for variants with a specimen; this covers a registry out of step with it
  if (!Specimen) {
    return <p>No specimen runs this variant.</p>
  }
  return (
    <SpecimenBoundary>
      <Suspense fallback={null}>
        <Specimen initialState={address.state} />
        <FrameBridge token={address.token} variantId={variantId} />
      </Suspense>
    </SpecimenBoundary>
  )
}

/**
 * Connects the page to its stage once the specimen beside it has mounted (both resolve in the same Suspense
 * boundary), and disconnects it when the host unmounts.
 *
 * @param props - The variant and the frame's token.
 * @returns Nothing: it renders no element.
 */
function FrameBridge({
  variantId,
  token,
}: {
  readonly variantId: string
  readonly token: string | null
}): null {
  useEffect(
    () =>
      connectSpecimenFrame({
        view: window,
        parentWindow: window.parent,
        variantId,
        token,
      }),
    [variantId, token],
  )
  return null
}
