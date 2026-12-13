// Store names for "where to buy" links, and search links for common retailers.

const KNOWN_STORES: Array<[RegExp, string]> = [
  [/(^|\.)amazon\.[a-z.]+$|(^|\.)amzn\.(to|eu|asia)$|(^|\.)a\.co$/, 'Amazon'],
  [/(^|\.)microcenter\.com$/, 'Micro Center'],
  [/(^|\.)bestbuy\.(com|ca)$/, 'Best Buy'],
  [/(^|\.)target\.com$/, 'Target'],
  [/(^|\.)walmart\.(com|ca)$/, 'Walmart'],
  [/(^|\.)newegg\.(com|ca)$/, 'Newegg'],
  [/(^|\.)bhphotovideo\.com$/, 'B&H'],
  [/(^|\.)costco\.(com|ca)$/, 'Costco'],
  [/(^|\.)ikea\.com$/, 'IKEA'],
  [/(^|\.)etsy\.com$/, 'Etsy'],
  [/(^|\.)ebay\.[a-z.]+$/, 'eBay'],
  [/(^|\.)rei\.com$/, 'REI'],
  [/(^|\.)surlatable\.com$/, 'Sur La Table'],
  [/(^|\.)williams-sonoma\.com$/, 'Williams Sonoma'],
  [/(^|\.)crateandbarrel\.com$/, 'Crate & Barrel'],
  [/(^|\.)homedepot\.com$/, 'Home Depot'],
  [/(^|\.)lowes\.com$/, 'Lowe’s'],
  [/(^|\.)wayfair\.com$/, 'Wayfair'],
  [/(^|\.)apple\.com$/, 'Apple'],
  [/(^|\.)nintendo\.com$/, 'Nintendo'],
  [/(^|\.)store\.steampowered\.com$/, 'Steam'],
  [/(^|\.)bookshop\.org$/, 'Bookshop.org'],
  [/(^|\.)barnesandnoble\.com$/, 'Barnes & Noble'],
  [/(^|\.)nordstrom\.com$/, 'Nordstrom'],
  [/(^|\.)uniqlo\.com$/, 'Uniqlo'],
  [/(^|\.)lego\.com$/, 'LEGO'],
  [/(^|\.)sephora\.com$/, 'Sephora'],
  [/(^|\.)williams-sonoma\.com$/, 'Williams Sonoma'],
  [/(^|\.)crateandbarrel\.com$/, 'Crate & Barrel'],
  [/(^|\.)kohls\.com$/, 'Kohl’s'],
  [/(^|\.)macys\.com$/, 'Macy’s'],
  [/(^|\.)dickssportinggoods\.com$/, 'Dick’s'],
  [/(^|\.)argos\.co\.uk$/, 'Argos'],
  [/(^|\.)johnlewis\.com$/, 'John Lewis'],
]

/** Parses a user-entered link, adding https:// when it was left off. */
export function normalizeLink(input: string): string | null {
  let value = input.trim()
  if (!value) return null
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value}`
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.')) return null
    return url.toString()
  } catch {
    return null
  }
}

/** "Amazon" for amazon.com links, otherwise the bare domain ("example.com"). */
export function storeName(link: string): string {
  try {
    const host = new URL(link).hostname.toLowerCase().replace(/^www\./, '')
    for (const [pattern, name] of KNOWN_STORES) {
      if (pattern.test(host)) return name
    }
    return host
  } catch {
    return 'Link'
  }
}

export interface RetailerSearch {
  name: string
  url: string
}

/** Search links shown when an item has no saved links. */
export function retailerSearches(query: string): RetailerSearch[] {
  const q = encodeURIComponent(query.trim())
  return [
    { name: 'Amazon', url: `https://www.amazon.com/s?k=${q}` },
    { name: 'Target', url: `https://www.target.com/s?searchTerm=${q}` },
    { name: 'Walmart', url: `https://www.walmart.com/search?q=${q}` },
    { name: 'Best Buy', url: `https://www.bestbuy.com/site/searchpage.jsp?st=${q}` },
    { name: 'Google Shopping', url: `https://www.google.com/search?tbm=shop&q=${q}` },
  ]
}
