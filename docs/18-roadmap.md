# 18 — PRIORITISED DEVELOPMENT ROADMAP
### THE AGE OF THE EAGLE

**Sequencing principle:** prove the *smallest complete version of the whole idea* before adding breadth. The first 8 stages produce a **vertical slice** — one district, one road, one weather event, one day/night cycle, one horse, three missions — that a stranger can play for 45 minutes and describe as "a living historical world". Only after that does the map grow.

**Rules for every stage (from the brief):** state the objective → list required assets → name the UE systems → implement → build → test against the acceptance gate → fix → confirm. **A stage is not done until its gate passes in a packaged build.** No stage is claimed complete on the basis of "it compiles".

---

## Stage map

| # | Stage | Duration (person-weeks) | Gate |
|---|---|---|---|
| S00 | Asset audit & repo hygiene | 2 | G00 |
| S01 | Project skeleton & standards | 2 | G01 |
| S02 | World floor, sky, time of day | 3 | G02 |
| S03 | Player locomotion & camera | 5 | G03 |
| S04 | Interaction & a living street | 4 | G04 |
| S05 | Motion-matched animation & traversal | 6 | G05 |
| S06 | Combat core | 6 | G06 |
| S07 | Enemy archetypes, stealth, group fights | 5 | G07 |
| S08 | Horse & mounted movement | 5 | G08 |
| S09 | Weather & dust | 3 | G09 |
| S10 | Physics, props, limited destruction | 3 | G10 |
| S11 | NPC life sim, factions, reputation | 6 | G11 |
| S12 | UI, journal, map, codex, cinematics | 5 | G12 |
| **S13** | **VERTICAL SLICE INTEGRATION** | 5 | **G13 (playtest gate)** |
| S14 | Performance hardening & re-baseline | 4 | G14 |
| S15 | City build-out (Jerusalem, 12 quarters) | 10 | G15 |
| S16 | Regions R2/R3/R4 terrain & kits | 12 | G16 |
| S17 | Mission content, Act I & II (M1–M10 + Q01–Q24) | 14 | G17 |
| S18 | Act III, battle plain, siege, endings | 10 | G18 |
| S19 | Audio hook binding (no audio production), polish, certification | 8 | G19 |

Total ≈ **136 person-weeks** to a complete first version. With a 6-person team that is ~23 months, which is the honest number for this brief; with 3 people it is ~4 years. **The vertical slice (S00–S13) is ≈ 55 person-weeks** — a 6-person team reaches a playable, defensible slice in about 9 months.

---

## S00 — Asset audit & repository hygiene
**Objective:** know what the 36 assets actually are, and make the repo workable.
**Assets:** all 36 `.glb`.
**UE systems:** none (Blender + the auditor).
**Implementation:**
1. Obtain the binaries (`git lfs pull`, or external download — the sandbox cannot reach GitHub's LFS hosts).
2. Run `tools/glb_inspect.py --dir . --out assets/inventory.json`.
3. Blender render sheet: 3 views + a 178 cm human reference per asset, into `assets/screenshots/`.
4. Fill `assets/provenance.csv`, `assets/changelog.csv`; write the inventory table into `docs/16-asset-plan.md` replacing the provisional triage.
5. Normalise `muslim fighters/` → `muslim_fighters/`; correct the README.
**Build:** no build.
**Test / Gate G00:**
- [ ] 36/36 assets have: measured height, tri count, rig status, clip list, material count, and 3 renders.
- [ ] Each is assigned a final tier (T1–T5) with a one-line justification.
- [ ] The 8 acceptance checks (doc 16 §3) are recorded per asset, pass/fail.
- [ ] Repo paths contain no spaces; README numbers corrected.
**Risk:** the binaries may still be unreachable — then S00 is blocked and S01 begins on placeholder primitives; the audit is re-run when access exists. **Nothing in S01–S12 requires these assets**, by design.

---

## S01 — Project skeleton & standards
**Objective:** an empty but correct project that will not need refactoring at scale.
**Assets:** none (primitives).
**UE systems:** World Partition map, GameMode/PlayerController/PlayerState hierarchy, Enhanced Input, data-asset conventions, source control (LFS for binary UE assets with a file-type policy), build targets.
**Implementation:**
1. `AOT` project, UE 5.4+, one persistent map `AOT_Levant` with World Partition (128 m cells), data layers from doc 06 §8.
2. Folder taxonomy: `/Game/AOT/{Core,Characters,Combat,AI,World,UI,Audio,Data,Debug}`.
3. Naming: `BP_`, `DA_`, `DT_`, `NS_`, `MI_`, `ABP_`, `WBP_`, `L_`; one prefix table in `docs/standards.md`.
4. Base classes: `AOTCharacterBase`, `AOTPlayerController`, `AOTGameMode`, `AOTInteractableComponent`, `AOTHealthComponent`, `AOTStaminaComponent`, `AOTFactionComponent`, `AOTAudioSubsystem` (silent hooks).
5. CI: a headless build + a smoke test that boots the map and asserts `PlayerStart` and world bounds.
**Test / Gate G01:** packaged dev build boots to the empty map at 60 fps on the recommended tier; the smoke test runs green in CI; no asset lives outside the taxonomy (automated path lint).

---

## S02 — World floor, sky, time of day
**Objective:** a place that has a *time*, before it has content. The lighting spine (doc 11) is the cheapest thing that makes the world feel alive, so it comes early.
**Assets:** greybox terrain (~1 km²), a limestone material, a placeholder building block.
**UE systems:** Landscape (or a coarse heightfield mesh), `SkyAtmosphere`, `VolumetricCloud`, two `DirectionalLight`s (sun/moon), `SkyLight` with a 12-position × 8-time cubemap array, `ExponentialHeightFog`, post-process exposure curve, `AOTTimeOfDaySubsystem`.
**Implementation:**
1. `AOTTimeOfDaySubsystem` exposes `t`, day, season; broadcasts on 1-minute ticks.
2. Sun/moon rotation and intensity curves per doc 11 §2 (data asset `DA_TimeOfDay`, not hard-coded).
3. SkyLight blending across the pre-captured cubemap array; zero runtime captures.
4. Exposure curve + interior adaptation volume actor.
5. Lantern actor + `LanternController` that stages lighting (8/second).
**Build:** dev + shipping config.
**Test / Gate G02:**
- [ ] T-501 timelapse test: no luminance pop > 6%/frame.
- [ ] T-502 lantern staging ramp 2.5 s ± 0.3.
- [ ] T-503 night nav: door identifiable at 8 m with lantern.
- [ ] Midnight and noon both stable at budget on the minimum tier; the Low-tier Lumen fallback (probe + SSAO) is verified to actually look acceptable — **not assumed**.
**Risk:** the probe fallback is the weak link; if it fails visually, Low tier gets a cheap "baked GI only" mode with a documented visual downgrade.

---

## S03 — Player locomotion & camera
**Objective:** the character feels good to move before anything else is built on top of it.
**Assets:** a placeholder capsule + a rigged mannequin (engine-provided is fine here).
**UE systems:** `CharacterMovementComponent` (custom mass/surface modifiers), Enhanced Input, spring-arm camera with sweep collision, animation blueprint (pre-motion-matching, simple blendspace — deliberately temporary).
**Implementation:**
1. Movement modes per doc 09 §1 with the surface table; `AOTSurfaceComponent` (physical material → friction/speed/noise).
2. Mass coupling from equipment (doc 08 §2) — the `Mass` term exists from day one so it is never retrofitted.
3. Camera: 4 distances, sweep + spring recovery, indoor clamp, no shake.
4. Stamina component with the 1.2 s regen delay and the Winded state.
**Test / Gate G03:**
- [ ] Heel-slip ≤ 6 cm/30 s on the 6 test surfaces (T-201 with the temporary anim set — measure, then re-measure in S05).
- [ ] Camera never clips in a 10-minute automated crawl through a test corridor.
- [ ] Armour mass provably changes speed, accel, and stop distance.
- [ ] No input state can produce instant velocity change.

---

## S04 — Interaction & a living street
**Objective:** the first "this is a world" moment — a street where people are doing things and the player can touch the world.
**Assets:** a 40 m greybox street; 6 placeholder NPC bodies; 3 prop types (crate, door, well).
**UE systems:** `AOTInteractableComponent` + prompt widget, warp-target interaction montages, a minimal schedule system (T1 only), navmesh.
**Implementation:**
1. Interaction: tag, verb, requirement, warp target, cancel window (doc 01 §13).
2. Six NPCs on hard-coded schedules (walk → stall → talk pair → walk home).
3. Doors, well, crates: open/take/use with real animations (placeholder montages acceptable).
**Test / Gate G04:**
- [ ] 6/6 interaction types work and cancel correctly.
- [ ] NPCs complete a full in-game day without freezing, teleporting, or path-failing (24 h accelerated run).
- [ ] Prompt never appears for an invalid target; no double-trigger.
- [ ] Interaction never leaves the character misaligned > 10 cm from the warp target.

---

## S05 — Motion-matched animation & traversal
**Objective:** replace the temporary animation with the real architecture, and add the traversal vocabulary the world needs.
**Assets:** **the animation library (doc 09 §6) — this is the long-lead item; if it is licensed, integrate here; if authored, this stage is 14+ weeks.**
**UE systems:** Pose Search schema + database, Chooser, Motion Matching node, Control Rig (foot/hand IK), montage slots, warp targets, traversal component.
**Implementation:**
1. Build the MM database from the library; trajectory + pose features; gait bands per doc 09 §1.
2. Foot IK (pelvis solve first), hand IK, weapon socket alignment.
3. Traversal: vault, mantle, ladder, ledge shimmy, squeeze, slide, fall/land — all with warp targets and 0.2 s cancellation.
4. Upper/lower body separation for actions and medical animations.
**Test / Gate G05:**
- [ ] T-202 no joint pop > 0.08 across a 5-minute scripted traversal.
- [ ] T-203 100% of traversal actions cancel cleanly when the target is invalid.
- [ ] T-204 foot penetration ≤ 2 cm on 6 terrains.
- [ ] T-201 heel slip ≤ 6 cm/30 s at all gaits.
- [ ] 100% of one-shots interruptible per spec.

---

## S06 — Combat core
**Objective:** a fight that is a negotiation, not a damage race.
**Assets:** 2 weapon meshes (short sword, spear), 1 armour set, 3 attack sets, 2 hit reactions, 1 death set.
**UE systems:** ability/task architecture (Gameplay Ability System or a custom lightweight action system — decision recorded in `docs/standards.md`), stamina, hit detection (sweep-based, not animation-notify-only), directional damage, block/parry windows.
**Implementation:**
1. Attack data assets per class (doc 08 §3) driving speed/reach/damage/recovery.
2. Hit resolution with hitzones + armour absorb + angle mod (doc 08 §4).
3. Parry window, riposte, shove, disengage; the Winded state.
4. Ragdoll on death (Chaos) with a settle.
**Test / Gate G06:**
- [ ] TTK vs. a dummy infantry within the doc 08 §10 targets.
- [ ] Parry window measured at 0.22 s ± 1 frame on 3 input devices.
- [ ] Armour absorb values verified numerically (a scripted hit matrix test, 24 assertions).
- [ ] No attack can hit through a wall (sweep + occlusion test).
- [ ] Stamina exhaustion produces the correct penalty and recovers correctly.

---

## S07 — Enemy archetypes, stealth, group fights
**Objective:** eight distinct opponents and a detection model that reads the environment.
**Assets:** 5 enemy body variants, 3 weapon sets, archer bow + arrow, 1 mounted enemy (stub until S08).
**UE systems:** behaviour trees + utility scoring, `AOTCombatDirector` (attack tokens), perception (sight/hearing), `AOTStealthComponent`, morale.
**Implementation:**
1. Archetype behaviours per doc 08 §5; max-attacker tokens; circle/flank/hold.
2. Stealth: visibility × light × cover × crowd × dust; noise by surface; alert ladder with decay.
3. Morale, rout, surrender (a real state with consequences).
4. Crime report: witness → guard anchor → watch attention.
**Test / Gate G07:**
- [ ] All 8 archetypes behave distinguishably in a recorded 60 s encounter each (behaviour assertion, not vibes).
- [ ] 1v1 win 85% / 1v3 win ≤ 35% in scripted bot playtests.
- [ ] Max attackers never exceeds 2 open / 1 corridor.
- [ ] **T-308:** running on limestone is provably louder than walking on sand (noise radius ratio ≥ 2.0).
- [ ] Surrender state reachable and correct consequences fire.

---

## S08 — Horse & mounted movement
**Objective:** a horse with weight, will and stamina.
**Assets:** rigged horse + 6 gait clips + tack (blocked if unavailable — see doc 16 §6 #5).
**UE systems:** custom pawn/vehicle-less controller, 4-trace IK feet, rider attach + leg IK, Chaos capsule, Niagara hoof contacts, audio hooks.
**Implementation:** doc 10 in full — gaits, transitions, stamina vs. fatigue, terrain coupling, grade gating, calm/will, mount/dismount, mounted combat (one-handed arc, lance, rear).
**Test / Gate G08:**
- [ ] T-401 stopping distance 7.4 m ± 0.8.
- [ ] T-402 no invalid gait transitions under any input pattern.
- [ ] T-403 the full map cannot be crossed at gallop (refusal fires).
- [ ] T-404 no foot penetration into the horse mesh on 6 terrains.
- [ ] T-405 Eagle Pass refusal + water refusal trigger.
- [ ] T-406 calm reactions from the 5 defined stimuli only.

---

## S09 — Weather & dust
**Objective:** the air becomes a character.
**Assets:** 6 Niagara systems + `M_DustParticle`, wind MPC, wetness material function, sandstorm fog profile.
**UE systems:** Niagara (GPU), MPC global wind, weather subsystem, material parameter collections, fog volumes, shelter volumes.
**Implementation:** doc 12 in full, including the 6 layers, the response table, sandstorm rules, and the tier scalability matrix.
**Test / Gate G09:**
- [ ] T-601 particle counts within tier budget in a 5-minute capture.
- [ ] T-602 all layers follow wind changes within 0.8 s.
- [ ] T-603 sandstorm visibility 90 m ± 15 m; shelter removes exposure in ≤ 3 s.
- [ ] T-604 exactly 4 hoof bursts per gait cycle.
- [ ] T-606 Low tier ≥ 55 fps during a storm.

---

## S10 — Physics, props, limited destruction
**Objective:** the world has weight without being a physics toy.
**Assets:** pots, crates, barrels, stools, cloth banners, breakable door, rubble pieces.
**UE systems:** Chaos, `BP_PhysicsProp` base, pre-fractured meshes, physical animation on characters, Niagara debris, WPO cloth for banners.
**Implementation:** whitelist props (doc 01 §11); sleep/wake by proximity; break thresholds emit noise + loot; banner/flags via WPO; hero cloth via Chaos Cloth (3 assets max).
**Test / Gate G10:**
- [ ] No prop simulates beyond 30 m (assertion over a 10-minute session).
- [ ] Breakable props never leave quest items unreachable.
- [ ] Physical animation blends out cleanly (no permanent ragdoll).
- [ ] Physics cost ≤ 0.4 ms in the busiest market.

---

## S11 — NPC life sim, factions, reputation
**Objective:** the city runs without the player, and remembers what the player did.
**Assets:** 42 schedule assets, 90 anchors, 14 paired loops, crowd VAT sets.
**UE systems:** timetable data assets, T0/T1/T2 tiers, promotion/demotion, flow fields, faction/reputation subsystem, witness/crime events.
**Implementation:** doc 13 and doc 04 in full, including the reason-string emission on every reputation change and the journal's reason list.
**Test / Gate G11:**
- [ ] T-701 no visible pop on tier transitions.
- [ ] T-702 AI tick ≤ 1.5 ms at the busiest hour.
- [ ] T-703 timetable validator: every anchor populated in its declared hours.
- [ ] T-704 sandstorm sheltering ≥ 80% in 2 minutes.
- [ ] T-705 bark repetition < 1/6 min.
- [ ] T-706 zero visible teleports.
- [ ] Reputation: the doc 04 §5 table fires exactly (table-driven test, 7 actions × 5 axes).

---

## S12 — UI, journal, map, codex, cinematics
**Objective:** an interface made of ink and brass, and the first authored scene.
**Assets:** UI atlas, vellum/ink textures, a codex illustration set (subset), font licences.
**UE systems:** UMG, CommonUI, the diegetic map as a 3D object, Sequencer + Level Sequences, camera rails, dialogue camera framing.
**Implementation:** doc 15 in full; also the audio-hook subsystem from doc 01 §19 (categories + event ids only, silent).
**Test / Gate G12:**
- [ ] T-901 all screens at 4 aspect ratios.
- [ ] T-902 full input-mode matrix (KBM/gamepad, all holds toggled).
- [ ] T-904 no HUD overlap in 7 states.
- [ ] T-907 every codex entry has an attested/reconstructed flag.
- [ ] One 90-second authored scene plays with real gameplay characters, no camera clipping, interruptible where the design requires.

---

## S13 — **VERTICAL SLICE INTEGRATION** (the decision gate)
**Objective:** 45 minutes that a stranger would call a game. Contents:
- One Jerusalem district (the Damascus Gate market + dyers' lane + 6 interiors).
- One road out to Bayt Samīn ✦ with a horse, a dust event, and a night.
- One fortress interior stub (for combat).
- **M3, M5, Q01** (one full mission, one full road mission, one side quest).
- Complete 24 h cycle, one sandstorm, one combat encounter per archetype (4 of 8), horse travel, full HUD, journal, codex with 10 entries, save/load.
**Build:** shipping-config packaged build, profiled on all 4 tiers.
**Test / Gate G13 — the real gate:**
- [ ] 5 external playtesters complete the slice unaided.
- [ ] ≥ 4/5 describe the world as "alive"/"a real place" unprompted (recorded, not leading questions).
- [ ] ≥ 4/5 can explain a consequence they caused.
- [ ] 60 fps on recommended tier in the market; 30 fps floor on minimum tier.
- [ ] Save/load round-trips all slice state (missions, reputation, time, inventory, NPC schedules).
- [ ] Zero P0/P1 bugs; documented P2 list with owners.
- [ ] Decision: proceed to S15 (breadth), or iterate S02–S12 (expected: one iteration).

**This gate is where the project should be judged.** Everything after it is multiplication — and if the slice is not convincing, multiplying it produces four times the disappointment.

---

## S14 — Performance hardening & re-baseline
**Objective:** turn the slice's numbers into a real, defensible budget.
**Implementation:** profile all 6 benchmark scenes on all tiers; re-baseline doc 17; fix the top 10 hotspots; add the CI perf gate; verify Low-tier visual acceptability; add HLODs and streaming tuning.
**Gate G14:** budgets exceeded on no scene; CI perf gate green for 5 consecutive builds; memory regression baseline recorded.

---

## S15 — City build-out (Jerusalem)
**Assets:** the Levantine city kit, market kit, interior kit ×4 wealth tiers, sacred-edge dressing.
**Implementation:** 12 quarters (doc 07), 40 interiors, the tunnel/cistern network, gates with policy, rooftop routes, view distances.
**Gate G15:** 12/12 quarters traversable and populated; 90 anchors live; the city reads correctly from the Mount of Olives ridge at 600 m; the historical review checklist (doc 07 §9) signed off.

---

## S16 — Regions R2/R3/R4
**Assets:** desert rock/sand materials, frontier kit, fortress kit, village kit, coastal kit.
**Implementation:** terrain, roads per doc 06 §3, 4 fortresses, 9 settlements, 5 discovery sets, weather region gates.
**Gate G16:** every region traversable on foot and horse; every road has a non-road alternative; 100% of landmarks match `DT_Landmarks` with correct fiction flags; streaming hitch rule holds across the full road network (T-1004).

---

## S17 — Mission content, Acts I & II
**Implementation:** M1–M10, Q01–Q24 with full dialogue, cameras, consequences wired to the flags table (doc 05 §6).
**Gate G17:** 10/10 main missions and 24/24 side quests completable, each passing its own acceptance list; every flag in the propagation matrix provably written and read; the consequence test suite (table-driven, doc 19 §4) green.

---

## S18 — Act III, battle plain, siege, endings
**Implementation:** M11–M16, R5 battle plain, the siege space, Q25–Q32, three endings with 42 epilogue assertions from the ransom list.
**Gate G18:** all three endings reachable and correct; M12 asserts the battle outcome cannot be changed by the player; the respect volumes (sacred sites) verified non-violable; M14 timer pausable and its 42 epilogue lines verified.

---

## S19 — Audio hook binding, polish, certification
**Scope:** bind *event hooks* to the audio subsystem (still no assets produced — that is a separate stage, per the brief); final polish; accessibility certification (doc 15 §7); platform TRC/TCR pass; localisation layout (ar/en/fr).
**Gate G19:** accessibility matrix complete; localisation layout clean; zero P0; performance gates green; historical review signed; **and the audio stage is unblocked with a documented event catalogue** for the later sound/voice production.

---

## What would make me stop and re-plan

1. **S00 cannot obtain the binaries** → the asset plan stays provisional; S01–S12 proceed (they do not need them), but S15/S16 art direction is at risk and must be re-validated before mass production.
2. **S05's animation library cannot be licensed or authored in time** → the whole project's feel is at risk; the mitigation is to reduce the weapon count from 11 to 6 and the traversal set by a third, and to *say so* rather than ship a sliding character.
3. **G13 fails twice** → the concept's density assumption is wrong; re-scope to a smaller, denser city and one region, and cut Acts II/III's second half to protect quality.
