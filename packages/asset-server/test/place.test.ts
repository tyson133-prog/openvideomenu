import { describe, expect, it } from "vitest";
import { placeFromPath, titleWithPlace } from "../src/place.js";

describe("season, volume and side from a menu's path", () => {
  it.each([
    ["TV/All in the Family/Season 05/All in the Family (1971) - Season 05 - Disc 2.ovmz", { season: 5, volume: 2 }],
    ["TV/The West Wing/Season 01/The West Wing (1999) - Season 01 - Disc 1 - Side A.ovmz", { season: 1, volume: 1, side: "A" }],
    ["TV/The West Wing/Season 01/The West Wing (1999) - Season 01 - Disc 1 - Side B.ovmz", { season: 1, volume: 1, side: "B" }],
    ["Show/Season 01/Disc 1/Side 2/Side 2.ovmz", { season: 1, volume: 1, side: "2" }],
    ["Show/Season 05/Disc 2/Disc 2.ovmz", { season: 5, volume: 2 }],
    ["Show/Season 1/Show.openvideomenu.json", { season: 1 }],
    ["Show/Specials/Show - Disk 1.ovmz", { season: 0, volume: 1 }],
    ["Show/Show S03D4.ovmz", { season: 3, volume: 4 }],
    ["Show/Season_02/show.s02.d1.ovmz", { season: 2, volume: 1 }],
    ["Movies/Heat (1995)/Heat (1995) - Side A.ovmz", { side: "A" }],
    ["Movies/Heat (1995)/Heat (1995) - Disc 2 - side b.ovmz", { volume: 2, side: "B" }],
    ["Movies/Heat (1995)/Disc 2/Heat (1995).ovmz", { volume: 2 }],
    ["Movies/West Side Story (1961)/West Side Story (1961).ovmz", {}],
    ["Movies/The Blind Side (2009)/The Blind Side (2009).ovmz", {}],
    ["Movies/Side Effects (2013)/Side Effects (2013).ovmz", {}],
    ["Movies/Sideways (2004)/Sideways (2004).ovmz", {}],
    ["Movies/Season of the Witch (2011)/Season of the Witch (2011).ovmz", {}],
    ["Movies/Disclosure (1994)/Disclosure (1994).ovmz", {}],
    ["Movies/Heat (1995)/Heat (1995).ovmz", {}],
  ])("%s", (path, want) => {
    expect(placeFromPath(path)).toEqual(want);
  });

  it("the nearest name wins", () => {
    expect(placeFromPath("Show/Season 01/Season 02 extras/Disc 3/Side A/menu Disc 4 - Side B.ovmz")).toEqual({ season: 2, volume: 4, side: "B" });
  });

  it("keeps what the manifest says and fills only the rest", () => {
    const path = "Show/Season 05/Show - Disc 2 - Side B.ovmz";
    expect(titleWithPlace({ name: "Show", season: 4 }, path)).toEqual({ name: "Show", season: 4, volume: 2, side: "B" });
    expect(titleWithPlace({ name: "Show", season: 4, volume: 1, side: "A" }, path)).toEqual({ name: "Show", season: 4, volume: 1, side: "A" });
    expect(titleWithPlace({ name: "Film", year: 1995 }, "Film (1995)/Film (1995).ovmz")).toEqual({ name: "Film", year: 1995 });
  });
});
