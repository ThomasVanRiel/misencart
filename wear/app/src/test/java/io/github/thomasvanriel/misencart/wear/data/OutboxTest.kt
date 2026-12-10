package io.github.thomasvanriel.misencart.wear.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class OutboxTest {
    private val at = "2026-12-10T10:00:00Z"

    private fun entry(id: Int, status: Status = Status.OPEN) =
        Entry(id, "P$id", null, status, null, unplaced = false, gapBefore = false, addedDuringTrip = false)

    private fun list(trip: Trip? = Trip(7, at), vararg entries: Entry) = ShopList(
        version = 1, listId = 1, kind = ListKind.WEEKLY, shop = null,
        open = mapOf(ListKind.WEEKLY to entries.size), trip = trip, mealsToCheck = 0, entries = entries.toList(),
    )

    @Test
    fun `shows unsent taps on top of the list from the server`() {
        val shown = Outbox.applyPending(
            list(Trip(7, at), entry(1), entry(2), entry(3)),
            listOf(
                Mutation.Tick("a", 1, at, 1, 7),
                Mutation.NotBought("b", 1, at, 2, 7, Reason.SOLD_OUT),
                Mutation.Tick("c", 2, at, 3, 9), // the other list: not this one
            ),
        )
        assertEquals(listOf(Status.BOUGHT, Status.NOT_BOUGHT, Status.OPEN), shown.entries.map { it.status })
        assertEquals(Reason.SOLD_OUT, shown.entries[1].reason)
    }

    @Test
    fun `a trip started offline shows at once, and ending it clears the cart`() {
        val started = Outbox.applyPending(list(null, entry(1), entry(2)), listOf(Mutation.StartTrip("s", 1, at)))
        assertEquals(Trip(null, at), started.trip)

        val ended = Outbox.applyPending(
            list(Trip(7, at), entry(1, Status.BOUGHT), entry(2, Status.NOT_BOUGHT), entry(3)),
            listOf(Mutation.EndTrip("e", 1, at, 7)),
        )
        assertNull(ended.trip)
        assertEquals(listOf(2 to Status.OPEN, 3 to Status.OPEN), ended.entries.map { it.id to it.status })
    }

    @Test
    fun `our own start_trip goes alone, then the taps get its trip`() {
        val pending = listOf(
            Mutation.StartTrip("s", 1, at),
            Mutation.Tick("a", 1, at, 1, null),
            Mutation.EndTrip("e", 1, at, null),
        )
        assertEquals(listOf(pending[0]), Outbox.nextBatch(pending, emptyMap())!!.send)

        val rest = Outbox.nextBatch(pending.drop(1), mapOf(1 to 7))!!
        assertEquals(listOf(Mutation.Tick("a", 1, at, 1, 7), Mutation.EndTrip("e", 1, at, 7)), rest.send)
    }

    @Test
    fun `without a trip, ticks still go and ending is forgotten`() {
        val batch = Outbox.nextBatch(
            listOf(Mutation.Tick("a", 1, at, 1, null), Mutation.EndTrip("e", 1, at, null)),
            emptyMap(),
        )!!
        assertEquals(listOf("a"), batch.send.map { it.id })
        assertEquals(listOf("e"), batch.drop.map { it.id })
        assertNull(Outbox.nextBatch(emptyList(), emptyMap()))
    }

    @Test
    fun `batches stop at the next start_trip and at the batch size`() {
        val ticks = (1..60).map { Mutation.Tick("t$it", 1, at, it, 7) }
        assertEquals(Outbox.MAX_BATCH, Outbox.nextBatch(ticks, emptyMap())!!.send.size)
        val split = listOf(ticks[0], Mutation.StartTrip("s", 2, at), ticks[1])
        assertEquals(listOf("t1"), Outbox.nextBatch(split, emptyMap())!!.send.map { it.id })
    }

    @Test
    fun `the outbox survives a restart`() {
        val pending = listOf(
            Mutation.StartTrip("s", 1, at),
            Mutation.Tick("a", 1, at, 1, null),
            Mutation.NotBought("b", 1, at, 2, 7, null),
            Mutation.Untick("c", 1, at, 2, 7),
            Mutation.EndTrip("e", 1, at, 7),
        )
        assertEquals(pending, Mutation.listFromJson(Mutation.listToJson(pending)))
    }

    @Test
    fun `sends what the server expects`() {
        val wire = Mutation.NotBought("b", 1, at, 2, 7, null).toWire()
        assertEquals("not_bought", wire.getString("type"))
        assertEquals(true, wire.isNull("reason"))
        assertEquals(7, wire.getInt("tripId"))
        assertEquals(false, wire.has("listId"))
        assertEquals(1, Mutation.StartTrip("s", 1, at).toWire().getInt("listId"))
    }

    @Test
    fun `reads the list from the server`() {
        val json = """
            {"version":42,"list":{"id":1,"kind":"weekly","shop":null},
             "lists":[{"kind":"weekly","open":2},{"kind":"bulk","open":3}],
             "trip":{"id":7,"startedAt":"$at"},"mealsToCheck":1,
             "entries":[
               {"id":5,"name":"Melk","amount":"×2","status":"bought","reason":null,
                "unplaced":false,"gapBefore":true,"addedDuringTrip":false},
               {"id":6,"name":"Eieren","amount":null,"status":"not_bought","reason":"sold_out",
                "unplaced":true,"gapBefore":false,"addedDuringTrip":true}]}
        """.trimIndent()
        val list = ShopList.parse(json)
        assertEquals(42L, list.version)
        assertNull(list.shop)
        assertEquals(3, list.open[ListKind.BULK])
        assertEquals(Trip(7, at), list.trip)
        assertEquals(Entry(5, "Melk", "×2", Status.BOUGHT, null, false, true, false), list.entries[0])
        assertEquals(Entry(6, "Eieren", null, Status.NOT_BOUGHT, Reason.SOLD_OUT, true, false, true), list.entries[1])
        assertEquals(0, list.left)
        assertEquals(1, list.bought)
    }

    @Test
    fun `fills in https`() {
        assertEquals("https://boodschappen.example.com", Api.normalizeServer(" boodschappen.example.com/ "))
        assertEquals("http://192.168.1.5:8091", Api.normalizeServer("http://192.168.1.5:8091"))
        assertEquals("", Api.normalizeServer("  "))
    }
}
