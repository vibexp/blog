import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Post } from './posts'
import {
  byDateDesc,
  formatPostDate,
  getAdjacentPosts,
  getPostHref,
  getPostsForTagSlug,
  getPublishedPosts,
  getSortedPosts,
  getTagHref,
  getTagsWithCounts,
  isPublished,
  resolveSlug,
  slugify,
} from './posts'

const getCollectionMock = vi.fn()

vi.mock('astro:content', () => ({
  getCollection: () => getCollectionMock(),
}))

function makePost(
  id: string,
  data: Partial<Post['data']> & { date: Date }
): Post {
  return { id, data: { tags: [], draft: false, ...data } } as Post
}

// Pin the wall clock so the future-date filtering in `getPublishedPosts`
// (which reads `new Date()`) is deterministic. The fixed "now" is well past
// every fixture date below, so those posts count as published unless a test
// opts into a later date to exercise the future-dated exclusion.
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2030-01-01T00:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  getCollectionMock.mockReset()
})

describe('resolveSlug', () => {
  it('prefers an explicit frontmatter slug over the derived one', () => {
    const post = makePost('2026-05-20-derived-slug', {
      date: new Date('2026-05-20'),
      slug: 'explicit-slug',
    })
    expect(resolveSlug(post)).toBe('explicit-slug')
  })

  it('strips the YYYY-MM-DD- prefix from the id when no slug is set', () => {
    const post = makePost('2026-05-20-shipping-agent-native-blog', {
      date: new Date('2026-05-20'),
    })
    expect(resolveSlug(post)).toBe('shipping-agent-native-blog')
  })

  it('falls back to the raw id when there is no date prefix', () => {
    const post = makePost('about-this-blog', {
      date: new Date('2026-05-20'),
    })
    expect(resolveSlug(post)).toBe('about-this-blog')
  })

  it('strips a directory prefix before matching the date regex', () => {
    const post = makePost('nested/dir/2026-05-20-deep-post', {
      date: new Date('2026-05-20'),
    })
    expect(resolveSlug(post)).toBe('deep-post')
  })

  it('falls back to the derived slug when slug is an empty string', () => {
    const post = makePost('2026-05-20-derived-slug', {
      date: new Date('2026-05-20'),
      slug: '',
    })
    expect(resolveSlug(post)).toBe('derived-slug')
  })
})

describe('getPostHref', () => {
  it('builds the post URL from the resolved slug', () => {
    const post = makePost('2026-05-20-derived-slug', {
      date: new Date('2026-05-20'),
    })
    expect(getPostHref(post)).toBe('/posts/derived-slug/')
  })

  it('uses an explicit slug when present', () => {
    const post = makePost('2026-05-20-derived-slug', {
      date: new Date('2026-05-20'),
      slug: 'custom-slug',
    })
    expect(getPostHref(post)).toBe('/posts/custom-slug/')
  })
})

describe('formatPostDate', () => {
  it('formats dates in the stable blog card style', () => {
    expect(formatPostDate(new Date('2026-05-20T23:30:00.000Z'))).toBe(
      'May 20, 2026'
    )
  })
})

describe('isPublished', () => {
  const now = new Date('2026-05-30T00:00:00Z')

  it('publishes a non-draft post dated in the past', () => {
    expect(
      isPublished(makePost('a', { date: new Date('2026-05-01') }), now)
    ).toBe(true)
  })

  it('publishes a non-draft post dated exactly now', () => {
    expect(isPublished(makePost('a', { date: now }), now)).toBe(true)
  })

  it('excludes a draft post even when dated in the past', () => {
    expect(
      isPublished(
        makePost('a', { date: new Date('2026-05-01'), draft: true }),
        now
      )
    ).toBe(false)
  })

  it('excludes a future-dated (scheduled) post', () => {
    expect(
      isPublished(makePost('a', { date: new Date('2026-06-01') }), now)
    ).toBe(false)
  })

  it('excludes a future-dated draft', () => {
    expect(
      isPublished(
        makePost('a', { date: new Date('2026-06-01'), draft: true }),
        now
      )
    ).toBe(false)
  })
})

describe('byDateDesc', () => {
  it('orders newer dates before older ones', () => {
    const older = makePost('a', { date: new Date('2026-01-01') })
    const newer = makePost('b', { date: new Date('2026-12-31') })
    expect(byDateDesc(newer, older)).toBeLessThan(0)
    expect(byDateDesc(older, newer)).toBeGreaterThan(0)
  })

  it('returns 0 for equal dates so sort order stays stable', () => {
    const a = makePost('a', { date: new Date('2026-05-20') })
    const b = makePost('b', { date: new Date('2026-05-20') })
    expect(byDateDesc(a, b)).toBe(0)
  })
})

describe('getPublishedPosts', () => {
  const published = makePost('2026-05-20-published', {
    date: new Date('2026-05-20'),
  })
  const draft = makePost('2026-04-01-draft', {
    date: new Date('2026-04-01'),
    draft: true,
  })

  it('excludes drafts in production', async () => {
    vi.stubEnv('PROD', true)
    getCollectionMock.mockResolvedValue([published, draft])
    const posts = await getPublishedPosts()
    expect(posts).toEqual([published])
  })

  it('includes drafts in development', async () => {
    vi.stubEnv('PROD', false)
    getCollectionMock.mockResolvedValue([published, draft])
    const posts = await getPublishedPosts()
    expect(posts).toEqual([published, draft])
  })

  it('returns an empty array when the collection is empty', async () => {
    vi.stubEnv('PROD', true)
    getCollectionMock.mockResolvedValue([])
    expect(await getPublishedPosts()).toEqual([])
  })

  it('excludes future-dated posts in production', async () => {
    vi.stubEnv('PROD', true)
    const past = makePost('2029-01-01-past', { date: new Date('2029-01-01') })
    const future = makePost('2031-01-01-future', {
      date: new Date('2031-01-01'),
    })
    getCollectionMock.mockResolvedValue([past, future])
    expect(await getPublishedPosts()).toEqual([past])
  })

  it('includes future-dated posts in development', async () => {
    vi.stubEnv('PROD', false)
    const future = makePost('2031-01-01-future', {
      date: new Date('2031-01-01'),
    })
    getCollectionMock.mockResolvedValue([future])
    expect(await getPublishedPosts()).toEqual([future])
  })
})

describe('slugify', () => {
  it('lowercases mixed-case input', () => {
    expect(slugify('AgentNative')).toBe('agentnative')
  })

  it('replaces spaces with a single hyphen', () => {
    expect(slugify('prompt engineering')).toBe('prompt-engineering')
  })

  it('strips special characters', () => {
    expect(slugify('C# tips!')).toBe('c-tips')
  })

  it('collapses runs of separators into a single hyphen', () => {
    expect(slugify('react   ---  hooks')).toBe('react-hooks')
  })

  it('trims leading and trailing separators', () => {
    expect(slugify('  --Hello World!--  ')).toBe('hello-world')
  })

  it('returns an empty string when no alphanumerics remain', () => {
    expect(slugify('+++')).toBe('')
  })
})

describe('getTagHref', () => {
  it('builds the listing URL from the slugified tag', () => {
    expect(getTagHref('Prompt Engineering')).toBe('/tags/prompt-engineering/')
  })
})

describe('getTagsWithCounts', () => {
  it('counts tags across published posts only', async () => {
    vi.stubEnv('PROD', true)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-a', {
        date: new Date('2026-05-01'),
        tags: ['astro', 'react'],
      }),
      makePost('2026-05-02-b', {
        date: new Date('2026-05-02'),
        tags: ['astro'],
      }),
      makePost('2026-04-01-draft', {
        date: new Date('2026-04-01'),
        draft: true,
        tags: ['astro', 'drafts-only'],
      }),
    ])

    const tags = await getTagsWithCounts()

    expect(tags).toEqual([
      { tag: 'astro', slug: 'astro', count: 2 },
      { tag: 'react', slug: 'react', count: 1 },
    ])
  })

  it('sorts by count descending then tag name ascending', async () => {
    vi.stubEnv('PROD', false)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-a', {
        date: new Date('2026-05-01'),
        tags: ['zebra', 'alpha', 'beta'],
      }),
      makePost('2026-05-02-b', {
        date: new Date('2026-05-02'),
        tags: ['alpha', 'beta'],
      }),
    ])

    const tags = await getTagsWithCounts()

    expect(tags.map(t => t.tag)).toEqual(['alpha', 'beta', 'zebra'])
  })

  it('returns an empty array when no posts carry tags', async () => {
    vi.stubEnv('PROD', true)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-a', { date: new Date('2026-05-01'), tags: [] }),
    ])
    expect(await getTagsWithCounts()).toEqual([])
  })

  it('slugifies tag labels for the URL', async () => {
    vi.stubEnv('PROD', false)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-a', {
        date: new Date('2026-05-01'),
        tags: ['Prompt Engineering'],
      }),
    ])
    const [entry] = await getTagsWithCounts()
    expect(entry).toEqual({
      tag: 'Prompt Engineering',
      slug: 'prompt-engineering',
      count: 1,
    })
  })

  it('drops tags that slugify to an empty string', async () => {
    vi.stubEnv('PROD', false)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-a', {
        date: new Date('2026-05-01'),
        tags: ['astro', '+++', '   '],
      }),
    ])
    expect(await getTagsWithCounts()).toEqual([
      { tag: 'astro', slug: 'astro', count: 1 },
    ])
  })
})

describe('getPostsForTagSlug', () => {
  it('returns published posts matching the slug, newest-first', async () => {
    vi.stubEnv('PROD', true)
    const older = makePost('2026-01-01-older', {
      date: new Date('2026-01-01'),
      tags: ['Prompt Engineering'],
    })
    const newer = makePost('2026-06-01-newer', {
      date: new Date('2026-06-01'),
      tags: ['prompt engineering'],
    })
    const unrelated = makePost('2026-05-01-other', {
      date: new Date('2026-05-01'),
      tags: ['astro'],
    })
    getCollectionMock.mockResolvedValue([older, newer, unrelated])

    const posts = await getPostsForTagSlug('prompt-engineering')

    expect(posts.map(p => p.id)).toEqual([
      '2026-06-01-newer',
      '2026-01-01-older',
    ])
  })

  it('excludes drafts in production', async () => {
    vi.stubEnv('PROD', true)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-published', {
        date: new Date('2026-05-01'),
        tags: ['astro'],
      }),
      makePost('2026-04-01-draft', {
        date: new Date('2026-04-01'),
        draft: true,
        tags: ['astro'],
      }),
    ])
    const posts = await getPostsForTagSlug('astro')
    expect(posts.map(p => p.id)).toEqual(['2026-05-01-published'])
  })

  it('returns an empty array when no post matches the slug', async () => {
    vi.stubEnv('PROD', false)
    getCollectionMock.mockResolvedValue([
      makePost('2026-05-01-a', {
        date: new Date('2026-05-01'),
        tags: ['astro'],
      }),
    ])
    expect(await getPostsForTagSlug('missing')).toEqual([])
  })
})

describe('getSortedPosts', () => {
  it('returns published posts newest-first', async () => {
    vi.stubEnv('PROD', true)
    const oldest = makePost('2026-01-01-oldest', {
      date: new Date('2026-01-01'),
    })
    const middle = makePost('2026-06-01-middle', {
      date: new Date('2026-06-01'),
    })
    const newest = makePost('2026-12-01-newest', {
      date: new Date('2026-12-01'),
    })
    getCollectionMock.mockResolvedValue([oldest, newest, middle])

    const posts = await getSortedPosts()

    expect(posts.map(p => p.id)).toEqual([
      '2026-12-01-newest',
      '2026-06-01-middle',
      '2026-01-01-oldest',
    ])
  })

  it('returns an empty array when there are no posts', async () => {
    vi.stubEnv('PROD', true)
    getCollectionMock.mockResolvedValue([])
    expect(await getSortedPosts()).toEqual([])
  })

  it('keeps a stable order for posts sharing the same date', async () => {
    vi.stubEnv('PROD', false)
    const a = makePost('2026-05-20-a', { date: new Date('2026-05-20') })
    const b = makePost('2026-05-20-b', { date: new Date('2026-05-20') })
    getCollectionMock.mockResolvedValue([a, b])
    expect((await getSortedPosts()).map(p => p.id)).toEqual([
      '2026-05-20-a',
      '2026-05-20-b',
    ])
  })

  it('does not mutate the collection returned by the loader', async () => {
    vi.stubEnv('PROD', false)
    const first = makePost('2026-01-01-first', {
      date: new Date('2026-01-01'),
    })
    const second = makePost('2026-12-01-second', {
      date: new Date('2026-12-01'),
    })
    const source = [first, second]
    getCollectionMock.mockResolvedValue(source)

    await getSortedPosts()

    expect(source).toEqual([first, second])
  })
})

describe('getAdjacentPosts', () => {
  const a = makePost('a', { date: new Date('2026-12-01') })
  const b = makePost('b', { date: new Date('2026-11-01') })
  const c = makePost('c', { date: new Date('2026-10-01') })
  const posts = [a, b, c]

  it('returns the newer neighbour as prev and older as next in the middle', () => {
    expect(getAdjacentPosts(posts, 1)).toEqual({ prev: a, next: c })
  })

  it('has no prev at the start of the list', () => {
    expect(getAdjacentPosts(posts, 0)).toEqual({ prev: null, next: b })
  })

  it('has no next at the end of the list', () => {
    expect(getAdjacentPosts(posts, 2)).toEqual({ prev: b, next: null })
  })

  it('returns both null for an out-of-range index', () => {
    expect(getAdjacentPosts(posts, 5)).toEqual({ prev: null, next: null })
    expect(getAdjacentPosts(posts, -1)).toEqual({ prev: null, next: null })
  })

  it('returns both null for a single-post list', () => {
    expect(getAdjacentPosts([a], 0)).toEqual({ prev: null, next: null })
  })
})
