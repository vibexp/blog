// Pure helpers for the Mermaid rendering island. Kept free of DOM and library
// access so the theme-mapping, fit-scale, clamp, and copy-feedback rules are
// unit-tested without a browser or the mermaid bundle. The island reads the DOM,
// invokes mermaid, and delegates every decision it can to these functions.

/** A class-list reader, satisfied by `Element.classList` and test doubles. */
export interface ClassListLike {
  contains(token: string): boolean
}

/** The minimal element shape this module reads — just its class list. */
export interface ClassNamedElement {
  classList: ClassListLike
}

/** A 2D size, used for both rendered diagram content and the viewport. */
export interface Size {
  width: number
  height: number
}

/** The outcome of a clipboard copy, mapped to user-facing button feedback. */
export interface CopyResult {
  ok: boolean
  /** Accessible/visible label to show after the copy attempt. */
  label: string
}

/** Lowest fit scale; below this a diagram is unreadable, so we clamp up to it. */
export const MIN_FIT_SCALE = 0.1

/** Highest fit scale; fit never upscales a diagram past its natural size. */
export const MAX_FIT_SCALE = 1

/** Default inner padding (px) reserved around a diagram when fitting it. */
export const FIT_PADDING = 32

/**
 * Maps the site's active color scheme to a mermaid built-in theme name.
 * `dark` keeps diagram text and strokes legible on the dark page background;
 * `default` is mermaid's light theme.
 */
export function mermaidThemeForDark(isDark: boolean): 'dark' | 'default' {
  return isDark ? 'dark' : 'default'
}

/**
 * Reads whether the dark color scheme is active from an element's class list
 * (the site toggles `.dark` on `<html>`). The element is injected so this is
 * testable; call sites pass `document.documentElement`.
 */
export function isDarkModeActive(root: ClassNamedElement): boolean {
  return root.classList.contains('dark')
}

/** Clamps a scale into an inclusive `[min, max]` range. */
export function clampScale(scale: number, min: number, max: number): number {
  if (Number.isNaN(scale)) return min
  return Math.min(Math.max(scale, min), max)
}

/**
 * Computes the scale that fits `content` inside `viewport` with `padding` on
 * every side, never upscaling past {@link MAX_FIT_SCALE} and never collapsing
 * below {@link MIN_FIT_SCALE}. Degenerate sizes (zero/negative) fall back to
 * {@link MAX_FIT_SCALE} so a diagram is always shown at a sane size.
 */
export function computeFitScale(
  content: Size,
  viewport: Size,
  padding: number = FIT_PADDING
): number {
  const availableWidth = viewport.width - padding * 2
  const availableHeight = viewport.height - padding * 2
  if (
    content.width <= 0 ||
    content.height <= 0 ||
    availableWidth <= 0 ||
    availableHeight <= 0
  ) {
    return MAX_FIT_SCALE
  }
  const scale = Math.min(
    availableWidth / content.width,
    availableHeight / content.height
  )
  return clampScale(scale, MIN_FIT_SCALE, MAX_FIT_SCALE)
}

/**
 * Maps a clipboard write outcome to the transient button feedback. Keeps the
 * side-effectful `navigator.clipboard` call in the component thin and this
 * decision unit-tested.
 */
export function buildCopyResult(ok: boolean): CopyResult {
  return ok ? { ok: true, label: 'Copied' } : { ok: false, label: 'Failed' }
}

/**
 * Trims a fenced-code source extracted from the hast tree to the exact diagram
 * text mermaid expects: trailing whitespace removed, leading blank lines
 * stripped, but internal indentation preserved.
 */
export function normalizeMermaidSource(raw: string): string {
  return raw.replace(/^\n+/, '').replace(/\s+$/, '')
}

/**
 * Generates a DOM-id-safe, unique id for a mermaid render call. mermaid injects
 * an element with this id, so it must be a valid id and collision-free — both
 * across the diagrams on a page (`index`) and across overlapping render passes
 * (`pass`), e.g. an initial render racing a theme-toggle re-render.
 */
export function makeMermaidId(pass: number, index: number): string {
  return `mermaid-diagram-${pass}-${index}`
}
