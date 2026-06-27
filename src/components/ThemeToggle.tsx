import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

import { withErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import {
  applyTheme,
  getNextThemePreference,
  getStoredThemePreference,
  resolveTheme,
  setThemePreference,
  type ThemePreference,
} from '@/lib/theme'

const labels: Record<ThemePreference, string> = {
  light: 'Switch to dark theme',
  dark: 'Use system theme',
  system: 'Switch to light theme',
}

function ThemeToggleIsland() {
  const [preference, setPreference] = useState<ThemePreference>('system')

  useEffect(() => {
    const storedPreference = getStoredThemePreference()
    setPreference(storedPreference)
    applyTheme(resolveTheme(storedPreference))
  }, [])

  useEffect(() => {
    if (preference !== 'system') return

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = () => applyTheme(resolveTheme('system'))
    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [preference])

  const handleClick = () => {
    const nextPreference = getNextThemePreference(preference)
    setPreference(nextPreference)
    setThemePreference(nextPreference)
  }

  const Icon =
    preference === 'light' ? Sun : preference === 'dark' ? Moon : Monitor

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={labels[preference]}
      aria-pressed={preference !== 'system'}
      onClick={handleClick}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </Button>
  )
}

export const ThemeToggle = withErrorBoundary(ThemeToggleIsland)
