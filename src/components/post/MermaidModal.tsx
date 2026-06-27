import { Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import {
  clampScale,
  computeFitScale,
  MAX_FIT_SCALE,
  MIN_FIT_SCALE,
} from '../../lib/mermaid'

/** Smallest zoom level the modal allows. */
const MODAL_MIN_SCALE = 0.2
/** Largest zoom level the modal allows. */
const MODAL_MAX_SCALE = 5
/** Multiplicative step applied by the +/− buttons. */
const ZOOM_BUTTON_STEP = 1.25
/** How much one wheel notch changes the zoom. */
const WHEEL_ZOOM_SENSITIVITY = 0.0015

interface Transform {
  scale: number
  x: number
  y: number
}

const IDENTITY_TRANSFORM: Transform = { scale: 1, x: 0, y: 0 }

/** Elements that can receive focus, used to trap Tab within the modal. */
const FOCUSABLE_SELECTOR = 'button, [href], [tabindex]:not([tabindex="-1"])'

export interface MermaidModalProps {
  /** Rendered SVG markup of the diagram to display. */
  svg: string
  /** Closes the modal and restores focus to the trigger. */
  onClose: () => void
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter(el => !el.hasAttribute('disabled'))
}

/**
 * Full-screen, focus-trapped overlay that shows a single rendered Mermaid
 * diagram with zoom (+/−, wheel), drag-to-pan, fit-to-viewport, and reset
 * controls. Closes on Esc and backdrop click; the caller restores trigger focus.
 */
export function MermaidModal({ svg, onClose }: MermaidModalProps) {
  const [transform, setTransform] = useState<Transform>(IDENTITY_TRANSFORM)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dragOrigin = useRef<{ x: number; y: number } | null>(null)
  // Mirrors `transform.scale` for the native wheel listener, which is bound once
  // and would otherwise close over a stale scale.
  const scaleRef = useRef(transform.scale)
  scaleRef.current = transform.scale

  const setScale = useCallback((next: number) => {
    setTransform(prev => ({
      ...prev,
      scale: clampScale(next, MODAL_MIN_SCALE, MODAL_MAX_SCALE),
    }))
  }, [])

  const reset = useCallback(() => setTransform(IDENTITY_TRANSFORM), [])

  const fit = useCallback(() => {
    const surface = surfaceRef.current
    const content = contentRef.current?.firstElementChild
    if (!surface || !content) return
    const rect = content.getBoundingClientRect()
    // Undo the active scale to recover the diagram's natural size.
    const natural = {
      width: rect.width / transform.scale,
      height: rect.height / transform.scale,
    }
    const scale = computeFitScale(natural, {
      width: surface.clientWidth,
      height: surface.clientHeight,
    })
    setTransform({
      x: 0,
      y: 0,
      scale: clampScale(scale, MIN_FIT_SCALE, MAX_FIT_SCALE),
    })
  }, [transform.scale])

  // React attaches `onWheel` as a passive listener, so `preventDefault()` there
  // is a no-op and the page would scroll instead of zooming. Register a native
  // non-passive listener on the surface so wheel-zoom actually suppresses scroll.
  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setScale(scaleRef.current * (1 - event.deltaY * WHEEL_ZOOM_SENSITIVITY))
    }
    surface.addEventListener('wheel', onWheel, { passive: false })
    return () => surface.removeEventListener('wheel', onWheel)
  }, [setScale])

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    dragOrigin.current = {
      x: event.clientX - transform.x,
      y: event.clientY - transform.y,
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current
    if (!origin) return
    setTransform(prev => ({
      ...prev,
      x: event.clientX - origin.x,
      y: event.clientY - origin.y,
    }))
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragOrigin.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusable = getFocusable(dialog)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Focus the dialog itself rather than the first focusable (the full-screen
    // backdrop "Close" button), so the first Tab lands on the toolbar controls.
    dialog.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  return (
    <div
      className="mermaid-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Diagram viewer"
      tabIndex={-1}
      ref={dialogRef}
    >
      <button
        type="button"
        className="mermaid-modal__backdrop"
        aria-label="Close diagram viewer"
        onClick={onClose}
      />
      <div className="mermaid-modal__toolbar">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setScale(transform.scale / ZOOM_BUTTON_STEP)}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => setScale(transform.scale * ZOOM_BUTTON_STEP)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Fit to viewport" onClick={fit}>
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Reset view" onClick={reset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Close diagram viewer"
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div
        className="mermaid-modal__surface"
        ref={surfaceRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <div
          className="mermaid-modal__content"
          ref={contentRef}
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          }}
          // The SVG is produced by mermaid's strict-security render, so it is
          // sanitized at the source; this host only positions it.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    </div>
  )
}
