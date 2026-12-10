package io.github.thomasvanriel.misencart.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.wear.compose.material.Colors
import androidx.wear.compose.material.MaterialTheme

/** The app's dark "Charcoal" theme with its green accent (docs/SCREENS.md). */
object Palette {
    val ground = Color(0xFF000000)
    val surface = Color(0xFF211F1D)
    val ink = Color(0xFFECE9E6)
    val muted = Color(0xFFA5A09B)
    val green = Color(0xFF7CCF9C)
    val greenButton = Color(0xFF2F7D4F)
    val warn = Color(0xFFE8A87C)
}

private val colors = Colors(
    primary = Palette.green,
    primaryVariant = Palette.greenButton,
    secondary = Palette.green,
    secondaryVariant = Palette.greenButton,
    background = Palette.ground,
    surface = Palette.surface,
    error = Palette.warn,
    onPrimary = Color(0xFF0B2414),
    onSecondary = Color(0xFF0B2414),
    onBackground = Palette.ink,
    onSurface = Palette.ink,
    onSurfaceVariant = Palette.muted,
    onError = Color.Black,
)

@Composable
fun MisEnCartTheme(content: @Composable () -> Unit) {
    MaterialTheme(colors = colors, content = content)
}
