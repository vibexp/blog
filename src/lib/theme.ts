/**
 * Theme store for the blog. Greenfield site with no shared storage util yet,
 * so localStorage is accessed directly here, guarded for SSR and wrapped in
 * try/catch (storage can throw in private-mode / disabled-cookie contexts).
 * The header theme toggle (#1394) consumes this API; keep it stable.
 */

export const THEME_STORAGE_KEY = 'vibexp-blog-theme'

export type Theme = 'light' | 'dark'
export type ThemePreference = Theme | 'system'

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

/** Reads the persisted theme preference, or system when unset/unavailable. */
export function getStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system'
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** Resolves the OS-level color-scheme preference, defaulting to light. */
export function getSystemTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

/** The theme to render: an explicit user choice wins over the system default. */
export function resolveTheme(preference: ThemePreference): Theme {
  return preference === 'system' ? getSystemTheme() : preference
}

/** Toggles the `dark` class on <html> to match the given theme. */
export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

/** Persists the user's theme preference and applies its resolved theme. */
export function setThemePreference(preference: ThemePreference): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    } catch {
      // Persistence is best-effort; still apply the visual change below.
    }
  }
  applyTheme(resolveTheme(preference))
}

export function getActiveTheme(): Theme {
  return resolveTheme(getStoredThemePreference())
}

export function getNextThemePreference(
  preference: ThemePreference
): ThemePreference {
  if (preference === 'light') return 'dark'
  if (preference === 'dark') return 'system'
  return 'light'
}
