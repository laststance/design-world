import { expect, test } from 'vitest'

import {
  articleSectionsOf,
  decisionContents,
  foldedSectionsOf,
  readingOf,
} from './article-sections.ts'

test('the sections of an article are its second-level headings, each by its id and its words, as the page links them', () => {
  // Arrange
  const articleHtml = [
    '<p>The two drawers look alike at rest.</p>',
    '<h2 id="over-the-page"><a class="blume-heading-anchor" href="#over-the-page">Over the page</a></h2>',
    '<p>An overlay drawer covers part of the page.</p>',
    '<h3 id="on-a-phone">On a phone</h3>',
    '<h2 id="what-does-not-differ"><a class="blume-heading-anchor" href="#what-does-not-differ">What does <em>not</em> differ</a></h2>',
  ].join('\n')

  // Act
  const sections = articleSectionsOf(articleHtml)

  // Assert
  expect(sections).toEqual([
    { id: 'over-the-page', titleHtml: 'Over the page' },
    { id: 'what-does-not-differ', titleHtml: 'What does not differ' },
  ])
})

test('a heading’s words keep the character references the article wrote them with, for a page that writes them out again as they are', () => {
  // Arrange
  const articleHtml =
    '<h2 id="modal-amp-drawer"><a href="#modal-amp-drawer">Modal &amp; drawer: which is &lt;dialog&gt;?</a></h2>'

  // Act
  const sections = articleSectionsOf(articleHtml)

  // Assert
  expect(sections).toEqual([
    {
      id: 'modal-amp-drawer',
      titleHtml: 'Modal &amp; drawer: which is &lt;dialog&gt;?',
    },
  ])
})

test('an article without a second-level heading has no section, and a heading without an id is none: nothing could link to it', () => {
  // Arrange
  const articles = [
    '<p>One paragraph.</p>',
    '<h2>Without an id</h2><p>Text.</p>',
  ]

  // Act
  const sections = articles.map((articleHtml) => articleSectionsOf(articleHtml))

  // Assert
  expect(sections).toEqual([[], []])
})

test('the contents of a decision page list the article’s sections, then Read, Used for and Check, the parts every decision ends with', () => {
  // Arrange
  const articleHtml =
    '<h2 id="over-the-page"><a href="#over-the-page">Over the page</a></h2><p>Text.</p>'

  // Act
  const contents = decisionContents(articleHtml)

  // Assert
  expect(contents).toEqual([
    { id: 'over-the-page', titleHtml: 'Over the page' },
    { id: 'read', titleHtml: 'Read' },
    { id: 'used-for', titleHtml: 'Used for' },
  ])
})

test('the folded layout closes each second-level section under its heading: the summary holds the heading with its id and words and without Blume’s link to itself, and the opening words stay open', () => {
  // Arrange
  const articleHtml = [
    '<p>The two layouts start from the same headings.</p>',
    '<h2 id="contents-beside-the-article"><a class="blume-heading-anchor" href="#contents-beside-the-article">Contents beside the article</a></h2>',
    '<p>A list of the headings stands beside the text.</p>',
    '<h3 id="on-a-phone">On a phone</h3>',
    '<p>The list moves above the article.</p>',
    '<h2 id="what-does-not-differ"><a class="blume-heading-anchor" href="#what-does-not-differ">What does not differ</a></h2>',
    '<table><tr><td>Both</td></tr></table>',
  ].join('')

  // Act
  const folded = foldedSectionsOf(articleHtml)

  // Assert
  expect(folded).toBe(
    [
      '<p>The two layouts start from the same headings.</p>',
      '<details class="decision-fold"><summary><h2 id="contents-beside-the-article">Contents beside the article</h2></summary>',
      '<p>A list of the headings stands beside the text.</p>',
      '<h3 id="on-a-phone">On a phone</h3>',
      '<p>The list moves above the article.</p>',
      '</details>',
      '<details class="decision-fold"><summary><h2 id="what-does-not-differ">What does not differ</h2></summary>',
      '<table><tr><td>Both</td></tr></table>',
      '</details>',
    ].join(''),
  )
})

test('an article with no second-level heading has nothing to fold and stays as it was', () => {
  // Arrange
  const articleHtml = '<p>One paragraph.</p><h3 id="a">A</h3><p>Text.</p>'

  // Act
  const folded = foldedSectionsOf(articleHtml)

  // Assert
  expect(folded).toBe('<p>One paragraph.</p><h3 id="a">A</h3><p>Text.</p>')
})

test('the reading part beside the contents keeps the article as Blume rendered it and lists its sections, and the folded one folds the article and lists none', () => {
  // Arrange
  const articleHtml =
    '<h2 id="over-the-page"><a href="#over-the-page">Over the page</a></h2><p>Text.</p>'

  // Act
  const beside = readingOf('contents-beside', articleHtml)
  const folded = readingOf('sections-folded', articleHtml)

  // Assert
  expect(beside).toEqual({
    articleHtml:
      '<h2 id="over-the-page"><a href="#over-the-page">Over the page</a></h2><p>Text.</p>',
    contents: [
      { id: 'over-the-page', titleHtml: 'Over the page' },
      { id: 'read', titleHtml: 'Read' },
      { id: 'used-for', titleHtml: 'Used for' },
    ],
  })
  expect(folded).toEqual({
    articleHtml:
      '<details class="decision-fold"><summary><h2 id="over-the-page">Over the page</h2></summary><p>Text.</p></details>',
    contents: [],
  })
})
