import { join } from 'node:path'

import { defineConfig, devices } from '@playwright/test'

import { thisMachineAddress } from '../../lib/this-machine.ts'

/**
 * The port of the instance a journey drives, which `verify.sh launch` serves. A port and no address: a journey can drive
 * this machine alone, never the deployed site, which bills each request.
 */
const VERIFY_PORT = process.env.VERIFY_PORT ?? ''

/** The folder of one run's evidence, which `verify.sh run` makes outside the repository. */
const EVIDENCE_FOLDER = process.env.VERIFY_EVIDENCE ?? ''

// A journey run by hand would drive no site and write its evidence nowhere: verify.sh sets both
if (VERIFY_PORT === '' || EVIDENCE_FOLDER === '') {
  throw new Error(
    'Run a journey with .claude/skills/verify/verify.sh run <journey>: it sets VERIFY_PORT and VERIFY_EVIDENCE.',
  )
}

/** A journey tagged `@touch` runs on a device with a touch screen alone. */
const TOUCH_ONLY = /@touch/u

/** A journey tagged `@desktop` runs in a desktop's window, with a mouse and a keyboard, alone. */
const DESKTOP_ONLY = /@desktop/u

// The configuration of a journey: the five devices of the end-to-end suite under the same names, one journey at a
// time, and a video, a trace and a last picture of every journey in the run's evidence folder. No server is started:
// the instance is the skill's (`verify.sh launch`), so that it outlives a run and two runs can share it.
export default defineConfig({
  testDir: process.env.VERIFY_JOURNEYS ?? './journeys',
  testMatch: '*.journey.ts',
  outputDir: join(EVIDENCE_FOLDER, 'playwright'),
  forbidOnly: true,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: join(EVIDENCE_FOLDER, 'report.json') }],
    ['html', { open: 'never', outputFolder: join(EVIDENCE_FOLDER, 'report') }],
  ],
  use: {
    baseURL: thisMachineAddress(VERIFY_PORT),
    video: 'on',
    trace: 'on',
    screenshot: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: devices['Desktop Chrome'],
      grepInvert: TOUCH_ONLY,
    },
    {
      name: 'firefox',
      use: devices['Desktop Firefox'],
      grepInvert: TOUCH_ONLY,
    },
    { name: 'webkit', use: devices['Desktop Safari'], grepInvert: TOUCH_ONLY },
    { name: 'iphone', use: devices['iPhone 15'], grepInvert: DESKTOP_ONLY },
    { name: 'ipad', use: devices['iPad Pro 11'], grepInvert: DESKTOP_ONLY },
  ],
})
