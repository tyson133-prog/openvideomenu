' Season, volume/disc and side formatting and sorting (spec §3.1) for Roku menus.
' Shared between MainScene (library UI) and conformance.brs (automated on-device checks).

function msJoinDots(parts as object) as string
    out = ""
    for each p in parts
        if p <> invalid and p <> ""
            if out <> "" then out = out + " · "
            out = out + p
        end if
    end for
    return out
end function

' Which season, disc and side a menu is, e.g. "Season 5 · Disc 2 · Side A" ("" when it doesn't say).
' Discs are "Disc" for menus from a DVD or Blu-ray, "Volume" otherwise.
function msPlaceOf(entry as object) as string
    if entry = invalid then return ""
    t = entry["title"]
    if t = invalid then return ""
    parts = []
    if t["season"] <> invalid
        if t["season"] = 0 then parts.push("Specials") else parts.push("Season " + t["season"].ToStr())
    end if
    if t["volume"] <> invalid
        word = "Volume "
        src = entry["source"]
        if src <> invalid
            kind = src["kind"]
            if kind = "dvd" or kind = "bluray" then word = "Disc "
        end if
        parts.push(word + t["volume"].ToStr())
    end if
    if t["side"] <> invalid and t["side"] <> ""
        trimmed = t["side"].Trim()
        if trimmed <> "" then parts.push("Side " + trimmed)
    end if
    return msJoinDots(parts)
end function

' A menu's name with its season, disc and side, for headings: "All in the Family — Season 5 · Disc 2 · Side A".
function msMenuName(entry as object) as string
    name = "Menu"
    if entry <> invalid and entry["title"] <> invalid and entry["title"]["name"] <> invalid and entry["title"]["name"] <> ""
        name = entry["title"]["name"]
    end if
    place = msPlaceOf(entry)
    if place = "" then return name
    return name + " — " + place
end function

function msSortNumber(n as dynamic) as string
    if n = invalid then return ""
    return Right("0000" + n.ToStr(), 5)
end function

' Menus by name, then season, then disc, then side (spec §3.1); otherwise in the server's order.
sub msSortCatalog(catalog as object)
    for i = 0 to catalog.Count() - 1
        e = catalog[i]
        t = e["title"]
        if t = invalid then t = {}
        name = ""
        if t["name"] <> invalid then name = LCase(t["name"])
        side = ""
        if t["side"] <> invalid then side = LCase(t["side"].Trim())
        e["sortKey"] = name + Chr(1) + msSortNumber(t["season"]) + Chr(1) + msSortNumber(t["volume"]) + Chr(1) + side + Chr(1) + Right("00000" + i.ToStr(), 6)
    end for
    catalog.SortBy("sortKey")
end sub
