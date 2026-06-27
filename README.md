# VibeXP Blog

The official [VibeXP](https://vibexp.io) blog — product updates, engineering
notes, and prompt-engineering insights. A static [Astro](https://astro.build)
site published to GitHub Pages at **[blog.vibexp.io](https://blog.vibexp.io)**.

It uses the open-source [`@vibexp/design-system`](https://www.npmjs.com/package/@vibexp/design-system)
(the light + dark OKLCH token set) so the blog stays visually consistent with
the VibeXP app, website, and docs. Tailwind CSS v4 is wired as a Vite plugin
(`@tailwindcss/vite`); React islands are used only for interactive UI. Theme is
light + dark, defaulting to the OS `prefers-color-scheme` and applied before
first paint by a synchronous inline `<head>` script (no FOUC).

## Getting started

Requires Node.js 20+.

```bash
npm install        # install dependencies (public npm registry, no auth needed)
npm run dev        # start the local dev server
npm run build      # produce the static site in dist/
npm run preview    # preview the production build locally
npm run typecheck  # astro check (TypeScript)
npm run lint       # eslint
npm run format     # prettier --write
npm run test       # vitest
```

## Writing a post

Add a Markdown or MDX file under `src/content/blog/`, named
`YYYY-MM-DD-<slug>.md`. The date prefix sets the publish date and the rest of the
filename becomes the URL slug (override with a `slug` frontmatter field).

```yaml
---
title: 'Your Post Title'
date: '2026-06-27'
description: One-line summary used for meta description and listings.
tags: [productivity, ai-workflow]
draft: false # drafts and future-dated posts are hidden in production builds
cover:
  image: /assets/blog/cover.png
  alt: Cover image description
---
```

See `src/content.config.ts` for the full frontmatter schema (categories,
keywords, FAQ, structured-data hints, etc.).

## Project structure

```
src/
  components/   UI: layout, post, mdx, seo, and shared ui primitives
  content/blog/ the posts (Markdown / MDX)
  layouts/      page shells
  lib/          post querying, tags, SEO, theme, GTM, mermaid, TOC helpers
  pages/        routes: home, posts/[slug], tags, rss.xml, 404
  styles/       global.css (design-system tokens + Tailwind theme mapping)
public/         static assets, robots.txt, CNAME
```

## Deployment

Pushing to `main` runs `.github/workflows/publish.yml`, which builds the static
site and deploys it to GitHub Pages. `public/CNAME` serves the custom domain
`blog.vibexp.io` at the root (matching `site` in `astro.config.mjs`).

`.github/workflows/ci.yml` builds, lints, type-checks, and tests every pull
request and push to `main`.

### Optional build configuration

| Name | Type | Purpose |
| --- | --- | --- |
| `PUBLIC_SENTRY_DSN` | secret | Enables client-side Sentry error tracking. Absent → Sentry stays off. |
| `SENTRY_AUTH_TOKEN` | secret | Enables Sentry source-map upload. Absent → upload is skipped. |
| `PUBLIC_GTM_ID` | variable | Google Tag Manager container id. Absent → the in-repo public default is used. |

## License

[MIT](./LICENSE)
