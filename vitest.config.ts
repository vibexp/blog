import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      'astro:content': fileURLToPath(
        new URL('./src/test/astro-content-stub.ts', import.meta.url)
      ),
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/lib/code-block.ts',
        'src/lib/mermaid.ts',
        'src/lib/posts.ts',
        'src/lib/theme.ts',
        'src/lib/toc.ts',
        'src/lib/seo.ts',
      ],
    },
  },
})
