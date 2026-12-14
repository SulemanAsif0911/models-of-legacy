# 13 — NPC AI ARCHITECTURE
### THE AGE OF THE EAGLE — a world that runs without you, at a fixed cost

**Thesis:** a schedule-driven simulation, not 500 independent brains. The city's life is a *data-driven timetable* with a small number of actually-thinking agents near the player. This is how the project gets crowd believability inside the performance budget (doc 17).

---

## 1. Three tiers of simulation

| Tier | Count (city) | How it runs | Cost |
|---|---|---|---|
| **T0 — Fully simulated** | 40 max | Full behavior tree, perception, animation, avoidance, interaction, combat | ≤ 1.5 ms total AI tick |
| **T1 — Schedule-driven** | 120 | No perception; moves along navmesh toward a scheduled destination, plays a destination animation set; cheap avoidance; can be "promoted" to T0 when the player interacts or a disturbance occurs | ≤ 1.0 ms total |
| **T2 — Aggregated** | 315 | **No actor at all.** The timetable decides "the dyers' lane has 6 people and 2 vendors at 14:00"; when the player's camera can see that lane, T2 entries are spawned as simple crowd actors (no perception, pooled) | ≤ 0.4 ms |

**Promotion/demotion:** an NPC demoted from T1 keeps its timetable position (it "walks off" along the nav path). Demotion is always visually continuous — no popping. QA gate T-701.

## 2. The timetable (data model)

```
FDailySchedule
  Id, RoleTag, FactionId,
  Entries[]:
     FromHour, ToHour, DayMask (weekday/festival),
     ActivityTag (OpenShop | Trade | Patrol | Watch | Pray | Eat | Sleep | Play | Travel | Load | Repair | Shelter),
     LocationTag (a named anchor in DT_Anchors),
     RouteTag (optional nav route between anchors),
     Conditions { FactionPostureMin, WeatherMax, QuestFlag, RegardMin }
```

- Anchors are hand-placed (~90 in the city, ~140 world-wide) with facing, prop bindings and a capacity.
- **Conditions** are what make the world feel reactive: an NPC with `Conditions { WeatherMax: Dusty }` moves to shelter in a sandstorm; `QuestFlag: VillageHostile` makes villagers refuse to trade.
- Festival days (a small set: two per act) replace the timetable wholesale with a market-day / prayer-day schedule.

## 3. NPC archetypes (life-sim, not combat)

| Archetype | T0 behaviours | Notable schedule points |
|---|---|---|
| Merchant | open stall, arrange goods, haggle (talk anim), count coin, close | 06:00–20:30, breaks at 12:00 |
| Guard (city) | patrol route, stand watch, inspect, challenge, respond to disturbance | shifts 06/14/22, handover gap 4 min |
| Civilian | walk, carry, greet, queue at well, visit market, return home | home at 22:00, well at 07:00/17:00 |
| Child | play loops, follow parent, run races, stare at the player if unusual | school/courtyard 08–14, play 15–18 |
| Traveller | arrive at gate, seek lodging, buy, leave at dawn | enters 07–17, leaves 05:30 |
| Artisan | work loop at bench/forge, wipe brow, drink, argue with apprentice | 07:00–18:00, lunch 12:30 |
| Beggar | sit at a spot, ask, move when chased, share with another | changes spot by hour to avoid the watch |
| Scholar/imam/priest | walk, read, teach (small crowd), lead | prayer times (hook only) |
| Water carrier | fill at well, carry (weighted movement), deliver, return | peak 06–09 and 16–19 |
| Watchman (night) | slow patrol, lantern, stop-and-look, warm hands at brazier | 22:00–06:00, 3 per quarter |

## 4. Perception and the combat hand-off

Perception (T0 only, and only when within 45 m and in a reasonable cone):
- **Sight:** cone 110°, 40 m, with the stealth visibility model from doc 08 §7 (light, cover, crowd, dust).
- **Hearing:** noise events broadcast with a radius from the surface/gait table; the loudest recent 3 events are remembered.
- **Memory:** last-known-position per target, 30 s decay, shared within a group via a `AOTPerceptionShare` component (a squad-level blackboard).

On detection, a T0 NPC is handed to the **combat director** (doc 08 §5), which owns attack tokens. Civilians never enter "combat"; they enter `Flee` or `Shelter` or `Witness` states.

**Witness state:** a civilian who sees violence enters `Witness`, runs to the nearest guard anchor or a door, and — if they reach one — generates a **crime report** event that raises watch attention and can lower `Standing`. This is the entire "crime system", and it is intentionally small.

## 5. Crowd behaviour without per-agent cost

- **Flow fields** through the A-road/B-lane graph; T1 agents follow the flow field plus a light separation force (spatial hash, 8 neighbours max).
- **Local avoidance** via a "detour crowd" style path-corridor set for the 12 busiest spots (market lanes, gates) — authored, not solved.
- **Animation LOD:** T0 = full anim BP; T1 = a shared crowd anim BP with 1 anim update per 3 frames staggered; T2 crowd = vertex animation texture (VAT) or instanced static mesh with a shared "walk" shader — no skeleton.
- **Interaction bubbles:** a T1 NPC doing "haggle" plays a 2-actor paired animation with the vendor — a small library of 14 paired loops is enough to make a market read as alive.

## 6. Dialogue and interaction hooks

- `UAOTDialogueComponent` on every T0/T1 NPC: greeting by faction/regard/time-of-day, 2–4 barks, an availability check for quests, a refusal line, and a "remember" slot (last 2 player actions).
- **Barks are data rows with conditions**, not code. `DT_Barks`: `Id, TextId, SpeakerArchetype, Conditions{TimeOfDay, Weather, RegardMin, FactionPosture, QuestFlag}, Cooldown, Priority`.
- Ambient barks must not repeat within 6 minutes per NPC. QA gate T-705.

## 7. AI update budget strategy

| Mechanism | Value |
|---|---|
| T0 tick rate | 10 Hz (perception 5 Hz), staggered across 10 buckets |
| T1 tick rate | 2 Hz |
| Off-screen aggregation | runs on a 5 s timer, not per frame |
| Max T0 within 60 m | 40; beyond that, demote lowest-priority |
| Combat AI | 15 Hz for engaged, 3 Hz for "holding" |
| Navmesh | one city navmesh + 4 world navmeshes, dynamic modifiers only for doors/gates (11 objects) |
| Path requests / frame | 8 (queued, with a 250 ms budget for a burst) |

## 8. Failure and honesty rules

- If an NPC cannot reach its anchor (blocked door, broken nav), it **re-plans to the nearest valid anchor** and logs a designer warning in non-shipping builds. It does not stand frozen.
- If the promotion budget is full, T1 NPCs do not disappear — they continue on the cheap path.
- No NPC is ever teleported to satisfy a schedule unless it is off-screen *and* T2-aggregated; this is asserted in QA (T-706 counts teleport events, must be 0 for visible actors).

## 9. Content budget

| Item | Count |
|---|---|
| Schedule assets | 42 role variants |
| Anchors (city / world) | 90 / 140 |
| Paired ambient loops | 14 |
| Bark rows | 320 |
| Named T0 NPCs with dialogue | 22 + 40 named non-speaking |
| Crowd body/garment combos | 24 (6 bodies × 4 garment sets) |

## 10. QA gates

- T-701: no visible pop on T1↔T2 promotion/demotion in a 10-minute market observation.
- T-702: AI total tick ≤ 1.5 ms with 40 T0 + 120 T1 in the busiest market at 14:00.
- T-703: schedule coverage — every anchor has ≥ 1 visitor in its declared hours; automated timetable validator over all 42 roles.
- T-704: sandstorm causes ≥ 80% of outdoor civilians to switch to sheltering within 2 minutes.
- T-705: bark repetition < 1 per 6 min per NPC over a 1-hour capture.
- T-706: zero visible-actor teleports.
- T-707: a witness who reaches a guard produces exactly one crime report (no spam).
