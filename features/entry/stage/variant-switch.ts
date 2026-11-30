/** The attribute `<html>` carries while the stage cross-fades from one variant to another; the stage's CSS names
 * the stage's view for the view transition only then, so that a page transition moves the stage with the page. */
const SWITCH_ATTRIBUTE = 'data-stage-switch'

/** The part of the page's document a switch uses: its root, and its view transitions where the browser has them. */
interface SwitchablePage {
  readonly documentElement: Element
  readonly startViewTransition?: (update: () => void) => {
    readonly finished: Promise<unknown>
  }
}

/**
 * Switches the stage to another variant, cross-fading the stage's view when the reader welcomes motion and the
 * browser has view transitions; otherwise the switch is instant. The page stays readable and usable throughout:
 * the update runs at once, and only its picture is animated.
 *
 * The stage calls it when the reader picks a tab, with the update that selects the variant.
 *
 * @param page - The page's document.
 * @param update - Selects the variant, synchronously (the stage flushes React's render inside it).
 * @param allowMotion - Whether the reader welcomes motion (`prefers-reduced-motion: no-preference`).
 *
 * @example
 * ```ts
 * switchVariant(document, () => flushSync(() => select('drawer--push')), true)
 * ```
 */
export function switchVariant(
  page: SwitchablePage,
  update: () => void,
  allowMotion: boolean,
): void {
  // Without motion, or without view transitions, the stage switches at once
  if (!allowMotion || typeof page.startViewTransition !== 'function') {
    update()
    return
  }
  page.documentElement.setAttribute(SWITCH_ATTRIBUTE, '')
  const removeMark = (): void => {
    page.documentElement.removeAttribute(SWITCH_ATTRIBUTE)
  }
  void page.startViewTransition(update).finished.then(removeMark, removeMark)
}
