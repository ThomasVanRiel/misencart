package io.github.thomasvanriel.misencart.wear

import android.app.Application
import android.os.Build
import android.provider.Settings
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.wear.tiles.TileService
import io.github.thomasvanriel.misencart.wear.data.Api
import io.github.thomasvanriel.misencart.wear.data.Entry
import io.github.thomasvanriel.misencart.wear.data.HttpException
import io.github.thomasvanriel.misencart.wear.data.ListKind
import io.github.thomasvanriel.misencart.wear.data.ListResult
import io.github.thomasvanriel.misencart.wear.data.Mutation
import io.github.thomasvanriel.misencart.wear.data.Outbox
import io.github.thomasvanriel.misencart.wear.data.PollResult
import io.github.thomasvanriel.misencart.wear.data.Reason
import io.github.thomasvanriel.misencart.wear.data.ShopList
import io.github.thomasvanriel.misencart.wear.data.Status
import io.github.thomasvanriel.misencart.wear.data.Store
import io.github.thomasvanriel.misencart.wear.tile.ShopTileService
import java.io.IOException
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONException

sealed interface Screen {
    /** Fill in the server, then pair. [unpaired]: the token stopped working (revoked). */
    data class Setup(val unpaired: Boolean = false) : Screen

    /** Showing a code; null while asking the server for one. */
    data class Pairing(
        val code: String? = null,
        val approveUrl: String? = null,
        val expired: Boolean = false,
        val failed: Boolean = false,
    ) : Screen

    data object Shop : Screen
}

data class UiState(
    val screen: Screen,
    val server: String,
    val kind: ListKind,
    /** the server's list with our unsent taps applied; null before the first load */
    val list: ShopList? = null,
    val member: String? = null,
    /** taps not yet on the server */
    val pending: Int = 0,
    val offline: Boolean = false,
    /** "Klaar! n producten gekocht", once */
    val finished: Int? = null,
)

class ShopViewModel(app: Application) : AndroidViewModel(app) {
    private val store = Store(app)
    private val syncMutex = Mutex()
    /** list id → open trip id on the server, from lists and our own start_trip results */
    private val trips = mutableMapOf<Int, Int>()
    private var serverList: ShopList? =
        store.cachedList(store.kind)?.let { runCatching { ShopList.parse(it) }.getOrNull() }
    private var pairingJob: Job? = null
    private var syncJob: Job? = null

    private val _state = MutableStateFlow(
        UiState(
            screen = if (store.token != null) Screen.Shop else Screen.Setup(),
            server = store.server,
            kind = store.kind,
            member = store.member,
        )
    )
    val state: StateFlow<UiState> = _state.asStateFlow()

    init {
        serverList?.let { learnTrip(it) }
        publish()
    }

    // --- pairing ---

    fun setServer(input: String) {
        val server = Api.normalizeServer(input)
        store.server = server
        _state.update { it.copy(server = server) }
    }

    fun startPairing() {
        if (store.server.isBlank()) return
        pairingJob?.cancel()
        _state.update { it.copy(screen = Screen.Pairing()) }
        pairingJob = viewModelScope.launch {
            val api = Api(store.server)
            val pairing = try {
                api.startPairing(deviceName())
            } catch (e: IOException) {
                _state.update { it.copy(screen = Screen.Pairing(failed = true)) }
                return@launch
            } catch (e: JSONException) {
                _state.update { it.copy(screen = Screen.Pairing(failed = true)) }
                return@launch
            }
            _state.update { it.copy(screen = Screen.Pairing(pairing.code, pairing.approveUrl)) }
            val until = System.currentTimeMillis() + pairing.expiresInSeconds * 1000L
            while (isActive && System.currentTimeMillis() < until) {
                delay(pairing.intervalSeconds * 1000L)
                val result = try {
                    api.poll(pairing.deviceCode)
                } catch (e: IOException) {
                    continue // no signal for a moment: keep showing the code
                }
                when (result) {
                    is PollResult.Approved -> {
                        store.savePairing(result.token, result.member, result.family)
                        _state.update { it.copy(screen = Screen.Shop, member = result.member) }
                        sync()
                        return@launch
                    }
                    PollResult.Expired -> break
                    PollResult.Pending -> Unit
                }
            }
            _state.update { s ->
                val p = s.screen as? Screen.Pairing ?: return@update s
                s.copy(screen = p.copy(expired = true))
            }
        }
    }

    fun cancelPairing() {
        pairingJob?.cancel()
        _state.update { it.copy(screen = Screen.Setup()) }
    }

    /** "Galaxy Watch7 (A1B2)" as the person named it, else the model. Becomes the label in Connections. */
    private fun deviceName(): String {
        val app = getApplication<Application>()
        return Settings.Global.getString(app.contentResolver, Settings.Global.DEVICE_NAME)
            ?.takeIf { it.isNotBlank() } ?: Build.MODEL
    }

    // --- shop mode ---

    /** While the app is on screen: send the outbox and look for changes every so often. */
    fun onScreen() {
        if (syncJob?.isActive == true) return
        syncJob = viewModelScope.launch {
            while (isActive) {
                sync()
                // more often while shopping: someone may add something at home
                delay(if (_state.value.list?.trip != null) 15_000L else 60_000L)
            }
        }
    }

    fun offScreen() {
        syncJob?.cancel()
        syncJob = null
    }

    fun switchList(kind: ListKind) {
        if (kind == store.kind) return
        store.kind = kind
        serverList = store.cachedList(kind)?.let { runCatching { ShopList.parse(it) }.getOrNull() }
        _state.update { it.copy(kind = kind) }
        publish()
        viewModelScope.launch { sync() }
    }

    fun startTrip() {
        val list = _state.value.list ?: return
        if (list.trip != null) return
        enqueue(Mutation.StartTrip(newId(), list.listId, now()))
    }

    fun toggle(entry: Entry) {
        val list = _state.value.list ?: return
        val trip = list.trip ?: return
        enqueue(
            if (entry.status == Status.BOUGHT) Mutation.Untick(newId(), list.listId, now(), entry.id, trip.id)
            else Mutation.Tick(newId(), list.listId, now(), entry.id, trip.id)
        )
    }

    fun notBought(entry: Entry, reason: Reason?) {
        val list = _state.value.list ?: return
        val trip = list.trip ?: return
        enqueue(Mutation.NotBought(newId(), list.listId, now(), entry.id, trip.id, reason))
    }

    fun putBack(entry: Entry) {
        val list = _state.value.list ?: return
        if (entry.status == Status.OPEN) return
        enqueue(Mutation.Untick(newId(), list.listId, now(), entry.id, list.trip?.id))
    }

    fun endTrip() {
        val list = _state.value.list ?: return
        val trip = list.trip ?: return
        val bought = list.bought
        enqueue(Mutation.EndTrip(newId(), list.listId, now(), trip.id))
        _state.update { it.copy(finished = bought) }
    }

    fun finishedShown() = _state.update { it.copy(finished = null) }

    fun unpair() {
        offScreen()
        store.unpair()
        serverList = null
        trips.clear()
        _state.update { it.copy(screen = Screen.Setup(), list = null, member = null, pending = 0) }
        updateTile()
    }

    private fun enqueue(m: Mutation) {
        store.outbox = store.outbox + m
        publish()
        viewModelScope.launch { sync() }
    }

    /** Look for changes, send the outbox, and look again if anything was sent. */
    private suspend fun sync(): Unit = syncMutex.withLock {
        val token = store.token ?: return@withLock
        val api = Api(store.server, token)
        try {
            refresh(api)
            if (flush(api)) refresh(api)
            _state.update { it.copy(offline = false) }
        } catch (e: HttpException) {
            if (e.status == 401) unpaired() else _state.update { it.copy(offline = true) }
        } catch (e: IOException) {
            _state.update { it.copy(offline = true) }
        } catch (e: JSONException) {
            _state.update { it.copy(offline = true) }
        }
        publish()
    }

    private suspend fun refresh(api: Api) {
        val kind = store.kind
        val since = serverList?.takeIf { it.kind == kind }?.version
        when (val r = api.list(kind, since)) {
            ListResult.Unchanged -> Unit
            is ListResult.Fresh -> {
                val list = ShopList.parse(r.json)
                if (store.kind != kind) return // switched while loading
                serverList = list
                learnTrip(list)
                store.cacheList(kind, r.json)
                updateTile()
            }
        }
    }

    /** Send the outbox in order. Returns whether anything was sent. */
    private suspend fun flush(api: Api): Boolean {
        var sent = false
        while (true) {
            val outbox = store.outbox
            val batch = Outbox.nextBatch(outbox, trips) ?: break
            val done = batch.drop.map { it.id }.toMutableSet()
            if (batch.send.isNotEmpty()) {
                val results = api.send(batch.send)
                sent = true
                var stop = false
                for ((m, r) in batch.send.zip(results)) {
                    if (r.ok) {
                        done += m.id
                        val tripId = r.tripId
                        if (m is Mutation.StartTrip && tripId != null) trips[m.listId] = tripId
                    } else if (r.status in 400..499 && r.status != 408 && r.status != 429) {
                        // the entry is gone (bought by someone else, removed): nothing to retry
                        done += m.id
                    } else {
                        stop = true
                    }
                }
                store.outbox = store.outbox.filterNot { it.id in done }
                if (stop) break
            } else {
                store.outbox = outbox.filterNot { it.id in done }
            }
        }
        return sent
    }

    private fun learnTrip(list: ShopList) {
        val id = list.trip?.id
        if (id != null) trips[list.listId] = id else trips.remove(list.listId)
    }

    private fun unpaired() {
        store.unpair()
        serverList = null
        trips.clear()
        offScreen()
        _state.update { it.copy(screen = Screen.Setup(unpaired = true), list = null, member = null) }
        updateTile()
    }

    private fun publish() {
        val outbox = store.outbox
        val list = serverList?.takeIf { it.kind == store.kind }?.let { Outbox.applyPending(it, outbox) }
        _state.update { it.copy(list = list, pending = outbox.size) }
    }

    private fun updateTile() {
        TileService.getUpdater(getApplication()).requestUpdate(ShopTileService::class.java)
    }

    private fun newId() = UUID.randomUUID().toString()

    /** Milliseconds only: what the server's Date.parse reads everywhere. */
    private fun now() = Instant.now().truncatedTo(ChronoUnit.MILLIS).toString()
}
