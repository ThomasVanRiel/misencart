package io.github.thomasvanriel.misencart.wear.data

/**
 * Shop mode has to survive bad signal (CLAUDE.md): every tap goes into an outbox first and is
 * shown at once; the outbox is sent in order whenever the server can be reached. Pure functions,
 * so they can be tested without a watch.
 */
object Outbox {
    /** Most mutations per request; the server takes up to 200. */
    const val MAX_BATCH = 50

    /** The server's list with our unsent taps on top, as the watch shows it. */
    fun applyPending(list: ShopList, pending: List<Mutation>): ShopList =
        pending.filter { it.listId == list.listId }.fold(list) { shown, m -> applyOne(shown, m) }

    fun applyOne(list: ShopList, m: Mutation): ShopList = when (m) {
        is Mutation.StartTrip -> if (list.trip != null) list else list.copy(trip = Trip(null, m.at))
        // as on the server: what's in the cart leaves the list, "not bought" stays on it
        is Mutation.EndTrip -> list.copy(
            trip = null,
            entries = list.entries
                .filter { it.status != Status.BOUGHT }
                .map { if (it.status == Status.NOT_BOUGHT) it.copy(status = Status.OPEN, reason = null) else it },
        )
        is Mutation.Tick -> list.update(m.entryId) { it.copy(status = Status.BOUGHT, reason = null) }
        is Mutation.Untick -> list.update(m.entryId) { it.copy(status = Status.OPEN, reason = null) }
        is Mutation.NotBought ->
            list.update(m.entryId) { it.copy(status = Status.NOT_BOUGHT, reason = m.reason) }
    }

    private fun ShopList.update(entryId: Int, change: (Entry) -> Entry) =
        copy(entries = entries.map { if (it.id == entryId) change(it) else it })

    data class Batch(
        /** send these, in this order, with their trips filled in */
        val send: List<Mutation>,
        /** nothing to send any more (ending a trip that never started): just forget them */
        val drop: List<Mutation>,
    )

    /**
     * The next request from the front of the outbox. Our own start_trip goes alone, so the
     * taps after it can carry the trip id it returns. [trips] maps list id → open trip id.
     */
    fun nextBatch(pending: List<Mutation>, trips: Map<Int, Int>): Batch? {
        val first = pending.firstOrNull() ?: return null
        if (first is Mutation.StartTrip) {
            // started on the phone meanwhile: the server returns that trip, which is what we want
            return Batch(send = listOf(first), drop = emptyList())
        }
        val send = mutableListOf<Mutation>()
        val drop = mutableListOf<Mutation>()
        for (m in pending) {
            if (m is Mutation.StartTrip || send.size >= MAX_BATCH) break
            val trip = m.tripId ?: trips[m.listId]
            when {
                trip != null -> send += m.withTrip(trip)
                m is Mutation.EndTrip -> drop += m
                // its trip never started on the server: still bought, just not learned from
                else -> send += m
            }
        }
        return Batch(send, drop)
    }
}
