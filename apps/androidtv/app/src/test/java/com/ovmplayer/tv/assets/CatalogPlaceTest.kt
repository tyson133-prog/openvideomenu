package com.ovmplayer.tv.assets

import com.ovmplayer.tv.menu.MenuIndex
import com.ovmplayer.tv.net.json
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CatalogPlaceTest {
    private fun entry(
        id: String,
        name: String,
        season: Int? = null,
        volume: Int? = null,
        side: String? = null,
        kind: String? = "dvd",
        mediaPaths: List<Pair<String, String>> = emptyList(),
    ) = CatalogEntry(
        id = id,
        root = 0,
        path = "$name/$id.ovmz",
        url = "/v1/files/0/$id.ovmz/manifest.json",
        valid = true,
        title = CatalogTitle(name = name, season = season, volume = volume, side = side),
        source = kind?.let { CatalogSource(it) },
        hasMenus = true,
        media = mediaPaths.map { (mid, p) -> CatalogMedia(mid, ref = JsonPrimitive(p), path = p) },
    )

    @Test
    fun `deserializes server index entries with and without side`() {
        val body = """
            {
              "api": "1",
              "format": "1.0",
              "manifests": [
                {
                  "id": "ww-a",
                  "root": 0,
                  "path": "The West Wing/Season 01/The West Wing (1999) - Season 01 - Disc 1 - Side A.ovmz",
                  "url": "/v1/files/0/ww-a/manifest.json",
                  "valid": true,
                  "title": { "name": "The West Wing", "year": 1999, "season": 1, "volume": 1, "side": "A" },
                  "source": { "kind": "dvd" },
                  "hasMenus": true,
                  "media": []
                },
                {
                  "id": "heat-plain",
                  "root": 0,
                  "path": "Heat (1995)/Heat (1995).ovmz",
                  "url": "/v1/files/0/heat/manifest.json",
                  "valid": true,
                  "title": { "name": "Heat", "year": 1995 },
                  "source": { "kind": "dvd" },
                  "hasMenus": true,
                  "media": []
                }
              ]
            }
        """.trimIndent()

        val index = json.decodeFromString<CatalogIndex>(body)
        assertEquals(2, index.manifests.size)
        assertEquals("A", index.manifests[0].title?.side)
        assertEquals("Season 1 · Disc 1 · Side A", index.manifests[0].place)
        assertNull(index.manifests[1].title?.side)
        assertEquals("", index.manifests[1].place)
    }

    @Test
    fun `place formats season, disc and side across source kinds`() {
        assertEquals("Season 1 · Disc 1 · Side A", entry("a", "The West Wing", 1, 1, "A").place)
        assertEquals("Specials · Disc 1 · Side B", entry("b", "Show", 0, 1, "B", kind = "bluray").place)
        assertEquals("Side A", entry("c", "Heat", side = "A").place)
        assertEquals("Disc 2 · Side B", entry("d", "Heat", volume = 2, side = "B").place)
        assertEquals("Volume 2 · Side 1", entry("e", "Film", volume = 2, side = "1", kind = "authored").place)
        assertEquals("Side A", entry("f", "Heat", side = " A ").place)
        assertEquals("", entry("g", "Heat", side = "   ").place)
        assertEquals("", entry("h", "Heat").place)
    }

    @Test
    fun `menuName and headingWith format TV and movie headings`() {
        assertEquals("The West Wing — Season 1 · Disc 1 · Side A", entry("a", "The West Wing", 1, 1, "A").menuName())
        assertEquals("Heat — Side B", entry("b", "Heat", side = "B").menuName())
        assertEquals("Heat", entry("c", "Heat").menuName())
        assertEquals("Heat (Director's Cut) — Side A", entry("d", "Heat", side = "A").headingWith("Heat (Director's Cut)"))
        assertEquals("Heat (Director's Cut)", entry("e", "Heat").headingWith("Heat (Director's Cut)"))
    }

    @Test
    fun `movieSubtitle includes year and menu place when present`() {
        assertEquals("1995 · Side A", movieSubtitle(1995, entry("a", "Heat", side = "A")))
        assertEquals("1995 · Disc 2 · Side B", movieSubtitle(1995, entry("b", "Heat", volume = 2, side = "B")))
        assertEquals("Side A", movieSubtitle(null, entry("c", "Heat", side = "A")))
        assertEquals("1995", movieSubtitle(1995, entry("d", "Heat")))
        assertEquals("1995", movieSubtitle(1995, null))
        assertEquals("", movieSubtitle(null, null))
    }

    @Test
    fun `MenuOrder sorts by name, season, volume, then side case-insensitively with nulls first`() {
        val items = listOf(
            entry("s1d1b", "The West Wing", 1, 1, "B"),
            entry("s1d2a", "The West Wing", 1, 2, "A"),
            entry("s1d1a", "The West Wing", 1, 1, "a"),
            entry("s1d1", "The West Wing", 1, 1, null),
            entry("s0d1a", "The West Wing", 0, 1, "A"),
            entry("heat2", "Heat", side = "2"),
            entry("heat1", "Heat", side = "1"),
            entry("heatb", "Heat", side = "B"),
            entry("heata", "Heat", side = "A"),
            entry("heat0", "Heat", side = null),
        )
        assertEquals(
            listOf("heat0", "heat1", "heat2", "heata", "heatb", "s0d1a", "s1d1", "s1d1a", "s1d1b", "s1d2a"),
            items.sortedWith(MenuOrder).map { it.id },
        )
    }

    @Test
    fun `MenuIndex matches both sides of a double-sided movie`() {
        val sideA = entry("heat-a", "Heat", side = "A", mediaPaths = listOf("feature" to "Heat (1995)/Heat (1995).mkv"))
        val sideB = entry("heat-b", "Heat", side = "B", mediaPaths = listOf("feature" to "Heat (1995)/Heat (1995).mkv"))
        val index = MenuIndex(listOf(sideB, sideA))
        val matched = index.manifestsFor("/media/Movies/Heat (1995)/Heat (1995).mkv").sortedWith(MenuOrder)
        assertEquals(listOf("heat-a", "heat-b"), matched.map { it.id })
    }
}
