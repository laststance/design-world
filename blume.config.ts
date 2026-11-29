import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'blume'
import type { LocalFontConfig } from 'blume/theme/fonts.ts'

import { readCustomProperty } from './lib/custom-property.ts'
import { SITE_DESCRIPTION, SITE_NAME, siteUrlFrom } from './lib/site.ts'

// theme.css holds the palette; the colours Blume's own settings take are read from it, not written twice.
const themeStylesheet = readFileSync(
  new URL('./theme.css', import.meta.url),
  'utf8',
)
const BACKGROUND = readCustomProperty(themeStylesheet, '--bg')
const TEXT = readCustomProperty(themeStylesheet, '--fg')
const SECONDARY_TEXT = readCustomProperty(themeStylesheet, '--fg-2')
const LINE = readCustomProperty(themeStylesheet, '--line')

// The fonts are the woff2 files of the installed Fontsource packages, found through each package by name: the site
// serves them itself, the build fetches nothing, and package.json pins their versions.
const ALBERT_SANS_FILES = new URL(
  'files/',
  import.meta.resolve('@fontsource/albert-sans/package.json'),
)
const GEIST_MONO_FILES = new URL(
  'files/',
  import.meta.resolve('@fontsource/geist-mono/package.json'),
)

const fontFile = (folder: URL, fileName: string): string =>
  fileURLToPath(new URL(fileName, folder))

// Latin only, and only the faces DESIGN.md uses.
const ALBERT_SANS: LocalFontConfig = {
  name: 'Albert Sans',
  variants: [
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-400-normal.woff2'),
      weight: 400,
      style: 'normal',
    },
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-400-italic.woff2'),
      weight: 400,
      style: 'italic',
    },
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-500-normal.woff2'),
      weight: 500,
      style: 'normal',
    },
    {
      src: fontFile(ALBERT_SANS_FILES, 'albert-sans-latin-600-normal.woff2'),
      weight: 600,
      style: 'normal',
    },
  ],
}

const GEIST_MONO: LocalFontConfig = {
  name: 'Geist Mono',
  variants: [
    {
      src: fontFile(GEIST_MONO_FILES, 'geist-mono-latin-400-normal.woff2'),
      weight: 400,
      style: 'normal',
    },
    {
      src: fontFile(GEIST_MONO_FILES, 'geist-mono-latin-500-normal.woff2'),
      weight: 500,
      style: 'normal',
    },
  ],
}

export default defineConfig({
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  content: {
    root: 'content',
  },
  // A static build; the base address is configuration (SITE_URL) and stays unset until a domain is chosen.
  deployment: {
    site: siteUrlFrom(process.env),
  },
  theme: {
    // One dark scheme: no light scheme and no toggle.
    mode: 'dark',
    toggle: false,
    accent: TEXT,
    background: BACKGROUND,
    // The nearest preset to the 14px card radius; theme.css sets the exact value.
    radius: 'lg',
    // Albert Sans for text and headings, Geist Mono for code.
    fonts: {
      display: ALBERT_SANS,
      body: ALBERT_SANS,
      mono: GEIST_MONO,
    },
  },
  seo: {
    // Social cards in the same dark scheme (Blume draws them only once the site has a base address).
    og: {
      palette: {
        accent: TEXT,
        background: BACKGROUND,
        foreground: TEXT,
        muted: SECONDARY_TEXT,
        border: LINE,
      },
    },
  },
})
