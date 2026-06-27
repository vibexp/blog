import { describe, expect, it } from 'vitest'

import { selectCopyText } from './code-block'

describe('selectCopyText', () => {
  it('joins per-line text with newlines', () => {
    expect(
      selectCopyText({
        lines: ['const a = 1', 'const b = 2'],
        fallback: 'ignored',
      })
    ).toBe('const a = 1\nconst b = 2')
  })

  it('returns a single line unchanged', () => {
    expect(selectCopyText({ lines: ['npm run build'], fallback: 'x' })).toBe(
      'npm run build'
    )
  })

  it('falls back to the block text when there are no line spans', () => {
    expect(selectCopyText({ lines: [], fallback: 'plain code' })).toBe(
      'plain code'
    )
  })

  it('returns an empty string when there is no text at all', () => {
    expect(selectCopyText({ lines: [], fallback: '' })).toBe('')
  })

  it('preserves blank lines between code lines', () => {
    expect(
      selectCopyText({ lines: ['a = 1', '', 'b = 2'], fallback: 'x' })
    ).toBe('a = 1\n\nb = 2')
  })

  it('preserves a trailing blank line emitted as an empty span', () => {
    expect(selectCopyText({ lines: ['run()', ''], fallback: 'x' })).toBe(
      'run()\n'
    )
  })
})
