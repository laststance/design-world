import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { runGit } from './git-files.ts'

/** The parts of `.coderabbit.yaml` that this test reads. */
interface CodeRabbitConfiguration {
  readonly reviews: {
    readonly auto_review: { readonly enabled: boolean }
    readonly path_instructions: readonly { readonly path: string }[]
  }
  readonly knowledge_base: {
    readonly code_guidelines: {
      readonly enabled: boolean
      readonly filePatterns: readonly string[]
    }
  }
}

test('has a CodeRabbit configuration in the repository: .coderabbit.yaml is tracked, parses as YAML, reviews every pull request when it opens, and reads the guideline files CLAUDE.md and DESIGN.md, which exist', () => {
  // Arrange
  const trackedFiles = runGit(['ls-files', '--', '.coderabbit.yaml']).output
  const configuration: CodeRabbitConfiguration = parse(
    readFileSync('.coderabbit.yaml', 'utf8'),
  )

  // Act
  const guidelineFiles =
    configuration.knowledge_base.code_guidelines.filePatterns
  const guidelineFilesThatAreMissing = guidelineFiles.filter(
    (file) => !existsSync(file),
  )

  // Assert
  expect(trackedFiles).toBe('.coderabbit.yaml\n')
  expect(configuration.reviews.auto_review.enabled).toBe(true)
  expect(configuration.knowledge_base.code_guidelines.enabled).toBe(true)
  expect(guidelineFiles).toEqual(['CLAUDE.md', 'DESIGN.md'])
  expect(guidelineFilesThatAreMissing).toEqual([])
  expect(
    configuration.reviews.path_instructions.map((rule) => rule.path),
  ).toContain('**/*')
})
