/** The attribute a row carries, with its event's id: the page finds the row to focus by it. */
const ROW_ATTRIBUTE = 'data-event-id'

/** The attribute of the two elements that take focus when the control that held it is replaced. */
const ANCHOR_ATTRIBUTE = 'data-focus-anchor'

/** The elements that can take the focus that a replaced control leaves behind. */
type FocusAnchor = 'heading' | 'load-more'

/**
 * Puts keyboard focus on the row of an event, which is where the reader goes on after new events are shown or older
 * ones are loaded: the control that held focus (the banner, or Load earlier at the end of the history) is gone, and a
 * row that stays in the tab order only by being focused on purpose is the next thing to read.
 *
 * The specimen calls it from an effect when the model's state holds a focus request.
 *
 * @param root - The element that holds the feed.
 * @param eventId - The id of the event whose row takes focus.
 *
 * @example
 * ```ts
 * focusRow(root, 'e7') // the row of event e7 has focus
 * ```
 */
export function focusRow(root: ParentNode | null, eventId: string): void {
  root?.querySelector<HTMLElement>(`[${ROW_ATTRIBUTE}="${eventId}"]`)?.focus()
}

/**
 * Puts keyboard focus on a fixed place of the feed. After Try again the button the reader pressed is replaced by the
 * loading state, so focus goes to the feed's heading (a reload) or to the Load earlier button that took its place.
 *
 * @param root - The element that holds the feed.
 * @param anchor - Which anchor takes focus.
 *
 * @example
 * ```ts
 * focusAnchor(root, 'heading') // the feed's heading has focus
 * ```
 */
export function focusAnchor(
  root: ParentNode | null,
  anchor: FocusAnchor,
): void {
  root?.querySelector<HTMLElement>(`[${ANCHOR_ATTRIBUTE}="${anchor}"]`)?.focus()
}
