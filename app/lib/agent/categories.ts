import { pad, stringToHex, type Hex } from 'viem'

/** Policy categories Checkout stores as bytes32("diapers"), not a hash. */
export const PAYMENT_CATEGORIES = ['diapers', 'groceries', 'utilities', 'school', 'health', 'other'] as const

export type PaymentCategory = (typeof PAYMENT_CATEGORIES)[number]

const ALIASES: Record<string, PaymentCategory> = {
  diaper: 'diapers',
  diapers: 'diapers',
  pañal: 'diapers',
  pañales: 'diapers',
  panal: 'diapers',
  panales: 'diapers',
  huggies: 'diapers',
  pampers: 'diapers',
  grocery: 'groceries',
  groceries: 'groceries',
  despensa: 'groceries',
  mandado: 'groceries',
  utility: 'utilities',
  utilities: 'utilities',
  luz: 'utilities',
  agua: 'utilities',
  school: 'school',
  escuela: 'school',
  colegio: 'school',
  health: 'health',
  salud: 'health',
  farmacia: 'health',
  pharmacy: 'health',
  other: 'other',
  dinner: 'other',
  restaurant: 'other',
  cena: 'other',
  tacos: 'other',
  meal: 'other',
}

export function paymentCategory(value: string | undefined): PaymentCategory {
  const key = (value ?? '').trim().toLowerCase()
  if (!key) return 'other'
  return ALIASES[key] ?? 'other'
}

/** Right-padded UTF-8, matching Solidity bytes32("diapers"). */
export function categoryBytes32(name: string): Hex {
  return pad(stringToHex(paymentCategory(name)), { size: 32, dir: 'right' })
}

/** Readable text from a right-padded category word. A hash returns null. */
export function bytes32Text(value: Hex): string | null {
  const hex = value.startsWith('0x') ? value.slice(2) : value
  if (hex.length === 0 || /^0+$/.test(hex)) return null
  const bytes: number[] = []
  for (let i = 0; i < hex.length; i += 2) {
    const byte = Number.parseInt(hex.slice(i, i + 2), 16)
    if (byte === 0) break
    bytes.push(byte)
  }
  if (bytes.length === 0) return null
  if (bytes.some((byte) => byte < 32 || byte > 126)) return null
  return String.fromCharCode(...bytes)
}
