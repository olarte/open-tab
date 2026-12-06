'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'

const primary = [
  { href: '/', label: 'Home' },
  { href: '/family/chat', label: 'Chat' },
  { href: '/merchant', label: 'Shop' },
  { href: '/family/insurance', label: 'Cover' },
]

const more = [
  { href: '/family', label: 'Household' },
  { href: '/family/savings', label: 'Savings' },
  { href: '/family/agents', label: 'Policy' },
  { href: '/family/activity', label: 'Activity' },
  { href: '/demo', label: 'Demo' },
  { href: '/hedera', label: 'Hedera' },
]

const all = [...primary, ...more]

function active(path: string, href: string): boolean {
  if (href === '/') return path === '/'
  return path === href || path.startsWith(`${href}/`)
}

export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname()
  const bare = path === '/' || path === '/pitch' || path === '/demo' || path === '/family/chat' || path === '/try'
  const [open, setOpen] = useState(false)
  const moreOn = more.some((item) => active(path, item.href))

  if (bare) {
    return <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 hidden border-b border-gray-400 bg-background md:block">
        <nav className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-4" aria-label="Pages">
          {all.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex min-h-11 items-center px-3 text-label-14 ${active(path, item.href) ? 'text-gray-1000' : 'text-gray-900'}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-6 pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-10">
          {children}
        </div>
      </div>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-400 bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Pages"
      >
        {open ? (
          <div className="border-b border-gray-400 bg-background px-2 py-2">
            {more.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center rounded-md px-3 text-label-16"
              >
                {item.label}
              </Link>
            ))}
          </div>
        ) : null}
        <div className="grid grid-cols-5">
          {primary.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-11 items-center justify-center text-label-13 ${active(path, item.href) ? 'text-gray-1000' : 'text-gray-900'}`}
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className={`min-h-11 text-label-13 ${moreOn || open ? 'text-gray-1000' : 'text-gray-900'}`}
          >
            More
          </button>
        </div>
      </nav>
    </div>
  )
}
