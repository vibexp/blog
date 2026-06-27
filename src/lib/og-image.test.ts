import { describe, expect, it } from 'vitest'

import { parsePngSize } from './og-image'

/** Builds a minimal 24-byte PNG header carrying the given IHDR dimensions. */
function pngHeader(width: number, height: number): Buffer {
  const buf = Buffer.alloc(24)
  // Signature: 0x89 'P' 'N' 'G' (the rest of the 8-byte signature is unread).
  buf[0] = 0x89
  buf[1] = 0x50 // P
  buf[2] = 0x4e // N
  buf[3] = 0x47 // G
  buf.writeUInt32BE(width, 16)
  buf.writeUInt32BE(height, 20)
  return buf
}

describe('parsePngSize', () => {
  it('reads width and height from a PNG IHDR header', () => {
    expect(parsePngSize(pngHeader(1200, 630))).toEqual({
      width: 1200,
      height: 630,
    })
  })

  it('returns null for a non-PNG buffer', () => {
    expect(parsePngSize(Buffer.from('GIF89a not a png at all'))).toBeNull()
  })

  it('returns null for a buffer too short to contain an IHDR', () => {
    expect(parsePngSize(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull()
  })
})
