import Callout from './Callout.astro'
import Figure from './Figure.astro'

// Passed to `<Content components={mdxComponents} />` in the post layout so
// authors can use these directly in `.mdx` posts without importing them, e.g.
// `<Callout type="warning">…</Callout>`. Markdown tables are made responsive
// globally by the `rehypeWrapTables` plugin (see astro.config.mjs), so no
// `table` override is needed here.
export const mdxComponents = {
  Callout,
  Figure,
}

export { Callout, Figure }
