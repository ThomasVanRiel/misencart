package io.github.thomasvanriel.misencart.wear.tile

import androidx.concurrent.futures.SuspendToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DeviceParametersBuilders.DeviceParameters
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.ChipColors
import androidx.wear.protolayout.material.CompactChip
import androidx.wear.protolayout.material.Text
import androidx.wear.protolayout.material.Typography
import androidx.wear.protolayout.material.layouts.PrimaryLayout
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import io.github.thomasvanriel.misencart.wear.MainActivity
import io.github.thomasvanriel.misencart.wear.R
import io.github.thomasvanriel.misencart.wear.data.ListKind
import io.github.thomasvanriel.misencart.wear.data.ShopList
import io.github.thomasvanriel.misencart.wear.data.Store

private const val RESOURCES_VERSION = "1"
private const val INK = 0xFFECE9E6.toInt()
private const val MUTED = 0xFFA5A09B.toInt()
private const val GREEN = 0xFF7CCF9C.toInt()
private const val ON_GREEN = 0xFF0B2414.toInt()

/**
 * A tile: what's left on the list (from the last list the app loaded, no network here) and a
 * button that opens shop mode. The app asks for a refresh whenever the list changes.
 */
class ShopTileService : TileService() {
    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        SuspendToFutureAdapter.launchFuture {
            TileBuilders.Tile.Builder()
                .setResourcesVersion(RESOURCES_VERSION)
                .setFreshnessIntervalMillis(30 * 60_000L)
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(layout(requestParams.deviceConfiguration)))
                .build()
        }

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> =
        SuspendToFutureAdapter.launchFuture {
            ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build()
        }

    private fun layout(device: DeviceParameters): LayoutElementBuilders.LayoutElement {
        val store = Store(this)
        val kind = store.kind
        val list = store.cachedList(kind)?.let { runCatching { ShopList.parse(it) }.getOrNull() }
        val label = getString(if (kind == ListKind.WEEKLY) R.string.list_weekly else R.string.list_bulk)
        val main = when {
            store.token == null -> getString(R.string.tile_not_paired)
            list == null -> getString(R.string.app_name)
            list.trip != null -> getString(R.string.remaining, list.left, list.total)
            else -> resources.getQuantityString(R.plurals.open_on_list, list.left, list.left)
        }
        val open = ModifiersBuilders.Clickable.Builder()
            .setId("open")
            .setOnClick(
                ActionBuilders.LaunchAction.Builder()
                    .setAndroidActivity(
                        ActionBuilders.AndroidActivity.Builder()
                            .setPackageName(packageName)
                            .setClassName(MainActivity::class.java.name)
                            .build()
                    )
                    .build()
            )
            .build()
        return PrimaryLayout.Builder(device)
            .setResponsiveContentInsetEnabled(true)
            .setPrimaryLabelTextContent(
                Text.Builder(this, if (list?.trip != null) getString(R.string.tile_shopping) else label)
                    .setTypography(Typography.TYPOGRAPHY_CAPTION1)
                    .setColor(argb(MUTED))
                    .build()
            )
            .setContent(
                Text.Builder(this, main)
                    .setTypography(Typography.TYPOGRAPHY_TITLE2)
                    .setColor(argb(INK))
                    .setMaxLines(2)
                    .build()
            )
            .setPrimaryChipContent(
                CompactChip.Builder(this, getString(R.string.tile_open), open, device)
                    .setChipColors(ChipColors(GREEN, ON_GREEN))
                    .build()
            )
            .build()
    }
}
