import type {
  FullConfig,
  Reporter,
  Suite,
  TestRun,
} from '@playwright/test/reporter'

import { testsOfOtherShards } from '../../lib/e2e-shard.ts'

/**
 * Deals the suite's tests out to the shards of a run (`E2E_SHARD`) one by one, in place of Playwright's own sharding,
 * which cuts the list into contiguous ranges and so puts the slow tests that lie side by side into a few shards.
 *
 * `playwright.config.ts` names it as a reporter; Playwright calls {@link ShardReporter.preprocess} once, with the
 * whole suite, before any test runs. A run without `E2E_SHARD` (a developer's machine) has no shard and runs everything.
 */
class ShardReporter implements Reporter {
  /**
   * Keeps this run's share of the tests and excludes the rest.
   *
   * @param params - `config`: the resolved configuration, whose `shard` comes from `E2E_SHARD`. `suite`: every test,
   * unsharded. `testRun`: what a reporter may do to the run.
   * @returns Nothing, once the tests of the other shards are excluded.
   * @throws When a test lies in a suite that does not run its tests side by side: dealing them out would split it.
   */
  async preprocess({
    config,
    suite,
    testRun,
  }: {
    config: FullConfig
    suite: Suite
    testRun: TestRun
  }): Promise<void> {
    // No shard asked: the whole suite runs
    if (config.shard === null) {
      return
    }
    const tests = suite.allTests()
    // A serial group must run in one job, and this suite has none: say so before a test is split from its group
    for (const test of tests) {
      // A test in a serial or default suite stays with the tests of its suite
      if (testRun.mode(test.parent) !== 'parallel') {
        throw new Error(
          `${test.title} is not in a suite whose tests run side by side, so it cannot be dealt out to a shard.`,
        )
      }
    }
    // Playwright's contiguous ranges are off: the tests of the other shards leave the run
    testRun.skipSharding()
    // Each test that another shard runs
    for (const other of testsOfOtherShards(tests, config.shard)) {
      testRun.exclude(other)
    }
  }

  /**
   * Tells Playwright that this reporter prints nothing, so that the list reporter's output stays the only one.
   *
   * @returns Always `false`.
   */
  printsToStdio(): boolean {
    return false
  }
}

export default ShardReporter
