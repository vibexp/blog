# AGENTS.md

Guidance for working in this repository.

## What this is

The VibeXP blog: a **static Astro site** deployed to GitHub Pages at
`blog.vibexp.io`. Astro (`output: 'static'`) renders Markdown/MDX posts at build
time; React is used only for small interactive islands. Styling is Tailwind CSS
v4 (Vite plugin) on top of the open-source `@vibexp/design-system` token set.

## Commands

```bash
npm ci             # install dependencies (no auth needed — all deps are public)
npm run dev        # local dev server
npm run build      # static build -> dist/
npm run typecheck  # astro check (run after touching types/content schema)
npm run lint       # eslint
npm run test       # vitest (lib helpers are unit-tested)
npm run format     # prettier --write
npm run format:check # prettier --check
```

CI (`.github/workflows/ci.yml`) runs build + lint + typecheck + test. Match it
locally before pushing.

## Git hooks

Install hooks once after cloning:

```bash
pre-commit install --install-hooks
```

`.pre-commit-config.yaml` runs Prettier format check, ESLint, `astro check`,
Vitest, Gitleaks secret scanning, `no-eslint-disable` guard on `src/`, and
general repository hygiene checks (whitespace, EOF, YAML/JSON, large files,
merge/case conflict, and direct-commit guard on `main`). Keep it in sync with
`.github/workflows/ci.yml`.

## Architecture

- **Content** lives in `src/content/blog/*.{md,mdx}`. The collection schema is
  `src/content.config.ts`. Posts are named `YYYY-MM-DD-<slug>.md`.
- **Post access goes through `src/lib/posts.ts`**, never `getCollection`
  directly: it resolves the public slug (frontmatter `slug` wins, else the
  filename's `YYYY-MM-DD-` prefix is stripped) and filters out drafts and
  future-dated posts in production. Use these helpers so slug/visibility rules
  stay consistent across pages and RSS.
- **Routes** are in `src/pages/`: home + pagination (`[...page].astro`),
  `posts/[slug].astro`, tag pages (`tags/`), `rss.xml.ts`, `404.astro`.
- **`src/lib/`** holds focused, tested helpers: posts, tags/slugify, seo,
  theme, gtm, mermaid, toc, code-block, cookie-consent. Prefer extending these
  over inlining logic in `.astro` files; add/adjust the matching `*.test.ts`.
- **Theme**: light/dark via a `.dark` class on `<html>`, set pre-paint by an
  inline script (`src/scripts/theme-init.ts`) keyed off `prefers-color-scheme`
  and `localStorage` (`vibexp-blog-theme`). Don't introduce theme flashes.

## Styling / design system

- `src/styles/global.css` is the single entry CSS. It imports the design-system
  tokens (`@vibexp/design-system/tokens.css`, `/typography.css`) and maps them
  to Tailwind v4 utilities in an `@theme inline` block. **Tailwind v4 only scans
  `@theme` blocks in the entry file** — keep that block here.
- Use design tokens (CSS variables / Tailwind utilities), not hardcoded colors,
  so light/dark and brand consistency hold.

## Conventions

- Match the surrounding code: the codebase favors small, single-purpose modules
  with explanatory comments on the non-obvious "why".
- TypeScript throughout; keep `npm run typecheck` clean.
- React islands only for genuine interactivity; prefer `.astro` for static UI.

## Deploy & config

- Push to `main` -> `.github/workflows/publish.yml` builds and deploys to GitHub
  Pages. `public/CNAME` (`blog.vibexp.io`) + `site` in `astro.config.mjs` must
  agree; the custom domain serves at root, so no Astro `base` path.
- Optional build inputs (safe to omit): `PUBLIC_SENTRY_DSN` + `SENTRY_AUTH_TOKEN`
  (secrets) for Sentry; `PUBLIC_GTM_ID` (variable) for GTM, which otherwise
  falls back to the public default in `src/lib/gtm.ts`.
- `astro.config.mjs` carries a Sentry org reference and a custom rehype mermaid
  pipeline — read its comments before changing the markdown/build config.
