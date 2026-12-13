package com.pridgey.someday.data

import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

// The savings plan, ported from src/lib/planner.ts. Amounts are whole cents.

class PlannerItem(
    val item: Item,
    val savedCents: Long,
    val remainingCents: Long,
    val readyNow: Boolean,
    var fundedMonth: String?,
    var monthsToFund: Int?,
    var monthlyThisMonth: Long,
    val requiredMonthly: Long?,
    var onTrack: Boolean?,
    val queuePosition: Int,
)

data class TimelineEvent(val month: String, val items: List<PlannerItem>)

data class Plan(
    val activeItems: List<PlannerItem>,
    val readyItems: List<PlannerItem>,
    val timeline: List<TimelineEvent>,
    val budget: Long,
    val totalCost: Long,
    val totalSaved: Long,
    val totalRemaining: Long,
    val monthlyRequiredByTargets: Long,
    val targetsAchievable: Boolean,
    val completionMonth: String?,
    val allFunded: Boolean,
    val focusItem: PlannerItem?,
)

fun savingsForItem(savings: List<Saving>, itemId: String): Long =
    savings.filter { it.itemId == itemId }.sumOf { it.amount }

private const val NO_TARGET = "9999-12"
private fun targetOf(item: Item) = if (isMonthKey(item.targetMonth)) item.targetMonth!! else NO_TARGET

fun sortForStrategy(items: List<Item>, strategy: Strategy): List<Item> = when (strategy) {
    Strategy.BALANCED -> items.sortedBy { it.created }
    Strategy.DEADLINE -> items.sortedWith(compareBy<Item> { targetOf(it) }.thenBy { it.priority.rank })
    Strategy.PRIORITY -> items.sortedWith(
        compareBy<Item> { it.priority.rank }.thenBy { targetOf(it) }.thenBy { it.created },
    )
}

private fun proportionalAllocations(budget: Long, remaining: Map<String, Long>): MutableMap<String, Long> {
    val allocations = mutableMapOf<String, Long>()
    val total = remaining.values.sum()
    if (total <= 0 || budget <= 0) return allocations
    if (budget >= total) {
        allocations.putAll(remaining)
        return allocations
    }
    data class Ranked(val id: String, val fraction: Double, val amount: Long)
    val ranked = mutableListOf<Ranked>()
    var distributed = 0L
    for ((id, value) in remaining) {
        val exact = value.toDouble() / total * budget
        val whole = floor(exact).toLong()
        allocations[id] = whole
        distributed += whole
        ranked += Ranked(id, exact - whole, value)
    }
    var centsLeft = budget - distributed
    ranked.sortByDescending { it.fraction }
    while (centsLeft > 0) {
        var assigned = false
        for (entry in ranked) {
            if (centsLeft <= 0) break
            val current = allocations[entry.id] ?: 0
            if (current < entry.amount) {
                allocations[entry.id] = current + 1
                centsLeft -= 1
                assigned = true
            }
        }
        if (!assigned) break
    }
    return allocations
}

private fun makePlannerItems(items: List<Item>, savings: List<Saving>, strategy: Strategy, fromMonth: String): List<PlannerItem> =
    sortForStrategy(items.filter { it.isOpen }, strategy).mapIndexed { index, item ->
        val saved = savingsForItem(savings, item.id)
        val remaining = max(0, item.price - saved)
        val ready = remaining == 0L
        val months = if (isMonthKey(item.targetMonth)) monthsAvailable(item.targetMonth!!, fromMonth) else null
        PlannerItem(
            item = item,
            savedCents = saved,
            remainingCents = remaining,
            readyNow = ready,
            fundedMonth = if (ready) fromMonth else null,
            monthsToFund = if (ready) 0 else null,
            monthlyThisMonth = 0,
            requiredMonthly = months?.let { ceil(remaining.toDouble() / it).toLong() },
            onTrack = null,
            queuePosition = index + 1,
        )
    }

private fun runAllocation(plannerItems: List<PlannerItem>, budget: Long, strategy: Strategy, fromMonth: String) {
    val active = plannerItems.filter { !it.readyNow }
    if (budget <= 0 || active.isEmpty()) return
    val remaining = LinkedHashMap(active.associate { it.item.id to it.remainingCents })
    val byId = active.associateBy { it.item.id }
    val owedTotal = remaining.values.sum()
    val maxMonths = min(600L, ceil(owedTotal.toDouble() / budget).toLong() + 2).toInt()

    for (month in 0 until maxMonths) {
        if (remaining.values.none { it > 0 }) break
        val allocations: Map<String, Long> = if (strategy == Strategy.BALANCED) {
            proportionalAllocations(budget, remaining)
        } else {
            val map = LinkedHashMap<String, Long>()
            var left = budget
            for (entry in active) {
                if (left <= 0) break
                val owed = remaining[entry.item.id] ?: 0
                if (owed <= 0) continue
                val amount = min(left, owed)
                map[entry.item.id] = amount
                left -= amount
            }
            map
        }
        for ((id, amount) in allocations) {
            val owed = remaining[id] ?: 0
            val applied = min(owed, amount)
            val next = owed - applied
            remaining[id] = next
            val entry = byId[id] ?: continue
            if (month == 0) entry.monthlyThisMonth += applied
            if (next <= 0 && entry.fundedMonth == null) {
                entry.fundedMonth = addMonths(fromMonth, month)
                entry.monthsToFund = month + 1
            }
        }
    }
}

private fun allTargetsMet(entries: List<PlannerItem>): Boolean = entries.all {
    !isMonthKey(it.item.targetMonth) || it.readyNow || (it.fundedMonth != null && it.fundedMonth!! <= it.item.targetMonth!!)
}

/** The smallest monthly budget that funds every dated item by its target month (binary search over cents). */
private fun findMinimumForTargets(
    items: List<Item>,
    savings: List<Saving>,
    strategy: Strategy,
    fromMonth: String,
    upperBound: Long,
): Pair<Long, Boolean> {
    val hasDated = items.any { it.isOpen && isMonthKey(it.targetMonth) && savingsForItem(savings, it.id) < it.price }
    if (!hasDated) return 0L to true
    if (upperBound <= 0) return 0L to false
    fun meets(budget: Long): Boolean {
        if (budget <= 0) return false
        val entries = makePlannerItems(items, savings, strategy, fromMonth)
        runAllocation(entries, budget, strategy, fromMonth)
        return allTargetsMet(entries)
    }
    if (!meets(upperBound)) return upperBound to false
    var low = 0L
    var high = upperBound
    while (low < high) {
        val mid = (low + high) / 2
        if (meets(mid)) high = mid else low = mid + 1
    }
    return low to true
}

/** The plan for open items with "Saving for this" switched on. */
fun buildPlan(
    allItems: List<Item>,
    savings: List<Saving>,
    budget: Long,
    strategy: Strategy,
    fromMonth: String = currentMonthKey(),
): Plan {
    val items = allItems.filter { it.isSavingFor }
    val plannerItems = makePlannerItems(items, savings, strategy, fromMonth)
    val totalSaved = items.sumOf { savingsForItem(savings, it.id) }
    val totalCost = items.sumOf { it.price }
    val totalRemaining = items.sumOf { max(0, it.price - savingsForItem(savings, it.id)) }

    runAllocation(plannerItems, budget, strategy, fromMonth)
    for (entry in plannerItems) {
        entry.onTrack = when {
            !isMonthKey(entry.item.targetMonth) -> null
            entry.readyNow -> true
            else -> entry.fundedMonth != null && entry.fundedMonth!! <= entry.item.targetMonth!!
        }
    }

    val (minimum, achievable) = findMinimumForTargets(items, savings, strategy, fromMonth, totalRemaining)
    val fundedMonths = plannerItems.mapNotNull { it.fundedMonth }
    val allFunded = plannerItems.isNotEmpty() && fundedMonths.size == plannerItems.size
    val timeline = plannerItems.filter { it.fundedMonth != null }
        .groupBy { it.fundedMonth!! }
        .toSortedMap()
        .map { (month, entries) -> TimelineEvent(month, entries.sortedBy { it.queuePosition }) }

    return Plan(
        activeItems = plannerItems,
        readyItems = plannerItems.filter { it.readyNow },
        timeline = timeline,
        budget = budget,
        totalCost = totalCost,
        totalSaved = totalSaved,
        totalRemaining = totalRemaining,
        monthlyRequiredByTargets = minimum,
        targetsAchievable = achievable,
        completionMonth = if (allFunded) fundedMonths.max() else null,
        allFunded = allFunded,
        focusItem = plannerItems.firstOrNull { !it.readyNow },
    )
}

/** Monthly amount that clears [totalRemaining] by [monthKey]. */
fun requiredMonthlyForFinish(totalRemaining: Long, monthKey: String, fromMonth: String = currentMonthKey()): Long {
    if (totalRemaining <= 0) return 0
    return ceil(totalRemaining.toDouble() / monthsAvailable(monthKey, fromMonth)).toLong()
}
