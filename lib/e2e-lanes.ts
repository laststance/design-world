/**
 * How many lanes the end-to-end tests of a rule of every page are dealt into, each lane a job of CI's matrix
 * (`.github/workflows/e2e.yml`, a slice `lane-1` to `lane-12` of each project).
 *
 * A rule of every page is one test for each ten pages, and the cost of the rule grows with the pages, and with the stops
 * of each page (the page tree lists every entry). Playwright cuts the test list into equal blocks by the number of
 * tests, so the parts of one rule, which stand together in their spec file, would all fall into one shard. Dealing
 * the parts out by their number puts every ninth part of every rule in the same lane, so that each lane holds an equal
 * share of each rule whatever the build holds, and a growing build asks only for more lanes here and in the matrix.
 *
 * Read by `tests/site/built-pages.ts` (the tag of each part's test) and by the guard test of the workflow
 * (`ci-workflows.test.ts`), which fails when the matrix has no job for a lane.
 */
export const E2E_LANES = 12

/** The start of the tag of every lane: a job of the matrix that runs the rest of the suite leaves these tests out. */
export const LANE_TAG_START = '@lane-'

/**
 * Names the lane of the part of a rule of every page that stands at a place in the build's parts, as the tag its test
 * carries (`--grep @lane-3` runs the tests of the third lane).
 *
 * Called by {@link pagesInParts} for each part, so that the parts of every rule are dealt out one after the other.
 *
 * @param partIndex - The part's place among the parts of its rule, counted from 0.
 * @returns The tag of the lane the part belongs to, from `@lane-1` to the last lane.
 *
 * @example
 * ```ts
 * laneTagOf(0) // => '@lane-1'
 * laneTagOf(7) // => '@lane-2'
 * ```
 */
export function laneTagOf(partIndex: number): string {
  return `${LANE_TAG_START}${String((partIndex % E2E_LANES) + 1)}`
}
