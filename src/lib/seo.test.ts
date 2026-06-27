import { describe, expect, it } from 'vitest'

import {
  SITE,
  buildBlogPosting,
  buildBreadcrumbList,
  buildFaqPage,
  buildHowTo,
  buildOrganizationOrPerson,
  escapeJsonLd,
  parseHowToInput,
  resolveOgImage,
  toAbsoluteUrl,
} from './seo'

const SITE_URL = 'https://blog.vibexp.io'

describe('toAbsoluteUrl', () => {
  it('resolves a relative path against the site origin', () => {
    expect(toAbsoluteUrl('/posts/hello/', SITE_URL)).toBe(
      'https://blog.vibexp.io/posts/hello/'
    )
  })

  it('accepts a URL instance as the site base', () => {
    expect(toAbsoluteUrl('/x', new URL(SITE_URL))).toBe(
      'https://blog.vibexp.io/x'
    )
  })

  it('leaves an already-absolute URL intact', () => {
    expect(toAbsoluteUrl('https://cdn.example.com/a.png', SITE_URL)).toBe(
      'https://cdn.example.com/a.png'
    )
  })
})

describe('resolveOgImage', () => {
  it('resolves a post cover to an absolute URL', () => {
    expect(resolveOgImage(SITE_URL, '/assets/cover.png')).toBe(
      'https://blog.vibexp.io/assets/cover.png'
    )
  })

  it('falls back to the branded default when no cover is set', () => {
    expect(resolveOgImage(SITE_URL)).toBe(
      `https://blog.vibexp.io${SITE.defaultOgImage}`
    )
  })
})

describe('buildOrganizationOrPerson', () => {
  it('defaults to an Organization with an absolute logo', () => {
    const node = buildOrganizationOrPerson(undefined, SITE_URL)
    expect(node['@type']).toBe('Organization')
    expect(node.name).toBe(SITE.organization.name)
    expect(node.logo).toBe(`https://blog.vibexp.io${SITE.organization.logo}`)
  })

  it('returns a Person when publisherType is "Person"', () => {
    const node = buildOrganizationOrPerson('Person', SITE_URL)
    expect(node['@type']).toBe('Person')
    expect(node.name).toBe(SITE.person.name)
    expect(node).not.toHaveProperty('logo')
  })

  it('treats unknown publisher types as Organization', () => {
    expect(buildOrganizationOrPerson('Robot', SITE_URL)['@type']).toBe(
      'Organization'
    )
  })
})

describe('buildBlogPosting', () => {
  const base = {
    url: 'https://blog.vibexp.io/posts/hello/',
    title: 'Hello',
    description: 'A post.',
    datePublished: new Date('2026-05-20T00:00:00Z'),
  }

  it('emits required fields with ISO dates and a publisher', () => {
    const node = buildBlogPosting(base, SITE_URL)
    expect(node['@type']).toBe('BlogPosting')
    expect(node.headline).toBe('Hello')
    expect(node.datePublished).toBe('2026-05-20T00:00:00.000Z')
    expect(node.mainEntityOfPage).toEqual({
      '@type': 'WebPage',
      '@id': base.url,
    })
    expect((node.publisher as Record<string, unknown>)['@type']).toBe(
      'Organization'
    )
    expect(node.author).toEqual(node.publisher)
  })

  it('omits optional fields when their source is absent', () => {
    const node = buildBlogPosting(base, SITE_URL)
    expect(node).not.toHaveProperty('dateModified')
    expect(node).not.toHaveProperty('image')
    expect(node).not.toHaveProperty('keywords')
  })

  it('includes optional fields when provided', () => {
    const node = buildBlogPosting(
      {
        ...base,
        dateModified: new Date('2026-05-21T00:00:00Z'),
        image: 'https://blog.vibexp.io/og.png',
        keywords: ['astro', 'seo'],
        publisherType: 'Person',
      },
      SITE_URL
    )
    expect(node.dateModified).toBe('2026-05-21T00:00:00.000Z')
    expect(node.image).toBe('https://blog.vibexp.io/og.png')
    expect(node.keywords).toEqual(['astro', 'seo'])
    expect((node.publisher as Record<string, unknown>)['@type']).toBe('Person')
  })

  it('omits empty keyword arrays', () => {
    const node = buildBlogPosting({ ...base, keywords: [] }, SITE_URL)
    expect(node).not.toHaveProperty('keywords')
  })
})

describe('buildBreadcrumbList', () => {
  it('numbers items from position 1', () => {
    const node = buildBreadcrumbList([
      { name: 'Home', url: 'https://blog.vibexp.io/' },
      { name: 'Post', url: 'https://blog.vibexp.io/posts/x/' },
    ])
    expect(node['@type']).toBe('BreadcrumbList')
    expect(node.itemListElement).toEqual([
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://blog.vibexp.io/',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Post',
        item: 'https://blog.vibexp.io/posts/x/',
      },
    ])
  })
})

describe('buildFaqPage', () => {
  it('returns null when there are no entries', () => {
    expect(buildFaqPage(undefined)).toBeNull()
    expect(buildFaqPage([])).toBeNull()
  })

  it('maps entries to Question/acceptedAnswer nodes', () => {
    const node = buildFaqPage([{ q: 'Why?', a: 'Because.' }])
    expect(node).not.toBeNull()
    expect(node?.['@type']).toBe('FAQPage')
    expect(node?.mainEntity).toEqual([
      {
        '@type': 'Question',
        name: 'Why?',
        acceptedAnswer: { '@type': 'Answer', text: 'Because.' },
      },
    ])
  })
})

describe('parseHowToInput', () => {
  it('returns undefined for non-object input', () => {
    expect(parseHowToInput(undefined)).toBeUndefined()
    expect(parseHowToInput('nope')).toBeUndefined()
    expect(parseHowToInput(null)).toBeUndefined()
  })

  it('narrows known fields and drops steps without text', () => {
    const result = parseHowToInput({
      name: 'Deploy',
      description: 'How to deploy.',
      totalTime: 'PT5M',
      steps: [
        { text: 'Build', name: 'Step 1' },
        { name: 'broken' },
        'also broken',
      ],
    })
    expect(result).toEqual({
      name: 'Deploy',
      description: 'How to deploy.',
      totalTime: 'PT5M',
      steps: [{ text: 'Build', name: 'Step 1' }],
    })
  })

  it('omits the steps key when no valid steps remain', () => {
    expect(
      parseHowToInput({ name: 'X', steps: [{ name: 'no text' }] })
    ).toEqual({ name: 'X' })
  })
})

describe('buildHowTo', () => {
  it('returns null when name or steps are missing', () => {
    expect(buildHowTo(undefined)).toBeNull()
    expect(buildHowTo({ name: 'X' })).toBeNull()
    expect(buildHowTo({ steps: [{ text: 'a' }] })).toBeNull()
  })

  it('builds a HowTo with steps and optional fields', () => {
    const node = buildHowTo({
      name: 'Deploy',
      description: 'How to deploy.',
      totalTime: 'PT5M',
      steps: [{ text: 'Build', name: 'Step 1', url: '#build' }],
    })
    expect(node?.['@type']).toBe('HowTo')
    expect(node?.name).toBe('Deploy')
    expect(node?.description).toBe('How to deploy.')
    expect(node?.totalTime).toBe('PT5M')
    expect(node?.step).toEqual([
      { '@type': 'HowToStep', text: 'Build', name: 'Step 1', url: '#build' },
    ])
  })

  it('omits optional step fields that are absent', () => {
    const node = buildHowTo({ name: 'X', steps: [{ text: 'only text' }] })
    expect(node?.step).toEqual([{ '@type': 'HowToStep', text: 'only text' }])
    expect(node).not.toHaveProperty('description')
    expect(node).not.toHaveProperty('totalTime')
  })
})

describe('escapeJsonLd', () => {
  it('escapes characters that could break out of an inline script', () => {
    const json = escapeJsonLd({ a: '<script>&</script>' })
    expect(json).not.toMatch(/[<>&]/)
    expect(json).toContain('\\u003c')
    expect(json).toContain('\\u003e')
    expect(json).toContain('\\u0026')
  })

  it('escapes U+2028 and U+2029 line/paragraph separators', () => {
    const json = escapeJsonLd({
      a: `line${String.fromCharCode(0x2028)}para${String.fromCharCode(0x2029)}`,
    })
    expect(json).toContain('\\u2028')
    expect(json).toContain('\\u2029')
    expect(json).not.toContain(String.fromCharCode(0x2028))
    expect(json).not.toContain(String.fromCharCode(0x2029))
  })

  it('produces output that parses back to the original value', () => {
    const value = { name: 'A & B <tag>', nested: { n: 1 } }
    expect(JSON.parse(escapeJsonLd(value))).toEqual(value)
  })

  it('returns valid JSON instead of throwing for non-serializable input', () => {
    expect(escapeJsonLd(undefined)).toBe('null')
    expect(escapeJsonLd(() => {})).toBe('null')
  })
})
