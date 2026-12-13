package com.pridgey.someday.data

import android.content.Context
import java.security.SecureRandom
import java.text.Normalizer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.roundToLong

sealed interface Session {
    data object Restoring : Session
    data object SignedOut : Session
    data class SignedIn(val user: User) : Session
}

data class AppData(
    val lists: List<WantList> = emptyList(),
    val items: List<Item> = emptyList(),
    val savings: List<Saving> = emptyList(),
    val settings: Settings = Settings(),
    val settingsRecordId: String? = null,
)

/** Everything the screens read and change. Mutations hit PocketBase first, then update state. */
class SomedayRepository(context: Context, baseUrl: String = PB_URL) {

    val pb = PocketBase(baseUrl, AuthStore(context.getSharedPreferences("someday.auth", Context.MODE_PRIVATE)))

    private val _session = MutableStateFlow<Session>(Session.Restoring)
    val session: StateFlow<Session> = _session.asStateFlow()

    private val _data = MutableStateFlow<AppData?>(null)
    val data: StateFlow<AppData?> = _data.asStateFlow()

    private val _loadError = MutableStateFlow<String?>(null)
    val loadError: StateFlow<String?> = _loadError.asStateFlow()

    private val _refreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = _refreshing.asStateFlow()

    private val user: User get() = (session.value as? Session.SignedIn)?.user ?: error("Not signed in")
    private val current: AppData get() = _data.value ?: AppData()

    private suspend fun <T> io(block: () -> T): T = withContext(Dispatchers.IO) { block() }

    // ---------------------------------------------------------------- session

    /** Checks the saved session on launch. Offline, it keeps the saved user and shows an error. */
    suspend fun restore() {
        val token = pb.auth.token
        val saved = pb.auth.record?.let(::mapUser)
        if (token == null || saved == null) {
            _session.value = Session.SignedOut
            return
        }
        try {
            val record = io { pb.authRefresh() }
            _session.value = Session.SignedIn(mapUser(record))
        } catch (e: PocketBaseException) {
            if (e.status == 401 || e.status == 403 || e.status == 404) {
                pb.auth.clear()
                _session.value = Session.SignedOut
                return
            }
            _session.value = Session.SignedIn(saved)
        }
    }

    suspend fun signIn(email: String, password: String) {
        val record = io { pb.authWithPassword(email, password) }
        _session.value = Session.SignedIn(mapUser(record))
    }

    suspend fun signUp(name: String, email: String, password: String) {
        io {
            pb.create(
                USERS,
                JSONObject().put("name", name.trim()).put("email", email.trim())
                    .put("password", password).put("passwordConfirm", password),
            )
        }
        signIn(email, password)
    }

    suspend fun requestPasswordReset(email: String) = io { pb.requestPasswordReset(email) }

    fun signOut() {
        pb.auth.clear()
        _data.value = null
        _loadError.value = null
        _session.value = Session.SignedOut
    }

    // ---------------------------------------------------------------- loading

    suspend fun refresh() {
        val me = (session.value as? Session.SignedIn)?.user ?: return
        _refreshing.value = true
        try {
            val loaded = io {
                val lists = pb.fullList(LISTS, "created").map(::mapList)
                val items = pb.fullList(ITEMS, "created").map(::mapItem)
                val savings = pb.fullList(SAVINGS, "-date,-created").map(::mapSaving)
                val settingsRecord = pb.fullList(SETTINGS, "created", "user = ${pbQuote(me.id)}").firstOrNull()
                AppData(lists, items, savings, settingsRecord?.let(::mapSettings) ?: Settings(), settingsRecord?.optString("id"))
            }
            _data.value = loaded
            _loadError.value = null
        } catch (e: PocketBaseException) {
            if (e.status == 401) {
                signOut()
                return
            }
            _loadError.value = e.friendly
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            _loadError.value = friendlyError(e)
        } finally {
            _refreshing.value = false
        }
    }

    /** For screenshot tests: show [data] as [user] without touching the network. */
    @androidx.annotation.VisibleForTesting
    fun seed(user: User, data: AppData) {
        _session.value = Session.SignedIn(user)
        _data.value = data
    }

    private fun edit(block: (AppData) -> AppData) = _data.update { block(it ?: AppData()) }

    // ---------------------------------------------------------------- lists

    suspend fun addList(name: String): WantList {
        val slug = uniqueSlug(name, current.lists.map { it.slug })
        val list = mapList(io { pb.create(LISTS, JSONObject().put("user", user.id).put("name", name.trim()).put("slug", slug)) })
        edit { it.copy(lists = it.lists + list) }
        return list
    }

    suspend fun renameList(id: String, name: String) {
        val old = current.lists.first { it.id == id }
        val slug = uniqueSlug(name, current.lists.map { it.slug }, ignore = old.slug)
        val list = mapList(io { pb.update(LISTS, id, JSONObject().put("name", name.trim()).put("slug", slug)) })
        edit { d -> d.copy(lists = d.lists.map { if (it.id == id) list else it }) }
    }

    /** Moves the list's items to [moveTo] first, then deletes the list. */
    suspend fun deleteList(id: String, moveTo: String) {
        for (item in current.items.filter { it.listId == id }) moveItem(item.id, moveTo)
        io { pb.delete(LISTS, id) }
        edit { d -> d.copy(lists = d.lists.filterNot { it.id == id }) }
    }

    // ---------------------------------------------------------------- items

    suspend fun saveItem(existingId: String?, draft: ItemDraft): Item {
        val body = JSONObject()
            .put("user", user.id)
            .put("name", draft.name.trim())
            .put("price", draft.price / 100.0)
            .put("list", draft.listId)
            .put("category", draft.category)
            .put("priority", draft.priority.key)
            .put("target_month", draft.targetMonth?.let { "$it-01 00:00:00.000Z" } ?: "")
            .put("links", JSONArray(draft.links))
            .put("details", draft.details)
            .put("notes", draft.notes)
            .put("image_url", draft.imageUrl.trim())
            .put("saving", draft.saving)
            .put("private", draft.private)
        var file: FilePart? = null
        when (val image = draft.image) {
            ImageChange.Keep -> Unit
            ImageChange.Remove -> body.put("image", JSONObject.NULL)
            is ImageChange.Upload -> file = FilePart("image", image.fileName, image.mimeType, image.bytes)
        }
        if (file != null) {
            // Multipart sends every field as text; links must still be a JSON array string.
            body.put("links", JSONArray(draft.links).toString())
        }
        val record = io {
            if (existingId == null) pb.create(ITEMS, body.put("status", Status.PLANNED.key), file)
            else pb.update(ITEMS, existingId, body, file)
        }
        val item = mapItem(record)
        edit { d -> d.copy(items = if (existingId == null) d.items + item else d.items.map { if (it.id == item.id) item else it }) }
        return item
    }

    private suspend fun patchItem(id: String, body: JSONObject): Item {
        val item = mapItem(io { pb.update(ITEMS, id, body) })
        edit { d -> d.copy(items = d.items.map { if (it.id == id) item else it }) }
        return item
    }

    suspend fun setStatus(id: String, status: Status) = patchItem(
        id,
        JSONObject().put("status", status.key)
            .put("purchased_on", if (status == Status.PLANNED) "" else "${todayIso()} 12:00:00.000Z"),
    )

    suspend fun moveItem(id: String, listId: String) = patchItem(id, JSONObject().put("list", listId))

    suspend fun setSaving(id: String, saving: Boolean) = patchItem(id, JSONObject().put("saving", saving))

    suspend fun deleteItem(id: String) {
        io {
            for (record in pb.fullList(SAVINGS, "created", "item = ${pbQuote(id)}")) pb.delete(SAVINGS, record.getString("id"))
            pb.delete(ITEMS, id)
        }
        edit { d -> d.copy(items = d.items.filterNot { it.id == id }, savings = d.savings.filterNot { it.itemId == id }) }
    }

    fun imageUrl(item: Item, thumb: String? = "400x400"): String? = when {
        item.image.isNotEmpty() -> pb.fileUrl(ITEMS, item.id, item.image, thumb)
        item.imageUrl.startsWith("http://", true) || item.imageUrl.startsWith("https://", true) -> item.imageUrl
        else -> null
    }

    // ---------------------------------------------------------------- savings

    suspend fun addSaving(itemId: String, amount: Long, date: String, note: String) {
        val record = io {
            pb.create(
                SAVINGS,
                JSONObject().put("user", user.id).put("item", itemId).put("amount", amount / 100.0)
                    .put("date", "$date 12:00:00.000Z").put("note", note.trim()),
            )
        }
        val saving = mapSaving(record)
        edit { d -> d.copy(savings = listOf(saving) + d.savings) }
        // Putting money toward something means you're saving for it.
        if (current.items.firstOrNull { it.id == itemId }?.saving == false) setSaving(itemId, true)
    }

    suspend fun deleteSaving(id: String) {
        io { pb.delete(SAVINGS, id) }
        edit { d -> d.copy(savings = d.savings.filterNot { it.id == id }) }
    }

    // ---------------------------------------------------------------- settings and account

    suspend fun updateSettings(settings: Settings) {
        val body = JSONObject().put("user", user.id).put("name", user.name).put("currency", settings.currency)
            .put("monthly_budget", settings.monthlyBudget / 100.0).put("strategy", settings.strategy.key)
        val id = current.settingsRecordId
        edit { it.copy(settings = settings) }
        val record = io { if (id != null) pb.update(SETTINGS, id, body) else pb.create(SETTINGS, body) }
        edit { it.copy(settingsRecordId = record.optString("id")) }
    }

    private suspend fun updateUser(body: JSONObject): User {
        val record = io { pb.update(USERS, user.id, body) }
        pb.auth.saveRecord(record)
        return mapUser(record).also { _session.value = Session.SignedIn(it) }
    }

    suspend fun updateName(name: String) = updateUser(JSONObject().put("name", name.trim()))

    /** Every gift link sent before stops working. */
    suspend fun regenerateShareKey() = updateUser(JSONObject().put("share_key", newShareKey()))

    suspend fun changePassword(oldPassword: String, password: String) {
        val email = user.email
        io {
            pb.update(USERS, user.id, JSONObject().put("oldPassword", oldPassword).put("password", password).put("passwordConfirm", password))
            pb.authWithPassword(email, password)
        }
    }

    companion object {
        private const val SHARE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789"

        fun newShareKey(): String {
            val random = SecureRandom()
            return (1..12).map { SHARE_ALPHABET[random.nextInt(SHARE_ALPHABET.length)] }.joinToString("")
        }

        fun slugify(name: String): String {
            val slug = Normalizer.normalize(name.lowercase(), Normalizer.Form.NFKD)
                .replace(Regex("\\p{M}+"), "")
                .replace(Regex("[^a-z0-9]+"), "-")
                .trim('-')
                .take(50)
                .trim('-')
            return slug.ifEmpty { "list" }
        }

        fun uniqueSlug(name: String, taken: List<String>, ignore: String = ""): String {
            val used = taken.filter { it != ignore }.toSet()
            val base = slugify(name)
            if (base !in used) return base
            var n = 2
            while ("$base-$n" in used) n++
            return "$base-$n"
        }

        fun mapUser(r: JSONObject) = User(r.optString("id"), r.optString("email"), r.optString("name"), r.optString("share_key"))

        fun mapList(r: JSONObject) = WantList(r.optString("id"), r.optString("name", "Untitled"), r.optString("slug"), r.optString("created"))

        private fun cents(value: Double) = max(0, (value * 100).roundToLong())

        private fun parseLinks(value: Any?): List<String> {
            val array = when (value) {
                is JSONArray -> value
                is String -> runCatching { JSONArray(value) }.getOrNull()
                else -> null
            } ?: return emptyList()
            return (0 until array.length()).map { array.optString(it).trim() }
                .filter { it.startsWith("http://", true) || it.startsWith("https://", true) }
        }

        private fun monthKey(value: String?): String? =
            value?.let { Regex("""^(\d{4})-(\d{2})""").find(it) }?.let { "${it.groupValues[1]}-${it.groupValues[2]}" }

        fun mapItem(r: JSONObject) = Item(
            id = r.optString("id"),
            listId = r.optString("list"),
            name = r.optString("name").ifEmpty { "Untitled" },
            price = cents(r.optDouble("price", 0.0)),
            category = r.optString("category").ifEmpty { "Other" },
            priority = Priority.of(r.optString("priority")),
            targetMonth = monthKey(r.optString("target_month")),
            links = parseLinks(r.opt("links")),
            details = r.optString("details"),
            notes = r.optString("notes"),
            image = r.optString("image"),
            imageUrl = r.optString("image_url"),
            saving = r.optBoolean("saving"),
            private = r.optBoolean("private"),
            status = Status.of(r.optString("status")),
            purchasedOn = r.optString("purchased_on").takeIf { it.isNotBlank() }?.take(10),
            created = r.optString("created"),
            updated = r.optString("updated").ifEmpty { r.optString("created") },
        )

        fun mapSaving(r: JSONObject) = Saving(
            id = r.optString("id"),
            itemId = r.optString("item"),
            amount = cents(r.optDouble("amount", 0.0)),
            date = r.optString("date").ifBlank { r.optString("created") }.take(10),
            note = r.optString("note"),
            created = r.optString("created"),
        )

        fun mapSettings(r: JSONObject) = Settings(
            currency = r.optString("currency").ifEmpty { "USD" },
            monthlyBudget = cents(r.optDouble("monthly_budget", 0.0)),
            strategy = Strategy.of(r.optString("strategy")),
        )
    }
}
