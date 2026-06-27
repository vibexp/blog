import { ExternalLink, Menu, X } from 'lucide-react'
import { useState } from 'react'

import { withErrorBoundary } from '@/components/ErrorBoundary'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

const navItems = [
  { label: 'Blog', href: '/', external: false },
  { label: 'Docs', href: 'https://docs.vibexp.io', external: true },
  { label: 'Website', href: 'https://vibexp.io', external: true },
]

function MobileMenuIsland() {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          data-testid="mobile-menu-button"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        hideClose
        data-testid="mobile-menu"
        className="w-80 max-w-[85vw] p-0"
        aria-label="Mobile navigation menu"
      >
        <SheetHeader className="flex flex-row items-center justify-between border-b p-6 text-left">
          <SheetTitle className="text-foreground">Menu</SheetTitle>
          <SheetDescription className="sr-only">
            Site navigation links and theme controls
          </SheetDescription>
          <SheetClose asChild>
            <Button
              variant="ghost"
              size="icon"
              data-testid="mobile-menu-close"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </Button>
          </SheetClose>
        </SheetHeader>

        <nav className="flex flex-col gap-1 p-6">
          {navItems.map(item => (
            <Button
              key={item.label}
              asChild
              variant="ghost"
              className="justify-start text-base font-medium"
              data-testid={`mobile-menu-${item.label.toLowerCase()}`}
            >
              <a
                href={item.href}
                target={item.external ? '_blank' : undefined}
                rel={item.external ? 'noopener noreferrer' : undefined}
                onClick={() => setOpen(false)}
              >
                {item.label}
                {item.external && (
                  <ExternalLink
                    className="ml-1 h-3.5 w-3.5"
                    aria-hidden="true"
                  />
                )}
              </a>
            </Button>
          ))}

          <Separator className="my-4" />

          <div className="flex items-center justify-between gap-4 rounded-md border px-4 py-3">
            <span className="text-sm font-medium text-foreground">Theme</span>
            <ThemeToggle />
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  )
}

export const MobileMenu = withErrorBoundary(MobileMenuIsland)
