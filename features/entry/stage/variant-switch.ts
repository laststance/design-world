import { isPageAsked } from '../../../lib/page-moves.ts'

import { switchLiveParts } from './live-switch.ts'

/** The attribute `<html>` carries while the stage moves from one variant to another, with the way the reader went
 * as its value; only then does the stage's CSS name the stage's view, and nothing else, for the view transition. */
const SWITCH_ATTRIBUTE = 'data-stage-switch'

/** The way a switch goes along the tabs: to a later variant, or back to an earlier one. */
type SwitchDirection = 'forward' | 'back'

/**
 * Tells which way a switch goes along the tabs, so that the stage's picture can leave and arrive on the right sides.
 *
 * The stage calls it when the reader picks a tab.
 *
 * @param variantIds - The variants' ids, in the order of their tabs.
 * @param fromId - The variant on the stage.
 * @param toId - The variant the reader picked.
 * @returns `back` when the picked tab stands before the current one, else `forward`.
 *
 * @example
 * ```ts
 * switchDirection(['drawer--overlay', 'drawer--push'], 'drawer--push', 'drawer--overlay') // => 'back'
 * ```
 */
export function switchDirection(
  variantIds: readonly string[],
  fromId: string,
  toId: string,
): SwitchDirection {
  return variantIds.indexOf(toId) < variantIds.indexOf(fromId)
    ? 'back'
    : 'forward'
}

/**
 * The newest switch of each page's root. A browser ends a running transition at once when the next one starts, so the
 * end of a switch can come after a newer switch has marked the root: only the newest switch may remove the mark.
 */
const newestSwitchOf = new WeakMap<Element, symbol>()

/** The part of the page's document a switch uses: its elements, and its view transitions where the browser has them. */
interface SwitchablePage extends Pick<ParentNode, 'querySelector'> {
  readonly documentElement: Element
  readonly startViewTransition?: (update: () => void) => {
    readonly finished: Promise<unknown>
    readonly ready: Promise<unknown>
  }
}

/**
 * Switches the stage to another variant, in a view transition when the reader welcomes motion and the browser has
 * view transitions (the stage's CSS slides the pictures the way the reader went); otherwise the switch is instant. It is
 * instant too while another page is on its way ({@link isPageAsked}): a browser runs one view transition at a time, so
 * one of the stage's own would end the router's, whose page would then come without it (and WebKit reports the ended
 * transition as an error that nothing handles).
 * The page stays readable and usable throughout: the browser takes a picture of the stage's view alone, and the rest
 * of the first screen moves as itself ({@link switchLiveParts}), so every other control takes a press all the while.
 * The root carries the way of the switch until that switch's own transition ends, also when a quicker one followed it.
 *
 * The stage calls it when the reader picks a tab, with the update that selects the variant.
 *
 * @param page - The page's document.
 * @param update - Selects the variant, synchronously (the stage flushes React's render inside it).
 * @param allowMotion - Whether the reader welcomes motion (`prefers-reduced-motion: no-preference`).
 * @param direction - The way the switch goes along the tabs.
 *
 * @example
 * ```ts
 * switchVariant(document, () => flushSync(() => select('drawer--push')), true, 'forward')
 * ```
 */
export function switchVariant(
  page: SwitchablePage,
  update: () => void,
  allowMotion: boolean,
  direction: SwitchDirection,
): void {
  // Without motion, without view transitions, or while the router moves to another page, the stage switches at once
  if (
    !allowMotion ||
    typeof page.startViewTransition !== 'function' ||
    isPageAsked(page)
  ) {
    update()
    return
  }
  const root = page.documentElement
  const thisSwitch = Symbol('stage switch')
  newestSwitchOf.set(root, thisSwitch)
  root.setAttribute(SWITCH_ATTRIBUTE, direction)
  const removeMark = (): void => {
    // A newer switch cut this one short: the mark is that switch's own now, and it removes it
    if (newestSwitchOf.get(root) !== thisSwitch) {
      return
    }
    root.removeAttribute(SWITCH_ATTRIBUTE)
    newestSwitchOf.delete(root)
  }
  const transition = page.startViewTransition(() => {
    switchLiveParts(page, update)
  })
  void transition.finished.then(removeMark, removeMark)
  // A newer switch skips this one's animation, which is not an error of anything
  transition.ready.catch(() => undefined)
}
