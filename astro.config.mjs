import { defineConfig } from 'astro/config'
import { rehypeHeadingIds } from '@astrojs/markdown-remark'
import sentry from '@sentry/astro'
import react from '@astrojs/react'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import rehypeAutolinkHeadings from 'rehype-autolink-headings'
import rehypeExternalLinks from 'rehype-external-links'
import rehypePrettyCode from 'rehype-pretty-code'

// Shiki runs once at build time and emits both palettes as CSS variables
// (--shiki-light* / --shiki-dark*). The active palette is selected purely in CSS
// via the site's `.dark` class (see styles/global.css), so no highlighter JS is
// shipped and toggling the theme never re-highlights.
const prettyCodeOptions = {
  theme: { light: 'github-light', dark: 'github-dark' },
  defaultLang: 'plaintext',
}

// Replaces every ```mermaid fenced block with a `div.mermaid-block` placeholder
// before `rehypePrettyCode` runs, so the diagram source is never syntax-
// highlighted as code. The raw source is stashed on `data-mermaid-source` and
// also kept inside a `<pre class="mermaid-fallback">` so the diagram degrades to
// readable text without JS; the MermaidRenderer island replaces it on the
// client. Implemented as a rehype plugin (not an MDX component override) so it
// applies uniformly to both `.md` and `.mdx` posts, mirroring rehypeWrapTables.
function rehypeMermaid() {
  const collectText = node => {
    if (node.type === 'text') return node.value
    if (!Array.isArray(node.children)) return ''
    return node.children.map(collectText).join('')
  }

  const isMermaidPre = node => {
    if (node.type !== 'element' || node.tagName !== 'pre') return false
    const code = node.children?.find(
      child => child.type === 'element' && child.tagName === 'code'
    )
    const className = code?.properties?.className
    return Array.isArray(className) && className.includes('language-mermaid')
  }

  const toMermaidBlock = node => {
    const source = collectText(node)
    return {
      type: 'element',
      tagName: 'div',
      properties: {
        className: ['mermaid-block'],
        'data-mermaid-source': source,
      },
      children: [
        {
          type: 'element',
          tagName: 'pre',
          properties: { className: ['mermaid-fallback'] },
          children: [
            {
              type: 'element',
              tagName: 'code',
              properties: {},
              children: [{ type: 'text', value: source }],
            },
          ],
        },
      ],
    }
  }

  const walk = node => {
    if (!Array.isArray(node.children)) return
    node.children = node.children.map(child => {
      if (isMermaidPre(child)) return toMermaidBlock(child)
      if (child.type === 'element' || child.type === 'root') walk(child)
      return child
    })
  }

  return tree => walk(tree)
}

// Wraps every markdown/MDX <table> in a horizontally scrollable container so
// wide tables scroll on small screens instead of breaking the page layout.
// Implemented as a rehype plugin (not an MDX component override) so it applies
// uniformly to both `.md` and `.mdx` posts.
function rehypeWrapTables() {
  const wrap = node => {
    if (!Array.isArray(node.children)) return
    node.children = node.children.map(child => {
      if (child.type === 'element' && child.tagName === 'table') {
        return {
          type: 'element',
          tagName: 'div',
          properties: {
            className: ['table-wrapper'],
            role: 'region',
            'aria-label': 'Scrollable table',
            tabIndex: 0,
          },
          children: [child],
        }
      }
      // Only descend into container nodes; skip text/raw leaves so the tree is
      // walked once and child arrays aren't rebuilt at every level.
      if (child.type === 'element' || child.type === 'root') wrap(child)
      return child
    })
  }
  return tree => wrap(tree)
}

export default defineConfig({
  site: 'https://blog.vibexp.io',
  output: 'static',
  integrations: [
    // Client-side error tracking. Init (DSN from PUBLIC_SENTRY_DSN) lives in
    // sentry.client.config.js. The Sentry Vite plugin reads the auth token from
    // the SENTRY_AUTH_TOKEN env var (set by the deploy workflow) and uploads
    // source maps only when it is present; absent locally and in PR builds it
    // skips the upload with a warning, so `npm run build` still succeeds without
    // any Sentry env config. Mirrors docs-site/astro.config.mjs: uses the
    // non-deprecated top-level org/project options (sourceMapsUploadOptions is
    // deprecated in @sentry/astro v10) and deletes generated .map files after
    // upload — the SDK's auto-delete glob only matches client/server adapter
    // output, not a static build's dist/_astro/*.map, so without this the maps
    // would be deployed publicly.
    sentry({
      org: 'shaharia-lab',
      project: 'vibexp-blog',
      sourcemaps: {
        filesToDeleteAfterUpload: ['./dist/**/*.map'],
      },
    }),
    react(),
    mdx(),
    // Drop non-canonical routes from the sitemap. The RSS endpoint is a page in
    // the static output, so without this filter `/rss.xml` would be listed as a
    // crawlable HTML URL. The integration passes fully-qualified URLs to
    // `filter`, so an exact match excludes only the feed itself (not, say, a
    // future post slug that merely contains "rss.xml"). Draft and future-dated
    // posts never reach the build (filtered in `getPublishedPosts`), and the
    // 404 page is excluded by the integration by default.
    sitemap({ filter: page => page !== 'https://blog.vibexp.io/rss.xml' }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // Pre-bundle react-dom/client so the astro-island hydration runtime gets a
    // proper ESM facade with named exports. Without this, Vite's dep optimizer
    // (which already bundles react/react-dom) doesn't discover react-dom/client
    // and serves it as raw CJS, so the islands' `import { createRoot } from
    // 'react-dom/client'` fails in dev with "does not provide an export named
    // 'createRoot'" and ThemeToggle/MobileMenu never hydrate.
    optimizeDeps: { include: ['react-dom/client'] },
  },
  markdown: {
    // rehype-pretty-code owns syntax highlighting; disable Astro's built-in
    // Shiki pass so the two highlighters don't both process code blocks.
    syntaxHighlight: false,
    rehypePlugins: [
      // Must run before rehypePrettyCode so ```mermaid blocks are pulled out as
      // diagram placeholders instead of being syntax-highlighted as code.
      rehypeMermaid,
      [rehypePrettyCode, prettyCodeOptions],
      rehypeWrapTables,
      // rehypeHeadingIds is the same slugger Astro uses to build the `headings`
      // export the TOC consumes, so anchors and TOC links always match. It must
      // run before autolink so the ids exist when anchors are injected.
      rehypeHeadingIds,
      [
        rehypeAutolinkHeadings,
        {
          behavior: 'append',
          properties: {
            className: ['heading-anchor'],
            ariaHidden: 'true',
            tabIndex: -1,
          },
          content: { type: 'text', value: '#' },
        },
      ],
      [
        rehypeExternalLinks,
        {
          target: '_blank',
          rel: ['noopener', 'noreferrer'],
          properties: { className: ['external-link'] },
        },
      ],
    ],
  },
})
