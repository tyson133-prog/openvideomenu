package com.ovmplayer.tv.assets

import org.junit.Assert.assertEquals
import org.junit.Test

class CatalogPlaceTest {
    private fun entry(
        id: String,
        name: String,
        season: Int? = null,
        volume: Int? = null,
        side: String? = null,
        kind: String? = "dvd",
    ) = CatalogEntry(
        id = id,
        root = 0,
        path = "$name/$id.ovmz",
        url = "/v1/files/0/$id.ovmz/manifest.json",
        valid = true,
        title = CatalogTitle(name = name, season = season, volume = volume, side = side),
        source = kind?.let { CatalogSource(it) },
        hasMenus = true,
    )

    @Test
    fun `place formats season, disc and side`() {
        assertEquals("Season 1 · Disc 1 · Side A", entry("a", "The West Wing", 1, 1, "A").place)
        assertEquals("Specials · Disc 1 · Side B", entry("b", "Show", 0, 1, "B").place)
        assertEquals("Side A", entry("c", "Heat", side = "A").place)
        assertEquals("Volume 2 · Side 1", entry("d", "Film", volume = 2, side = "1", kind = "authored").place)
        assertEquals("", entry("e", "Heat").place)
    }

    @Test
    fun `menuName appends place when present`() {
        assertEquals("The West Wing — Season 1 · Disc 1 · Side A", entry("a", "The West Wing", 1, 1, "A").menuName())
        assertEquals("Heat — Side B", entry("b", "Heat", side = "B").menuName())
        assertEquals("Heat", entry("c", "Heat").menuName())
    }

    @Test
    fun `MenuOrder sorts by name, season, volume, then side`() {
        val items = listOf(
            entry("s1d1b", "The West Wing", 1, 1, "B"),
            entry("s1d2a", "The West Wing", 1, 2, "A"),
            entry("s1d1a", "The West Wing", 1, 1, "A"),
            entry("s1d1", "The West Wing", 1, 1, null),
            entry("heatb", "Heat", side = "B"),
            entry("heata", "Heat", side = "A"),
        )
        assertEquals(
            listOf("heata", "heatb", "s1d1", "s1d1a", "s1d1b", "s1d2a"),
            items.sortedWith(MenuOrder).map { it.id },
        )
    }
}
