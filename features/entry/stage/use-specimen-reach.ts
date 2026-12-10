import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

import { specimenReachOf } from './specimen-reach.ts'
import type { SpecimenReach } from './specimen-reach.ts'

/**
 * Follows what a reader can do inside the running specimen ({@link specimenReachOf}), so that the stage offers to operate
 * it only where something in it takes the focus, to scroll it where it only scrolls, and says that there is nothing to
 * operate where neither is so (#636).
 *
 * The stage's frame calls it while it renders ({@link useStageFrame}). The frame is the site's own and of the same
 * origin, so its document is read directly, once the frame says its specimen is ready and its page has loaded to its
 * end (a read of a page still loading forces its layout early, which Firefox warns of: #542), and again whenever the
 * frame's window changes its size (the page of a specimen laid out at the stage's own width is taller on a narrower
 * stage). The read runs in a layout effect, before the browser paints, where the page has loaded by then. Before it, and
 * for a page the stage cannot read, a reader is taken to have something to operate, as the stage has always said.
 *
 * @param frameRef - The ref the stage attaches to the `<iframe>`.
 * @param isReady - Whether the frame has reported that its specimen is drawn.
 * @param address - The frame's address: a new one is a new document, and is read again.
 * @returns What a reader can do inside the specimen.
 *
 * @example
 * ```tsx
 * const reach = useSpecimenReach(frameRef, frame.state.phase === 'ready', frame.address)
 * ```
 */
export function useSpecimenReach(
  frameRef: RefObject<HTMLIFrameElement | null>,
  isReady: boolean,
  address: string | null,
): SpecimenReach {
  const [reach, setReach] = useState<SpecimenReach>('operate')
  useLayoutEffect(() => {
    const frame = frameRef.current
    const frameDocument = frame?.contentDocument
    const frameWindow = frame?.contentWindow
    // Nothing is known of a specimen that is not ready, or whose page the stage cannot read
    if (!isReady || !frameDocument?.body || !frameWindow) {
      setReach('operate')
      return undefined
    }
    const read = (): void => {
      setReach(specimenReachOf(frameDocument))
    }
    // A page that has not loaded to its end is read once it has: Firefox warns of a layout forced before (#542)
    if (frameDocument.readyState === 'complete') {
      read()
    } else {
      frameWindow.addEventListener('load', read, { once: true })
    }
    frameWindow.addEventListener('resize', read)
    return (): void => {
      frameWindow.removeEventListener('load', read)
      frameWindow.removeEventListener('resize', read)
    }
  }, [frameRef, isReady, address])
  return isReady ? reach : 'operate'
}
