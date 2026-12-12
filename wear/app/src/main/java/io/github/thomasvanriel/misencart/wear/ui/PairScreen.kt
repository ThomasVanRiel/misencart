package io.github.thomasvanriel.misencart.wear.ui

import android.content.Intent
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.sp
import androidx.core.net.toUri
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.Text
import androidx.wear.remote.interactions.RemoteActivityHelper
import io.github.thomasvanriel.misencart.wear.R
import io.github.thomasvanriel.misencart.wear.Screen
import java.util.concurrent.Executors

/**
 * Shows the code to type under Connections and waits for it. "Open on phone" opens that page
 * on the paired phone with the code filled in.
 */
@Composable
fun PairScreen(screen: Screen.Pairing, onRetry: () -> Unit, onCancel: () -> Unit) {
    val context = LocalContext.current
    var opened by remember(screen.code) { mutableStateOf(false) }

    ListScreen {
        item { ListHeader { Text(stringResource(R.string.setup_pair)) } }
        when {
            screen.failed -> item { Note(stringResource(R.string.pair_failed), color = Palette.warn) }
            screen.expired -> item { Note(stringResource(R.string.pair_expired), color = Palette.warn) }
            screen.code == null -> {
                item { CircularProgressIndicator() }
                item { Note(stringResource(R.string.pair_waiting)) }
            }
            else -> {
                item { Note(stringResource(R.string.pair_instructions)) }
                item {
                    Text(
                        text = screen.code.orEmpty(),
                        fontSize = 26.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = Palette.green,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                screen.approveUrl?.let { url ->
                    item {
                        Chip(
                            modifier = Modifier.fillMaxWidth(),
                            label = {
                                Text(stringResource(if (opened) R.string.pair_opened else R.string.pair_open_phone))
                            },
                            colors = ChipDefaults.secondaryChipColors(),
                            onClick = {
                                val intent = Intent(Intent.ACTION_VIEW, url.toUri())
                                    .addCategory(Intent.CATEGORY_BROWSABLE)
                                RemoteActivityHelper(context, Executors.newSingleThreadExecutor())
                                    .startRemoteActivity(intent, null)
                                opened = true
                            },
                        )
                    }
                }
            }
        }
        if (screen.failed || screen.expired) {
            item {
                Chip(
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text(stringResource(R.string.pair_new_code)) },
                    onClick = onRetry,
                )
            }
        }
        item {
            Chip(
                modifier = Modifier.fillMaxWidth(),
                label = { Text(stringResource(R.string.pair_back)) },
                colors = ChipDefaults.secondaryChipColors(),
                onClick = onCancel,
            )
        }
    }
}
