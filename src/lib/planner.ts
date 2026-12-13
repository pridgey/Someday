import type { Item, Priority, Saving, Strategy } from '../types'
import { addMonths, currentMonthKey, isMonthKey, monthsAvailable, monthsBetween } from './dates'

export interface PlannerItem {
  item: Item
  savedCents: number
  remainingCents: number
  readyNow: boolean
  fundedMonth: string | null
  monthsToFund: number | null
  monthlyThisMonth: number
  requiredMonthly: number | null
  onTrack: boolean | null
  queuePosition: number
}

export interface TimelineEvent {
  month: string
  items: PlannerItem[]
}

export interface Plan {
  activeItems: PlannerItem[]
  readyItems: PlannerItem[]
  timeline: TimelineEvent[]
  budget: number
  totalCost: number
  totalSaved: number
  totalRemaining: number
  monthlyRequiredByTargets: number
  targetsAchievable: boolean
  deadlineShortfall: number
  earliestTarget: string | null
  completionMonth: string | null
  allFunded: boolean
  focusItem: PlannerItem | null
}

const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

/** Open items with "Saving for this" switched on: the only ones the plan covers. */
export function isSavingFor(item: Item): boolean {
  return item.status === 'planned' && item.saving
}

export function savingsForItem(savings: Saving[], itemId: string): number {
  return savings
    .filter((entry) => entry.itemId === itemId)
    .reduce((sum, entry) => sum + entry.amount, 0)
}

export function sortForStrategy(items: Item[], strategy: Strategy): Item[] {
  const copy = [...items]
  if (strategy === 'balanced') {
    return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }
  if (strategy === 'deadline') {
    return copy.sort((a, b) => {
      const aTarget = isMonthKey(a.targetMonth) ? a.targetMonth : '9999-12'
      const bTarget = isMonthKey(b.targetMonth) ? b.targetMonth : '9999-12'
      if (aTarget !== bTarget) return aTarget.localeCompare(bTarget)
      return priorityRank[a.priority] - priorityRank[b.priority]
    })
  }
  return copy.sort((a, b) => {
    const priority = priorityRank[a.priority] - priorityRank[b.priority]
    if (priority !== 0) return priority
    const aTarget = isMonthKey(a.targetMonth) ? a.targetMonth : '9999-12'
    const bTarget = isMonthKey(b.targetMonth) ? b.targetMonth : '9999-12'
    if (aTarget !== bTarget) return aTarget.localeCompare(bTarget)
    return a.createdAt.localeCompare(b.createdAt)
  })
}

function proportionalAllocations(budget: number, remaining: Map<string, number>): Map<string, number> {
  const allocations = new Map<string, number>()
  const total = [...remaining.values()].reduce((sum, value) => sum + value, 0)
  if (total <= 0 || budget <= 0) return allocations

  if (budget >= total) {
    for (const [id, value] of remaining) allocations.set(id, value)
    return allocations
  }

  const ranked: Array<{ id: string; fraction: number; amount: number }> = []
  let distributed = 0
  for (const [id, value] of remaining) {
    const exact = (value / total) * budget
    const whole = Math.floor(exact)
    allocations.set(id, whole)
    distributed += whole
    ranked.push({ id, fraction: exact - whole, amount: value })
  }

  let centsLeft = budget - distributed
  ranked.sort((a, b) => b.fraction - a.fraction)
  while (centsLeft > 0) {
    let assigned = false
    for (const entry of ranked) {
      if (centsLeft <= 0) break
      const current = allocations.get(entry.id) ?? 0
      if (current < entry.amount) {
        allocations.set(entry.id, current + 1)
        centsLeft -= 1
        assigned = true
      }
    }
    if (!assigned) break
  }
  return allocations
}

function makePlannerItems(
  items: Item[],
  savings: Saving[],
  strategy: Strategy,
  fromMonth: string,
): PlannerItem[] {
  const activeSource = items.filter((item) => item.status === 'planned')
  const ordered = sortForStrategy(activeSource, strategy)
  return ordered.map((item, index) => {
    const savedCents = savingsForItem(savings, item.id)
    const remainingCents = Math.max(0, item.price - savedCents)
    const readyNow = remainingCents === 0
    const months = isMonthKey(item.targetMonth)
      ? monthsAvailable(item.targetMonth, fromMonth)
      : null
    return {
      item,
      savedCents,
      remainingCents,
      readyNow,
      fundedMonth: readyNow ? fromMonth : null,
      monthsToFund: readyNow ? 0 : null,
      monthlyThisMonth: 0,
      requiredMonthly: months ? Math.ceil(remainingCents / months) : null,
      onTrack: null,
      queuePosition: index + 1,
    }
  })
}

function runAllocation(
  plannerItems: PlannerItem[],
  budget: number,
  strategy: Strategy,
  fromMonth: string,
): void {
  const activePlanner = plannerItems.filter((entry) => !entry.readyNow)
  if (budget <= 0 || activePlanner.length === 0) return

  const remaining = new Map(activePlanner.map((entry) => [entry.item.id, entry.remainingCents]))
  const byId = new Map(activePlanner.map((entry) => [entry.item.id, entry]))
  const owedTotal = [...remaining.values()].reduce((sum, value) => sum + value, 0)
  const maxMonths = Math.min(600, Math.ceil(owedTotal / budget) + 2)

  for (let month = 0; month < maxMonths; month += 1) {
    const stillOwed = [...remaining.values()].some((value) => value > 0)
    if (!stillOwed) break

    let allocations: Map<string, number>
    if (strategy === 'balanced') {
      allocations = proportionalAllocations(budget, remaining)
    } else {
      allocations = new Map()
      let budgetLeft = budget
      for (const entry of activePlanner) {
        if (budgetLeft <= 0) break
        const owed = remaining.get(entry.item.id) ?? 0
        if (owed <= 0) continue
        const amount = Math.min(budgetLeft, owed)
        allocations.set(entry.item.id, amount)
        budgetLeft -= amount
      }
    }

    for (const [id, amount] of allocations) {
      const owed = remaining.get(id) ?? 0
      const applied = Math.min(owed, amount)
      const nextOwed = owed - applied
      remaining.set(id, nextOwed)
      const entry = byId.get(id)
      if (!entry) continue
      if (month === 0) entry.monthlyThisMonth += applied
      if (nextOwed <= 0 && entry.fundedMonth === null) {
        entry.fundedMonth = addMonths(fromMonth, month)
        entry.monthsToFund = month + 1
      }
    }
  }
}

function allTargetsMet(entries: PlannerItem[]): boolean {
  return entries.every(
    (entry) =>
      !isMonthKey(entry.item.targetMonth) ||
      entry.readyNow ||
      Boolean(entry.fundedMonth && entry.fundedMonth <= entry.item.targetMonth),
  )
}

/**
 * The smallest monthly budget that funds every dated item by its target month,
 * using the selected pacing strategy. Found with a binary search over cents.
 */
function findMinimumForTargets(
  items: Item[],
  savings: Saving[],
  strategy: Strategy,
  fromMonth: string,
  upperBound: number,
): { amount: number; achievable: boolean } {
  const hasDatedTargets = items.some(
    (item) =>
      item.status === 'planned' &&
      isMonthKey(item.targetMonth) &&
      savingsForItem(savings, item.id) < item.price,
  )
  if (!hasDatedTargets) return { amount: 0, achievable: true }
  if (upperBound <= 0) return { amount: 0, achievable: false }

  function meets(budget: number): boolean {
    if (budget <= 0) return false
    const entries = makePlannerItems(items, savings, strategy, fromMonth)
    runAllocation(entries, budget, strategy, fromMonth)
    return allTargetsMet(entries)
  }

  if (!meets(upperBound)) return { amount: upperBound, achievable: false }

  let low = 0
  let high = upperBound
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (meets(mid)) high = mid
    else low = mid + 1
  }
  return { amount: low, achievable: true }
}

export function buildPlan(
  items: Item[],
  savings: Saving[],
  budget: number,
  strategy: Strategy,
  fromMonth = currentMonthKey(),
): Plan {
  items = items.filter(isSavingFor)
  const plannerItems = makePlannerItems(items, savings, strategy, fromMonth)
  const activeSource = items.filter((item) => item.status === 'planned')
  const savedTotal = activeSource.reduce((sum, item) => sum + savingsForItem(savings, item.id), 0)
  const totalCost = activeSource.reduce((sum, item) => sum + item.price, 0)
  const totalRemaining = activeSource.reduce(
    (sum, item) => sum + Math.max(0, item.price - savingsForItem(savings, item.id)),
    0,
  )

  runAllocation(plannerItems, budget, strategy, fromMonth)

  for (const entry of plannerItems) {
    if (!isMonthKey(entry.item.targetMonth)) {
      entry.onTrack = null
    } else if (entry.readyNow) {
      entry.onTrack = true
    } else {
      entry.onTrack = Boolean(entry.fundedMonth && entry.fundedMonth <= entry.item.targetMonth)
    }
  }

  const dated = plannerItems.filter(
    (entry) => !entry.readyNow && isMonthKey(entry.item.targetMonth),
  )
  const minimum = findMinimumForTargets(items, savings, strategy, fromMonth, totalRemaining)
  const monthlyRequiredByTargets = minimum.amount
  const earliestTarget =
    dated
      .map((entry) => entry.item.targetMonth)
      .filter((value): value is string => Boolean(value))
      .sort((a, b) => a.localeCompare(b))[0] ?? null

  const allFundedMonths = plannerItems
    .map((entry) => entry.fundedMonth)
    .filter((value): value is string => Boolean(value))
  const completionMonth =
    plannerItems.length > 0 && allFundedMonths.length === plannerItems.length
      ? allFundedMonths.sort((a, b) => a.localeCompare(b)).at(-1) ?? null
      : null

  const eventMap = new Map<string, PlannerItem[]>()
  for (const entry of plannerItems) {
    if (!entry.fundedMonth) continue
    const list = eventMap.get(entry.fundedMonth) ?? []
    list.push(entry)
    eventMap.set(entry.fundedMonth, list)
  }
  const timeline = [...eventMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, eventItems]) => ({
      month,
      items: eventItems.sort((a, b) => a.queuePosition - b.queuePosition),
    }))

  return {
    activeItems: plannerItems,
    readyItems: plannerItems.filter((entry) => entry.readyNow),
    timeline,
    budget,
    totalCost,
    totalSaved: savedTotal,
    totalRemaining,
    monthlyRequiredByTargets,
    targetsAchievable: minimum.achievable,
    deadlineShortfall: Math.max(0, monthlyRequiredByTargets - budget),
    earliestTarget,
    completionMonth,
    allFunded: plannerItems.length > 0 && allFundedMonths.length === plannerItems.length,
    focusItem: plannerItems.find((entry) => !entry.readyNow) ?? null,
  }
}

export function requiredMonthlyForFinish(
  totalRemaining: number,
  monthKey: string,
  fromMonth = currentMonthKey(),
): number {
  if (totalRemaining <= 0) return 0
  const months = monthsAvailable(monthKey, fromMonth)
  return Math.ceil(totalRemaining / months)
}

export function monthsUntil(monthKey: string, fromMonth = currentMonthKey()): number {
  return monthsBetween(fromMonth, monthKey)
}
