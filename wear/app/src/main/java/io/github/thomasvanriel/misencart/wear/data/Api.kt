package io.github.thomasvanriel.misencart.wear.data

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** The server answered with an error. 401 means the watch was unpaired (revoked in Koppelingen). */
class HttpException(val status: Int, message: String) : IOException("HTTP $status: $message")

data class Pairing(
    val code: String,
    val deviceCode: String,
    val expiresInSeconds: Int,
    val intervalSeconds: Int,
    val approveUrl: String,
)

sealed interface PollResult {
    data object Pending : PollResult
    data object Expired : PollResult
    data class Approved(val token: String, val member: String, val family: String) : PollResult
}

sealed interface ListResult {
    data object Unchanged : ListResult
    data class Fresh(val json: String) : ListResult
}

/** One result per sent mutation, in order. */
data class MutationResult(val ok: Boolean, val status: Int, val tripId: Int?)

/**
 * The watch API (docs/WATCH.md). Plain HttpURLConnection and org.json: nothing to add to the
 * app. The token goes in the `api-key` header, never in the address.
 */
class Api(server: String, private val token: String? = null) {
    private val base = normalizeServer(server)

    suspend fun startPairing(deviceName: String): Pairing {
        val o = JSONObject(post("/api/watch/pair", JSONObject().put("device", deviceName)))
        return Pairing(
            code = o.getString("code"),
            deviceCode = o.getString("deviceCode"),
            expiresInSeconds = o.getInt("expiresIn"),
            intervalSeconds = o.optInt("interval", 5).coerceAtLeast(2),
            approveUrl = o.getString("approveUrl"),
        )
    }

    suspend fun poll(deviceCode: String): PollResult {
        val o = JSONObject(post("/api/watch/pair/poll", JSONObject().put("deviceCode", deviceCode)))
        return when (o.getString("status")) {
            "approved" -> PollResult.Approved(o.getString("token"), o.getString("member"), o.getString("family"))
            "pending" -> PollResult.Pending
            else -> PollResult.Expired
        }
    }

    /** One list in walking order; [since] (the last version seen) makes "unchanged" cheap. */
    suspend fun list(kind: ListKind, since: Long?): ListResult {
        val query = "?list=${kind.wire}" + (since?.let { "&since=$it" } ?: "")
        val body = request("GET", "/api/watch/list$query", null)
        return if (body == null) ListResult.Unchanged else ListResult.Fresh(body)
    }

    suspend fun send(mutations: List<Mutation>): List<MutationResult> {
        val payload = JSONObject().put("mutations", org.json.JSONArray().apply {
            mutations.forEach { put(it.toWire()) }
        })
        val results = JSONObject(post("/api/watch/mutations", payload)).getJSONArray("results")
        return (0 until results.length()).map { i ->
            val r = results.getJSONObject(i)
            val ok = r.getBoolean("ok")
            MutationResult(
                ok = ok,
                status = if (ok) 200 else r.optInt("status", 400),
                tripId = r.optJSONObject("result")?.takeIf { it.has("tripId") }?.getInt("tripId"),
            )
        }
    }

    private suspend fun post(path: String, body: JSONObject): String =
        request("POST", path, body) ?: throw HttpException(204, "no content")

    /** The body, or null for 204 No Content. */
    private suspend fun request(method: String, path: String, body: JSONObject?): String? =
        withContext(Dispatchers.IO) {
            val conn = URL(base + path).openConnection() as HttpURLConnection
            try {
                conn.requestMethod = method
                conn.connectTimeout = 15_000
                conn.readTimeout = 20_000
                conn.useCaches = false
                conn.setRequestProperty("accept", "application/json")
                // amounts come back formatted in the watch's language
                conn.setRequestProperty("accept-language", Locale.getDefault().toLanguageTag())
                token?.let { conn.setRequestProperty("api-key", it) }
                if (body != null) {
                    conn.doOutput = true
                    conn.setRequestProperty("content-type", "application/json")
                    conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                }
                val status = conn.responseCode
                if (status == 204) return@withContext null
                val stream = if (status in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                if (status !in 200..299) throw HttpException(status, text.take(200))
                text
            } finally {
                conn.disconnect()
            }
        }

    companion object {
        /** "boodschappen.example.com/" → "https://boodschappen.example.com". */
        fun normalizeServer(input: String): String {
            val trimmed = input.trim().trimEnd('/')
            if (trimmed.isEmpty()) return ""
            return if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) trimmed
            else "https://$trimmed"
        }
    }
}
