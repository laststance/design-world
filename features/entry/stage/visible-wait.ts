/** The document, as {@link afterSeenTime} needs it. */
type WatchedDocument = Pick<Document, 'visibilityState' | 'addEventListener'>

/**
 * Calls back once a part of the page has been on the reader's screen for a time, all its stretches there added up. A
 * browser paints nothing of a tab in the background, and may paint nothing of a frame that is scrolled out of sight,
 * so time there counts for nothing; and a reader who looks away and back does not start the time again. The time
 * counts from the browser's first report that the part is on the screen, never from before it.
 *
 * The stage's frame hook calls it when it creates a frame, to give up on one that never becomes ready.
 *
 * @param seen - The page's document, and the part of it that has to be on the screen.
 * @param durationMs - How long that part has to have been on the screen.
 * @param onElapsed - What to do then; it is called once at most.
 * @returns What ends the wait before its time.
 *
 * @example
 * ```ts
 * const stop = afterSeenTime({ page: document, part: stageView }, 8000, () => console.log('seen for eight seconds'))
 * stop() // nothing is logged any more
 * ```
 */
export function afterSeenTime(
  seen: { readonly page: WatchedDocument; readonly part: Element },
  durationMs: number,
  onElapsed: () => void,
): () => void {
  const listeners = new AbortController()
  let leftMs = durationMs
  let seenSinceMs: number | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  // Until the browser has said where the part is, no time counts: a part scrolled out of sight would otherwise have
  // lost the time before that first report when the reader comes to it (the browser reports it once it observes it)
  let isOnScreen = false

  const stop = (): void => {
    clearTimeout(timer)
    observer.disconnect()
    listeners.abort()
  }
  const elapse = (): void => {
    // It is over: what happens on the page from now on starts nothing again
    stop()
    onElapsed()
  }
  const follow = (): void => {
    // The wait is over, or was ended: a message the browser had on its way changes nothing any more
    if (listeners.signal.aborted) {
      return
    }
    clearTimeout(timer)
    // The stretch that ends here counts, whether the part is out of sight now or only said again to be in sight
    if (seenSinceMs !== null) {
      leftMs -= performance.now() - seenSinceMs
    }
    const isSeen = seen.page.visibilityState === 'visible' && isOnScreen
    seenSinceMs = isSeen ? performance.now() : null
    timer = isSeen ? setTimeout(elapse, leftMs) : undefined
  }
  const observer = new IntersectionObserver((entries) => {
    isOnScreen = entries.at(-1)?.isIntersecting ?? isOnScreen
    follow()
  })
  follow()
  observer.observe(seen.part)
  seen.page.addEventListener('visibilitychange', follow, {
    signal: listeners.signal,
  })
  return stop
}
