'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Note } from '@/components/ui'
import { formatPaymentCap } from '@/lib/limits'

function publishedCap(): number {
  const raw = process.env.NEXT_PUBLIC_MAX_PAYMENT_USDC
  const dollars = raw ? Number(raw) : 5
  if (!Number.isFinite(dollars) || dollars <= 0 || dollars > 100) return 5
  return dollars
}

export function CapBanner() {
  const path = usePathname()
  const [dollars, setDollars] = useState(publishedCap)
  const hidden = path === '/' || path === '/pitch' || path === '/demo' || path === '/try' || path === '/hedera'

  useEffect(() => {
    let cancelled = false
    fetch('/api/limits')
      .then((response) => response.json())
      .then((body: { maxPaymentUsdc?: unknown }) => {
        if (cancelled) return
        if (typeof body.maxPaymentUsdc === 'number' && body.maxPaymentUsdc > 0) {
          setDollars(body.maxPaymentUsdc)
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (hidden) return null

  return (
    <div className="px-3 py-2">
      <Note>
        Sepolia testnet demo. Test funds only. Not a real loan or an insurance policy. Each payment is capped at {formatPaymentCap(dollars)}.
      </Note>
    </div>
  )
}
