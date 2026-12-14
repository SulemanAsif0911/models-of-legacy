# 20 — PROJECT STANDARDS (appendix, not one of the 19 required documents)

Referenced by roadmap stage S01 (project skeleton) and S06 (ability architecture decision).

---

## 1. Naming and folders

```
/Game/AOT/
  Core/          GameMode, PlayerController, subsystems, interfaces
  Characters/    player, NPC bodies, hero characters
  Combat/        abilities, weapons, damage, director
  AI/            behaviour trees, perception, schedules
  World/         kits, terrain, anchors, landmarks
  UI/            widgets, fonts, atlases
  Audio/         event definitions only (no assets this phase)
  Data/          DA_/DT_ assets: items, missions, roads, schedules, budgets
  Debug/         console commands, test maps, probes
```

Prefixes: `BP_` Blueprint, `DA_` data asset, `DT_` data table, `NS_` Niagara system, `MI_` material instance, `M_` material, `MM_` master material, `ABP_` animation blueprint, `WBP_` widget, `L_` level, `AOT` C++ module prefix. Assets live only under `/Game/AOT/**` (enforced by test T-106).

## 2. Blueprint vs C++

- **C++:** subsystems (time of day, weather, factions, audio hooks), components (`Health`, `Stamina`, `Faction`, `Stealth`, `Surface`, `Interactable`), damage/hit resolution, AI perception core, save/load serialisation, performance probes.
- **Blueprint:** level actors, kit assembly, mission logic, UI widgets, animation blueprints, Niagara system wiring.
- **Data:** anything a designer tunes (item stats, mission packets, schedules, roads, budgets) is a `DA_`/`DT_` asset, never a hard-coded number. This is what makes the QA suites in doc 19 possible.

## 3. Ability architecture decision (S06 gate)

Two candidates were considered:
1. **Gameplay Ability System (GAS)** — battle-tested, replication-ready, network-agnostic; costs onboarding time and is heavy for a single-player-only project.
2. **Lightweight custom action system** — an `AOTActionComponent` with data-driven action definitions, a state machine, and stamina integration; simpler to read, no replication cost.

**Decision: the lightweight custom system**, because the game is strictly single-player, the action set is bounded (attacks, blocks, dodges, shoves, interactions, medical actions), and the combat model (stamina, hitzones, armour absorb) is a *custom* numeric model anyway — GAS would only supply the container. This decision is revisited if co-op is ever greenlit; the cost of switching later is concentrated in `AOTActionComponent`, which is deliberately thin.

## 4. Data contracts (must exist before content)

| Table/Asset | Owner doc | Consumer |
|---|---|---|
| `DT_Items` | 14 | inventory, economy, quests |
| `DT_Missions` | 05 | mission flow, journal |
| `DT_Roads` | 06 | world, AI, horse |
| `DT_Landmarks` | 06 | map, codex, streaming |
| `DT_Anchors` | 13 | schedules, AI |
| `DT_Schedules` | 13 | AI |
| `DT_Barks` | 13 | dialogue, ambient |
| `DA_TimeOfDay` | 11 | lighting, schedules, stealth |
| `DA_WeatherPresets` | 12 | weather, particles, AI |
| `DA_WeaponStats` | 08 | combat |
| `DA_PerfBudget` | 17 | CI harness |
| `DT_SoundEvents` | 01 §19 | all call sites (silent this phase) |

Rule: a system may not ship with hard-coded tuning values that belong to one of these tables.

## 5. Source control

- UE binary assets (`.uasset`, `.umap`) via Git LFS, with a file-type policy; GLB sources currently in LFS.
- Recommended split (doc 16 §7): move the >200 MB photogrammetry scans to external storage with a manifest, keep the repo clonable.
- One branch per stage, merged on gate pass; commit messages reference the stage id (`S05: foot IK pelvis-first solve`).

## 6. Debug and dev tooling expectations

Every system ships with:
- a console command to force its state (`aot.Time.Set 14.5`, `aot.Weather.Force Sandstorm`, `aot.Faction.Set Standing 40`);
- an on-screen debug draw (AI states, nav paths, perception cones, stealth visibility values, schedule anchors) behind `aot.Debug.*` CVars, disabled in shipping;
- a test map with 6 terrain test beds and the 6 benchmark scenes used by the perf harness.

## 7. Definition of Done (applies to every stage)

1. Feature implemented in the right layer (C++/BP/data) per §2.
2. Stage gate tests pass, with evidence attached.
3. Data-driven values live in the tables in §4.
4. Console command + debug draw exist.
5. Perf measured on all 4 tiers and inside budget (doc 17).
6. Documented: one page in `docs/impl/<stage>.md` — what was built, what was verified, what is still missing.
7. No `TODO` that hides a missing asset; missing assets are reported per doc 16 §6.
