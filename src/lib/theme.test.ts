import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  applyTheme,
  getActiveTheme,
  getNextThemePreference,
  getStoredThemePreference,
  resolveTheme,
  setThemePreference,
} from './theme'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function stubBrowser(stored: string | null = null, systemDark = false) {
  const storage = new Map<string, string>()
  if (stored) storage.set('vibexp-blog-theme', stored)

  const classList = {
    isDark: false,
    toggle: vi.fn((_className: string, force?: boolean) => {
      classList.isDark = Boolean(force)
    }),
  }

  vi.stubGlobal('window', {
    localStorage: {
      getItem: vi.fn((key: string) => storage.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => storage.set(key, value)),
    },
    matchMedia: vi.fn(() => ({
      matches: systemDark,
    })),
  })
  vi.stubGlobal('document', {
    documentElement: {
      classList,
    },
  })

  return { classList, storage }
}

describe('getNextThemePreference', () => {
  it('cycles light to dark to system', () => {
    expect(getNextThemePreference('light')).toBe('dark')
    expect(getNextThemePreference('dark')).toBe('system')
    expect(getNextThemePreference('system')).toBe('light')
  })
})

describe('theme preference storage', () => {
  it('defaults to system when there is no browser storage', () => {
    expect(getStoredThemePreference()).toBe('system')
  })

  it('returns valid stored preferences and ignores invalid values', () => {
    stubBrowser('dark')
    expect(getStoredThemePreference()).toBe('dark')

    stubBrowser('invalid')
    expect(getStoredThemePreference()).toBe('system')
  })

  it('resolves system from the media query', () => {
    stubBrowser(null, true)
    expect(resolveTheme('system')).toBe('dark')
    expect(getActiveTheme()).toBe('dark')
  })

  it('persists and applies explicit preferences', () => {
    const { classList, storage } = stubBrowser()
    setThemePreference('dark')

    expect(storage.get('vibexp-blog-theme')).toBe('dark')
    expect(classList.toggle).toHaveBeenCalledWith('dark', true)
  })

  it('applies light and dark classes directly', () => {
    const { classList } = stubBrowser()
    applyTheme('light')
    expect(classList.toggle).toHaveBeenCalledWith('dark', false)

    applyTheme('dark')
    expect(classList.toggle).toHaveBeenCalledWith('dark', true)
  })
})
