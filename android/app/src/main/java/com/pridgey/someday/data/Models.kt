package com.pridgey.someday.data

/** Mirrors the web app's types (src/types.ts). Amounts are whole cents; PocketBase stores major units. */

enum class Priority(val key: String, val label: String) {
    HIGH("high", "Really want"),
    MEDIUM("medium", "Want"),
    LOW("low", "Nice to have");

    val rank: Int get() = ordinal

    companion object {
        fun of(key: String?): Priority = entries.firstOrNull { it.key == key } ?: MEDIUM
    }
}

enum class Status(val key: String) {
    PLANNED("planned"),
    PURCHASED("purchased"),
    RECEIVED("received");

    companion object {
        fun of(key: String?): Status = entries.firstOrNull { it.key == key } ?: PLANNED
    }
}

enum class Strategy(val key: String, val title: String, val description: String) {
    PRIORITY("priority", "Priority first", "Finish the things that matter most, one at a time."),
    DEADLINE("deadline", "Deadlines first", "Give the things with target dates the head start."),
    BALANCED("balanced", "Even it out", "Spread each month across everything at once.");

    companion object {
        fun of(key: String?): Strategy = entries.firstOrNull { it.key == key } ?: PRIORITY
    }
}

data class WantList(
    val id: String,
    val name: String,
    val slug: String,
    val created: String,
)

data class Item(
    val id: String,
    val listId: String,
    val name: String,
    val price: Long,
    val category: String,
    val priority: Priority,
    /** "YYYY-MM", or null. */
    val targetMonth: String?,
    val links: List<String>,
    /** Shown to people who open a gift link. */
    val details: String,
    /** Private to the owner. */
    val notes: String,
    /** Uploaded image filename ("" when none). */
    val image: String,
    /** Image URL used when nothing is uploaded. */
    val imageUrl: String,
    val saving: Boolean,
    val private: Boolean,
    val status: Status,
    /** "YYYY-MM-DD", or null. */
    val purchasedOn: String?,
    val created: String,
    val updated: String,
) {
    val isOpen: Boolean get() = status == Status.PLANNED
    val isSavingFor: Boolean get() = isOpen && saving
}

data class Saving(
    val id: String,
    val itemId: String,
    val amount: Long,
    /** "YYYY-MM-DD". */
    val date: String,
    val note: String,
    val created: String,
)

data class Settings(
    val currency: String = "USD",
    val monthlyBudget: Long = 0,
    val strategy: Strategy = Strategy.PRIORITY,
)

data class User(
    val id: String,
    val email: String,
    val name: String,
    val shareKey: String,
)

/** The fields the item editor sets. [image] decides what happens to the photo. */
data class ItemDraft(
    val name: String,
    val price: Long,
    val listId: String,
    val category: String,
    val priority: Priority,
    val targetMonth: String?,
    val links: List<String>,
    val details: String,
    val notes: String,
    val imageUrl: String,
    val saving: Boolean,
    val private: Boolean,
    val image: ImageChange = ImageChange.Keep,
)

sealed interface ImageChange {
    data object Keep : ImageChange
    data object Remove : ImageChange
    class Upload(val bytes: ByteArray, val fileName: String, val mimeType: String) : ImageChange
}

val CATEGORIES = listOf("Tech", "Home", "Travel", "Style", "Hobby", "Wellness", "Other")

val CURRENCIES = listOf(
    "USD" to "US Dollar",
    "EUR" to "Euro",
    "GBP" to "British Pound",
    "CAD" to "Canadian Dollar",
    "AUD" to "Australian Dollar",
    "NZD" to "New Zealand Dollar",
    "JPY" to "Japanese Yen",
    "INR" to "Indian Rupee",
    "SEK" to "Swedish Krona",
    "CHF" to "Swiss Franc",
    "BRL" to "Brazilian Real",
)
