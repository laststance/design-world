import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { runGit } from '../code/git-files.ts'

/** The parts of `.coderabbit.yaml` that this test reads. */
interface CodeRabbitConfiguration {
  readonly reviews: {
    readonly auto_review: {
      readonly enabled: boolean
      readonly labels?: readonly string[]
      readonly description_keyword?: string
    }
    readonly path_instructions: readonly { readonly path: string }[]
  }
  readonly knowledge_base: {
    readonly code_guidelines: {
      readonly enabled: boolean
      readonly filePatterns: readonly string[]
    }
  }
}

test('the CodeRabbit bot starts no review when a pull request opens, since the CodeRabbit CLI reviews the branch before it opens (PR_CYCLE.md, step 4): automatic reviews are off, and no label and no description keyword starts one', () => {
  // Arrange
  const configuration: CodeRabbitConfiguration = parse(
    readFileSync('.coderabbit.yaml', 'utf8'),
  )

  // Act
  const automaticReview = configuration.reviews.auto_review
  // A label with a leading "!" only keeps a pull request out; any other label starts a review while enabled is false
  const labelsThatStartAReview = (automaticReview.labels ?? []).filter(
    (label) => !label.startsWith('!'),
  )

  // Assert
  expect(automaticReview.enabled).toBe(false)
  expect(labelsThatStartAReview).toEqual([])
  expect(automaticReview.description_keyword).toBeUndefined()
})

test('has a CodeRabbit configuration in the repository for the CLI to read: .coderabbit.yaml is tracked, parses as YAML, gives instructions for every path, and reads the guideline files CLAUDE.md and DESIGN.md, which exist', () => {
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
  expect(configuration.knowledge_base.code_guidelines.enabled).toBe(true)
  expect(guidelineFiles).toEqual(['CLAUDE.md', 'DESIGN.md'])
  expect(guidelineFilesThatAreMissing).toEqual([])
  expect(
    configuration.reviews.path_instructions.map((rule) => rule.path),
  ).toContain('**/*')
})
