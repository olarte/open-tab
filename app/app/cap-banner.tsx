'use client'

import { useEffect, useState } from 'react'
import { formatPaymentCap } from '@/lib/limits'

function publishedCap(): number {
  const raw = process.env.NEXT_PUBLIC_MAX_PAYMENT_USDC
  const dollars = raw ? Number(raw) : 5
  if (!Number.isFinite(dollars) || dollars <= 0 || dollars > 100) return 5
  return dollars
}

export function CapBanner() {
  const [dollars, setDollars] = useState(publishedCap)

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

  return (
    <p className="bg-amber-100 text-amber-950 text-center text-xs px-3 py-2">
      Sepolia testnet demo. Test funds only. Not a real loan or an insurance policy. Each payment is capped at {formatPaymentCap(dollars)}.
    </p>
  )
}
