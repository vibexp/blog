import { useEffect, useState } from 'react'

import { withErrorBoundary } from '@/components/ErrorBoundary'
import { cn } from '../../lib/utils'
import { filterTocHeadings, type TocHeading } from '../../lib/toc'

interface TableOfContentsProps {
  headings: TocHeading[]
}

/**
 * In-article navigation built from the post's H2/H3 headings, with an
 * IntersectionObserver scroll-spy that highlights the heading currently in
 * view. Renders as a sticky sidebar on desktop and a collapsible disclosure on
 * mobile. Shipped as an island because the scroll-spy needs the DOM.
 */
function TableOfContentsIsland({ headings }: TableOfContentsProps) {
  const items = filterTocHeadings(headings)
  const [activeSlug, setActiveSlug] = useState<string | null>(null)

  useEffect(() => {
    if (items.length === 0) return

    const targets = items
      .map(item => document.getElementById(item.slug))
      .filter((el): el is HTMLElement => el !== null)

    if (targets.length === 0) return

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible.length > 0) setActiveSlug(visible[0].target.id)
      },
      { rootMargin: '0px 0px -70% 0px', threshold: 0 }
    )

    targets.forEach(target => observer.observe(target))
    return () => observer.disconnect()
  }, [items])

  if (items.length === 0) return null

  const list = (
    <ul className="space-y-2 text-sm">
      {items.map(item => (
        <li key={item.slug} className={cn(item.depth === 3 && 'ml-4')}>
          <a
            href={`#${item.slug}`}
            aria-current={activeSlug === item.slug ? 'location' : undefined}
            className={cn(
              'block border-l-2 border-transparent py-0.5 pl-3 text-muted-foreground transition-colors hover:text-foreground',
              activeSlug === item.slug &&
                'border-primary font-medium text-foreground'
            )}
          >
            {item.text}
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <nav aria-label="Table of contents">
      <details className="rounded-xl border border-border bg-card p-4 lg:hidden">
        <summary className="cursor-pointer text-sm font-semibold">
          On this page
        </summary>
        <div className="mt-3">{list}</div>
      </details>
      <div className="hidden lg:sticky lg:top-24 lg:block">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          On this page
        </p>
        {list}
      </div>
    </nav>
  )
}

export const TableOfContents = withErrorBoundary(TableOfContentsIsland)
