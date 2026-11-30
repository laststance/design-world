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
  return new URL(address).searchParams.get(TOKEN_PARAMETER)
}

/**
 * Gives the stage's frame its own address when the browser has loaded another one into it. A page that comes back
 * through history by a full load, with its own load still under way, gets from Safari the frames it had before: the
 * new frame then runs the old frame's address, with a token (and maybe a variant) the stage no longer knows, and its
 * specimen could never become ready. It is done once for each frame.
 *
 * The stage's view calls it whenever the frame has loaded, and the frame's hook when a specimen with another token says
 * that it is ready: the frame's load can wait for something slow long after that.
 *
 * @param frame - The `<iframe>`.
 *
 * @example
 * ```tsx
 * <iframe onLoad={(event) => giveFrameItsAddress(event.currentTarget)} src={address} />
 * ```
 */
export function giveFrameItsAddress(frame: FrameElement): void {
  const running = runningAddress(frame)
  const isAnotherPage =
    running !== null &&
    running !== EMPTY_PAGE &&
    tokenIn(running) !== tokenIn(frame.src)
  // The stage's own page runs there, none yet, one nobody can read, or whatever answers with the wrong one every time
  if (!isAnotherPage || correctedFrames.has(frame)) {
    return
  }
  correctedFrames.add(frame)
  frame.contentWindow?.location.replace(frame.src)
}
