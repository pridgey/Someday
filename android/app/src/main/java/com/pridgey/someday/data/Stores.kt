package com.pridgey.someday.data

import java.net.URI
import java.net.URLEncoder

// Store names for "where to buy" links (mirrors src/lib/stores.ts).

private val KNOWN_STORES: List<Pair<Regex, String>> = listOf(
    """(^|\.)amazon\.[a-z.]+$|(^|\.)amzn\.(to|eu|asia)$|(^|\.)a\.co$""" to "Amazon",
    """(^|\.)microcenter\.com$""" to "Micro Center",
    """(^|\.)bestbuy\.(com|ca)$""" to "Best Buy",
    """(^|\.)target\.com$""" to "Target",
    """(^|\.)walmart\.(com|ca)$""" to "Walmart",
    """(^|\.)newegg\.(com|ca)$""" to "Newegg",
    """(^|\.)bhphotovideo\.com$""" to "B&H",
    """(^|\.)costco\.(com|ca)$""" to "Costco",
    """(^|\.)ikea\.com$""" to "IKEA",
    """(^|\.)etsy\.com$""" to "Etsy",
    """(^|\.)ebay\.[a-z.]+$""" to "eBay",
    """(^|\.)rei\.com$""" to "REI",
    """(^|\.)surlatable\.com$""" to "Sur La Table",
    """(^|\.)williams-sonoma\.com$""" to "Williams Sonoma",
    """(^|\.)crateandbarrel\.com$""" to "Crate & Barrel",
    """(^|\.)homedepot\.com$""" to "Home Depot",
    """(^|\.)lowes\.com$""" to "Lowe’s",
    """(^|\.)wayfair\.com$""" to "Wayfair",
    """(^|\.)apple\.com$""" to "Apple",
    """(^|\.)nintendo\.com$""" to "Nintendo",
    """(^|\.)store\.steampowered\.com$""" to "Steam",
    """(^|\.)bookshop\.org$""" to "Bookshop.org",
    """(^|\.)barnesandnoble\.com$""" to "Barnes & Noble",
    """(^|\.)nordstrom\.com$""" to "Nordstrom",
    """(^|\.)uniqlo\.com$""" to "Uniqlo",
    """(^|\.)lego\.com$""" to "LEGO",
    """(^|\.)sephora\.com$""" to "Sephora",
    """(^|\.)kohls\.com$""" to "Kohl’s",
    """(^|\.)macys\.com$""" to "Macy’s",
    """(^|\.)dickssportinggoods\.com$""" to "Dick’s",
    """(^|\.)argos\.co\.uk$""" to "Argos",
    """(^|\.)johnlewis\.com$""" to "John Lewis",
).map { (pattern, name) -> Regex(pattern) to name }

private val SCHEME = Regex("""^[a-z][a-z0-9+.-]*://""", RegexOption.IGNORE_CASE)

/** Parses a typed link, adding https:// when it was left off. Null if it isn't a web address. */
fun normalizeLink(input: String): String? {
    var value = input.trim()
    if (value.isEmpty() || value.any { it.isWhitespace() }) return null
    if (!SCHEME.containsMatchIn(value)) value = "https://$value"
    return runCatching {
        val uri = URI(value)
        val scheme = uri.scheme?.lowercase()
        val host = uri.host ?: return null
        if (scheme != "http" && scheme != "https") return null
        if (!host.contains('.')) return null
        // Match the web's URL serialisation: a bare host gets a trailing slash.
        if (uri.rawPath.isNullOrEmpty() && uri.rawQuery == null && uri.rawFragment == null) "$value/" else value
    }.getOrNull()
}

/** "Amazon" for amazon.com links, otherwise the bare domain ("example.com"). */
fun storeName(link: String): String {
    val host = runCatching { URI(link).host }.getOrNull()?.lowercase()?.removePrefix("www.") ?: return "Link"
    return KNOWN_STORES.firstOrNull { it.first.containsMatchIn(host) }?.second ?: host
}

data class RetailerSearch(val name: String, val url: String)

/** Search links a gift page offers when an item has no saved links. */
fun retailerSearches(query: String): List<RetailerSearch> {
    val q = URLEncoder.encode(query.trim(), "UTF-8").replace("+", "%20")
    return listOf(
        RetailerSearch("Amazon", "https://www.amazon.com/s?k=$q"),
        RetailerSearch("Target", "https://www.target.com/s?searchTerm=$q"),
        RetailerSearch("Walmart", "https://www.walmart.com/search?q=$q"),
        RetailerSearch("Best Buy", "https://www.bestbuy.com/site/searchpage.jsp?st=$q"),
        RetailerSearch("Google Shopping", "https://www.google.com/search?tbm=shop&q=$q"),
    )
}
