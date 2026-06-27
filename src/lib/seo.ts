// Pure, runtime-agnostic SEO helpers. Astro components feed these the page's
// `Astro.site` so the same builders work in `astro build` and in Vitest, where
// there is no content/runtime. Each builder returns a plain schema.org object
// (without `@context` — `JsonLd.astro` adds it) and omits optional fields whose
// source frontmatter is absent, so no `null`/`undefined` leaks into the output.

/**
 * Site-wide SEO constants. `origin` mirrors `site` in `astro.config.mjs` and is
 * the fallback origin when a relative path must be made absolute without a
 * runtime `Astro.site`. `defaultOgImage` is the branded 1200×630 fallback used
 * when a post has no `cover`.
 */
export const SITE = {
  origin: 'https://blog.vibexp.io',
  name: 'VibeXP Blog',
  description:
    'Product updates, engineering notes, and prompt-engineering insights from the VibeXP team.',
  defaultOgImage: '/og-image.png',
  organization: {
    name: 'VibeXP',
    url: 'https://vibexp.io',
    logo: '/logo.svg',
  },
  person: {
    name: 'VibeXP',
    url: 'https://vibexp.io',
  },
} as const

/** Resolves a relative or absolute path to an absolute URL against `site`. */
export function toAbsoluteUrl(path: string, site: string | URL): string {
  return new URL(path, site).href
}

/**
 * Returns the absolute OG image URL for a page: the post `cover` image when
 * set, otherwise the branded site default. Always absolute so social crawlers
 * resolve it correctly.
 */
export function resolveOgImage(
  site: string | URL,
  coverImage?: string
): string {
  return toAbsoluteUrl(coverImage ?? SITE.defaultOgImage, site)
}

/** A schema.org node without the top-level `@context` (added by `JsonLd`). */
export type SchemaObject = Record<string, unknown>

// U+2028/U+2029 are valid in JSON strings but break inline `<script>` because
// JS treats them as line terminators. Built from char codes so no invisible
// separator ever lives in source.
const LINE_SEPARATOR = String.fromCharCode(0x2028)
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029)

const JSON_LD_ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  [LINE_SEPARATOR]: '\\u2028',
  [PARAGRAPH_SEPARATOR]: '\\u2029',
}

const JSON_LD_UNSAFE = new RegExp(
  `[<>&${LINE_SEPARATOR}${PARAGRAPH_SEPARATOR}]`,
  'g'
)

/**
 * Serializes a value to JSON and escapes the characters that would let it break
 * out of an inline `<script>` element (`<`, `>`, `&`) or terminate a JS string
 * (U+2028/U+2029). The result is safe to emit verbatim inside
 * `<script type="application/ld+json">`.
 */
export function escapeJsonLd(value: unknown): string {
  // JSON.stringify returns `undefined` (not a string) for undefined, functions,
  // and symbols; emit valid empty JSON rather than throwing in `.replace`.
  const json = JSON.stringify(value) ?? 'null'
  return json.replace(JSON_LD_UNSAFE, char => JSON_LD_ESCAPES[char])
}

/** Frontmatter `publisherType` resolves to one of these schema.org types. */
export type PublisherType = 'Organization' | 'Person'

/**
 * Builds the site-wide publisher node. Defaults to `Organization`; a post may
 * opt into `Person` via `schema.publisherType`. Any value other than `Person`
 * (including `undefined`) yields an `Organization`.
 */
export function buildOrganizationOrPerson(
  publisherType: string | undefined,
  site: string | URL
): SchemaObject {
  if (publisherType === 'Person') {
    return {
      '@type': 'Person',
      name: SITE.person.name,
      url: SITE.person.url,
    }
  }
  return {
    '@type': 'Organization',
    name: SITE.organization.name,
    url: SITE.organization.url,
    logo: toAbsoluteUrl(SITE.organization.logo, site),
  }
}

/** Input for {@link buildBlogPosting}; dates are real `Date`s from frontmatter. */
export interface BlogPostingInput {
  /** Absolute canonical URL of the post. */
  url: string
  title: string
  description: string
  datePublished: Date
  dateModified?: Date
  /** Absolute image URL (already resolved through {@link resolveOgImage}). */
  image?: string
  keywords?: string[]
  publisherType?: string
}

/**
 * Builds a `BlogPosting` node. `dateModified` and `keywords` are omitted when
 * absent; `image` falls back to nothing rather than emitting `undefined`.
 */
export function buildBlogPosting(
  input: BlogPostingInput,
  site: string | URL
): SchemaObject {
  const publisher = buildOrganizationOrPerson(input.publisherType, site)
  const node: SchemaObject = {
    '@type': 'BlogPosting',
    headline: input.title,
    description: input.description,
    datePublished: input.datePublished.toISOString(),
    url: input.url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': input.url },
    author: publisher,
    publisher,
  }
  if (input.dateModified) {
    node.dateModified = input.dateModified.toISOString()
  }
  if (input.image) {
    node.image = input.image
  }
  if (input.keywords && input.keywords.length > 0) {
    node.keywords = input.keywords
  }
  return node
}

/** A single breadcrumb trail entry; `url` must already be absolute. */
export interface BreadcrumbItem {
  name: string
  url: string
}

/**
 * Builds a `BreadcrumbList` from an ordered trail (e.g. Home → tag → post).
 * Positions are 1-based per schema.org.
 */
export function buildBreadcrumbList(items: BreadcrumbItem[]): SchemaObject {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

/** A single FAQ entry from post frontmatter. */
export interface FaqEntry {
  q: string
  a: string
}

/**
 * Builds a `FAQPage` from the `faq` frontmatter, or returns `null` when there
 * are no entries so callers omit the node entirely.
 */
export function buildFaqPage(faq: FaqEntry[] | undefined): SchemaObject | null {
  if (!faq || faq.length === 0) return null
  return {
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }
}

/** A single step in a {@link HowToInput}. */
export interface HowToStepInput {
  name?: string
  text: string
  url?: string
  image?: string
}

/** Typed view of the open-ended `howTo` frontmatter consumed by builders. */
export interface HowToInput {
  name?: string
  description?: string
  totalTime?: string
  steps?: HowToStepInput[]
}

function isHowToStep(value: unknown): value is HowToStepInput {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { text?: unknown }).text === 'string'
  )
}

/**
 * Narrows the open-ended `howTo` frontmatter (declared as a passthrough object
 * in the content schema) into the typed shape the builder needs, dropping any
 * step that lacks the required `text`.
 */
export function parseHowToInput(value: unknown): HowToInput | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const raw = value as Record<string, unknown>
  const result: HowToInput = {}
  if (typeof raw.name === 'string') result.name = raw.name
  if (typeof raw.description === 'string') result.description = raw.description
  if (typeof raw.totalTime === 'string') result.totalTime = raw.totalTime
  if (Array.isArray(raw.steps)) {
    const steps = raw.steps.filter(isHowToStep)
    if (steps.length > 0) result.steps = steps
  }
  return result
}

/**
 * Builds a `HowTo` node, or returns `null` when the required `name` and at
 * least one step are missing — schema.org requires both, and emitting a partial
 * node fails the Rich Results Test.
 */
export function buildHowTo(howTo: HowToInput | undefined): SchemaObject | null {
  if (!howTo?.name || !howTo.steps || howTo.steps.length === 0) return null
  const node: SchemaObject = {
    '@type': 'HowTo',
    name: howTo.name,
    step: howTo.steps.map(step => {
      const stepNode: SchemaObject = { '@type': 'HowToStep', text: step.text }
      if (step.name) stepNode.name = step.name
      if (step.url) stepNode.url = step.url
      if (step.image) stepNode.image = step.image
      return stepNode
    }),
  }
  if (howTo.description) node.description = howTo.description
  if (howTo.totalTime) node.totalTime = howTo.totalTime
  return node
}
