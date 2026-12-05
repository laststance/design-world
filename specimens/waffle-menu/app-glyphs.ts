import type { AppId } from './waffle-model.ts'

/**
 * The strokes of each app's icon, as SVG path data on a 24 by 24 grid. The icons are drawn for this site from plain
 * shapes (a page, a calendar, a folder, a bubble, a grid, a checklist, a tick in a circle, a picture, a padlock): they
 * copy no product's mark.
 */
export const APP_GLYPHS: Readonly<Record<AppId, readonly string[]>> = {
  notes: [
    'M6 4a1 1 0 0 1 1-1h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z',
    'M9 12h6',
    'M9 16h6',
  ],
  calendar: [
    'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z',
    'M4 10h16',
    'M8 3v4',
    'M16 3v4',
  ],
  files: [
    'M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  ],
  chat: [
    'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  ],
  tables: [
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    'M3 10h18',
    'M3 15h18',
    'M9 10v9',
  ],
  forms: [
    'M5 6l1.5 1.5L9 5',
    'M12 6.5h7',
    'M5 13l1.5 1.5L9 12',
    'M12 13.5h7',
    'M12 19h7',
  ],
  tasks: ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M8 12.5l2.8 2.8L16 9.5'],
  photos: [
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    'M8.5 10a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3z',
    'M3 17l5-5 4 4 3-3 6 6',
  ],
  vault: [
    'M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z',
    'M8 11V8a4 4 0 0 1 8 0v3',
  ],
}
