import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { projectFiles } from './git-files.ts'
import { loadCatalog, specimenFile } from './lib/catalog.ts'

/** The texts of a variant file that are written for readers, which no source file may copy. */
interface VariantTexts {
  readonly prompt: string
  readonly keptBecause: string
}

test("builds every variant on one shared shell and keeps each variant's texts in its file: every specimen imports AppScreen from specimens/shared/, no source file holds a Prompt or a reason, and fallow dupes runs at its defaults in pnpm verify and in CI", () => {
  // Arrange
  const files = projectFiles()
  const manifest: { scripts: Record<string, string> } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  )
  const fallowConfiguration: Record<string, unknown> = JSON.parse(
    readFileSync('.fallowrc.json', 'utf8'),
  )
  const workflow: { jobs: Record<string, { steps: { run?: string }[] }> } =
    parse(readFileSync('.github/workflows/fallow.yml', 'utf8'))
  const variantFiles = files.filter((file) =>
    /^variants\/[^/]+\/[^/]+\.json$/u.test(file),
  )
  // Source code, with the tests left out: a test may hold a text as the value it expects
  const sourceFiles = files.filter(
    (file) =>
      /\.(?:ts|tsx|mjs|astro)$/u.test(file) &&
      !/\.(?:test|spec)\.tsx?$/u.test(file),
  )

  // Act
  // A static specimen (.html) is markup with no imports, so only the React ones take the shell
  const reactSpecimenFiles = loadCatalog()
    .variants.map((variant) => specimenFile(variant))
    .filter((file) => file.endsWith('.tsx'))
  const specimensWithoutTheShell = reactSpecimenFiles.filter(
    (file) =>
      !readFileSync(file, 'utf8').includes("from '../shared/AppScreen.tsx'"),
  )
  const writtenTexts = variantFiles.flatMap((file) => {
    const variant: VariantTexts = JSON.parse(readFileSync(file, 'utf8'))
    return [variant.prompt, variant.keptBecause]
  })
  const sourceFilesHoldingAText = sourceFiles.filter((file) => {
    const source = readFileSync(file, 'utf8')
    return writtenTexts.some((text) => source.includes(text))
  })
  const dupesCommands = (workflow.jobs.dupes?.steps ?? []).flatMap((step) =>
    step.run === undefined ? [] : [step.run],
  )
  const verifyCommands = (manifest.scripts.verify ?? '')
    .split('&&')
    .map((command) => command.trim())

  // Assert
  // A scan that found no specimen and no variant would pass on nothing
  expect(reactSpecimenFiles.length).toBeGreaterThan(0)
  expect(variantFiles.length).toBeGreaterThan(0)
  expect(specimensWithoutTheShell).toEqual([])
  expect(sourceFilesHoldingAText).toEqual([])
  expect(manifest.scripts.dupes).toBe('fallow dupes --fail-on-issues')
  expect(verifyCommands).toContain('pnpm dupes')
  expect(dupesCommands).toEqual(['pnpm dupes'])
  expect(fallowConfiguration).not.toHaveProperty('duplicates')
})
