/**
 * Puts focus on the control of the editor that carries a focus key (`data-focus-key`), which the editor does once the rows
 * a keyboard action added or removed are on the page.
 *
 * The editor calls it after its `flushSync` of an add or a remove, with the key {@link focusKeyAfterAction} chose.
 *
 * @param root - The element that holds the editor; `null` before it is mounted.
 * @param key - The focus key of the control, such as `r100:criterion`.
 *
 * @example
 * ```ts
 * focusControl(rootRef.current, 'r100:criterion')
 * ```
 */
export function focusControl(root: HTMLElement | null, key: string): void {
  // The attribute value is built from ids and fixed words, so it needs no escaping; preventScroll keeps the pressed button still
  root
    ?.querySelector<HTMLElement>(`[data-focus-key="${key}"]`)
    ?.focus({ preventScroll: true })
}
