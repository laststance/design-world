import { TOKEN_PARAMETER } from '../../../lib/specimen-messages.ts'

/** What of the stage's `<iframe>` tells which page runs in it. */
interface FrameElement {
  /** The address it was given. */
  readonly src: string
  readonly contentWindow: {
    readonly location: Pick<Location, 'href' | 'replace'>
  } | null
}

/** What a frame runs before its first page is there. */
const EMPTY_PAGE = 'about:blank'

/** How often {@link watchFrameAddress} re-checks a loading frame for a late WebKit history restoration, in ms. */
const WATCH_INTERVAL_MS = 150

/** The frames that were given their address again: a second time would only load the same wrong page for ever. */
const correctedFrames = new WeakSet<FrameElement>()

/**
 * Reads which address a frame runs.
 *
 * @param frame - The frame.
 * @returns The address, or `null` where the page is not the site's (the browser's own page of a failed load).
 */
function runningAddress(frame: FrameElement): string | null {
  try {
    return frame.contentWindow?.location.href ?? null
  } catch {
    // A page of another origin does not say where it is
    return null
  }
}

/**
 * Reads the token the stage put into a frame's address.
 *
 * @param address - The frame's address.
 * @returns The token, or `null` when the address has none.
 */
function tokenIn(address: string): string | null {
  return new URL(address, 'https://design-world.example').searchParams.get(
    TOKEN_PARAMETER,
  )
}

/**
 * Gives the stage's `<iframe>` a browsing-context `name` unique to its load token. On a history `Back` reload, WebKit
 * matches newly inserted unnamed iframes (`<!--frame0-->`) against saved child history items and restores an earlier
 * visit's token; a per-token `name` prevents that stale history match from firing at all.
 *
 * {@link StageView} sets it on `iframe.stage-frame`.
 *
 * @param address - The framed specimen address carrying the load token.
 * @returns The unique frame target name.
 *
 * @example
 * ```ts
 * frameNameOf('https://design-world.example/specimens/drawer--push?token=b7') // => 'stage-frame-b7'
 * ```
 */
export function frameNameOf(address: string): string {
  const token = tokenIn(address)
  return token === null ? 'stage-frame' : `stage-frame-${token}`
}

/**
 * Gives the stage's frame its own address when the browser has loaded another one into it. A page that comes back
 * through history by a full load, with its own load still under way, gets from Safari the frames it had before: the
 * new frame then runs the old frame's address, with a token (and maybe a variant) the stage no longer knows, and its
 * specimen could never become ready. It is done once for each frame.
 *
 * The stage's view calls it whenever the frame has loaded, and the frame's hook when a specimen with another token says
 * that it is ready or while watching a loading frame: the frame's load can wait for something slow long after that.
 *
 * @param frame - The `<iframe>`.
 * @returns Whether the frame was redirected to its own address.
 *
 * @example
 * ```tsx
 * <iframe onLoad={(event) => giveFrameItsAddress(event.currentTarget)} src={address} />
 * ```
 */
export function giveFrameItsAddress(frame: FrameElement): boolean {
  const running = runningAddress(frame)
  const isAnotherPage =
    running !== null &&
    running !== EMPTY_PAGE &&
    tokenIn(running) !== tokenIn(frame.src)
  // The stage's own page runs there, none yet, one nobody can read, or whatever answers with the wrong one every time
  if (!isAnotherPage || correctedFrames.has(frame)) {
    return false
  }
  correctedFrames.add(frame)
  frame.contentWindow?.location.replace(frame.src)
  return true
}

/**
 * Watches a loading stage frame for a late history restoration after mount (when `location.href` was still
 * `about:blank` on initial render) and stops as soon as the frame is redirected or the caller cleans up.
 *
 * {@link useStageFrame} calls it while the frame is in `loading`.
 *
 * @param frame - The loading `<iframe>`.
 * @returns A cleanup function that stops watching.
 *
 * @example
 * ```ts
 * const stop = watchFrameAddress(frame)
 * stop()
 * ```
 */
export function watchFrameAddress(frame: FrameElement): () => void {
  // Check synchronously first in case the wrong document is already present on mount
  if (giveFrameItsAddress(frame)) {
    return (): void => undefined
  }
  const timer = setInterval(() => {
    // Stop polling once the frame has been redirected to its own address
    if (giveFrameItsAddress(frame)) {
      clearInterval(timer)
    }
  }, WATCH_INTERVAL_MS)
  return (): void => {
    clearInterval(timer)
  }
}
