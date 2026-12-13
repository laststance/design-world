import { Suspense, useEffect, useLayoutEffect } from 'react'
import type { ReactElement } from 'react'
import { SPECIMENS } from 'virtual:design-world/specimen-registry'

import { revealFocusedElements } from './focus-reveal.ts'
import { holdFragmentLinks } from './fragment-links.ts'
import { connectSpecimenFrame, holdFramedPage } from './frame-bridge.ts'
import { holdLabelPresses } from './label-presses.ts'
import {
  keepTabInOpenDialogs,
  returnFocusFromPopovers,
} from './popover-focus.ts'
import { walkRovingRows } from './roving-rows.ts'
import { scrollRegionsByKey } from './scroll-region-keys.ts'
import type { SpecimenPage } from './specimen-pages.ts'
import { readSpecimenAddress } from './specimen-state.ts'
import { SpecimenBoundary } from './SpecimenBoundary.tsx'
import { SpecimenEntryLink } from './SpecimenEntryLink.tsx'

/**
 * The words that stand in for a specimen whose script has not come yet: the route's fallback holds them until the host
 * is there, and the host itself while the specimen's own script loads. A script still on its way may yet come, so they
 * say to load the page again only if nothing does; one that failed says so in the specimen's boundary instead.
 */
export const SPECIMEN_WAITING_WORDS =
  'This specimen runs as a script, which is still on its way. If nothing comes, load the page again.'

/** How long a specimen page waits before it says so, from the moment it began to load: the `4s` of the specimen
 * document's stylesheet (`SpecimenDocument.astro`), which shows the words. */
const WAITING_WORDS_AFTER_MS = 4000

/** What the specimen route hands the host. */
interface SpecimenHostProps {
  /** The variant whose specimen the page runs. */
  readonly variantId: string
  /** The variant's still state, which the specimen starts in unless the address forces another. */
  readonly stillState: string
  /** The entry the specimen shows, which a page opened on its own links under the specimen. */
  readonly entryLink: SpecimenPage['entryLink']
}

/**
 * The one island of a specimen page: it takes the variant's specimen from the registry ({@link SPECIMENS}), which
 * loads it as a chunk of its own, starts it in the state the address or the variant names, and connects the page to
 * the stage that frames it ({@link connectSpecimenFrame}) once the specimen has mounted. A framed page is held out
 * of the reader's reach from before its specimen exists ({@link holdFramedPage}), and a specimen that cannot load says
 * so on the page ({@link SpecimenBoundary}). A page opened on its own ends with the link to its entry
 * ({@link SpecimenEntryLink}, #492); a framed page, whose entry says the name above the stage, has none. The registry is a module the build
 * generates ({@link specimenRegistrySource}) from the variants' files, each specimen a chunk of its own, so a specimen
 * page loads its own specimen and no other. A React specimen and a static one (a fragment of markup) run alike.
 *
 * Rendered by the specimen route (`pages/_specimens/[id].astro`) with `client:only="react"`: a specimen page shows
 * nothing but its waiting words (after four seconds, the route's until the host is there and the host's until the
 * specimen's own script is) until its specimen runs, and the stage keeps showing the still until it does.
 *
 * @param props - The variant's id, its still state and its entry's link.
 * @returns The running specimen.
 *
 * @example
 * ```astro
 * <SpecimenHost client:only="react" entryLink={page.entryLink} variantId="drawer--overlay" stillState="open" />
 * ```
 */
export default function SpecimenHost({
  variantId,
  stillState,
  entryLink,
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
  // Before the specimen paints: a page drawn as the stage frames it says so, and its document drops what the entry
  // page above the stage says already (a static specimen's title and the paragraph that restates the definition)
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-framed', address.isFramed)
  }, [address.isFramed])
  // The route builds pages only for variants with a specimen; this covers a registry out of step with it
  if (!Specimen) {
    return <p>No specimen runs this variant.</p>
  }
  return (
    <>
      <SpecimenBoundary>
        <Suspense fallback={<SpecimenWaiting />}>
          <Specimen initialState={address.state} />
          <FrameBridge token={address.token} variantId={variantId} />
        </Suspense>
      </SpecimenBoundary>
      {/* Only a page opened on its own: the stage says the entry's name above its frame */}
      {!address.isFramed && <SpecimenEntryLink entryLink={entryLink} />}
    </>
  )
}

/**
 * What stands in for the specimen while its own script loads, after the host's: the route's words, which show once the
 * page has waited four seconds since it began to load, and from their first frame when it already has, so that words
 * the route's fallback showed do not go away when the host takes its place, not even for a frame.
 *
 * @returns The words, hidden until then by the specimen document's stylesheet.
 */
function SpecimenWaiting(): ReactElement {
  // Past the four seconds the delay is below zero: the animation that shows the words counts as over the moment it is
  // there, where a delay of zero would still start it hidden for a frame
  const delayMs = WAITING_WORDS_AFTER_MS - performance.now()
  return (
    <div
      className="specimen-waiting"
      style={{ animationDelay: `${String(delayMs)}ms` }}
    >
      <p>{SPECIMEN_WAITING_WORDS}</p>
    </div>
  )
}

/**
 * Connects the page to its stage once the specimen beside it has mounted (both resolve in the same Suspense
 * boundary), brings whatever takes the focus wholly into the window, keeps a press on a link to a place that holds it
 * from scrolling the page, gives the focus of a popover that closes back to its button, and disconnects them all when
 * the host unmounts.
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
  // Whatever takes the focus is shown whole, in every browser
  useEffect(() => revealFocusedElements(window), [])
  // A link that leads to the box that holds it (the specimen's own top) leaves the page where it is
  useEffect(() => holdFragmentLinks(window), [])
  // A press on a label that draws a hidden choice leaves the page where it is, also near the window's foot
  useEffect(() => holdLabelPresses(window), [])
  // Every engine scrolls a focused horizontal region with the arrow, Home and End keys
  useEffect(() => scrollRegionsByKey(window), [])
  // A row of toggles that a static specimen marks is one Tab stop that the arrow keys walk
  useEffect(() => walkRovingRows(window), [])
  // A popover that closes gives the focus back to its button, in every engine
  useEffect(() => returnFocusFromPopovers(window), [])
  // A popover that is a dialog keeps Tab inside it while it is open, in every engine
  useEffect(() => keepTabInOpenDialogs(window), [])
  return null
}
