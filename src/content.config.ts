import { defineCollection, z } from 'astro:content'
import { glob } from 'astro/loaders'

const cover = z.object({
  image: z.string(),
  alt: z.string(),
  caption: z.string().optional(),
  hiddenInSingle: z.boolean().optional(),
})

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: () =>
    z.object({
      title: z.string(),
      slug: z.string().min(1).optional(),
      date: z.coerce.date(),
      lastmod: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      description: z.string(),
      cover: cover.optional(),
      draft: z.boolean().default(false),
      categories: z.array(z.string()).optional(),
      keywords: z.array(z.string()).optional(),
      faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
      howTo: z.object({}).passthrough().optional(),
      schema: z.object({ publisherType: z.string().optional() }).optional(),
    }),
})

export const collections = { blog }
