import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { getSortedPosts, getPostHref } from '@/lib/posts'
import { siteConfig } from '@/lib/site'

// RSS 2.0 feed at /rss.xml. Items come from `getSortedPosts` — the same
// published-and-sorted source the listing pages and sitemap use — so the feed
// can never drift from the rest of the site on draft/future-date handling.
export async function GET(context: APIContext): Promise<Response> {
  const posts = await getSortedPosts()
  return rss({
    title: siteConfig.title,
    description: siteConfig.description,
    // `context.site` is the configured `site` from astro.config.mjs; fall back
    // to the constant so links stay absolute even if it is ever unset.
    site: context.site ?? siteConfig.url,
    items: posts.map(post => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: getPostHref(post),
    })),
  })
}
