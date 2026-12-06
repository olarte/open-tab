'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useEnsAddress, usePublicClient } from 'wagmi'
import { sepolia } from 'viem/chains'
import { Button, Card, Entity, Input, Tabs } from '@/components/ui'
import { config, formatUsdc } from '@/lib/config'
import { describePreference, merchantEnsName, readPaymentPreference } from '@/lib/ens'
import { useMerchantInfo } from '@/lib/hooks'

const starters = [
  { label: 'La Cocina', name: 'La Cocina' },
  { label: 'Diaper shop', name: 'Diaper shop' },
]

export default function MerchantPortal() {
  const [shopName, setShopName] = useState('La Cocina')
  const [opened, setOpened] = useState(false)
  const client = usePublicClient()
  const ensName = useMemo(() => (opened ? merchantEnsName(shopName) : null), [opened, shopName])
  const { data: resolved, isLoading: resolving } = useEnsAddress({
    name: ensName ?? undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(ensName) },
  })
  const { data: merchant } = useMerchantInfo(resolved ?? undefined)
  const [preference, setPreference] = useState('')

  useEffect(() => {
    if (!client || !ensName) {
      setPreference('')
      return
    }
    let cancelled = false
    readPaymentPreference(client, ensName)
      .then((entries) => {
        if (cancelled) return
        setPreference(
          entries.length
            ? entries.map((entry) => describePreference(entry, config.tokens.circleUsdc)).join(', ')
            : 'No payment preference published yet',
        )
      })
      .catch(() => {
        if (!cancelled) setPreference('Could not read the payment preference')
      })
    return () => {
      cancelled = true
    }
  }, [client, ensName])

  return (
    <div className="space-y-4">
      <header>
        <p className="text-label-12 text-gray-900">Shop</p>
        <h1 className="text-heading-24">Open your shop in one step</h1>
        <p className="text-copy-14 mt-2 text-gray-900">
          The name is an ENS name. How you get paid is read from that name, not typed in here.
        </p>
      </header>

      <Card className="space-y-3 p-4">
        <label className="block text-label-14">
          Shop name
          <Input
            value={shopName}
            onChange={(event) => {
              setShopName(event.target.value)
              setOpened(false)
            }}
            className="mt-1"
          />
        </label>
        <Tabs
          value={starters.some((shop) => shop.name === shopName) ? shopName : ''}
          onChange={(name) => {
            setShopName(name)
            setOpened(false)
          }}
          tabs={starters.map((shop) => ({ id: shop.name, label: shop.label }))}
        />
        <Button className="w-full" onClick={() => setOpened(true)} disabled={!shopName.trim()}>
          {opened ? 'Shop is live' : `Set up ${shopName.trim() || 'this shop'}`}
        </Button>
      </Card>

      {opened && ensName && (
        <Card className="p-4">
          <Entity title="Name" detail={ensName} />
          <a className="num text-copy-13 text-blue-900 break-all" href={`https://sepolia.app.ens.domains/${ensName}`}>
            {ensName}
          </a>
          <Entity title="Resolves to" detail={resolving ? 'Resolving…' : resolved ?? 'This name does not resolve yet'} />
          <Entity title="Payment preference, from ENS" detail={preference || 'Reading the payment preference…'} />
          <Entity
            title="Checkout"
            detail={!resolved
              ? 'Waiting for the name'
              : !merchant
                ? 'Reading checkout…'
                : merchant.registered
                  ? `Registered. Received ${formatUsdc(merchant.totalReceived)}.`
                  : 'This name resolves, and checkout does not have it yet.'}
          />
        </Card>
      )}

      <Link href="/" className="inline-flex min-h-11 items-center text-label-14 text-gray-900">Home</Link>
    </div>
  )
}
