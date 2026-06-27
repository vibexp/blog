/**
 * No-FOUC theme bootstrap. This source is inlined verbatim into <head> via
 * `<script is:inline set:html={themeInitScript} />` in BaseLayout.astro, so it
 * runs synchronously before first paint. It MUST stay dependency-free (no
 * imports) — inline scripts cannot use module imports. The storage key here is
 * kept identical to THEME_STORAGE_KEY in `@/lib/theme`.
 */
export const themeInitScript = `(function () {
  try {
    var stored = window.localStorage.getItem('vibexp-blog-theme')
    var preference =
      stored === 'light' || stored === 'dark' || stored === 'system'
        ? stored
        : 'system'
    var theme =
      preference === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : preference
    document.documentElement.classList.toggle('dark', theme === 'dark')
  } catch (e) {}
})()`
