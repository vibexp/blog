// Test-only stub for the `astro:content` virtual module so Vitest can resolve
// imports in pure helper code. Tests replace `getCollection` via `vi.mock`.
// Keep this only loosely aligned with the real `CollectionEntry` shape — the
// production `Post` type comes from real `astro:content` types, which
// `astro check` enforces separately as the authoritative type gate.
export type CollectionEntry<C extends string> = {
  collection: C
  id: string
  data: Record<string, unknown>
}

export function getCollection(): Promise<unknown[]> {
  return Promise.resolve([])
}
