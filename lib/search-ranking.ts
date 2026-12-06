/**
 * How the site's search ranks: by the words alone, as the dialog does until its meaning layer has arrived, or by the
 * words and the meaning. The names are the ones the search proof records (`lib/search-results.json`), so they stand in a
 * module that imports nothing: the reader of a build's search files (`lib/blume-search.ts`) says which one it gives,
 * and the proof's schema (`lib/search-proof.ts`, which a Playwright spec loads and which must not reach Blume's own
 * files) names the same two.
 */
export const RANKINGS = ['words', 'words and meaning'] as const

/** One way the search ranks ({@link RANKINGS}). */
export type Ranking = (typeof RANKINGS)[number]
