import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-focus-ring)]'

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' }) {
  const look = {
    primary: 'bg-gray-1000 text-background hover:bg-gray-800',
    secondary: 'border border-gray-400 bg-gray-100 text-gray-1000 hover:bg-gray-200',
    ghost: 'text-gray-1000 hover:bg-gray-100',
  }[variant]
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center rounded-md px-4 text-label-14 disabled:opacity-50 ${focus} ${look} ${className}`}
      {...props}
    />
  )
}

export function Badge({
  tone = 'gray',
  children,
}: {
  tone?: 'gray' | 'blue' | 'green' | 'red' | 'amber'
  children: ReactNode
}) {
  const look = {
    gray: 'bg-gray-100 text-gray-1000',
    blue: 'bg-blue-100 text-blue-900',
    green: 'bg-green-100 text-green-900',
    red: 'bg-red-100 text-red-900',
    amber: 'bg-amber-100 text-amber-1000',
  }[tone]
  return <span className={`inline-flex items-center rounded-sm px-2 py-0.5 text-label-12 ${look}`}>{children}</span>
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-gray-400 bg-background shadow-material ${className}`}>
      {children}
    </section>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`min-h-11 w-full rounded-md border border-gray-400 bg-background px-3 text-copy-16 text-gray-1000 placeholder:text-gray-700 ${focus} ${props.className ?? ''}`}
    />
  )
}

export function Tabs({
  value,
  onChange,
  tabs,
}: {
  value: string
  onChange: (value: string) => void
  tabs: Array<{ id: string; label: string }>
}) {
  return (
    <div className="flex gap-1 rounded-md border border-gray-400 bg-gray-100 p-1" role="tablist">
      {tabs.map((tab) => {
        const selected = tab.id === value
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`min-h-11 flex-1 rounded-sm px-3 text-label-14 ${focus} ${selected ? 'bg-background text-gray-1000 shadow-material' : 'text-gray-900'}`}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

export function Note({ tone = 'amber', children }: { tone?: 'amber' | 'red' | 'blue'; children: ReactNode }) {
  const look = {
    amber: 'border-amber-700/40 bg-amber-100 text-amber-1000',
    red: 'border-red-700/40 bg-red-100 text-red-1000',
    blue: 'border-blue-700/40 bg-blue-100 text-blue-1000',
  }[tone]
  return <p className={`rounded-md border px-3 py-2 text-copy-14 ${look}`}>{children}</p>
}

export function StatusDot({ tone = 'green', label }: { tone?: 'green' | 'amber' | 'red' | 'gray'; label: string }) {
  const look = { green: 'bg-green-700', amber: 'bg-amber-700', red: 'bg-red-700', gray: 'bg-gray-600' }[tone]
  return (
    <span className="inline-flex items-center gap-2 text-label-13 text-gray-900">
      <span className={`h-2 w-2 rounded-full ${look}`} aria-hidden />
      {label}
    </span>
  )
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-copy-14 text-gray-900">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-400 border-t-gray-1000" aria-hidden />
      {label}
    </span>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`block h-4 animate-pulse rounded-sm bg-gray-200 ${className}`} />
}

export function Entity({
  title,
  detail,
  value,
}: {
  title: string
  detail?: string
  value?: string
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-gray-400 py-3 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="text-label-14 text-gray-1000">{title}</p>
        {detail ? <p className="text-copy-13 text-gray-900">{detail}</p> : null}
      </div>
      {value ? <p className="num shrink-0 text-label-14 text-gray-1000">{value}</p> : null}
    </div>
  )
}
