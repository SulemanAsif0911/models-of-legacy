# 07 — JERUSALEM DISTRICT LAYOUT
### THE AGE OF THE EAGLE · playable city ≈ 900 × 800 m

**Method note.** Justification of this layout: eight city gates are documented for the 12th-century circuit (Damascus, St Stephen/Lions, Dung, Zion, Jaffa, and others along the north and west), the city wall follows the Ottoman line that itself mostly follows earlier medieval work, and the two great precincts (the Ḥaram and the Holy Sepulchre) dominate the quarters between them. Beyond that, the medieval street grid is **not** recoverable in detail, so every lane in this document is invented within documented constraints. This is stated in the in-game codex: "The gates are where history put them. The alleys are ours."

---

## 1. Quarter map (design grid)

Named for the communities and trades that lived in them (period-attested categories; specific lane names invented ✦).

| Q | Quarter | Extent (local grid) | Character | Population (sim) |
|---|---|---|---|---|
| Q1 | **Bāb al-ʿAmūd** (Damascus Gate) market ✦ | N edge, 0–200 m | busiest, mixed, guild stalls | 90 |
| Q2 | **Sūq al-Qaṭṭānīn** ✦ dyers' quarter | NW, 0–180 m | vats, smells, narrow, laundry lines | 55 |
| Q3 | **al-Sharaf** ✦ artisans'/wealthy lane | W, 180–380 m | courtyard houses, stone, maintained | 45 |
| Q4 | **Christian quarter** (attested presence) | NW of Holy Sepulchre | church-adjacent, hospices, pilgrims | 50 |
| Q5 | **Armenian quarter** (attested presence) | SW | enclosed, monastic, quiet | 30 |
| Q6 | **Jewish quarter** ✦ (attested medieval presence, lanes invented) | S, near Zion | dense, synagogues (exterior), scholars | 35 |
| Q7 | **Maghāriba** ✦ (attested as a quarter name) | SE, below Ḥaram | steep, small houses, stairs | 30 |
| Q8 | **Ḥaram approaches** | centre-east | open plaza edges, scholars, guards | 40 |
| Q9 | **Bāb al-Asbāṭ** ✦ (Lions' Gate) east | E wall | gate traffic, water carriers | 30 |
| Q10 | **Citadel / Tower of David** precinct | SW corner | military, administrative | 25 |
| Q11 | **Bazaar of the armourers** ✦ | S centre | metal, fire, noise | 25 |
| Q12 | **Outskirts: hospice & leper house** ✦ | 600 m N of wall | isolated, gardens, cistern | 20 |

**Total city NPC sim budget: 475** (see doc 13 for LOD/simulation tiers: 40 fully simulated near player, 120 schedule-driven, rest aggregated).

## 2. Gates (documented positions, gameplay roles)

| Gate | Wall | Role | Hours (Act I) | Notes |
|---|---|---|---|---|
| Bāb al-ʿAmūd (Damascus) | N | main market entry, M1 route | 05:30–19:40 | two-tier: the gate's inner passage is a combat/stealth space in M15 |
| Bāb al-Zāhirī (Herod's) | N | service gate, carts | 06:00–18:00 | narrow, queue mechanic |
| Bāb al-Asbāṭ (Lions') | E | pilgrimage route | 06:00–18:30 | steep approach, M9 return |
| Bāb al-Maghāriba (Dung) | S | refuse/water carriers | 05:00–17:00 | the "unwatched" gate of M15's title |
| Bāb Ṣahyūn (Zion) | S | to the Armenian quarter | 06:00–19:00 | M14 exit route |
| Bāb al-Khalīl (Jaffa) | W | caravan road, M6 departure | 06:00–19:00 | citadel-adjacent, most watched |
| *(no Ottoman New Gate — 1889, excluded)* | — | — | — | noted to prevent art drift |

## 3. Street hierarchy

- **A-roads (7–9 m):** two, crossing roughly N–S and W–E, wide enough for carts, always crowded, always watched. Named for their destinations ("the Jaffa road").
- **B-lanes (3.5–5 m):** 14, the connective tissue, market spill, stair flights.
- **C-alleys (1.5–2.5 m):** 30+, some blind, some with arched oversail (the *sābāṭ* form) that creates tunnels of shade — key stealth and parkour spaces.
- **Stairs:** 11 outdoor flights between the city's terraces (the city is not flat: 740–810 m, with the Ḥaram plateau highest).
- **Dead ends** exist deliberately: 9 of them, each with something (a door, a shrine, a view, a body).

## 4. Verticality

- **Rooftops:** connected routes across Q1/Q2/Q6/Q7. Traversal requires specific props (a lean-to, a wall vent, a ladder, a fig tree) — not universal climbing. Rooftop routes are *faster but exposed*: guards on walls can see you.
- **Terraces and courtyards:** 22 semi-private courtyards; entering one without invitation costs Regard with that lane.
- **Tunnels:** 5 routes, all connected to the cistern network (see §6). One is the M3 discovery; one is blocked until Q24.

## 5. Key interiors (hand-built)

| Interior | Quarter | Purpose | Notes |
|---|---|---|---|
| Karim's house | Q2 | home, M14 rooftop beat | 3 rooms + roof, interactive objects |
| Abū Sulaymān's clinic | Q3 | training, triage | 2 rooms, herb shelves, patient mat |
| The *qāḍī*'s court | Q3/Q10 edge | M4, M14, Q32 | hall with an open court, scribes' bench |
| Customs house | Q1 | M1, Q03 | ledger room, strongroom |
| Leper hospice | Q12 | M2, M14 | 4 rooms, courtyard, well |
| Mason's workshop | Q1 | M3, Q10, Q24 | yard with stone stock, crane |
| Rāshid's city office | Q1 | trade, Q06 | small, cluttered, safe |
| The Old Pool cistern | below Q8 | M3, M15 | 3 levels, water, collapse risk |
| Armourers' bazaar workshop | Q11 | gear, repair | forge, quench trough |
| Watch house | by Bāb al-ʿAmūd | stealth, M15 | jail cell, roster board (readable) |

## 6. Cistern and tunnel network (the city's hidden map)

The city lives on rain-fed cisterns. In-fiction, the network is partly Roman–Byzantine fabric maintained patchily — historically plausible, and explicitly labelled as reconstructed fiction in the codex.

```
[Cistern A: Old Pool]──[Junction 1]──[Cistern B: under Ḥaram approach]
        │                    │
        │              [Tunnel to Q2 dyers]──[Sluice → wadi]
        │                    │
   [Cistern C: citadel]──[Junction 2]──[Bāb al-Maghāriba outlet]
                             │
                     [Collapsed spur → Q10]
```

| Node | Entry | Water | Hazard | Story use |
|---|---|---|---|---|
| Cistern A (Old Pool) | grate in Q8 | yes | collapse, dark | M3 |
| Junction 1 | hidden stair Q2 | ankle | echo (noise ×2) | M3, M15 |
| Cistern B | Ḥaram-approach access (exterior) | yes | respect volume at surface | M15 | 
| Tunnel to Q2 | cellar door | — | narrow squeeze | M15 |
| Sluice → wadi | exterior | flowing | current | Q24 |
| Cistern C (citadel) | guard-locked | yes | watch patrol | M15 alt route |
| Junction 2 | grate Q7 | — | — | M15 |
| Bāb al-Maghāriba outlet | the gate's culvert | wet | guard above | M15 primary |
| Collapsed spur | — | — | blocked until Q10 | Q10, M15 |

## 7. Landmark and sight-line design

- From the Mount of Olives ridge the player sees: the Ḥaram plateau, the dome silhouettes, the citadel's tower, and the wall line — the city must read correctly from outside at 600 m, so silhouette geometry is authored before interior detail.
- Within the city, three "orientation anchors" are always visible above the roofline (citadel tower, a minaret, a church bell tower — all exterior geometry only).
- No sight-line may place a fictional monument where it would imply a historical claim.

## 8. Prop and material kit for the city

| Kit | Contents | Assets from repo? |
|---|---|---|
| `KIT_CityWall` | wall segments, towers, gate arch, stairs, crenellation, arrow loops | **No** — the repo has Spanish castles and an "ancient arch"; wall must be authored new (doc 16) |
| `KIT_CourtyardHouse` | 3 footprints, 2 storeys, arcade, staircase, roof parapet, sābāṭ overpass | No |
| `KIT_Market` | stalls, awnings (cloth sim off), crates, barrels, scales, jars | Partly: prop meshes can be derived from scan assets, but repo has none — new |
| `KIT_SacredEdge` | plaza paving, colonnade fragments, steps (exterior only) | `ancient_arch.glb` **candidate for ruined-arch dressing only**, pending inspection |
| `KIT_Cistern` | cut-stone vault ribs, stair, water plane, debris | `ancient_tunnel.glb` **candidate**, pending inspection |
| `KIT_Ruin` | broken wall, fallen column, rubble piles | `ancient_houses.glb`, `ancient_stone_gate_ruin_-_moss_covered.glb` candidates |

## 9. Historical review checklist for this document (owned by QA, doc 19 §5)

- [ ] Gate list matches documented 12th-c. circuit; no post-1187 gate present.
- [ ] No Gothic tracery, no Ottoman minaret style, no 16th-c. cannon architecture.
- [ ] Quarter names use period-appropriate terms and do not erase communities.
- [ ] Sacred precincts: exterior only, respect volumes enforced.
- [ ] Every invented lane flagged `Fiction=true` in data.
- [ ] Codex text for the city states clearly what is attested vs. reconstructed.
