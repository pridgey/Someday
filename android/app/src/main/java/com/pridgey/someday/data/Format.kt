package com.pridgey.someday.data

import java.text.NumberFormat
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToLong

// Money: whole cents in the app, like the web app (src/lib/money.ts).

fun formatMoney(cents: Long, currency: String = "USD"): String {
    val format = NumberFormat.getCurrencyInstance(Locale.US)
    runCatching { format.currency = Currency.getInstance(currency) }
    val whole = cents % 100 == 0L
    format.minimumFractionDigits = if (whole) 0 else 2
    format.maximumFractionDigits = 2
    return format.format(cents / 100.0)
}

fun parseMoney(value: String): Long {
    val cleaned = value.replace(Regex("[^0-9.]"), "")
    val parsed = cleaned.toDoubleOrNull() ?: return 0
    return max(0, (parsed * 100).roundToLong())
}

fun toMajorUnits(cents: Long): String =
    if (cents % 100 == 0L) (cents / 100).toString() else "%.2f".format(Locale.US, cents / 100.0)

fun currencySymbol(currency: String): String =
    runCatching { Currency.getInstance(currency).getSymbol(Locale.US) }.getOrDefault("$")
        .let { if (it.length > 2) it.takeLast(1).ifBlank { "$" } else it }

// Months are "YYYY-MM" keys (src/lib/dates.ts).

private val MONTH_KEY = Regex("""^\d{4}-\d{2}$""")

fun isMonthKey(value: String?): Boolean = value != null && MONTH_KEY.matches(value)

fun currentMonthKey(): String = YearMonth.now().toString()

fun todayIso(): String = LocalDate.now().toString()

fun addMonths(monthKey: String, amount: Int): String = YearMonth.parse(monthKey).plusMonths(amount.toLong()).toString()

/** Calendar months from [from] to [to]; negative when [to] is in the past. */
fun monthsBetween(from: String, to: String): Int {
    val a = YearMonth.parse(from)
    val b = YearMonth.parse(to)
    return (b.year - a.year) * 12 + (b.monthValue - a.monthValue)
}

/** Inclusive months available to save, e.g. Nov -> Dec is 2 monthly deposits. */
fun monthsAvailable(target: String, from: String = currentMonthKey()): Int = max(1, monthsBetween(from, target) + 1)

fun formatMonth(monthKey: String?, long: Boolean = false): String {
    if (!isMonthKey(monthKey)) return "No date"
    return YearMonth.parse(monthKey).format(DateTimeFormatter.ofPattern(if (long) "MMMM yyyy" else "MMM yyyy", Locale.US))
}

fun formatShortDate(iso: String?): String {
    if (iso.isNullOrBlank()) return ""
    return runCatching { LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("MMM d", Locale.US)) }
        .getOrDefault(iso)
}

fun formatDate(iso: String?): String {
    if (iso.isNullOrBlank()) return ""
    return runCatching { LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("MMM d, yyyy", Locale.US)) }
        .getOrDefault(iso)
}

fun greeting(now: LocalTime = LocalTime.now()): String = when {
    now.hour < 12 -> "Good morning"
    now.hour < 18 -> "Good afternoon"
    else -> "Good evening"
}

fun plural(count: Int, one: String, many: String = one + "s"): String = "$count ${if (count == 1) one else many}"
