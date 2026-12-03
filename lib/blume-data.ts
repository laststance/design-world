import data from 'blume:data'

/**
 * Blume's snapshot of the site as a build resolved it: the configuration (the site's address, the search's popular
 * pages), the navigation, the routes, the fonts and the words of Blume's own chrome.
 *
 * The one file of the project that imports `blume:data`, so that a change of that module in a later Blume touches
 * one file ({@link SiteHeader}, {@link SiteLayout} and {@link EntryPage} read it from here while a page renders).
 * Only a build resolves the module: nothing a unit test loads may import this file.
 *
 * @example
 * ```ts
 * blumeData.config.site // => 'https://design-world.example', or null where the build was given no address
 * ```
 */
export const blumeData = data
