package io.github.thomasvanriel.misencart.wear.ui

import android.app.RemoteInput
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.Text
import androidx.wear.input.RemoteInputIntentHelper
import io.github.thomasvanriel.misencart.wear.R

private const val SERVER_KEY = "server"

/** First run: the server's address (from the build, or typed), then pair. */
@Composable
fun SetupScreen(
    server: String,
    unpaired: Boolean,
    onServer: (String) -> Unit,
    onPair: () -> Unit,
) {
    val label = stringResource(R.string.setup_server)
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val data = result.data ?: return@rememberLauncherForActivityResult
        RemoteInput.getResultsFromIntent(data)?.getCharSequence(SERVER_KEY)?.toString()
            ?.takeIf { it.isNotBlank() }
            ?.let(onServer)
    }

    ListScreen {
        item { ListHeader { Text(stringResource(R.string.app_name)) } }
        if (unpaired) item { Note(stringResource(R.string.setup_unpaired), color = Palette.warn) }
        item { Note(stringResource(R.string.setup_intro)) }
        item {
            Chip(
                modifier = Modifier.fillMaxWidth(),
                label = { Text(label) },
                secondaryLabel = {
                    Text(
                        text = server.removePrefix("https://").ifBlank { stringResource(R.string.setup_server_empty) },
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
                colors = ChipDefaults.secondaryChipColors(),
                onClick = { launcher.launch(serverInput(label)) },
            )
        }
        item {
            Chip(
                modifier = Modifier.fillMaxWidth(),
                label = { Text(stringResource(R.string.setup_pair)) },
                enabled = server.isNotBlank(),
                onClick = onPair,
            )
        }
    }
}

/** The system's keyboard / voice input for one line of text. */
private fun serverInput(label: String): Intent {
    val input = RemoteInput.Builder(SERVER_KEY)
        .setLabel(label)
        .build()
    return RemoteInputIntentHelper.createActionRemoteInputIntent().also {
        RemoteInputIntentHelper.putRemoteInputsExtra(it, listOf(input))
        RemoteInputIntentHelper.putTitleExtra(it, label)
    }
}
