import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { withErrorBoundary } from '@/components/ErrorBoundary'

import { selectCopyText } from '../../lib/code-block'

/** How long the "copied" confirmation stays visible before reverting, in ms. */
const COPY_FEEDBACK_DURATION_MS = 2000

// rehype-pretty-code wraps each block in `figure[data-rehype-pretty-code-figure]`
// and renders every line as a `[data-line]` span; scope the query to the article
// body so only post code blocks get a button.
const CODE_BLOCK_SELECTOR = '.prose figure[data-rehype-pretty-code-figure] pre'

interface CopyTarget {
  /** Slot element appended to a `<pre>` that hosts the button portal. */
  slot: HTMLElement
  /** Raw source code for the block, ready for the clipboard. */
  code: string
}

function readCode(pre: HTMLPreElement): string {
  const lines = Array.from(
    pre.querySelectorAll<HTMLElement>('code [data-line]'),
    line => line.textContent ?? ''
  )
  const fallback = pre.querySelector('code')?.textContent ?? ''
  return selectCopyText({ lines, fallback })
}

function CopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(
      () => setCopied(false),
      COPY_FEEDBACK_DURATION_MS
    )
    return () => window.clearTimeout(timer)
  }, [copied])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      // Clipboard access can be denied (insecure context, missing permission);
      // leave the button untouched rather than showing a false success.
      setCopied(false)
    }
  }

  const Icon = copied ? Check : Copy

  return (
    <button
      type="button"
      className="code-copy-button"
      data-copied={copied ? 'true' : 'false'}
      aria-label={copied ? 'Code copied' : 'Copy code to clipboard'}
      onClick={() => {
        void handleCopy()
      }}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}

/**
 * Mounts a copy-to-clipboard button onto every rendered code block in the post
 * body. Rendered once per post; it appends a portal host to each `<pre>` and
 * renders an independent {@link CopyButton} into it so each block tracks its own
 * "copied" state. An island because it needs the rendered DOM.
 */
function CodeCopyButtonIsland() {
  const [targets, setTargets] = useState<CopyTarget[]>([])

  useEffect(() => {
    const created: CopyTarget[] = []
    document
      .querySelectorAll<HTMLPreElement>(CODE_BLOCK_SELECTOR)
      .forEach(pre => {
        pre.classList.add('has-copy-button')
        const slot = document.createElement('div')
        slot.className = 'code-copy-slot'
        pre.appendChild(slot)
        created.push({ slot, code: readCode(pre) })
      })

    setTargets(created)

    return () => {
      created.forEach(({ slot }) => {
        slot.parentElement?.classList.remove('has-copy-button')
        slot.remove()
      })
    }
  }, [])

  return (
    <>
      {targets.map(({ slot, code }, index) =>
        createPortal(<CopyButton code={code} />, slot, `code-copy-${index}`)
      )}
    </>
  )
}

export const CodeCopyButton = withErrorBoundary(CodeCopyButtonIsland)
