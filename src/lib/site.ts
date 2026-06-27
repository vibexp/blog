/**
 * Site-wide identity constants shared by the page `<head>` metadata and the RSS
 * feed, so the blog's title, description, and canonical origin are defined once
 * and can never drift between rendered pages and the syndication feed.
 */
export const siteConfig = {
  /** Display title: the `<title>` default and the RSS channel title. */
  title: 'VibeXP Blog',
  /** One-line blurb: the meta-description default and RSS channel description. */
  description:
    'Product updates, engineering notes, and prompt-engineering insights from the VibeXP team.',
  /** Canonical production origin; mirrors `site` in `astro.config.mjs`. */
  url: 'https://blog.vibexp.io',
} as const
