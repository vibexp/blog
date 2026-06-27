// Pure helper for the code-copy island. Kept free of DOM access so the
// copy-text selection rule is unit-tested without a browser environment; the
// island reads the DOM and hands the extracted strings to `selectCopyText`.

/** The per-line and fallback text read from a rendered code block. */
export interface CodeBlockText {
  /** Text of each `[data-line]` span, in document order. */
  lines: string[]
  /** Whole-block text content, used when the block has no line spans. */
  fallback: string
}

/**
 * Reconstructs the raw source to copy from a rendered code block. rehype-pretty-
 * code renders each line as its own span, so the per-line text must be rejoined
 * with newlines; single-line or unstructured blocks fall back to the block's
 * full text content.
 */
export function selectCopyText({ lines, fallback }: CodeBlockText): string {
  return lines.length > 0 ? lines.join('\n') : fallback
}
