// Pure table-of-contents helpers. Kept free of `astro:content` imports so the
// client islands that build a TOC can import this without dragging the
// server-only content module into the browser bundle.

/** The minimal heading shape consumed by the table of contents. */
export interface TocHeading {
  depth: number
  slug: string
  text: string
}

/**
 * Keeps only the H2/H3 headings used to build a table of contents, dropping the
 * page title (H1) and anything deeper. Pure so the depth filter is unit-tested.
 */
export function filterTocHeadings(headings: TocHeading[]): TocHeading[] {
  return headings.filter(h => h.depth === 2 || h.depth === 3)
}
