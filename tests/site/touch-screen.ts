import { test as base } from '@playwright/test'

/** The Blink settings that make Chromium's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const BLINK_TOUCH_SCREEN =
  '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1'

/**
 * The preferences of Firefox's look and feel that make its one pointer a touch screen (1 is coarse, as 2 is fine and 4
 * hover). Playwright's Firefox has no `isMobile`, so a context alone leaves it a mouse.
 */
const FIREFOX_TOUCH_SCREEN = {
  'ui.primaryPointerCapabilities': 1,
  'ui.allPointerCapabilities': 1,
}

/**
 * The `test` of the files that judge a page on a touch screen as its one pointer, as a tablet's is.
 *
 * It launches each browser with the setting that browser reads: Chromium its Blink settings, Firefox its preferences.
 * WebKit takes the touch screen from the context's `isMobile` and `hasTouch`, and it stops at an argument that is not
 * its own (`browserType.launch: Target page, context or browser has been closed`), so it gets none. The browser is
 * launched once for the file, which is why the setting is here and not in a describe group.
 *
 * Called by `touch.spec.ts`, in place of the test function of `@playwright/test`.
 *
 * @example
 * ```ts
 * import { touchScreenTest as test } from './touch-screen.ts'
 * ```
 */
export const touchScreenTest = base.extend<object, object>({
  launchOptions: [
    async ({ browserName, launchOptions }, use): Promise<void> => {
      // Each browser is given its own setting and no other's
      if (browserName === 'chromium') {
        await use({
          ...launchOptions,
          args: [...(launchOptions.args ?? []), BLINK_TOUCH_SCREEN],
        })
        return
      }
      // Firefox reads preferences, which it takes at launch
      if (browserName === 'firefox') {
        await use({
          ...launchOptions,
          firefoxUserPrefs: {
            ...launchOptions.firefoxUserPrefs,
            ...FIREFOX_TOUCH_SCREEN,
          },
        })
        return
      }
      await use(launchOptions)
    },
    { scope: 'worker' },
  ],
})
