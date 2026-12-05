/**
 * How many screens of the article must have been scrolled before the button shows: one. The top of the article is still
 * in view until then, so a way back to it would be a button for nothing.
 */
export const SHOW_AFTER_SCREENS = 1

/** The title of the made-up article. */
export const ARTICLE_TITLE = 'A year of keeping a meadow'

/**
 * The article's paragraphs, written for this site: long enough to scroll the box well past the one screen the button waits
 * for, at a laptop's width and at a phone's.
 */
export const ARTICLE_PARAGRAPHS: readonly string[] = [
  'The meadow behind the allotments was mown for decades before anyone asked what lived in it. The first spring without a mower brought a green haze, then a thousand small stems, and by June the grass stood knee high and full of insects.',
  'Keeping it meant doing less, and doing the little that remained at the right time. Cutting once, in late summer, once the seed had dropped. Raking the clippings away, so that the soil stayed lean and the coarse grasses could not crowd out the flowers.',
  'Volunteers walked the same line every Sunday and wrote down what they found. A yellow rattle that had not been seen before. A bank of knapweed with three kinds of bee on it. A frog under the water butt, who stayed all summer and was named Puddle.',
  'The notebook grew into a table of dates: first bloom, last bloom, first butterfly. Nobody planned a study, but after two seasons the table showed a pattern, and the pattern showed that the early flowers were opening a week sooner than the year before.',
  'Paths were the hardest part. A path worn by feet is a bare stripe that rain turns to mud, and a path never walked disappears under the grass. In the end the club mowed three narrow tracks each month and left everything between them alone.',
  'Children came on a Saturday in July with magnifying glasses and a rule that nothing could be picked. They counted legs, sorted beetles into egg boxes and drew the shapes of seed heads. Several said it was the best field they had ever seen.',
  'Autumn was the cut. A borrowed scythe, six people in a row, a long afternoon of swishing and stopping to sharpen. The hay lay for three days to shed its seed, and then it was forked into piles at the edge, where the hedgehogs found it.',
  'Winter looked like nothing. A brown field with frost on it and a wet smell. But the notebook says the rosettes were already there under the stalks, flat green circles of next year, each waiting for a longer day.',
  'Money was never the issue, since the club had almost none and needed almost none. A flask, a fork, a rake, a notebook. What it needed was people who would come on the cold mornings, and a few always did.',
  'Neighbours who had called it an untidy corner began to bring visitors to see it. A man who had complained about the weeds in the first year turned up with a folding chair and sat there on warm evenings, saying very little.',
  'The second summer was drier, and the flowers were fewer but taller, and the grasshoppers louder. The club learned that a meadow is never the same twice, and that the notes only mean something because there is a year beside them to read against.',
  'In the third year a small plaque went up on the gate, with the date and a list of the plants. It does not say who did the work. The people who did it prefer that, and go on meeting on Sundays at the same bench.',
  'If you want to start a meadow of your own, begin with one square of lawn and stop mowing it. Write down what comes up. Cut it once in late summer, take the clippings away, and do the same thing again next year.',
  'That is all there is to it. The rest is waiting, and walking, and noticing the small change from week to week. By the time you look up, the whole field has quietly become somewhere else.',
]

/**
 * Tells whether the button shows: once the reader has scrolled one screen of the box, and from there to the end.
 *
 * The box's scroll handler calls it on every scroll with the box's own numbers.
 *
 * @param scrollTop - How far the box is scrolled, in pixels.
 * @param viewportHeight - The height of the box's visible part, in pixels: one screen.
 * @returns Whether the button is on the page.
 *
 * @example
 * ```ts
 * isButtonShown(100, 448) // => false
 * isButtonShown(448, 448) // => true
 * ```
 */
export function isButtonShown(
  scrollTop: number,
  viewportHeight: number,
): boolean {
  // A box that has not been scrolled at all never shows it, whatever height it reports
  return scrollTop > 0 && scrollTop >= viewportHeight * SHOW_AFTER_SCREENS
}
