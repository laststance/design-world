/** The part of a run that one job of CI's matrix takes: the job's number from 1, and how many jobs there are. */
interface Shard {
  readonly current: number
  readonly total: number
}

/**
 * Says which shard runs the test at a place of the suite's list: the tests are dealt out one by one, as cards are.
 *
 * It exists because Playwright's own sharding cuts the list into contiguous ranges, and the slow tests of this suite
 * lie side by side (the touch sweep, the keyboard sweep, the rule tests of every page): on 209 entries one range took
 * 3087 s of tests and another 2 s. Dealing out spreads each kind of test over every shard.
 *
 * @param index - The test's place in the suite's list, from 0, in the order Playwright lists the tests.
 * @param total - How many shards there are.
 * @returns The shard that runs the test, from 1.
 *
 * @example
 * ```ts
 * shardOfTestAt(0, 12) // => 1
 * shardOfTestAt(11, 12) // => 12
 * shardOfTestAt(12, 12) // => 1
 * ```
 */
export function shardOfTestAt(index: number, total: number): number {
  return (index % total) + 1
}

/**
 * Picks the tests that another shard runs, so that the shard's reporter excludes them from this run.
 *
 * Called by the shard reporter (`tests/site/shard-reporter.ts`) before the run starts, once for each job of CI's E2E
 * matrix. Every shard reads the same list from the same build, so each test lands in exactly one shard.
 *
 * @param tests - Every test of the suite, in the order Playwright lists them.
 * @param shard - The shard this run is.
 * @returns The tests of the other shards, in the same order.
 * @throws When the shard is not a whole number from 1 to its total.
 *
 * @example
 * ```ts
 * testsOfOtherShards(['a', 'b', 'c', 'd', 'e'], { current: 2, total: 2 }) // => ['a', 'c', 'e']
 * ```
 */
export function testsOfOtherShards<Test>(
  tests: readonly Test[],
  shard: Shard,
): Test[] {
  // A shard outside 1 to total would run nothing, or everything, without a word
  if (
    !Number.isInteger(shard.total) ||
    !Number.isInteger(shard.current) ||
    shard.current < 1 ||
    shard.current > shard.total
  ) {
    throw new Error(
      `Shard ${String(shard.current)} of ${String(shard.total)} is not a whole number from 1 to the total.`,
    )
  }
  return tests.filter(
    (_test, index) => shardOfTestAt(index, shard.total) !== shard.current,
  )
}
