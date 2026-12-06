/**
 * Mock merchant catalog for Open Tab demo
 * Simulates inventory and pricing for the hackathon
 */

export interface Product {
  id: string
  name: string
  category: 'diapers' | 'restaurant' | 'groceries'
  price: number // in USDC (6 decimals)
  inStock: boolean
  description?: string
}

export interface Merchant {
  id: string
  name: string
  ensName: string
  address: `0x${string}`
  allowed: boolean
  products: Product[]
}

export const mockMerchants: Merchant[] = [
  {
    id: 'lacocina',
    name: 'La Cocina',
    ensName: 'lacocina.opentab.eth',
    address: '0x0000000000000000000000000000000000000001' as `0x${string}`, // Placeholder
    allowed: true,
    products: [
      {
        id: 'small-meal',
        name: 'La Cocina meal',
        category: 'restaurant',
        price: 1_900000, // $1.90, under a small demo cap
        inStock: true,
        description: 'One arepa with cheese, sized for a test payment',
      },
      {
        id: 'rice-1kg',
        name: 'Rice 1kg',
        category: 'groceries',
        price: 1_800000,
        inStock: true,
        description: 'A one-kilo bag',
      },
      {
        id: 'arepa-flour',
        name: 'Arepa flour',
        category: 'groceries',
        price: 1_400000,
        inStock: true,
        description: 'A small bag of precooked corn flour',
      },
      {
        id: 'beans',
        name: 'Beans',
        category: 'groceries',
        price: 1_600000,
        inStock: true,
        description: 'A small bag of beans',
      },
      {
        id: 'milk',
        name: 'Milk',
        category: 'groceries',
        price: 1_100000,
        inStock: true,
        description: 'One liter',
      },
      {
        id: 'usual-meal',
        name: 'The Usual (Tacos al Pastor + Agua Fresca)',
        category: 'restaurant',
        price: 18_000000, // $18
        inStock: true,
        description: 'Your favorite: 3 tacos al pastor with cilantro, onion, and pineapple, plus a large horchata',
      },
    ],
  },
  {
    id: 'diapershop',
    name: 'Diaper Shop',
    ensName: 'diapershop.opentab.eth',
    address: '0x0000000000000000000000000000000000000002' as `0x${string}`, // Resolved live, not used for payment
    allowed: true,
    products: [
      {
        id: 'diaper-sample',
        name: 'Diaper sample travel pack',
        category: 'diapers',
        price: 1_500000, // $1.50, under a small demo cap
        inStock: true,
        description: 'A small Huggies travel pack',
      },
      {
        id: 'baby-wipes',
        name: 'Baby wipes',
        category: 'diapers',
        price: 1_200000,
        inStock: true,
        description: 'A small pack of wipes',
      },
      {
        id: 'diapers-huggies',
        name: 'Huggies Little Snugglers (Size 3, 128 count)',
        category: 'diapers',
        price: 19_500000, // $19.50
        inStock: true,
        description: 'Your preferred brand',
      },
    ],
  },
  {
    id: 'quickmart',
    name: 'QuickMart Baby',
    ensName: 'quickmart.opentab.eth',
    address: '0x0000000000000000000000000000000000000003' as `0x${string}`, // Placeholder
    allowed: false,
    products: [
      {
        id: 'diapers-pampers',
        name: 'Pampers Swaddlers (Size 3, 124 count)',
        category: 'diapers',
        price: 28_500000, // $28.50
        inStock: true,
        description: 'Premium option',
      },
    ],
  },
  {
    id: 'valuebaby',
    name: 'Value Baby Mart',
    ensName: 'valuebaby.opentab.eth',
    address: '0x0000000000000000000000000000000000000004' as `0x${string}`, // Placeholder
    allowed: false,
    products: [
      {
        id: 'diapers-parent',
        name: "Parent's Choice (Size 3, 120 count)",
        category: 'diapers',
        price: 22_000000, // $22.00
        inStock: true,
        description: 'Budget-friendly',
      },
    ],
  },
  {
    id: 'unknown-shop',
    name: 'Unknown Shop',
    ensName: 'unknown.opentab.eth',
    address: '0x8B4951C71FbED7FA0d70A0e7fCbCCdC4B90195fd' as `0x${string}`,
    allowed: false, // Not on the allowlist. A payment here reverts on chain.
    products: [
      {
        id: 'expensive-item',
        name: 'Expensive Item',
        category: 'groceries',
        price: 300_000000, // $300 - over budget
        inStock: true,
      },
    ],
  },
]

export interface PriceComparison {
  product: Product
  merchant: Merchant
  savings?: number // compared to most expensive
}

/**
 * Find all diaper products from allowed merchants
 */
export function findDiaperProducts(): PriceComparison[] {
  const diaperProducts: PriceComparison[] = []
  
  for (const merchant of mockMerchants) {
    if (!merchant.allowed) continue
    
    for (const product of merchant.products) {
      if (product.category === 'diapers' && product.inStock) {
        diaperProducts.push({ product, merchant })
      }
    }
  }
  
  // Calculate savings
  const maxPrice = Math.max(...diaperProducts.map(p => p.product.price))
  
  return diaperProducts.map(item => ({
    ...item,
    savings: maxPrice - item.product.price,
  }))
}

/**
 * Find the cheapest diaper option from allowed merchants
 */
export function findCheapestDiapers(): PriceComparison | null {
  const options = findDiaperProducts()
  if (options.length === 0) return null
  
  return options.reduce((cheapest, current) => 
    current.product.price < cheapest.product.price ? current : cheapest
  )
}

/**
 * Get "the usual" meal from La Cocina
 */
export function getUsualMeal(): { product: Product; merchant: Merchant } | null {
  const laCocina = mockMerchants.find(m => m.id === 'lacocina')
  if (!laCocina) return null
  
  const usual = laCocina.products.find(p => p.id === 'usual-meal')
  if (!usual) return null
  
  return { product: usual, merchant: laCocina }
}

/**
 * Get merchant by ENS name
 */
export function getMerchantByEns(ensName: string): Merchant | null {
  return mockMerchants.find(m => m.ensName === ensName) || null
}

/**
 * Get merchant by address
 */
export function getMerchantByAddress(address: string): Merchant | null {
  return mockMerchants.find(m => 
    m.address.toLowerCase() === address.toLowerCase()
  ) || null
}

/**
 * Check if a merchant is allowed
 */
export function isMerchantAllowed(merchantId: string): boolean {
  const merchant = mockMerchants.find(m => m.id === merchantId)
  return merchant?.allowed ?? false
}

export interface CatalogHit {
  merchant: string
  ensName: string
  allowed: boolean
  product: string
  category: string
  price: number
  description?: string
}

/** Price comparison across the catalog, cheapest first. Empty query returns everything. */
export function searchCatalog(query: string): CatalogHit[] {
  const q = query.trim().toLowerCase()
  const hits: CatalogHit[] = []
  for (const merchant of mockMerchants) {
    for (const product of merchant.products) {
      const hay = `${merchant.name} ${merchant.ensName} ${product.name} ${product.category}`.toLowerCase()
      if (q && !hay.includes(q) && !q.includes(product.category)) continue
      hits.push({
        merchant: merchant.name,
        ensName: merchant.ensName,
        allowed: merchant.allowed,
        product: product.name,
        category: product.category,
        price: product.price,
        description: product.description,
      })
    }
  }
  return hits.sort((a, b) => a.price - b.price)
}
