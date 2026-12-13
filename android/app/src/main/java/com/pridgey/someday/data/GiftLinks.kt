package com.pridgey.someday.data

import java.net.URLEncoder

// Gift links (mirrors src/lib/giftLinks.ts).

const val TITLE_MAX = 60

data class GiftLinkOptions(
    /** List slugs to include, or null for every list (including ones made later). */
    val lists: List<String>?,
    /** Maximum price in major units, or null for any price. */
    val max: Int?,
    val title: String,
)

fun cleanTitle(value: String): String = value.replace(Regex("""\s+"""), " ").trim().take(TITLE_MAX)

/** The public URL for a gift link. Mirrors the query the server hook reads. */
fun giftLinkUrl(origin: String, shareKey: String, options: GiftLinkOptions): String {
    val params = buildList {
        options.lists?.let { add("lists=" + it.joinToString(",") { slug -> encode(slug) }) }
        options.max?.let { add("max=$it") }
        cleanTitle(options.title).takeIf { it.isNotEmpty() }?.let { add("title=" + encode(it)) }
    }
    return "${origin.trimEnd('/')}/u/$shareKey" + if (params.isEmpty()) "" else "?" + params.joinToString("&")
}

private fun encode(value: String) = URLEncoder.encode(value, "UTF-8")

/** Whether an item would appear on the link. Keep in step with findPublicItems in someday_lib.js. */
fun itemMatches(item: Item, lists: List<WantList>, options: GiftLinkOptions): Boolean {
    if (!item.isOpen || item.private) return false
    options.lists?.let { slugs ->
        val slug = lists.firstOrNull { it.id == item.listId }?.slug ?: return false
        if (slug !in slugs) return false
    }
    options.max?.let { if (item.price > it * 100L) return false }
    return true
}

/** "Christmas · Kitchen and Books · under $50" */
fun describeGiftLink(options: GiftLinkOptions, lists: List<WantList>, currency: String): String {
    val parts = mutableListOf<String>()
    cleanTitle(options.title).takeIf { it.isNotEmpty() }?.let(parts::add)
    parts += options.lists?.let { slugs -> joinNames(slugs.mapNotNull { slug -> lists.firstOrNull { it.slug == slug }?.name }) }
        ?: "All your lists"
    parts += options.max?.let { "under ${formatMoney(it * 100L, currency)}" } ?: "any price"
    return parts.joinToString(" · ")
}

private fun joinNames(names: List<String>): String = when (names.size) {
    0 -> "No lists"
    1 -> names[0]
    else -> names.dropLast(1).joinToString(", ") + " and " + names.last()
}
