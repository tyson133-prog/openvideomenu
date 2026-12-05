package com.ovmplayer.tv.assets

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import java.io.IOException
import java.util.concurrent.Executors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import com.ovmplayer.tv.net.Http
import com.ovmplayer.tv.net.json

@Serializable
data class CatalogIndex(val api: String, val format: String, val manifests: List<CatalogEntry>)

@Serializable
data class CatalogEntry(
    val id: String,
    val root: Int,
    val path: String,
    val url: String,
    val valid: Boolean,
    val errors: List<String> = emptyList(),
    val title: CatalogTitle? = null,
    val source: CatalogSource? = null,
    val hasMenus: Boolean = false,
    val media: List<CatalogMedia> = emptyList(),
    /** The media server's items that play its media, when the menu server knows them (server API `items`). */
    val items: List<CatalogItem> = emptyList(),
)

/** One of [CatalogEntry.items]: the item ([id], on the media server [server]) that plays media [media]. */
@Serializable
data class CatalogItem(val media: String, val server: String, val id: String, val type: String, val show: String? = null)

@Serializable
data class CatalogTitle(
    val name: String,
    val year: Int? = null,
    val season: Int? = null,
    val volume: Int? = null,
    val side: String? = null,
)

@Serializable
data class CatalogSource(val kind: String? = null)

/**
 * Which season, disc and side a menu is, e.g. "Season 5 · Disc 2 · Side A" ("" when it doesn't say).
 * Discs are "Disc" for menus from a DVD or Blu-ray, "Volume" otherwise.
 */
val CatalogEntry.place: String
    get() {
        val season = title?.season?.let { if (it == 0) "Specials" else "Season $it" }
        val volume = title?.volume?.let { if (source?.kind == "dvd" || source?.kind == "bluray") "Disc $it" else "Volume $it" }
        val side = title?.side?.trim()?.takeIf { it.isNotEmpty() }?.let { "Side $it" }
        return listOfNotNull(season, volume, side).joinToString(" · ")
    }

/** A menu's name with its season, disc and side, for headings: "All in the Family — Season 5 · Disc 2 · Side A". */
fun CatalogEntry.menuName(fallback: String = "Menu"): String = headingWith(title?.name ?: fallback)

/** Combine a display title (e.g. a media server's movie title) with this menu's place, when present. */
fun CatalogEntry.headingWith(displayTitle: String): String =
    if (place.isEmpty()) displayTitle else "$displayTitle — $place"

/** Subtitle for a movie tile: year and menu place (e.g. "1995 · Side A"), omitting whichever is absent. */
fun movieSubtitle(year: Int?, menu: CatalogEntry?): String =
    listOfNotNull(year?.toString(), menu?.place?.ifEmpty { null }).joinToString(" · ")

/** Menus by name, then season, then disc, then side (spec §3.1), then where they sit. */
val MenuOrder: Comparator<CatalogEntry> = compareBy<CatalogEntry> { (it.title?.name ?: it.path).lowercase() }
    .thenBy(nullsFirst()) { it.title?.season }
    .thenBy(nullsFirst()) { it.title?.volume }
    .thenBy(nullsFirst()) { it.title?.side?.trim()?.lowercase()?.ifEmpty { null } }
    .thenBy { it.path.lowercase() }

@Serializable
data class CatalogMedia(
    val id: String,
    val kind: String? = null,
    val label: String? = null,
    /** Absent for media made of segments (Level 2): see [segments]. */
    val ref: JsonElement? = null,
    val path: String? = null,
    /** Level 2: the media ids a media made of segments plays, in order. */
    val segments: List<String> = emptyList(),
    /** Level 2: the media's other angles as files (angle 2, 3, …), matched like the media itself. */
    val angles: List<CatalogAngle> = emptyList(),
)

@Serializable
data class CatalogAngle(val ref: JsonElement, val path: String? = null)

/**
 * Talks to the Open Video Menu asset server. [auth] (the viewer's Plex or Jellyfin sign-in, see
 * [com.ovmplayer.tv.media.MediaSource.assetServerAuth]) proves this viewer may use the server.
 */
class AssetServerClient(
    val baseUrl: String,
    private val auth: Map<String, String>,
    private val kind: String,
    private val http: OkHttpClient = Http.client,
) {

    suspend fun index(refresh: Boolean = false): CatalogIndex = withContext(Dispatchers.IO) {
        get("/v1/index" + if (refresh) "?refresh" else "").use { res ->
            if (res.code == 401) throw IOException("The asset server didn't accept this $kind sign-in.")
            if (!res.isSuccessful) throw IOException("Asset server answered HTTP ${res.code}")
            json.decodeFromString<CatalogIndex>(res.body.string())
        }
    }

    /** Raw GET used by the menu web view's proxy (keeps the token out of the page). */
    fun get(path: String, range: String? = null): Response {
        val req = Request.Builder().url(baseUrl.trimEnd('/') + path).apply { auth.forEach { (k, v) -> header(k, v) } }
        if (range != null) req.header("Range", range)
        return http.newCall(req.build()).execute()
    }
}

data class DiscoveredServer(val name: String, val url: String)

/** Find asset servers announced as _openvideomenu._tcp on the home network. */
fun discoverAssetServers(context: Context): Flow<List<DiscoveredServer>> = callbackFlow {
    val nsd = context.getSystemService(Context.NSD_SERVICE) as NsdManager
    val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    val lock = wifi.createMulticastLock("ovmplayer-discovery").apply { setReferenceCounted(false); acquire() }
    val found = linkedMapOf<String, DiscoveredServer>()
    val executor = Executors.newSingleThreadExecutor()

    // A server may advertise several addresses (machines with VMware/WSL/Docker/VPN adapters);
    // use the first one whose health check answers from here. Runs on the discovery executor.
    fun publish(info: NsdServiceInfo) {
        val hosts = (if (Build.VERSION.SDK_INT >= 34) info.hostAddresses else listOfNotNull(@Suppress("DEPRECATION") info.host))
            .mapNotNull { it.hostAddress }
            .sortedBy { it.contains(':') } // IPv4 first
        val url = hosts.map { h -> if (h.contains(':')) "http://[${h.substringBefore('%')}]:${info.port}" else "http://$h:${info.port}" }
            .firstOrNull { url -> runCatching { Http.probe.newCall(Request.Builder().url("$url/v1/health").build()).execute().use { it.isSuccessful } }.getOrDefault(false) }
            ?: return
        synchronized(found) {
            found[info.serviceName] = DiscoveredServer(info.serviceName, url)
            trySend(found.values.toList())
        }
    }

    val listener = object : NsdManager.DiscoveryListener {
        override fun onServiceFound(info: NsdServiceInfo) {
            if (Build.VERSION.SDK_INT >= 34) {
                nsd.registerServiceInfoCallback(info, executor, object : NsdManager.ServiceInfoCallback {
                    override fun onServiceUpdated(updated: NsdServiceInfo) = executor.execute { publish(updated) }
                    override fun onServiceInfoCallbackRegistrationFailed(errorCode: Int) {}
                    override fun onServiceLost() {}
                    override fun onServiceInfoCallbackUnregistered() {}
                })
            } else {
                @Suppress("DEPRECATION")
                nsd.resolveService(info, object : NsdManager.ResolveListener {
                    override fun onServiceResolved(resolved: NsdServiceInfo) = executor.execute { publish(resolved) }
                    override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {}
                })
            }
        }
        override fun onServiceLost(info: NsdServiceInfo) {
            synchronized(found) {
                found.remove(info.serviceName)
                trySend(found.values.toList())
            }
        }
        override fun onDiscoveryStarted(serviceType: String) {}
        override fun onDiscoveryStopped(serviceType: String) {}
        override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {}
        override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {}
    }
    nsd.discoverServices("_openvideomenu._tcp", NsdManager.PROTOCOL_DNS_SD, listener)
    trySend(emptyList())
    awaitClose {
        runCatching { nsd.stopServiceDiscovery(listener) }
        lock.release()
        executor.shutdown()
    }
}
