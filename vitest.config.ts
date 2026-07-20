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
      // `lcov` emits coverage/lcov.info for SonarCloud to ingest; `text` keeps
      // the console summary for local runs.
      reporter: ['text', 'lcov'],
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
