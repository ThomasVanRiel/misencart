package io.github.thomasvanriel.misencart.wear.data

import org.json.JSONArray
import org.json.JSONObject

/** The two lists, as the server names them. */
enum class ListKind(val wire: String) {
    WEEKLY("weekly"),
    BULK("bulk");

    companion object {
        fun from(wire: String?): ListKind = entries.firstOrNull { it.wire == wire } ?: WEEKLY
    }
}

enum class Status(val wire: String) {
    OPEN("open"),
    BOUGHT("bought"),
    NOT_BOUGHT("not_bought");

    companion object {
        fun from(wire: String): Status = entries.firstOrNull { it.wire == wire } ?: OPEN
    }
}

enum class Reason(val wire: String) {
    SOLD_OUT("sold_out"),
    TOO_PRICEY("too_pricey"),
    NOT_NEEDED("not_needed");

    companion object {
        fun from(wire: String?): Reason? = entries.firstOrNull { it.wire == wire }
    }
}

data class Entry(
    val id: Int,
    val name: String,
    /** already formatted in the watch's language ("600 g", "×2") */
    val amount: String?,
    val status: Status,
    val reason: Reason?,
    /** never ticked on a trip: shown first, under "New" */
    val unplaced: Boolean,
    /** a pause usually comes before this one */
    val gapBefore: Boolean,
    val addedDuringTrip: Boolean,
)

/** A trip in progress. [id] is null while our own start_trip waits in the outbox. */
data class Trip(val id: Int?, val startedAt: String)

/** GET /api/watch/list (docs/WATCH.md). */
data class ShopList(
    val version: Long,
    val listId: Int,
    val kind: ListKind,
    val shop: String?,
    val open: Map<ListKind, Int>,
    val trip: Trip?,
    val mealsToCheck: Int,
    val entries: List<Entry>,
) {
    val total: Int get() = entries.size
    val left: Int get() = entries.count { it.status == Status.OPEN }
    val bought: Int get() = entries.count { it.status == Status.BOUGHT }

    companion object {
        fun parse(json: String): ShopList {
            val o = JSONObject(json)
            val list = o.getJSONObject("list")
            val lists = o.getJSONArray("lists")
            val open = (0 until lists.length()).associate { i ->
                val l = lists.getJSONObject(i)
                ListKind.from(l.getString("kind")) to l.getInt("open")
            }
            val trip = o.optJSONObject("trip")?.let { Trip(it.getInt("id"), it.getString("startedAt")) }
            val entries = o.getJSONArray("entries")
            return ShopList(
                version = o.getLong("version"),
                listId = list.getInt("id"),
                kind = ListKind.from(list.getString("kind")),
                shop = list.optStringOrNull("shop"),
                open = open,
                trip = trip,
                mealsToCheck = o.optInt("mealsToCheck"),
                entries = (0 until entries.length()).map { i ->
                    val e = entries.getJSONObject(i)
                    Entry(
                        id = e.getInt("id"),
                        name = e.getString("name"),
                        amount = e.optStringOrNull("amount"),
                        status = Status.from(e.getString("status")),
                        reason = Reason.from(e.optStringOrNull("reason")),
                        unplaced = e.optBoolean("unplaced"),
                        gapBefore = e.optBoolean("gapBefore"),
                        addedDuringTrip = e.optBoolean("addedDuringTrip"),
                    )
                },
            )
        }
    }
}

/** What the watch sends: shop mode only (POST /api/watch/mutations). */
sealed interface Mutation {
    /** client-generated; the server applies each id once, so replays are safe */
    val id: String
    val listId: Int
    /** when it happened on the watch (the walking order is learned from these times) */
    val at: String
    /** the trip this belongs to; null while it waits for our own start_trip */
    val tripId: Int?

    data class Tick(
        override val id: String,
        override val listId: Int,
        override val at: String,
        val entryId: Int,
        override val tripId: Int?,
    ) : Mutation

    data class Untick(
        override val id: String,
        override val listId: Int,
        override val at: String,
        val entryId: Int,
        override val tripId: Int?,
    ) : Mutation

    data class NotBought(
        override val id: String,
        override val listId: Int,
        override val at: String,
        val entryId: Int,
        override val tripId: Int?,
        val reason: Reason?,
    ) : Mutation

    data class StartTrip(override val id: String, override val listId: Int, override val at: String) :
        Mutation {
        override val tripId: Int? get() = null
    }

    data class EndTrip(
        override val id: String,
        override val listId: Int,
        override val at: String,
        override val tripId: Int?,
    ) : Mutation

    fun withTrip(trip: Int): Mutation = when (this) {
        is Tick -> copy(tripId = trip)
        is Untick -> copy(tripId = trip)
        is NotBought -> copy(tripId = trip)
        is EndTrip -> copy(tripId = trip)
        is StartTrip -> this
    }

    /** As the server reads it. */
    fun toWire(): JSONObject = JSONObject().apply {
        put("id", id)
        when (val m = this@Mutation) {
            is Tick -> {
                put("type", "tick"); put("entryId", m.entryId); put("at", at)
                m.tripId?.let { put("tripId", it) }
            }
            is Untick -> {
                put("type", "untick"); put("entryId", m.entryId); put("at", at)
                m.tripId?.let { put("tripId", it) }
            }
            is NotBought -> {
                put("type", "not_bought"); put("entryId", m.entryId); put("at", at)
                put("reason", m.reason?.wire ?: JSONObject.NULL)
                m.tripId?.let { put("tripId", it) }
            }
            is StartTrip -> {
                put("type", "start_trip"); put("listId", listId)
            }
            is EndTrip -> {
                put("type", "end_trip")
                m.tripId?.let { put("tripId", it) }
            }
        }
    }

    /** As the outbox stores it (the wire form plus the list, which the wire form may lack). */
    fun toStored(): JSONObject = toWire().apply {
        put("listId", listId)
        put("at", at)
    }

    companion object {
        fun fromStored(o: JSONObject): Mutation? {
            val id = o.getString("id")
            val listId = o.getInt("listId")
            val at = o.getString("at")
            val trip = if (o.has("tripId")) o.getInt("tripId") else null
            return when (o.getString("type")) {
                "tick" -> Tick(id, listId, at, o.getInt("entryId"), trip)
                "untick" -> Untick(id, listId, at, o.getInt("entryId"), trip)
                "not_bought" ->
                    NotBought(id, listId, at, o.getInt("entryId"), trip, Reason.from(o.optStringOrNull("reason")))
                "start_trip" -> StartTrip(id, listId, at)
                "end_trip" -> EndTrip(id, listId, at, trip)
                else -> null
            }
        }

        fun listToJson(list: List<Mutation>): String =
            JSONArray().apply { list.forEach { put(it.toStored()) } }.toString()

        fun listFromJson(json: String?): List<Mutation> {
            if (json.isNullOrBlank()) return emptyList()
            val a = JSONArray(json)
            return (0 until a.length()).mapNotNull { fromStored(a.getJSONObject(it)) }
        }
    }
}

internal fun JSONObject.optStringOrNull(key: String): String? =
    if (isNull(key)) null else optString(key).takeIf { it.isNotEmpty() }
