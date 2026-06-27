import { describe, expect, it } from 'vitest'

import {
  buildCopyResult,
  clampScale,
  computeFitScale,
  FIT_PADDING,
  isDarkModeActive,
  makeMermaidId,
  MAX_FIT_SCALE,
  MIN_FIT_SCALE,
  mermaidThemeForDark,
  normalizeMermaidSource,
} from './mermaid'

describe('mermaidThemeForDark', () => {
  it('maps dark to mermaid dark theme', () => {
    expect(mermaidThemeForDark(true)).toBe('dark')
  })

  it('maps light to mermaid default theme', () => {
    expect(mermaidThemeForDark(false)).toBe('default')
  })
})

describe('isDarkModeActive', () => {
  const root = (hasDark: boolean) => ({
    classList: { contains: (token: string) => hasDark && token === 'dark' },
  })

  it('is true when the element carries the dark class', () => {
    expect(isDarkModeActive(root(true))).toBe(true)
  })

  it('is false when the element does not carry the dark class', () => {
    expect(isDarkModeActive(root(false))).toBe(false)
  })
})

describe('clampScale', () => {
  it('returns the value when inside the range', () => {
    expect(clampScale(0.5, 0.1, 1)).toBe(0.5)
  })

  it('clamps below the minimum', () => {
    expect(clampScale(0.01, 0.1, 1)).toBe(0.1)
  })

  it('clamps above the maximum', () => {
    expect(clampScale(5, 0.1, 1)).toBe(1)
  })

  it('returns the minimum for NaN', () => {
    expect(clampScale(Number.NaN, 0.2, 1)).toBe(0.2)
  })
})

describe('computeFitScale', () => {
  it('downscales content larger than the viewport', () => {
    const scale = computeFitScale(
      { width: 1000, height: 1000 },
      { width: 564, height: 564 },
      FIT_PADDING
    )
    // (564 - 64) / 1000 = 0.5
    expect(scale).toBeCloseTo(0.5)
  })

  it('never upscales content smaller than the viewport', () => {
    const scale = computeFitScale(
      { width: 100, height: 100 },
      { width: 1000, height: 1000 }
    )
    expect(scale).toBe(MAX_FIT_SCALE)
  })

  it('uses the more constraining axis', () => {
    const scale = computeFitScale(
      { width: 2000, height: 200 },
      { width: 1064, height: 1064 },
      FIT_PADDING
    )
    // width is the binding axis: (1064 - 64) / 2000 = 0.5
    expect(scale).toBeCloseTo(0.5)
  })

  it('clamps very large content up to the minimum scale', () => {
    const scale = computeFitScale(
      { width: 100000, height: 100000 },
      { width: 564, height: 564 },
      FIT_PADDING
    )
    expect(scale).toBe(MIN_FIT_SCALE)
  })

  it('falls back to max scale for zero-sized content', () => {
    expect(
      computeFitScale({ width: 0, height: 0 }, { width: 500, height: 500 })
    ).toBe(MAX_FIT_SCALE)
  })

  it('falls back to max scale when padding exceeds the viewport', () => {
    expect(
      computeFitScale({ width: 100, height: 100 }, { width: 40, height: 40 })
    ).toBe(MAX_FIT_SCALE)
  })
})

describe('buildCopyResult', () => {
  it('reports success', () => {
    expect(buildCopyResult(true)).toEqual({ ok: true, label: 'Copied' })
  })

  it('reports failure', () => {
    expect(buildCopyResult(false)).toEqual({ ok: false, label: 'Failed' })
  })
})

describe('normalizeMermaidSource', () => {
  it('strips leading blank lines and trailing whitespace', () => {
    expect(normalizeMermaidSource('\n\ngraph TD\n  A-->B\n  ')).toBe(
      'graph TD\n  A-->B'
    )
  })

  it('preserves internal indentation', () => {
    expect(normalizeMermaidSource('graph TD\n    A-->B')).toBe(
      'graph TD\n    A-->B'
    )
  })

  it('returns an empty string for whitespace-only input', () => {
    expect(normalizeMermaidSource('   \n  ')).toBe('')
  })
})

describe('makeMermaidId', () => {
  it('produces a unique, id-safe value per pass and index', () => {
    expect(makeMermaidId(0, 0)).toBe('mermaid-diagram-0-0')
    expect(makeMermaidId(1, 3)).toBe('mermaid-diagram-1-3')
  })

  it('distinguishes the same index across different render passes', () => {
    expect(makeMermaidId(1, 2)).not.toBe(makeMermaidId(2, 2))
  })
})
