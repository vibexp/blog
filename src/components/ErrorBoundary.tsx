/**
 * React error boundary for the blog's client islands.
 *
 * Each island (`client:*`) is an independent React root, so a runtime error in
 * one would otherwise leave a blank/broken region with zero signal. Wrapping an
 * island in this boundary does two things:
 *   1. reports the error to Sentry (`vibexp-blog`) via `captureException`, and
 *   2. degrades gracefully — by default the failed island simply renders nothing
 *      (`fallback` defaults to `null`) so the surrounding static, server-rendered
 *      content stays intact instead of breaking. Islands here are progressive
 *      enhancements (theme toggle, copy button, TOC, mermaid), so silently
 *      dropping a broken one is better UX than showing an error chrome in place.
 *
 * `captureException` is a no-op when Sentry was never initialized (no
 * `PUBLIC_SENTRY_DSN` at build time — see `sentry.client.config.js`), so this is
 * safe in local/dev builds too.
 */

import { captureException } from '@sentry/astro'
import { Component } from 'react'
import type { ComponentType, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Rendered in place of the children when an error is caught. Defaults to `null`. */
  fallback?: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    captureException(error, {
      contexts: {
        react: { componentStack: errorInfo.componentStack },
      },
    })

    if (import.meta.env.DEV) {
      console.error('[blog ErrorBoundary] island error:', error, errorInfo)
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null
    }
    return this.props.children
  }
}

/**
 * Wrap an island component so its render/runtime errors are caught, reported to
 * Sentry, and degraded to `fallback` (default: nothing). Preserves the wrapped
 * component's props, so the `client:*` call site is unchanged.
 */
export function withErrorBoundary<P extends object>(
  Wrapped: ComponentType<P>,
  fallback?: ReactNode
) {
  function WithErrorBoundary(props: P) {
    return (
      <ErrorBoundary fallback={fallback}>
        <Wrapped {...props} />
      </ErrorBoundary>
    )
  }

  WithErrorBoundary.displayName = `withErrorBoundary(${Wrapped.displayName ?? Wrapped.name ?? 'Component'})`

  return WithErrorBoundary
}
