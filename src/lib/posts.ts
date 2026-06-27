// Single entry point for blog content queries. Pages MUST import from here and
// MUST NOT call `getCollection('blog')` directly — draft filtering (prod vs dev)
// and slug resolution only apply when access goes through these helpers.
import { getCollection, type CollectionEntry } from 'astro:content'

/** A single entry from the typed `blog` content collection. */
export type Post = CollectionEntry<'blog'>

const SLUG_RE = /^\d{4}-\d{2}-\d{2}-(.+)$/

/** Posts shown per listing page, shared by the index and tag listings. */
export const POSTS_PER_PAGE = 10

/** A tag with its URL slug and the number of published posts carrying it. */
export interface TagWithCount {
  tag: string
  slug: string
  count: number
}

/**
 * Resolves the public slug for a post: an explicit frontmatter `slug` wins,
 * otherwise the `YYYY-MM-DD-` filename prefix is stripped from the entry id.
 */
export function resolveSlug(post: Post): string {
  if (post.data.slug) return post.data.slug
  const id = stripDirectoryPrefix(post.id)
  const match = id.match(SLUG_RE)
  return match ? match[1] : id
}

/**
 * Newest-first comparator for posts. Extracted as a pure function so the sort
 * order can be unit-tested without the content runtime.
 */
export function byDateDesc(a: Post, b: Post): number {
  return b.data.date.valueOf() - a.data.date.valueOf()
}

/**
 * True when a post is publicly visible at `now`: not a draft and not dated in
 * the future. Clock-injected and pure so the publish rules can be unit-tested
 * without the content runtime or a real `Date.now()`. This is the single
 * definition of "public" shared by every listing, the RSS feed, and the sitemap.
 */
export function isPublished(post: Pick<Post, 'data'>, now: Date): boolean {
  return !post.data.draft && post.data.date.valueOf() <= now.valueOf()
}

/**
 * Returns published posts. In production, drafts and future-dated (scheduled)
 * posts are excluded; in development every entry is kept so authors can preview
 * unpublished and scheduled work before it goes live.
 */
export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection('blog')
  if (!import.meta.env.PROD) return posts
  const now = new Date()
  return posts.filter(post => isPublished(post, now))
}

/** Returns published posts sorted newest-first. */
export async function getSortedPosts(): Promise<Post[]> {
  const posts = await getPublishedPosts()
  return [...posts].sort(byDateDesc)
}

/** Returns the post detail URL for a post entry. */
export function getPostHref(post: Post): string {
  return `/posts/${resolveSlug(post)}/`
}

/** A post's neighbours in a newest-first list, for prev/next navigation. */
export interface AdjacentPosts {
  /** The newer neighbour (earlier in a newest-first list), or null at the start. */
  prev: Post | null
  /** The older neighbour (later in a newest-first list), or null at the end. */
  next: Post | null
}

/**
 * Returns the newer (`prev`) and older (`next`) neighbours of the post at
 * `index` within a newest-first sorted array. Out-of-range indices yield two
 * nulls. Pure and unit-tested so prev/next selection is verifiable without the
 * content runtime.
 */
export function getAdjacentPosts(posts: Post[], index: number): AdjacentPosts {
  if (index < 0 || index >= posts.length) return { prev: null, next: null }
  return {
    prev: index > 0 ? posts[index - 1] : null,
    next: index < posts.length - 1 ? posts[index + 1] : null,
  }
}

/**
 * Converts a tag label into a URL-safe slug: lowercased, with every run of
 * non-alphanumeric characters collapsed to a single `-` and leading/trailing
 * separators trimmed. This is the single source of truth shared by tag badge
 * links and the tag route's `getStaticPaths`, so a badge always resolves to a
 * real page.
 */
export function slugify(tag: string): string {
  return tag
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Returns the listing URL for a tag. */
export function getTagHref(tag: string): string {
  return `/tags/${slugify(tag)}/`
}

/**
 * Returns every tag that appears on at least one published post, each with its
 * slug and post count, sorted by count descending then tag name ascending so
 * the order is deterministic across builds. Drafts are excluded via
 * `getPublishedPosts`.
 *
 * Tags are grouped by their original label. Two distinct labels can slugify to
 * the same value (e.g. `C++` and `C#` → `c`); that collision would produce two
 * index entries linking to the same route. This is acceptable for the current
 * content set; see the per-tag `getStaticPaths`, which merges all labels
 * sharing a slug so the page never 404s.
 *
 * Labels that slugify to an empty string (no alphanumerics, e.g. `+++` or
 * whitespace) are dropped: they cannot form a valid route, so emitting them
 * would yield a broken `/tags//` link and an invalid `getStaticPaths` param.
 */
export async function getTagsWithCounts(): Promise<TagWithCount[]> {
  const posts = await getPublishedPosts()
  const counts = new Map<string, number>()
  for (const post of posts) {
    for (const tag of post.data.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, slug: slugify(tag), count }))
    .filter(({ slug }) => slug !== '')
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/**
 * Returns published posts tagged with any label that slugifies to `slug`,
 * sorted newest-first. Merging by slug (rather than by exact label) guarantees
 * every slug produced by `getTagsWithCounts` resolves to a page even when two
 * labels collide.
 */
export async function getPostsForTagSlug(slug: string): Promise<Post[]> {
  const posts = await getPublishedPosts()
  return posts
    .filter(post => post.data.tags.some(tag => slugify(tag) === slug))
    .sort(byDateDesc)
}

/** Formats a post date for card and byline display. */
export function formatPostDate(date: Date): string {
  return new Intl.DateTimeFormat('en', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function stripDirectoryPrefix(id: string): string {
  const lastSlash = id.lastIndexOf('/')
  return lastSlash === -1 ? id : id.slice(lastSlash + 1)
}
