import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Intrinsic pixel dimensions of an image. */
export interface ImageSize {
  width: number
  height: number
}

/**
 * Parses the intrinsic dimensions of a PNG from its header bytes. A PNG is an
 * 8-byte signature followed immediately by the IHDR chunk, which carries the
 * width at byte offset 16 and height at offset 20 as big-endian uint32s.
 * Returns null for anything that is not a PNG (every cover/OG asset in this repo
 * is PNG), so callers can simply omit the dimension tags when null.
 */
export function parsePngSize(buf: Buffer): ImageSize | null {
  const isPng = buf.length >= 24 && buf.toString('ascii', 1, 4) === 'PNG'
  if (!isPng) return null
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
}

/**
 * Reads the dimensions of a PNG living under `public/` at build time, given its
 * site-absolute path (e.g. `/assets/blog/cover.png`). Used to emit
 * `og:image:width`/`height` so social platforms can lay out the card before
 * fetching the image. Returns null when the file is missing or not a PNG.
 *
 * Server-only (imports `node:fs`); import it solely from build-time `.astro`
 * code so it never reaches the client bundle.
 */
export function readPublicPngSize(publicPath: string): ImageSize | null {
  try {
    const relative = publicPath.replace(/^\//, '')
    return parsePngSize(readFileSync(join(process.cwd(), 'public', relative)))
  } catch {
    return null
  }
}
