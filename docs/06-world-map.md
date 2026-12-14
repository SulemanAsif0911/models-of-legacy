# 06 — WORLD MAP SPECIFICATION
### THE AGE OF THE EAGLE

Scale convention: **1 Unreal unit = 1 cm**. Playable world ≈ **8.2 km × 6.4 km** (~52 km² of authored land, with 2.1 km of it dense city). This is deliberately smaller than a "AAA 200 km²" claim: density over distance, and the roadmap proves it in one region first.

---

## 1. Region table

| Id | Region | Playable area | Elevation band | Traversal identity | Fiction status |
|---|---|---|---|---|---|
| R1 | **Jerusalem & the hinterland** | 2.4 × 2.0 km (city 0.9 × 0.8 km) | 740–810 m | dense urban, vertical, tunnels | City = historical place; lanes/quarters partly ✦ compressed |
| R2 | **Desert wilderness** | 3.4 × 2.6 km | 380–620 m | long sightlines, exposure, water scarcity | **Fictionalised** desert belt ✦ (composite of Judaean desert character) |
| R3 | **Mountain frontier** | 2.6 × 2.2 km | 600–1,050 m | verticality, passes, watchtowers | Composite ✦ named *Jabal al-Nisr* ✦ |
| R4 | **Coastal corridor** | 2.8 × 1.6 km | 0–120 m | roads, orchards, humidity, rain | Composite ✦ with one historical-adjacent port town |
| R5 | **The battle plain** | 1.8 × 1.4 km | 250–400 m | open field, smoke, crowds | Ḥaṭṭīn horn area = historical, geometry compressed + labelled |

**Connectivity:** R1↔R2 via the eastern wadi road; R2↔R3 via the Eagle Pass; R3↔R4 via the coastal descent; R4↔R1 via the western caravan road. **No loading screens between regions** — one World Partition map (`AOT_Levant`) with 128 m cells; only interiors and the battle plain are separate levels.

**Compression disclosure (in-game, in the codex "About this map" page):** travel times are compressed to ≈1/6 of real; the desert belt is a composite, not a survey; Jerusalem's street grid follows the documented gate positions and quarter boundaries but individual lanes are invented. This is stated plainly to the player — the design does not pretend to be a reconstruction.

## 2. Master coordinate table (landmarks)

Origin at Jerusalem's Damascus Gate plaza, +X east, +Y north, metres.

| Id | Landmark | X | Y | Z | Region | Status |
|---|---|---|---|---|---|---|
| L01 | Damascus Gate (Bāb al-ʿAmūd) | 0 | 0 | 780 | R1 | historical |
| L02 | Herod's Gate (Bāb al-Zāhirī) | 340 | 250 | 782 | R1 | historical |
| L03 | Lions' Gate (Bāb al-Asbāṭ) | 420 | −380 | 770 | R1 | historical |
| L04 | Zion Gate (Bāb Ṣahyūn) | −300 | −520 | 775 | R1 | historical |
| L05 | Jaffa Gate (Bāb al-Khalīl) | −420 | −60 | 778 | R1 | historical |
| L06 | Dung Gate (Bāb al-Maghāriba) | −40 | −640 | 762 | R1 | historical |
| L07 | Tower of David / citadel | −400 | −40 | 780 | R1 | historical |
| L08 | Ḥaram al-Sharīf plateau (exterior/approaches only) | 240 | −180 | 790 | R1 | historical — see §7 respect rules |
| L09 | Holy Sepulchre precinct (exterior approach) | 60 | −260 | 785 | R1 | historical — exterior only |
| L10 | Sūq al-Qaṭṭānīn ✦ (dyers' lane) | −120 | 120 | 778 | R1 | ✦ invented lane |
| L11 | The Old Pool cistern ✦ | 150 | −90 | 745 | R1 | ✦ invented interior |
| L12 | Leper hospice ✦ (outside N wall) | 120 | 620 | 785 | R1 | ✦ |
| L13 | Bayt Samīn ✦ village | 1,450 | 1,120 | 690 | R1/R2 edge | ✦ |
| L14 | Caravanserai of Rāshid ✦ | 2,300 | 480 | 560 | R2 | ✦ |
| L15 | Customs post ✦ (desert road) | 2,950 | 120 | 470 | R2 | ✦ |
| L16 | Rock-cut cistern ruin ✦ | 3,600 | −260 | 420 | R2 | ✦ (Nabataean-*adjacent* form, labelled) |
| L17 | Dead Sea shore camp ✦ | 4,300 | −520 | 380 | R2 | ✦ |
| L18 | Eagle Pass | 3,900 | 1,500 | 780 | R2↔R3 | ✦ |
| L19 | Burj al-Nisr ✦ (Eagle Tower) | 4,500 | 2,150 | 1,040 | R3 | ✦ |
| L20 | Qalʿat al-Ramād ✦ (Ash Fort) | 3,100 | 2,600 | 700 | R3 | ✦ |
| L21 | Herders' camp ✦ | 2,600 | 1,900 | 640 | R3 | ✦ |
| L22 | Mīnā al-Aḥmar ✦ (port town) | 1,100 | 4,900 | 8 | R4 | ✦ town, real coastal archetype |
| L23 | Coastal caravanserai ✦ | 1,900 | 3,900 | 40 | R4 | ✦ |
| L24 | Marj ʿUyun ✦ (mustering ground) | 2,600 | 3,300 | 260 | R4/R3 | ✦ staging area near a real spring |
| L25 | Ḥaṭṭīn horns (battle field) | 4,200 | 3,600 | 320 | R5 | historical, compressed |
| L26 | Ramla ✦ (compressed) | −200 | 2,300 | 180 | R1/R4 | historical town, heavily compressed, labelled |
| L27 | Viewpoint: Wadi overlook | 2,050 | −120 | 640 | R2 | ✦ |
| L28 | Viewpoint: Mount of Olives ridge | 700 | −120 | 800 | R1 | historical ridge, ✦ positions |

Full per-landmark data (footprint, prop kit, LOD tier, streaming cell) lives in `DT_Landmarks`. Any landmark whose coordinates are invented is flagged `Fiction=true` in that table and appears with a ✦ in the in-game codex map.

## 3. Road and trail network

**Types:** Military road (wide, patrolled, fast, visible), caravan road (medium, waystations, safer at day), village track (narrow, terrain-following), herders' path (unmarked, steep, shortcut), wadi bed (seasonal, flash-flood risk, fastest desert route and most dangerous), urban lane (city), tunnel (R1 only), rooftop route (R1 only).

**Node-and-edge spec** (`DT_Roads`): every edge has `length_m`, `surface`, `grade_%`, `horse_speed_mult`, `patrol_faction`, `patrol_hours`, `weather_penalty`, `ambush_table`.

Key routes (design values, not final):

| Route | Length | Surface | Time (walk / horse) | Notes |
|---|---|---|---|---|
| Damascus Gate → Wadi road → Caravanserai | 2.9 km | stone→dirt | 38 min / 12 min | gate closes 19:40 in Act I |
| Caravanserai → Eagle Pass → Burj al-Nisr | 3.1 km | dirt/rock | 55 min / 21 min | horse fatigue critical above grade 18% |
| Burj al-Nisr → Ash Fort | 1.6 km | rock trail | 30 min / **not passable mounted** | dismount gate |
| Port → Coastal caravanserai → Marj ʿUyun | 3.4 km | paved/dirt | 44 min / 15 min | rain-affected |
| Jerusalem → Bayt Samīn | 1.7 km | track/terrace | 26 min / 9 min | M5's clock is built on this |

**Rule:** every destination reachable on foot, and every road has at least one non-road alternative (wadi, herders' path, ridge) that is faster but riskier.

## 4. Fast travel

**Diegetic only.** Three mechanisms:
1. **Caravan waypoints** (F4 Credit ≥ Neutral): travel with a caravan, costs in-game hours, can be interrupted by a road event. Unlocked by riding the route once.
2. **Horse relay posts** ✦ (6 across the map): change mounts, not teleport.
3. **Boat across the coastal inlet** (one crossing, story-gated).

**No "click map, teleport".** The world's roads are the content. An accessibility option allows a "travel montage" that skips the ride but still advances time and rolls road events.

## 5. Exploration and discovery design

**Discovery types and their reward (no filler):**

| Type | Count | Reward channel |
|---|---|---|
| Viewpoints (synchronise a local map + a written observation) | 9 | map reveal + codex + a named NPC rumour |
| Caves / rock shelters | 7 | shelter (weather), water, a document, or a route |
| Cisterns & wells | 11 | water, routes, one sabotage thread |
| Ruins (labelled fiction) | 8 | codex entry + traversal shortcut |
| Abandoned camps | 6 | environmental story + loot + a name |
| Underground passages | 5 | city traversal, M15 routes |
| Documents | 60 | codex, quest triggers, dialogue unlocks |
| Optional encounters | 24 | faction, regard, or a side-quest hook |
| Secret rooms | 4 | one per region, each with a substantial revelation |

**Anti-filler rules:** nothing is collected purely for a counter. There is no "collect 100 feathers". The journal tracks *what you learned*, not *what you picked up*.

## 6. Regional identity sheets (abbreviated)

**R1 Jerusalem** — pale limestone, dust, crowd density 60–90 NPCs in markets; acoustic (future) of enclosed stone lanes; verticality from rooftops and minarets (no climbing on religious structures — hard rule); interiors dense and dark.
**R2 Desert** — long sightlines broken by wadis; heat shimmer; water points are the map's true landmarks; night travel is cooler and safer from heat, more dangerous from ambush.
**R3 Frontier** — switchbacks, scree, exposure; wind is constant; watchtowers are visual anchors from 1.5 km; snow is impossible, cold nights are real (exposure debuff).
**R4 Coast** — humidity, orchards, terracotta and timber, rain fronts, different light temperature, green is a shock after the desert.
**R5 Battle plain** — deliberately sparse geometry, dense particle work, crowd LOD pushed hard; the design treats it as a *set*, not a sandbox.

## 7. Respect rules for sacred geography (non-negotiable)

- The Ḥaram al-Sharīf and the Holy Sepulchre are approached and circumnavigated from **exterior streets and courtyards**; interior playable space is not modelled. Combat, parkour and loot are disabled inside a 40 m respect volume around each precinct. Climbing minarets, domes or church roofs is prohibited by design and by collision.
- These volumes are used for **narrative and atmosphere**: crowds, calls, processions, quiet.
- No quest requires violence in or against a sacred site.

## 8. World Partition / streaming plan

- One persistent map, 128 m cells, 4×4 km HLOD source grids.
- City interiors are level instances with their own cells.
- Battle plain (R5) is a separate level streamed on mission start for particle/NPC budget reasons.
- Data layers: `Gameplay`, `AudioHooks`, `FictionMarkers`, `DebugNav`, `PerfProbes`. Fiction markers ship in non-shipping builds only.
