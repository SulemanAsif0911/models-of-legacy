# 01 — GAME DESIGN DOCUMENT
### THE AGE OF THE EAGLE
Status: design complete, implementation not started · Target: PC first (Series S-class floor), UE 5.4+

---

## 1. High concept

A grounded third-person open-world RPG in the Levant of the 1180s. You are **Karim ibn Yūsuf al-Ṣāʾigh ✦**, a Jerusalem-born clerk's son turned *ṭabīb*-apprentice who becomes a courier and then a *fāris* in the Ayyubid campaign of 1187. You do not command armies and you do not win the war; you carry messages, keep people alive, choose who hears the truth, and decide what a walled city is worth. The war is the weather. The story is what you owe the people standing next to you.

**The one-sentence design test:** *a player should be able to ignore the main quest for two hours, ride from a mountain watchtower into the city, spend the day doing someone's small trouble, and describe the day afterward as an event.*

## 2. Pillars

| # | Pillar | Consequence for every system |
|---|--------|------------------------------|
| P1 | **The world runs without you** | Schedules, shop hours, patrols, caravans, gates closing at dusk are simulated on a time-of-day spine, not on player proximity. |
| P2 | **Weight over power** | Stamina, armour mass, weapon recovery, horse fatigue, carry weight. The player is never superhuman; winning a 3v1 means terrain, reach and patience. |
| P3 | **Small stakes, large history** | Personal problems are solved in cities that history is about to destroy. No chosen-one prophecy, no magical relics, no secret order. |
| P4 | **History as material, not decoration** | Architecture, dress, food, law, coinage and faith are period-researched; fictional places are visibly marked as fiction; real figures are treated with restraint. |
| P5 | **Discovery earns its place** | Every hidden cave, ruin or document yields narrative, historical or mechanical value. No filler collectibles, no map icons for everything. |
| P6 | **Legibility of consequence** | The player can always reconstruct *why* a faction cooled, a market closed, or a contact refused to meet. Reputation is shown as reasons, not a bar. |

## 3. Anti-pillars (explicit non-goals)

- No magic, djinn as literal beings, divine intervention, prophecy or supernatural abilities.
- No sci-fi, nano-tech, power armour, glowing runes, or "assassin vision" x-ray.
- No siege command RTS layer, no city building, no naval combat, no co-op.
- No branching to twenty endings: **3 endings × consequence states**, not a narrative tree explosion.
- No fully destructible architecture. No crime/police sandbox minigame.
- No voice acting, music or SFX production in this phase — hooks only (doc 12/15 § audio events).

## 4. Genre, camera, rating

Open-world historical action RPG, third person, single player, mature (violence, wartime civilian suffering, slavery-adjacent themes handled soberly, no sexual content), ~35–45 h critical path, ~80 h completionist.

## 5. Player fantasy ladder (what mastery feels like)

1. **Minute 10** — you can walk, talk, and feel the crowd move around you.
2. **Hour 1** — you can win a fair 1v1 with timing, not spam.
3. **Hour 4** — you read a horse's fatigue and a slope and choose the route.
4. **Hour 10** — you know which gate is watched, whose stall sells water, which rooftop crosses the street.
5. **Hour 25** — you understand the factions well enough to predict who benefits from the truth before you speak it.

## 6. Core loops

**Moment-to-moment (5–30 s):** move → read space (crowd, cover, slope) → act (talk, climb, strike, block) → cost (stamina, noise, attention, time).

**Session loop (20–60 min):** pick a thread → travel (and get interrupted by the world) → resolve a site → return with something changed (a contact, a rumour, coin, a wound, a reputation line).

**Campaign loop (35 h):** mission → the world reacts (faction posture, market stock, gate policy) → downtime (craft, rest, ride) → mission.

**World sim loop (continuous):** time advances → schedules fire → caravans/gates/markets/patrols change → the player's reputation and prior actions bias which events spawn.

## 7. Protagonist and progression fantasy

Karim starts able to read a ledger and set a bone, and barely able to hold a sword. His growth is **competence inside a war he cannot steer**: a medic who becomes dangerous only because he has learned exactly where a fight hurts. Progression is behavioural (doc 14) and never grants supernatural ability.

## 8. Structure

**Three acts, 16 main missions, 32 side quests.** Acts are geographic, not level-gated: Act I is the city and its hinterland, Act II the desert and frontier, Act III the campaign and the siege. Doc 02 carries the full beat sheet; doc 05 the mission packets.

| Act | Time | Place | Question the act asks |
|-----|------|-------|----------------------|
| I — *The Clerk's Son* | Spring 1183 | Jerusalem, village of Bayt Samīn ✦ | Who do you owe? |
| II — *The Long Road* | 1184–1186 | Desert, mountain frontier, Frankish coast | What will you carry? |
| III — *The Eagle's Shadow* | 1187 | Marj ʿUyun ✦, Ḥaṭṭīn, Jerusalem | What is a city worth? |

## 9. Systems inventory (with owning document)

| System | Doc | Build stage (doc 18) |
|---|---|---|
| Third-person locomotion, traversal, Motion Matching | 09 | S03–S05 |
| Combat: stance, stamina, weapon classes, enemy archetypes | 08 | S06–S07 |
| Horse: gaits, fatigue, terrain coupling | 10 | S08 |
| Physics & environmental interaction | 01 §11, 08 | S07, S10 |
| Day/night 24 h | 11 | S02 |
| Weather & 6-layer Niagara dust | 12 | S09 |
| Materials & surface system | 01 §10 | S02, S10 |
| NPC life sim, crowds, guards | 13 | S04, S11 |
| Factions & reputation | 04 | S05, S11 |
| Interaction (contextual) | 01 §13 | S04 |
| Inventory, condition, behavioural skills | 14 | S05 |
| Stealth & detection | 08 §7 | S07 |
| Camera | 01 §14 | S03 |
| UI/HUD, diegetic map | 15 | S05, S12 |
| Cinematics & dialogue framing | 01 §16 | S12 |
| Limited destruction | 01 §17 | S10 |
| Exploration & discovery | 06, 05 | S13 |
| Audio *hooks only* | 01 §19 | S02 onward |
| Performance & optimisation | 17 | every stage |

## 10. Materials and surface system (summary; detail lives with the art stage)

**Master material family** (UE5 Material Instances off 4 masters): `MM_Stone`, `MM_SandSoil`, `MM_WoodClothLeather`, `MM_Metal`. Each exposes: `RoughnessVar`, `NormalStrength`, `WearMask`, `DirtAmount` (top-down world-Z dirt accumulation via `WorldAlignedBlend`), `CavityAO` from a baked AO/RGB mask, and `MacroVariation` (large-scale tiling-break using world-space noise at 8 m and 40 m scale). Target 3 texture sets per surface type: Albedo+AO+Roughness packed, Normal, and a shared detail/tiling-noise atlas.

**Non-negotiable:** nothing ships clean. Every building kit gets a `Weathering` material instance with edge wear driven by curvature baked to vertex colour, dust accumulation keyed to upward-facing normals, and a dampness/efflorescence variant for the coastal and cistern areas. Wealth tiers use the same masters with different `WearMask`/`DirtAmount`/trim geometry — al-Sharaf quarter ✦ reads maintained; the abandoned village in the desert reads sun-bleached and cracked.

**Surfaces drive gameplay:** each surface type sets friction (locomotion + horse), footstep audio-event tag, dust emission rate, and stealth noise radius. Sand (low friction, high dust, quiet), limestone paving (high friction, low dust, **loud**), mud-brick rubble (medium), timber (creak event), water (splash + slow).

## 11. Physics and environmental interaction (summary)

- **Character:** Chaos capsule + hit-reaction "physical animation" on upper body for glancing hits; full ragdoll only on death and hard falls, with a get-up blend the player can influence. No permanent ragdoll puppeteering.
- **Props:** a whitelist of simulated classes — pots, crates, barrels, stools, hanging fabric, doors, gates, small debris. Everything else is static. Build a `BP_PhysicsProp` base with mass, break threshold, noise radius and loot payload; instances set data only.
- **Environment:** wind vector drives cloth (Chaos Cloth only on hero garments: 3–5 assets), banner/flags (WPO vertex animation, cheap), foliage (WPO + per-instance phase), and Niagara dust advection. Rolling stones: single `BP_RollingStone` used by scatter volumes, no per-stone simulation until disturbed.
- **Budget rule:** no physics object simulates outside ~30 m of the player; sleeping bodies wake on overlap, not on tick.

## 12. Camera (summary)

Spring-arm third person, 1.9 m default / 3.2 m exploration / 1.4 m indoor, with sweep-and-recover collision (capsule sweep, then spring shortening, never clipping). Combat: slight shoulder bias toward the locked/soft-target, 8% FOV push on heavy attacks only. Horse: distance scales with gait, lateral lag on turns, horizon stabilisation above gallop. Dialogue: authored camera rails inside sequencer for hero conversations, over-the-shoulder two-shot for ambient ones. Shake is authored per event, capped at 0.6° and 12 ms.

## 13. Interaction system (summary)

One `BP_InteractableComponent` with `InteractionTag`, `Verb` (Open / Take / Talk / Read / Mount / Rest / Use / Climb), `FocusSocket`, `AnimMontage`, `Requirement` (faction, item, time-of-day, quest state). A single `WBP_InteractPrompt` renders the closest valid target with a verb-first medieval label ("Open", "Speak", "Cut down"). Long interactions (well, campfire rest, chest dig) use a short in-place montage with a cancel window. Positioning uses **warp targets** on the interactable, so characters never float.

## 14. Stealth (summary)

Vision cone + lighting-based visibility (lumen-lit vs shadowed, sampled from a coarse light-probe volume, not per-pixel), movement-noise radius modulated by surface and gait, guard alert ladder *Unaware → Suspicious → Searching → Alarmed → Combat* with per-archetype thresholds and decay. Crowds provide soft cover (density counter). Dust events raise suspicion latency. Doc 08 §7 owns the numbers.

## 15. Difficulty and accessibility

Four presets (Story / Balanced / Veteran / Realism) altering enemy damage, parry window, stamina drain, and *not* altering world sim. Accessibility: full remap, hold-to-toggle for every hold, subtitle size/background/speaker colours, colour-blind-safe reputation and stealth indicators (shape + text, never colour alone), camera shake and motion-blur sliders, FOV 70–110, aim-assist off by default with an option, text-to-speech for codex, dyslexic-friendly font option, no timing-critical input during cinematics.

## 16. Cinematic storytelling (summary)

Target ≤ 12% of playtime in non-interactive cutscene. Rules: (a) every mission opens *in player control* with a "walk and talk" beat where possible; (b) hero scenes use Sequencer with real gameplay characters and LOD-bumped heads; (c) player retains camera authority in "cinematic moments" (the ride to Ḥaṭṭīn, the entry into Jerusalem) unless a specific authored shot needs it; (d) no invented private conversations for real historical figures — see doc 03 §portrayal rules; (e) facial animation limited to MetaHuman-class rigs on 8 speaking roles plus generic lip-flap libraries for crowds.

## 17. Limited destruction

Breakable: pottery, crates, market stalls' goods, ladders, small wooden fences, shutters, thin doors, water jars, graveside markers. Damaged-but-not-destroyed: gates (battering is a scripted set piece), walls (story event only, in the siege mission). Never destructible: major architecture, religious structures, anything holding a quest state, anything the player could soft-lock by destroying. Chaos only on the whitelisted prop list; breakables swap to a pre-fractured mesh with a 4–8 piece debrist cluster, no runtime Voronoi.

## 18. Onboarding (first 40 minutes)

1. **Cold open in control** — Karim carries a sick child through the evening crowd of the Sūq al-Qaṭṭānīn ✦; the player learns walk/jog/turn/contextual talk by *doing triage*, not by tutorial pop-ups.
2. **The first refusal of violence** — a scuffle at the gate: the player can intervene, defuse, or watch. All three are legitimate; the game states no preference.
3. **First weapon** — a borrowed knife, used to cut a rope. Combat is taught later, in a controlled alley, by losing a fight that cannot kill you.
4. **First ride** — a borrowed mule, then a horse, on a road with a real destination and a real reason to hurry.
5. **First night** — the city closes. The tutorial ends when the player chooses to sleep or to keep going.

## 19. Audio architecture — hooks only (no audio produced this phase)

`UAOTAudioSubsystem` with data-driven `FAOTSoundEvent` rows (id, category, attenuation class, concurrency group, fallback). Categories: `Env`, `Weather`, `Move`, `Combat`, `Horse`, `VO`, `Cine`, `Object`, `UI`. Every gameplay call site fires an **event id only** — no assets assigned. Placeholder = silent + optional debug tone behind a CVar (`aot.Audio.DebugPings 0/1`). This lets a later audio production stage bind assets without touching gameplay code. ElevenLabs/voice work is explicitly out of scope here.

## 20. Performance philosophy (summary; budget in doc 17)

60 fps at 1440p upscaled on the mid-tier target; 30 fps floor on the Series S-class device. World Partition with 128 m cells; Nanite on architecture kits only (not on foliage cards or hero characters' cloth); Lumen with a hardware-raytracing path *and* a software fallback that must be verified, not assumed; HLODs auto-generated per region; NPC tick budget 1.5 ms with a schedule-driven "off-screen life" evaluator; Niagara scalability per quality tier; texture streaming pool sized per tier with a hard cap.

## 21. Content scope table (what ships)

| Content | Count |
|---|---|
| Main missions | 16 |
| Side quests | 32 |
| Distinct named speaking roles | 22 (8 hero-rig) |
| Enemy archetypes | 8 + 3 story bosses |
| Regions | 4 (Jerusalem & hinterland, desert, mountain frontier, coast road) + fortress sub-levels |
| Settlements/villages | 9 (3 named history-adjacent, 6 marked fiction) |
| Fortresses | 4 (2 historical-adjacent, 2 fiction) |
| Weapons | 11 classes × 2–4 variants |
| Armour sets | 9 (mail, padded, lamellar-adjacent, civilian tiers) |
| Horses | 4 breeds/types |
| Interiors | ~40 hand-built + procedural kit dressing |
| Documents/codex entries | 60 (all sourced or marked fiction) |

## 22. Risk register (top 6)

| Risk | Impact | Mitigation |
|---|---|---|
| **No asset has been inspected** (all 36 are LFS pointers) | Art direction may be built on wrong assumptions | Doc 16: audit-first gate; nothing is assigned until `glb_inspect` + visual pass runs |
| Spanish monuments in the pack (Consuegra, Calatrava, Alhama…) | Historically wrong city silhouette | Use only as **modular massing / ruin kit source**, never shipped unchanged; doc 16 §T4 rules |
| Fantasy assassin characters in the pack (nano operative, plague assassin) | Breaks pillar P4 | Explicitly rejected for use; retained only as animation/physics prototypes |
| Open-world breadth vs. a 3-person-scale team | Never finishes | Vertical-slice-first roadmap; each later stage adds one region, not one system |
| Lumen + heavy foliage + sandstorm particles at once | Perception of an unreliable engine | Doc 17 per-tier budgets with hard caps, and a "sandstorm = visibility change, not particle spam" design |
| İnvented history in a real historical setting | Ethical and reputational damage | Portrayal rules (doc 03) + historical review gate in QA (doc 19 §5) |
