package io.github.thomasvanriel.misencart.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.thomasvanriel.misencart.wear.ui.MisEnCartTheme
import io.github.thomasvanriel.misencart.wear.ui.PairScreen
import io.github.thomasvanriel.misencart.wear.ui.SetupScreen
import io.github.thomasvanriel.misencart.wear.ui.ShopScreen

class MainActivity : ComponentActivity() {
    private val model: ShopViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { App(model) }
    }
}

@Composable
private fun App(model: ShopViewModel) {
    val state by model.state.collectAsStateWithLifecycle()

    // sync only while the app is on screen
    LifecycleStartEffect(model) {
        model.onScreen()
        onStopOrDispose { model.offScreen() }
    }

    MisEnCartTheme {
        when (val screen = state.screen) {
            is Screen.Setup -> SetupScreen(
                server = state.server,
                unpaired = screen.unpaired,
                onServer = model::setServer,
                onPair = model::startPairing,
            )
            is Screen.Pairing -> PairScreen(
                screen = screen,
                onRetry = model::startPairing,
                onCancel = model::cancelPairing,
            )
            Screen.Shop -> ShopScreen(
                state = state,
                onStart = model::startTrip,
                onToggle = model::toggle,
                onNotBought = model::notBought,
                onPutBack = model::putBack,
                onEnd = model::endTrip,
                onFinishedShown = model::finishedShown,
                onSwitchList = model::switchList,
                onUnpair = model::unpair,
            )
        }
    }
}
