import { describe, expect, it } from 'vitest'

import { filterTocHeadings } from './toc'

describe('filterTocHeadings', () => {
  it('keeps only H2 and H3 headings', () => {
    const headings = [
      { depth: 1, slug: 'title', text: 'Title' },
      { depth: 2, slug: 'one', text: 'One' },
      { depth: 3, slug: 'two', text: 'Two' },
      { depth: 4, slug: 'three', text: 'Three' },
    ]
    expect(filterTocHeadings(headings)).toEqual([
      { depth: 2, slug: 'one', text: 'One' },
      { depth: 3, slug: 'two', text: 'Two' },
    ])
  })

  it('returns an empty array when there are no qualifying headings', () => {
    expect(
      filterTocHeadings([{ depth: 1, slug: 'title', text: 'Title' }])
    ).toEqual([])
    expect(filterTocHeadings([])).toEqual([])
  })
})
