/**
 * The fade at the foot of a box that scrolls downwards on the darkest ground (`neutral-950`), which says that more lies
 * below its edge (`DESIGN.md`, "A scroll area shows that more lies beyond its edge"): a box of 2rem after the box's last
 * child, which sticks to the foot of the box's window and lies over the rows there while more lies below, and stands in
 * its own place under the last row once the box is scrolled to its end, so that the last row stands clear of it. It
 * takes no press. A list that ended on a whole row with more below gave no sign in the stage's windows (#593, #662).
 *
 * The box's own classes add it to a scrolling box whose children stand in a column (a block, or a flex or grid column):
 * the feed, the trail guide, the listbox, the upward combobox list, the vertical tabs and the notice board.
 */
export const FOOT_FADE_ON_NEUTRAL_950_CLASS =
  "after:pointer-events-none after:sticky after:bottom-0 after:block after:h-8 after:shrink-0 after:bg-linear-to-b after:from-transparent after:to-neutral-950 after:content-['']"

/**
 * How tall the fade of {@link FOOT_FADE_ON_NEUTRAL_950_CLASS} is (`after:h-8`): a list that brings the row the keys moved
 * to into view keeps that row this far above its foot, so that the fade never lies over the row or its ring.
 */
export const FOOT_FADE_HEIGHT_PX = 32
