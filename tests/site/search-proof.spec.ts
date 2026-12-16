import { expect, test } from '@playwright/test'

import { shardOfTestAt } from '../../lib/e2e-shard.ts'
import { readProof, readQuestions } from '../../lib/search-proof.ts'

/**
 * How many results the search dialog lists: every page of the search's pool, Blume's `RESULT_POOL`, which the filter
 * chips count (#807; it listed the first twelve, Blume's `SEARCH_LIMIT`, before).
 */
const DIALOG_ROWS = 48

/** How long a result may take to appear after a question is typed. */
const RESULT_TIMEOUT_MS = 5_000

/**
 * How many parts the proof's questions are dealt out to, one by one, each part a test of its own at a test's own 30 s.
 * The 180 questions in one test took up to 120 s of its 180 s on CI's iPhone (#1061), some 0.6 s a question; each part
 * opens the dialog and waits for its two meaning files once, which took a test of the meaning layer 6.3 s at the most on
 * CI, then asks its ten questions.
 */
const QUESTION_PARTS = 18

/** The proof's questions as the results record them: an entry, a language, the rank and the first three pages. */
const RECORDED = readProof().questions

/**
 * The search proof's results (`lib/search-results.json`) are the ones the real search box gives. Each active question
 * is typed into the box of the built site, in a browser; the rows of the dialog must hold the same first three pages the
 * proof recorded, and its entry at the rank the proof recorded as long as that is within the twelve rows the dialog
 * lists. A change of an entry, of a question, of the search or of the page's text that moves a result fails it, and so
 * does a proof that was never written again: run `pnpm search:proof` and commit the file. The questions are dealt out
 * to the parts of {@link QUESTION_PARTS}, so that every question is asked in exactly one test.
 */
// Each part of the questions, a test of its own
for (let part = 1; part <= QUESTION_PARTS; part += 1) {
  const questions = RECORDED.filter(
    (_question, place) => shardOfTestAt(place, QUESTION_PARTS) === part,
  )
  test(`the search box answers each question of part ${String(part)} of ${String(QUESTION_PARTS)} of the search proof with the pages the proof recorded`, async ({
    page,
  }) => {
    // Arrange
    // The results hold ids and no words: the words typed come from the frozen questions, by entry and language
    const textOf = new Map(
      readQuestions().map((question) => [
        `${question.entry}:${question.language}`,
        question.text,
      ]),
    )
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    const searchBox = page.getByRole('combobox', { name: 'Search' })
    await expect(searchBox).toBeVisible()
    // The proof was ranked by the words and the meaning layer, which the dialog fetches once it has opened: the first
    // question waits for the file, so that every answer is the fused one and none is put in order again under the poll
    await page.waitForFunction(
      () =>
        performance.getEntriesByName('blume-search-meaning-ready').length > 0,
    )
    // A question that holds a Japanese character is ranked with the Japanese table too, which the dialog fetches the first
    // time such a question is typed: one is typed first, and the questions are asked once the table has been read
    await searchBox.fill('日本語')
    await page.waitForFunction(
      () =>
        performance.getEntriesByName('blume-search-japanese-ready').length > 0,
    )
    const rows = page.locator('[data-blume-search-results] a')
    const routesInDialog = async () =>
      rows.evaluateAll((links) =>
        links.map(
          (link) =>
            new URL(link.getAttribute('href') ?? '', 'http://x').pathname,
        ),
      )
    const disagreements: string[] = []

    // Act
    // Each question is typed in turn, and the dialog is given time to show what the search ranked
    for (const result of questions) {
      await searchBox.fill(
        textOf.get(`${result.entry}:${result.language}`) ?? '',
      )
      await expect
        .poll(async () => (await routesInDialog()).slice(0, 3), {
          timeout: RESULT_TIMEOUT_MS,
        })
        .toEqual(result.top3)
        .catch(() => undefined)
      // The rows past the twelfth come once the first are on screen, the link that ends the list with the last of them
      await expect(page.locator('[data-blume-search-browse]'))
        .toBeAttached({ timeout: RESULT_TIMEOUT_MS })
        .catch(() => undefined)
      const routes = await routesInDialog()
      const position = routes.indexOf(result.address)
      const rankInDialog = position === -1 ? null : position + 1
      const rankRecorded =
        result.rank !== null && result.rank <= DIALOG_ROWS ? result.rank : null
      // The first three pages and the rank must both be the recorded ones
      if (
        routes.slice(0, 3).join(' ') !== result.top3.join(' ') ||
        rankInDialog !== rankRecorded
      ) {
        const disagreement = `${result.entry}:${result.language} recorded rank ${result.rank} and ${result.top3.join(', ')}; the box gave rank ${rankInDialog} and ${routes.slice(0, 3).join(', ')}`
        disagreements.push(disagreement)
        // A wrong answer costs its waits, so a part of many runs out of its time: the report still lists each one found
        test
          .info()
          .annotations.push({ type: 'disagreement', description: disagreement })
      }
    }

    // Assert
    // A part that asked no question would pass on nothing
    expect(questions).not.toHaveLength(0)
    expect(disagreements).toEqual([])
  })
}
