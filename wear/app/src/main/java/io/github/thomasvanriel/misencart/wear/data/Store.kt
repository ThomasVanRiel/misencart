package io.github.thomasvanriel.misencart.wear.data

import android.content.Context
import androidx.core.content.edit
import io.github.thomasvanriel.misencart.wear.BuildConfig

/**
 * What the watch keeps: the server, its token, the unsent outbox and the last list per kind
 * (so the app and the tile open with something, even without signal). App-private storage,
 * excluded from backups (allowBackup=false).
 */
class Store(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("misencart", Context.MODE_PRIVATE)

    var server: String
        get() = prefs.getString(KEY_SERVER, null) ?: BuildConfig.DEFAULT_SERVER
        set(value) = prefs.edit { putString(KEY_SERVER, value) }

    val token: String? get() = prefs.getString(KEY_TOKEN, null)
    val member: String? get() = prefs.getString(KEY_MEMBER, null)
    val family: String? get() = prefs.getString(KEY_FAMILY, null)

    fun savePairing(token: String, member: String, family: String) = prefs.edit {
        putString(KEY_TOKEN, token)
        putString(KEY_MEMBER, member)
        putString(KEY_FAMILY, family)
    }

    /** Forget the token, the outbox and the cached lists (the server stays filled in). */
    fun unpair() = prefs.edit {
        remove(KEY_TOKEN); remove(KEY_MEMBER); remove(KEY_FAMILY); remove(KEY_OUTBOX)
        ListKind.entries.forEach { remove(listKey(it)) }
    }

    var kind: ListKind
        get() = ListKind.from(prefs.getString(KEY_KIND, null))
        set(value) = prefs.edit { putString(KEY_KIND, value.wire) }

    var outbox: List<Mutation>
        get() = Mutation.listFromJson(prefs.getString(KEY_OUTBOX, null))
        // commit: a tick must survive the app being killed right after the tap
        set(value) = prefs.edit(commit = true) { putString(KEY_OUTBOX, Mutation.listToJson(value)) }

    fun cachedList(kind: ListKind): String? = prefs.getString(listKey(kind), null)

    fun cacheList(kind: ListKind, json: String) = prefs.edit { putString(listKey(kind), json) }

    private fun listKey(kind: ListKind) = "list_${kind.wire}"

    private companion object {
        const val KEY_SERVER = "server"
        const val KEY_TOKEN = "token"
        const val KEY_MEMBER = "member"
        const val KEY_FAMILY = "family"
        const val KEY_KIND = "kind"
        const val KEY_OUTBOX = "outbox"
    }
}
