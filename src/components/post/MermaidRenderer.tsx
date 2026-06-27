import { Check, Code2, Copy, Maximize2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  buildCopyResult,
  isDarkModeActive,
  makeMermaidId,
  mermaidThemeForDark,
  normalizeMermaidSource,
} from '../../lib/mermaid'
import { withErrorBoundary } from '@/components/ErrorBoundary'

import { MermaidModal } from './MermaidModal'

/** How long a copy confirmation stays visible before reverting, in ms. */
const COPY_FEEDBACK_DURATION_MS = 2000

/** Placeholder emitted by the rehypeMermaid plugin for each diagram. */
const MERMAID_BLOCK_SELECTOR = '.mermaid-block'

interface DiagramRender {
  /** `svg` once rendered, `error` if mermaid rejected the source. */
  status: 'svg' | 'error'
  /** Rendered SVG markup, present when status is `svg`. */
  svg: string
  /** Human-readable error message, present when status is `error`. */
  error: string
}

interface Diagram {
  /** Portal host appended to the `.mermaid-block` placeholder. */
  host: HTMLElement
  /** Original Mermaid source, for copy-code and re-rendering on theme change. */
  source: string
  render: DiagramRender
}

type MermaidModule = typeof import('mermaid')

async function renderDiagram(
  mermaid: MermaidModule['default'],
  id: string,
  source: string
): Promise<DiagramRender> {
  try {
    const { svg } = await mermaid.render(id, source)
    return { status: 'svg', svg, error: '' }
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : 'Failed to render diagram.'
    return { status: 'error', svg: '', error: message }
  }
}

function CopyAction({
  label,
  busyLabel,
  icon: Icon,
  getText,
}: {
  label: string
  busyLabel: string
  icon: typeof Copy
  getText: () => string
}) {
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (feedback === null) return
    const timer = window.setTimeout(
      () => setFeedback(null),
      COPY_FEEDBACK_DURATION_MS
    )
    return () => window.clearTimeout(timer)
  }, [feedback])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getText())
      setFeedback(buildCopyResult(true).label)
    } catch {
      setFeedback(buildCopyResult(false).label)
    }
  }

  const copied = feedback === 'Copied'
  const DisplayIcon = copied ? Check : Icon

  return (
    <button
      type="button"
      className="mermaid-toolbar__button"
      aria-label={feedback ?? label}
      onClick={() => {
        void handleCopy()
      }}
    >
      <DisplayIcon className="h-3.5 w-3.5" aria-hidden="true" />
      <span aria-live="polite">{feedback ?? busyLabel}</span>
    </button>
  )
}

function DiagramToolbar({
  source,
  svg,
  onExpand,
}: {
  source: string
  svg: string
  onExpand: () => void
}) {
  return (
    <div className="mermaid-toolbar">
      <button
        type="button"
        className="mermaid-toolbar__button"
        aria-label="Open diagram in full screen"
        onClick={onExpand}
      >
        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Expand</span>
      </button>
      <CopyAction
        label="Copy diagram source"
        busyLabel="Code"
        icon={Code2}
        getText={() => source}
      />
      <CopyAction
        label="Copy diagram SVG"
        busyLabel="SVG"
        icon={Copy}
        getText={() => svg}
      />
    </div>
  )
}

function DiagramView({
  diagram,
  onExpand,
}: {
  diagram: Diagram
  onExpand: () => void
}) {
  if (diagram.render.status === 'error') {
    return (
      <div className="mermaid-error" role="alert">
        <p className="mermaid-error__title">Could not render this diagram.</p>
        <p className="mermaid-error__message">{diagram.render.error}</p>
        <pre className="mermaid-error__source">
          <code>{diagram.source}</code>
        </pre>
      </div>
    )
  }
  return (
    <div className="mermaid-diagram">
      <DiagramToolbar
        source={diagram.source}
        svg={diagram.render.svg}
        onExpand={onExpand}
      />
      <button
        type="button"
        className="mermaid-diagram__surface"
        aria-label="Open diagram in full screen"
        onClick={onExpand}
        // mermaid renders SVG with securityLevel 'strict', sanitizing the
        // markup at the source; this host only displays it.
        dangerouslySetInnerHTML={{ __html: diagram.render.svg }}
      />
    </div>
  )
}

function readBlocks(): { host: HTMLElement; source: string }[] {
  const blocks: { host: HTMLElement; source: string }[] = []
  document
    .querySelectorAll<HTMLElement>(MERMAID_BLOCK_SELECTOR)
    .forEach(block => {
      const source = normalizeMermaidSource(
        block.getAttribute('data-mermaid-source') ?? ''
      )
      // An empty fence has no diagram to render; leave its no-JS fallback intact.
      if (source === '') return
      block.replaceChildren()
      const host = document.createElement('div')
      block.appendChild(host)
      blocks.push({ host, source })
    })
  return blocks
}

/**
 * Renders every ```mermaid block in the post body as a theme-aware SVG diagram
 * with a per-diagram toolbar (expand, copy source, copy SVG) and a shared
 * full-screen zoom/pan modal. Mounted once per post; it dynamically imports the
 * mermaid bundle only when at least one diagram is present, so diagram-free
 * posts ship no mermaid JS. Re-renders all diagrams when the site theme toggles.
 */
function MermaidRendererIsland() {
  const [diagrams, setDiagrams] = useState<Diagram[]>([])
  const [modalSvg, setModalSvg] = useState<string | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const mermaidRef = useRef<MermaidModule['default'] | null>(null)
  const sourcesRef = useRef<{ host: HTMLElement; source: string }[]>([])
  // True until unmount; gates state updates from in-flight async renders.
  const mountedRef = useRef(true)
  // Incremented per render pass. mermaid.render injects a temp DOM node keyed by
  // id, so concurrent passes (initial import + a theme-toggle observer firing)
  // must use distinct ids and only the latest pass may commit its result —
  // otherwise overlapping passes delete each other's temp nodes mid-flight.
  const passRef = useRef(0)

  const renderAll = useCallback(async () => {
    const mermaid = mermaidRef.current
    const blocks = sourcesRef.current
    if (!mermaid || blocks.length === 0) return
    const pass = ++passRef.current
    const isDark = isDarkModeActive(document.documentElement)
    mermaid.initialize({
      startOnLoad: false,
      theme: mermaidThemeForDark(isDark),
      securityLevel: 'strict',
    })
    const rendered = await Promise.all(
      blocks.map(async (block, index) => ({
        host: block.host,
        source: block.source,
        render: await renderDiagram(
          mermaid,
          makeMermaidId(pass, index),
          block.source
        ),
      }))
    )
    // Drop the result if a newer pass started or the component unmounted.
    if (!mountedRef.current || pass !== passRef.current) return
    setDiagrams(rendered)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const blocks = readBlocks()
    if (blocks.length === 0) return
    sourcesRef.current = blocks

    void import('mermaid').then(module => {
      if (!mountedRef.current) return
      mermaidRef.current = module.default
      void renderAll()
    })

    // Re-render only when the dark/light state actually flips, not on every
    // unrelated class mutation other islands may make on <html>.
    let wasDark = isDarkModeActive(document.documentElement)
    const observer = new MutationObserver(() => {
      const isDark = isDarkModeActive(document.documentElement)
      if (isDark === wasDark) return
      wasDark = isDark
      void renderAll()
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    return () => {
      mountedRef.current = false
      observer.disconnect()
    }
  }, [renderAll])

  const closeModal = useCallback(() => {
    setModalSvg(null)
    triggerRef.current?.focus()
    triggerRef.current = null
  }, [])

  const openModal = useCallback((svg: string) => {
    triggerRef.current = document.activeElement as HTMLElement | null
    setModalSvg(svg)
  }, [])

  return (
    <>
      {diagrams.map((diagram, index) =>
        createPortal(
          <DiagramView
            diagram={diagram}
            onExpand={() => {
              if (diagram.render.status === 'svg') openModal(diagram.render.svg)
            }}
          />,
          diagram.host,
          `mermaid-${index}`
        )
      )}
      {modalSvg !== null &&
        createPortal(
          <MermaidModal svg={modalSvg} onClose={closeModal} />,
          document.body
        )}
    </>
  )
}

export const MermaidRenderer = withErrorBoundary(MermaidRendererIsland)
