const MONTH_RE = /^\d{4}-\d{2}$/

export function todayISO(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function currentMonthKey(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function isMonthKey(value: string | null | undefined): value is string {
  return Boolean(value && MONTH_RE.test(value))
}

export function parseMonthKey(value: string): Date {
  const [year, month] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, 1)
}

export function addMonths(monthKey: string, amount: number): string {
  const date = parseMonthKey(monthKey)
  date.setMonth(date.getMonth() + amount)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Calendar months from `fromMonth` to `toMonth`; negative when the target is in the past. */
export function monthsBetween(fromMonth: string, toMonth: string): number {
  const from = parseMonthKey(fromMonth)
  const to = parseMonthKey(toMonth)
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth())
}

/** Inclusive months available to save, e.g. Nov -> Dec is 2 monthly deposits. */
export function monthsAvailable(targetMonth: string, fromMonth = currentMonthKey()): number {
  return Math.max(1, monthsBetween(fromMonth, targetMonth) + 1)
}

export function formatMonth(monthKey: string | null | undefined, style: 'short' | 'long' = 'short'): string {
  if (!isMonthKey(monthKey)) return 'No date'
  return new Intl.DateTimeFormat('en-US', {
    month: style === 'short' ? 'short' : 'long',
    year: 'numeric',
  }).format(parseMonthKey(monthKey))
}

export function formatMonthDay(monthKey: string | null | undefined): string {
  if (!isMonthKey(monthKey)) return 'No date'
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(parseMonthKey(monthKey))
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function relativeMonthLabel(monthKey: string | null | undefined): string {
  if (!isMonthKey(monthKey)) return 'Someday'
  const diff = monthsBetween(currentMonthKey(), monthKey)
  if (diff === 0) return 'This month'
  if (diff === 1) return 'Next month'
  if (diff > 1) return `In ${diff} months`
  return formatMonth(monthKey)
}

export function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function monthKeyToPBDate(monthKey: string | null): string {
  return monthKey ? `${monthKey}-01 00:00:00.000Z` : ''
}

export function pbDateToMonthKey(value: string | null | undefined): string | null {
  if (!value) return null
  const match = value.match(/^(\d{4})-(\d{2})/)
  return match ? `${match[1]}-${match[2]}` : null
}
