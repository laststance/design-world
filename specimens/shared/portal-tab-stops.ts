/**
 * Puts one element's `tabindex` back to the value Base UI saved in `data-tabindex`, or removes `tabindex` when it had
 * none.
 *
 * Called by {@link giveBackTabStops}.
 *
 * @param control - An element inside the popover portal carrying `data-tabindex`.
 */
function restoreTabIndex(control: HTMLElement): void {
  const tabIndex = control.dataset.tabindex ?? ''
  delete control.dataset.tabindex
  // A control that had no tabindex of its own gets none back
  if (tabIndex === '') {
    control.removeAttribute('tabindex')
  } else {
    control.setAttribute('tabindex', tabIndex)
  }
}

/**
 * Gives a non-modal popover's controls and focus guards back their places in the Tab order, which Base UI took while a
 * nested dialog or menu held the focus. A non-modal popover's portal takes its controls out of the Tab order
 * (`tabindex="-1"`, the old value kept in `data-tabindex`) when the focus leaves for another portal, and gives them back
 * only on a focus that comes in from a named element. When a nested dialog or menu returns the focus after its own
 * focused control has gone, `relatedTarget` is null, so Base UI 1.9 leaves every control of the open panel out of the
 * Tab order and Tab passes over the panel (#1131, #1133; Base UI's own fix, mui/base-ui#6339, is not released yet). Once
 * Base UI gives them back itself, nothing is left here to give back.
 *
 * Called when a popup nested inside a non-modal popover closes.
 *
 * @param panel - The open popover popup element, or `null` when it is not mounted.
 *
 * @example
 * ```ts
 * giveBackTabStops(panelRef.current)
 * ```
 */
export function giveBackTabStops(panel: HTMLElement | null): void {
  // Without an open panel there is no portal to restore
  if (panel === null) {
    return
  }
  const portal = panel.closest<HTMLElement>('[data-base-ui-portal]') ?? panel
  // Each control and focus guard that Base UI took out of the Tab order gets back the tabindex it had, or none
  for (const control of portal.querySelectorAll<HTMLElement>(
    '[data-tabindex]',
  )) {
    // Keep Base UI's own marker on the popup container itself so FloatingFocusManager continues to manage it
    if (control !== panel) {
      restoreTabIndex(control)
    }
  }
}
