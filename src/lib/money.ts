export function formatMoney(
  cents: number,
  currency = 'USD',
  options: { showCents?: boolean; compact?: boolean } = {},
): string {
  const { showCents = false, compact = false } = options
  const value = cents / 100
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      notation: compact && Math.abs(value) >= 10_000 ? 'compact' : 'standard',
      minimumFractionDigits: showCents || cents % 100 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `$${value.toLocaleString('en-US', {
      minimumFractionDigits: showCents || cents % 100 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    })}`
  }
}

export function parseMoney(value: string | number): number {
  if (typeof value === 'number') return Math.max(0, Math.round(value * 100))
  const cleaned = value.replace(/[^0-9.-]/g, '')
  const parsed = Number.parseFloat(cleaned)
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100)) : 0
}

export function toMajorUnits(cents: number): string {
  const value = cents / 100
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

export function currencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    return parts.find((part) => part.type === 'currency')?.value ?? '$'
  } catch {
    return '$'
  }
}
