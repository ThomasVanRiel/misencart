package io.github.thomasvanriel.misencart.wear.ui

import android.view.HapticFeedbackConstants
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.CompactChip
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.Text
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import io.github.thomasvanriel.misencart.wear.R
import io.github.thomasvanriel.misencart.wear.UiState
import io.github.thomasvanriel.misencart.wear.data.Entry
import io.github.thomasvanriel.misencart.wear.data.ListKind
import io.github.thomasvanriel.misencart.wear.data.Reason
import io.github.thomasvanriel.misencart.wear.data.ShopList
import io.github.thomasvanriel.misencart.wear.data.Status
import kotlinx.coroutines.delay

private object Routes {
    const val SHOP = "shop"
    const val ENTRY = "entry/{id}"
    const val END = "end"
    const val SETTINGS = "settings"
    fun entry(id: Int) = "entry/$id"
}

/** Shop mode: the list in walking order; swipe right to go back from the other screens. */
@Composable
fun ShopScreen(
    state: UiState,
    onStart: () -> Unit,
    onToggle: (Entry) -> Unit,
    onNotBought: (Entry, Reason?) -> Unit,
    onPutBack: (Entry) -> Unit,
    onEnd: () -> Unit,
    onFinishedShown: () -> Unit,
    onSwitchList: (ListKind) -> Unit,
    onUnpair: () -> Unit,
) {
    val nav = rememberSwipeDismissableNavController()
    SwipeDismissableNavHost(navController = nav, startDestination = Routes.SHOP) {
        composable(Routes.SHOP) {
            val finished = state.finished
            if (finished != null) {
                Finished(finished, onFinishedShown)
            } else {
                ShopListScreen(
                    state = state,
                    onStart = onStart,
                    onToggle = onToggle,
                    onLongPress = { nav.navigate(Routes.entry(it.id)) },
                    onDone = { nav.navigate(Routes.END) },
                    onSwitchList = onSwitchList,
                    onSettings = { nav.navigate(Routes.SETTINGS) },
                )
            }
        }
        composable(Routes.ENTRY) { back ->
            val id = back.arguments?.getString("id")?.toIntOrNull()
            val entry = state.list?.entries?.firstOrNull { it.id == id }
            if (entry == null) {
                LaunchedEffect(Unit) { nav.popBackStack() }
            } else {
                EntryActions(
                    entry = entry,
                    shopping = state.list?.trip != null,
                    onTick = { onToggle(entry); nav.popBackStack() },
                    onNotBought = { reason -> onNotBought(entry, reason); nav.popBackStack() },
                    onPutBack = { onPutBack(entry); nav.popBackStack() },
                )
            }
        }
        composable(Routes.END) {
            EndTrip(
                onEnd = { onEnd(); nav.popBackStack() },
                onCancel = { nav.popBackStack() },
            )
        }
        composable(Routes.SETTINGS) {
            Settings(state = state, onUnpair = onUnpair)
        }
    }
}

@Composable
private fun listName(kind: ListKind) =
    stringResource(if (kind == ListKind.WEEKLY) R.string.list_weekly else R.string.list_bulk)

@Composable
private fun ShopListScreen(
    state: UiState,
    onStart: () -> Unit,
    onToggle: (Entry) -> Unit,
    onLongPress: (Entry) -> Unit,
    onDone: () -> Unit,
    onSwitchList: (ListKind) -> Unit,
    onSettings: () -> Unit,
) {
    val list = state.list
    val view = LocalView.current
    ListScreen {
        item {
            ListHeader {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(listName(state.kind), fontWeight = FontWeight.Bold)
                    list?.shop?.let { Text(it, fontSize = 12.sp, color = Palette.muted) }
                }
            }
        }
        if (state.offline) item { Note(stringResource(R.string.offline), color = Palette.warn, size = 12) }

        when {
            list == null -> {
                item { CircularProgressIndicator() }
                item { Note(stringResource(R.string.loading)) }
            }
            list.trip == null -> {
                item { Note(stringResource(R.string.no_trip)) }
                if (list.mealsToCheck > 0) {
                    item {
                        Note(pluralStringResource(R.plurals.meals_to_check, list.mealsToCheck, list.mealsToCheck))
                    }
                }
                item {
                    Chip(
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text(stringResource(R.string.start)) },
                        secondaryLabel = {
                            Text(pluralStringResource(R.plurals.open_on_list, list.left, list.left))
                        },
                        onClick = onStart,
                    )
                }
            }
            list.entries.isEmpty() -> item { Note(stringResource(R.string.empty)) }
            else -> {
                item { Progress(list) }
                val unplaced = list.entries.filter { it.unplaced }
                val placed = list.entries.filterNot { it.unplaced }
                if (unplaced.isNotEmpty()) {
                    item { GroupTitle(stringResource(R.string.group_new)) }
                    unplaced.forEach { entry ->
                        item(key = entry.id) {
                            EntryRow(entry, onToggle = { tap(view, entry); onToggle(entry) }, onLongPress)
                        }
                    }
                    if (placed.isNotEmpty()) item { GroupTitle(stringResource(R.string.group_all)) }
                }
                placed.forEach { entry ->
                    if (entry.gapBefore) item { Spacer(Modifier.height(6.dp)) }
                    item(key = entry.id) {
                        EntryRow(entry, onToggle = { tap(view, entry); onToggle(entry) }, onLongPress)
                    }
                }
                item { Note(stringResource(R.string.hint), size = 11) }
                item {
                    Chip(
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text(stringResource(R.string.done)) },
                        onClick = onDone,
                    )
                }
            }
        }

        // the other list, with what's on it
        if (list != null) {
            val other = if (state.kind == ListKind.WEEKLY) ListKind.BULK else ListKind.WEEKLY
            item {
                CompactChip(
                    label = {
                        Text(stringResource(R.string.list_with_count, listName(other), list.open[other] ?: 0))
                    },
                    colors = ChipDefaults.secondaryChipColors(),
                    onClick = { onSwitchList(other) },
                )
            }
        }
        item {
            CompactChip(
                label = { Text(stringResource(R.string.settings)) },
                colors = ChipDefaults.childChipColors(),
                onClick = onSettings,
            )
        }
    }
}

private fun tap(view: android.view.View, entry: Entry) {
    view.performHapticFeedback(
        if (entry.status == Status.BOUGHT) HapticFeedbackConstants.CLOCK_TICK else HapticFeedbackConstants.CONFIRM
    )
}

@Composable
private fun Progress(list: ShopList) {
    val notBought = list.entries.count { it.status == Status.NOT_BOUGHT }
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.remaining, list.left, list.total), fontSize = 14.sp)
        val cart = pluralStringResource(R.plurals.in_cart, list.bought, list.bought)
        Text(
            text = if (notBought > 0) {
                cart + " · " + pluralStringResource(R.plurals.not_bought_count, notBought, notBought)
            } else cart,
            fontSize = 11.sp,
            color = Palette.muted,
        )
    }
}

@Composable
private fun GroupTitle(text: String) {
    Text(
        text = text,
        fontSize = 11.sp,
        color = Palette.muted,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
    )
}

/** One product: tap to tick, long press for "not bought". At least 52 dp high. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun EntryRow(entry: Entry, onToggle: () -> Unit, onLongPress: (Entry) -> Unit) {
    val bought = entry.status == Status.BOUGHT
    val skipped = entry.status == Status.NOT_BOUGHT
    val description = listOfNotNull(entry.name, entry.amount).joinToString(" ")
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clip(RoundedCornerShape(26.dp))
            .background(if (bought || skipped) Palette.ground else Palette.surface)
            .border(1.dp, if (bought || skipped) Palette.surface else Palette.ground, RoundedCornerShape(26.dp))
            .combinedClickable(
                role = Role.Checkbox,
                onClick = onToggle,
                onLongClick = { onLongPress(entry) },
            )
            .semantics { contentDescription = description }
            .padding(horizontal = 14.dp, vertical = 8.dp),
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(22.dp)
                .clip(CircleShape)
                .background(if (bought) Palette.greenButton else Palette.ground)
                .border(2.dp, if (bought) Palette.greenButton else Palette.muted, CircleShape),
        ) {
            if (bought) Text("✓", fontSize = 13.sp, color = Palette.ink, fontWeight = FontWeight.Bold)
            if (skipped) Text("–", fontSize = 13.sp, color = Palette.muted, fontWeight = FontWeight.Bold)
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = entry.name,
                fontSize = 15.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                color = if (bought || skipped) Palette.muted else Palette.ink,
                textDecoration = if (bought) TextDecoration.LineThrough else null,
            )
            val sub = listOfNotNull(
                entry.amount,
                if (skipped) reasonText(entry.reason) else null,
                if (entry.addedDuringTrip && !bought) stringResource(R.string.new_badge) else null,
            ).joinToString(" · ")
            if (sub.isNotEmpty()) {
                Text(sub, fontSize = 12.sp, color = if (skipped) Palette.warn else Palette.muted, maxLines = 1)
            }
        }
    }
}

@Composable
private fun reasonText(reason: Reason?): String = when (reason) {
    Reason.SOLD_OUT -> stringResource(R.string.reason_sold_out)
    Reason.TOO_PRICEY -> stringResource(R.string.reason_too_pricey)
    Reason.NOT_NEEDED -> stringResource(R.string.reason_not_needed)
    null -> stringResource(R.string.not_bought)
}

@Composable
private fun EntryActions(
    entry: Entry,
    shopping: Boolean,
    onTick: () -> Unit,
    onNotBought: (Reason?) -> Unit,
    onPutBack: () -> Unit,
) {
    ListScreen {
        item {
            ListHeader {
                Text(
                    listOfNotNull(entry.name, entry.amount).joinToString(" "),
                    textAlign = TextAlign.Center,
                    maxLines = 3,
                )
            }
        }
        if (entry.status != Status.OPEN) {
            item { ActionChip(stringResource(R.string.put_back), onPutBack, primary = true) }
        }
        if (shopping && entry.status != Status.BOUGHT) {
            item { ActionChip(stringResource(R.string.tick), onTick, primary = entry.status == Status.OPEN) }
        }
        if (shopping) {
            item { Note("${stringResource(R.string.not_bought)} · ${stringResource(R.string.not_bought_why)}", size = 12) }
            item { ActionChip(stringResource(R.string.reason_sold_out), { onNotBought(Reason.SOLD_OUT) }) }
            item { ActionChip(stringResource(R.string.reason_too_pricey), { onNotBought(Reason.TOO_PRICEY) }) }
            item { ActionChip(stringResource(R.string.reason_not_needed), { onNotBought(Reason.NOT_NEEDED) }) }
            item { ActionChip(stringResource(R.string.not_bought_no_reason), { onNotBought(null) }) }
        }
    }
}

@Composable
private fun ActionChip(label: String, onClick: () -> Unit, primary: Boolean = false) {
    Chip(
        modifier = Modifier.fillMaxWidth(),
        label = { Text(label) },
        colors = if (primary) ChipDefaults.primaryChipColors() else ChipDefaults.secondaryChipColors(),
        onClick = onClick,
    )
}

@Composable
private fun EndTrip(onEnd: () -> Unit, onCancel: () -> Unit) {
    ListScreen {
        item { ListHeader { Text(stringResource(R.string.done)) } }
        item { Note(stringResource(R.string.done_hint)) }
        item { ActionChip(stringResource(R.string.done), onEnd, primary = true) }
        item { ActionChip(stringResource(R.string.cancel), onCancel) }
    }
}

@Composable
private fun Settings(state: UiState, onUnpair: () -> Unit) {
    ListScreen {
        item { ListHeader { Text(stringResource(R.string.settings)) } }
        state.member?.let { member ->
            item {
                Note(
                    stringResource(R.string.paired_as, member, state.server.removePrefix("https://")),
                    color = Palette.ink,
                )
            }
        }
        item { ActionChip(stringResource(R.string.unpair), onUnpair) }
        item { Note(stringResource(R.string.unpair_hint), size = 11) }
    }
}

/** "Klaar! 12 producten gekocht", for two seconds. */
@Composable
private fun Finished(count: Int, onShown: () -> Unit) {
    val view = LocalView.current
    LaunchedEffect(count) {
        view.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
        delay(2_000)
        onShown()
    }
    Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize().padding(24.dp)) {
        Text(
            text = pluralStringResource(R.plurals.finished, count, count),
            fontSize = 18.sp,
            color = Palette.green,
            textAlign = TextAlign.Center,
        )
    }
}
