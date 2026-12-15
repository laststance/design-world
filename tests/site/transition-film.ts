import type { Page } from '@playwright/test'

/** How one element was drawn at one picture of a film. */
export interface TransitionLook {
  readonly visibility: string
  readonly opacity: number
  readonly transform: string
  /** The layout height, which a scale does not change. */
  readonly heightPx: number
  /** The layout width, which a scale does not change. */
  readonly widthPx: number
  /** The width as it is drawn, in whole pixels: a `scale` or another transform squeezes it, which the layout width does not tell. */
  readonly drawnWidthPx: number
  /** Where the drawn box's left edge stands in the window, in CSS pixels: a `translate` or another transform moves it. */
  readonly drawnLeftPx: number
  /** Where the drawn box's right edge stands in the window, in CSS pixels: a `translate` or another transform moves it. */
  readonly drawnRightPx: number
  /** The computed `background-color`. */
  readonly backgroundColor: string
  /** The length of the longest CSS transition on the element at this picture, in milliseconds: 0 where none runs. */
  readonly transitionMs: number
  /** The first number of the computed `scale` property: 1 where the element has none. */
  readonly scale: number
  /** The computed `filter`, `none` where the element has none. */
  readonly filter: string
  /** The element's `data-active`, which a specimen sets on the shape of its current state; `null` where it has none. */
  readonly active: string | null
  /** The element's `data-shape`; `null` where it has none. */
  readonly shape: string | null
  /** The element's text. */
  readonly text: string
  /** The text of the first `[role="option"]` inside the element: what a list shows at the top; empty where it has none. */
  readonly firstOption: string
}

/** The time between two pictures of a film: what a reader of a 25 frames a second film sees. */
const PICTURE_MS = 40

/** How long a film lasts at most: a change that has not ended by then ends the film mid-way, as a live sample of this length did. */
const FILM_MS = 600

/** The least time the page has to start the transitions of a change after the action: a transition begins on the frame after it. */
const SETTLE_MS = 250

/** How often the page is asked for its transitions while the film is on, so that each is held soon after the change starts it. */
const HOLD_EVERY_MS = 2

/** The fewest frames the page draws after the action before the film is taken: a stalled machine draws them late. */
const SETTLE_FRAMES = 5

/**
 * Films the transitions of a change on their own timeline instead of the frames a machine managed to draw.
 *
 * A film that samples the page on every frame counts what the machine drew, and a loaded machine stalls for a few
 * hundred milliseconds around an action (the Linux runner's WebKit does, right after the first frame of a transition):
 * the whole fade then falls between two frames, and a test of the fade fails on a page that is right. This function holds
 * each transition at its first frame, then sets each one to every 40 ms of its length and looks at the elements, so the
 * pictures are those of a 25 frames a second film with no frame lost.
 *
 * It catches each CSS transition the moment the page starts it and pauses it (the page tells of a transition at its next
 * frame, `transitionrun`, which a stall can put after the end of the transition, so an observer of the page's markup and a
 * timer of 2 ms ask the page for its animations, which makes the page resolve its style and start them), runs `action`, waits until the page has had the time
 * and the frames to start the transitions the action caused, looks at the elements at each picture, and finishes the
 * transitions so the page goes on as it would have. A change with no transition (reduced motion,
 * an instant change) has the two pictures that bound it: the page before the action and the page after it.
 *
 * Called by the specs of the moving specimens that count the pictures of a fade (`combobox.spec.ts`,
 * `hud-panel.spec.ts`, `menu-bar-extra.spec.ts`) or of a slide (the meter's fill, `accordion-meter-menu-bar.spec.ts`);
 * `transition-film.spec.ts` holds what it must find.
 *
 * @param page - The page.
 * @param selector - Selects the elements to look at; each picture holds one look for each element the selector matches then.
 * @param action - What the test does that starts the change.
 * @param options - `isClockHeld`: the test holds the page's clock ({@link holdThePageClock} of `page-clock.ts`), which stops the timers and the
 *   frames that the wait for the transitions to start counts on, so that wait is made here, on the machine's own clock.
 * @returns The pictures in order: the page before the action, then one for each 40 ms of the longest transition (at most
 *   600 ms), then the page after the transitions were finished. A picture is empty while no element matches.
 *
 * @example
 * ```ts
 * const pictures = await filmOfTransitionsWhile(page, '#panel', async () => {
 *   await page.getByRole('button', { name: 'Open' }).click()
 * })
 * pictures.flat().map((look) => look.opacity) // => [0, 0, 0.31, 0.64, 0.87, 1, 1]
 * ```
 */
export async function filmOfTransitionsWhile(
  page: Page,
  selector: string,
  action: () => Promise<void>,
  options: { readonly isClockHeld?: boolean } = {},
): Promise<TransitionLook[][]> {
  // The catcher goes in before the action, so that no transition of the change starts unseen
  const catcher = await page.evaluateHandle(
    ({ watched, holdEveryMs }) => {
      const heldBefore = new Set(document.getAnimations())
      const held: Animation[] = []
      /** How each element the selector matches is drawn now. */
      const look = (): TransitionLook[] =>
        Array.from(document.querySelectorAll(watched)).map((element) => {
          const style = getComputedStyle(element)
          const drawn = element.getBoundingClientRect()
          const transitionLengths = element
            .getAnimations()
            .filter((animation) => animation instanceof CSSTransition)
            .map((transition) =>
              Number(transition.effect?.getTiming().duration),
            )
          return {
            visibility: style.visibility,
            opacity: Number(style.opacity),
            transform: style.transform,
            heightPx: element instanceof HTMLElement ? element.offsetHeight : 0,
            widthPx: element instanceof HTMLElement ? element.offsetWidth : 0,
            drawnWidthPx: Math.round(drawn.width),
            drawnLeftPx: drawn.left,
            drawnRightPx: drawn.right,
            backgroundColor: style.backgroundColor,
            transitionMs: Math.max(0, ...transitionLengths),
            scale: Number.parseFloat(style.scale) || 1,
            filter: style.filter,
            active: element.getAttribute('data-active'),
            shape: element.getAttribute('data-shape'),
            text: element.textContent,
            firstOption:
              element.querySelector('[role="option"]')?.textContent ?? '',
          }
        })
      /** Holds each transition that started since the catcher went in at its first frame. */
      const hold = (): void => {
        // Each animation of the page that is a transition nobody has held yet
        for (const animation of document.getAnimations()) {
          // Only a transition that started after the catcher went in, and that no earlier event held already
          if (
            animation instanceof CSSTransition &&
            !heldBefore.has(animation) &&
            !held.includes(animation)
          ) {
            animation.pause()
            held.push(animation)
          }
        }
      }
      document.addEventListener('transitionrun', hold, true)
      // A transition is created when the page resolves its style, and the page tells of it (`transitionrun`) at its next
      // frame: a machine that stalls between the two has run the whole transition by then. Asking the page for its animations
      // makes it resolve its style, so a timer holds each transition within a few milliseconds of the change.
      const timer = setInterval(hold, holdEveryMs)
      // A change that the page makes in its markup (a state's mark, a class) is told to the observer in the same task, before
      // the next frame: the transitions it starts are held at once, whatever the machine does next
      const observer = new MutationObserver(hold)
      observer.observe(document, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
      })
      return {
        held,
        look,
        before: look(),
        stop: (): void => {
          clearInterval(timer)
          observer.disconnect()
          document.removeEventListener('transitionrun', hold, true)
        },
      }
    },
    { watched: selector, holdEveryMs: HOLD_EVERY_MS },
  )

  await action()
  // A clock that the test holds (`holdThePageClock`) stops the page's timers and its frames, which the wait below counts
  // on: the time the page is given is waited out here, on the machine's own clock, while the observer holds the transitions
  if (options.isClockHeld === true) {
    await page.waitForTimeout(SETTLE_MS)
  }

  const pictures = await catcher.evaluate(
    async (
      film,
      { pictureMs, filmMs, settleMs, settleFrames, isClockHeld },
    ) => {
      // The page draws its frames, so that the transitions of the change have started and been held
      if (!isClockHeld) {
        const settledAt = performance.now() + settleMs
        let frames = 0
        await new Promise<void>((resolve) => {
          const count = (): void => {
            frames += 1
            // Enough frames and enough time have passed
            if (frames >= settleFrames && performance.now() >= settledAt) {
              resolve()
            } else {
              requestAnimationFrame(count)
            }
          }
          requestAnimationFrame(count)
        })
      }
      film.stop()
      // A transition that was cancelled or whose element left the page has no timeline to read
      const running = film.held.filter(
        (animation) =>
          animation.effect !== null &&
          animation.playState !== 'idle' &&
          animation.effect.getComputedTiming().endTime !== undefined,
      )
      const endsAt = Math.min(
        filmMs,
        Math.max(
          0,
          ...running.map((animation) =>
            Number(animation.effect?.getComputedTiming().endTime ?? 0),
          ),
        ),
      )
      const looks = [film.before]
      // With a transition: every picture of the film, from its first frame to its end
      if (running.length > 0) {
        // One picture for each 40 ms, and the end itself
        for (let at = 0; ; at += pictureMs) {
          const time = Math.min(at, endsAt)
          // Every held transition is at the same moment of the change
          for (const animation of running) {
            animation.currentTime = time
          }
          looks.push(film.look())
          // The last picture is the end of the longest transition (or of the film)
          if (time >= endsAt) {
            break
          }
        }
      }
      // The transitions go on to their end, as the page would have taken them
      for (const animation of film.held) {
        // A transition that was cancelled has nothing to finish
        if (animation.playState !== 'idle') {
          animation.finish()
        }
      }
      looks.push(film.look())
      return looks
    },
    {
      pictureMs: PICTURE_MS,
      filmMs: FILM_MS,
      settleMs: SETTLE_MS,
      settleFrames: SETTLE_FRAMES,
      isClockHeld: options.isClockHeld === true,
    },
  )
  await catcher.dispose()
  return pictures
}
