package com.pridgey.someday.data

import android.content.SharedPreferences
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

/** The hosted backend. Its migrations and hooks live in ../pocketbase. */
const val PB_URL = "https://someday.pockethost.io"

const val USERS = "users"
const val LISTS = "someday_lists"
const val ITEMS = "someday_items"
const val SAVINGS = "someday_savings"
const val SETTINGS = "someday_settings"

/** An error PocketBase sent back, or [status] 0 when it couldn't be reached. */
class PocketBaseException(
    val status: Int,
    message: String,
    val fieldErrors: Map<String, Pair<String, String>> = emptyMap(),
    val path: String = "",
) : IOException(message) {

    /** The sentence to show someone (same wording as the web app's friendlyError). */
    val friendly: String
        get() {
            if (status == 0) return "Can't reach Someday right now. Check your connection and try again."
            if (status == 400 && path.contains("auth-with-password")) return "That email and password don’t match an account."
            fieldErrors.entries.firstOrNull()?.let { (field, detail) ->
                val (code, text) = detail
                if (field == "email" && code == "validation_not_unique") return "There’s already an account with that email. Try signing in."
                if (field == "oldPassword") return "Your current password isn’t right."
                if (text.isNotBlank()) return "${humanField(field)}: $text"
            }
            if (status == 429) return "Too many tries. Wait a moment and try again."
            return message?.takeIf { it.isNotBlank() } ?: "Something went wrong. Try again."
        }

    private fun humanField(field: String) = when (field) {
        "password", "passwordConfirm" -> "Password"
        "email" -> "Email"
        "name" -> "Name"
        "list" -> "List"
        "slug" -> "List name"
        "price" -> "Price"
        "image" -> "Photo"
        "image_url" -> "Image URL"
        else -> field.replace('_', ' ')
    }
}

fun friendlyError(error: Throwable): String =
    (error as? PocketBaseException)?.friendly ?: error.message ?: "Something went wrong. Try again."

/** Where the session token and signed-in user are kept between launches. */
class AuthStore(private val prefs: SharedPreferences) {
    var token: String?
        get() = prefs.getString("token", null)
        private set(value) { prefs.edit().putString("token", value).apply() }

    var record: JSONObject?
        get() = prefs.getString("record", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
        private set(value) { prefs.edit().putString("record", value?.toString()).apply() }

    fun save(token: String, record: JSONObject) {
        this.token = token
        this.record = record
    }

    fun saveRecord(record: JSONObject) {
        this.record = record
    }

    fun clear() {
        prefs.edit().clear().apply()
    }
}

/** A file part for multipart requests. */
class FilePart(val field: String, val fileName: String, val mimeType: String, val bytes: ByteArray)

/**
 * A small blocking client for PocketBase's REST API. Call it from Dispatchers.IO.
 * Bodies go as JSON, or as multipart when a file is attached.
 */
class PocketBase(private val baseUrl: String, val auth: AuthStore) {

    fun request(
        method: String,
        path: String,
        body: JSONObject? = null,
        file: FilePart? = null,
        query: Map<String, String> = emptyMap(),
    ): JSONObject? {
        val qs = query.entries.joinToString("&") { "${it.key}=${URLEncoder.encode(it.value, "UTF-8")}" }
        val conn = try {
            URL(baseUrl + path + if (qs.isEmpty()) "" else "?$qs").openConnection() as HttpURLConnection
        } catch (e: IOException) {
            throw PocketBaseException(0, e.message ?: "offline", path = path)
        }
        try {
            conn.requestMethod = method
            conn.connectTimeout = 15_000
            conn.readTimeout = 30_000
            conn.setRequestProperty("Accept", "application/json")
            auth.token?.let { conn.setRequestProperty("Authorization", it) }
            when {
                file != null -> {
                    val boundary = "someday-" + UUID.randomUUID()
                    conn.doOutput = true
                    conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
                    val bytes = multipart(boundary, body ?: JSONObject(), file)
                    conn.setFixedLengthStreamingMode(bytes.size)
                    conn.outputStream.use { it.write(bytes) }
                }
                body != null -> {
                    conn.doOutput = true
                    conn.setRequestProperty("Content-Type", "application/json")
                    val bytes = body.toString().toByteArray()
                    conn.setFixedLengthStreamingMode(bytes.size)
                    conn.outputStream.use { it.write(bytes) }
                }
            }
            val status = conn.responseCode
            val text = (if (status >= 400) conn.errorStream else conn.inputStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
            val json = text.takeIf { it.isNotBlank() }?.let { runCatching { JSONObject(it) }.getOrNull() }
            if (status >= 400) {
                val fields = mutableMapOf<String, Pair<String, String>>()
                json?.optJSONObject("data")?.let { data ->
                    for (key in data.keys()) {
                        val detail = data.optJSONObject(key) ?: continue
                        fields[key] = detail.optString("code") to detail.optString("message")
                    }
                }
                throw PocketBaseException(status, json?.optString("message").orEmpty(), fields, path)
            }
            return json
        } catch (e: PocketBaseException) {
            throw e
        } catch (e: IOException) {
            throw PocketBaseException(0, e.message ?: "offline", path = path)
        } finally {
            conn.disconnect()
        }
    }

    private fun multipart(boundary: String, fields: JSONObject, file: FilePart): ByteArray {
        val out = ByteArrayOutputStream()
        fun line(s: String = "") = out.write((s + "\r\n").toByteArray())
        for (key in fields.keys()) {
            val value = fields.get(key)
            if (value == JSONObject.NULL) continue
            line("--$boundary")
            line("Content-Disposition: form-data; name=\"$key\"")
            line()
            line(value.toString())
        }
        line("--$boundary")
        line("Content-Disposition: form-data; name=\"${file.field}\"; filename=\"${file.fileName.replace("\"", "")}\"")
        line("Content-Type: ${file.mimeType}")
        line()
        out.write(file.bytes)
        line()
        line("--$boundary--")
        return out.toByteArray()
    }

    // ------------------------------------------------------------------ records

    fun fullList(collection: String, sort: String = "created", filter: String? = null): List<JSONObject> {
        val all = mutableListOf<JSONObject>()
        var page = 1
        while (true) {
            val query = buildMap {
                put("page", page.toString())
                put("perPage", "500")
                put("sort", sort)
                put("skipTotal", "1")
                filter?.let { put("filter", it) }
            }
            val items = request("GET", "/api/collections/$collection/records", query = query)?.optJSONArray("items") ?: JSONArray()
            for (i in 0 until items.length()) all += items.getJSONObject(i)
            if (items.length() < 500) return all
            page++
        }
    }

    fun create(collection: String, body: JSONObject, file: FilePart? = null): JSONObject =
        request("POST", "/api/collections/$collection/records", body, file)!!

    fun update(collection: String, id: String, body: JSONObject, file: FilePart? = null): JSONObject =
        request("PATCH", "/api/collections/$collection/records/$id", body, file)!!

    fun delete(collection: String, id: String) {
        request("DELETE", "/api/collections/$collection/records/$id")
    }

    // ------------------------------------------------------------------ auth

    fun authWithPassword(email: String, password: String): JSONObject {
        val result = request(
            "POST",
            "/api/collections/$USERS/auth-with-password",
            JSONObject().put("identity", email.trim()).put("password", password),
        )!!
        val record = result.getJSONObject("record")
        auth.save(result.getString("token"), record)
        return record
    }

    /** Renews the saved session. Throws a 401/403/404 [PocketBaseException] when it's no longer valid. */
    fun authRefresh(): JSONObject {
        val result = request("POST", "/api/collections/$USERS/auth-refresh")!!
        val record = result.getJSONObject("record")
        auth.save(result.getString("token"), record)
        return record
    }

    fun requestPasswordReset(email: String) {
        request("POST", "/api/collections/$USERS/request-password-reset", JSONObject().put("email", email.trim()))
    }

    fun fileUrl(collection: String, recordId: String, fileName: String, thumb: String? = null): String =
        "$baseUrl/api/files/$collection/$recordId/${URLEncoder.encode(fileName, "UTF-8").replace("+", "%20")}" +
            (thumb?.let { "?thumb=$it" } ?: "")
}

/** Filter strings with quoted values, like the SDK's pb.filter(). */
fun pbQuote(value: String): String = "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
