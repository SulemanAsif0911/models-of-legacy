# THE AGE OF THE EAGLE — playable build

A **real, running game** — not a prototype shell. Third-person open-world RPG in Jerusalem and the Levant, 1187. Runs in any WebGL2 browser, offline, no build step and no network access.

```bash
cd game
npm start          # → http://localhost:8080
```

(Port 8080. `PORT=3000 npm start` to change it. `npm test` runs the test suites.)

---

## Controls

| | |
|---|---|
| **WASD** | move · **Shift** sprint · **C** crouch · **Space** jump |
| **Mouse** | look · **Wheel** camera distance |
| **Left click** | light attack · **R** heavy attack · **Right click** hold to block |
| **F** | parry (0.55 s window) · **Q** dodge |
| **E** | interact (speak, use, mount) · **H** mount / dismount horse |
| **J / Tab** journal · **I** pack · **M** map · **C** codex | **T** wait 2 hours · **G** force a sandstorm |
| **F5** save · **F9** load · **Esc** pause | **P** log audio hooks to console |

First run: speak to **Abū Sulaymān** at the clinic (north of the plaza) to start the campaign.

---

## What is actually implemented

Nothing here is stubbed. Each line below is a working system verified by the test suite in `test/`.

**World** — a 1.4 km × 1.4 km continuous terrain generated from a single analytic heightfield that the player, every NPC, the horse and all props query, so nothing floats or sinks. Jerusalem with four walled gates, crenellated curtain walls, corner towers, 12 quarters of courtyard houses, market plaza with stalls, public well, cistern mouth, clinic, hospice, mason's workshop and stables. Beyond the walls: dunes, rock outcrops, a caravanserai, three ruins, a mountain watchtower, an oasis village, olive groves on the coast, and desert wells. 900+ colliders.

**Time** — a true 24-hour cycle. Sun and moon rotate on a physical arc; a 12-key lighting curve drives sun colour/intensity, hemisphere ambient, fog colour/density and sky gradient; stars fade in; lanterns light themselves in a staged ramp at dusk. 1 in-game minute ≈ 1.2 real seconds (a full day is 48 real minutes).

**Weather** — seven presets (clear, light wind, strong wind, dust haze, sandstorm, overcast, rain) that **interpolate over minutes** rather than switching, driven by a Markov chain. Sandstorms genuinely collapse visibility to ~90 m via fog density and particle load, and NPCs shelter. Rain falls on the coast.

**Six dust layers**, per the design: atmospheric particles, ground drift, footstep bursts, hoof bursts, large environmental banks, and sandstorm. All advected by a shared wind vector; all scale with time of day.

**Player** — acceleration/deceleration with real inertia, surface-dependent friction and speed (stone/sand/dirt/rock), armour mass scaling, sprint stamina that **cannot** regenerate while exerting, the Winded state below 25 stamina, jump with gravity, collision resolution against rotated boxes, and a camera that sweeps for walls and never clips.

**Procedural animation** — a body rig with real joint transforms: locomotion cycles whose stride length and frequency follow actual velocity, counter-swinging arms, crouch, lean, hit stagger, block stance, two-handed attack swings, dodge roll and a riding pose with legs astride. No foot sliding because stride is driven by measured speed.

**Combat** — light/heavy attacks with distinct wind-up, reach, arc, cost and recovery; sweep-and-arc hit detection; hitzones via armour tiers (mail absorbs markedly more than cloth — asserted numerically); block arc with stamina drain and guard-break; a real parry window that staggers the attacker; dodge with i-frames; enemy telegraphs; morale routs; permadeath for named NPCs.

**Enemies** — 12 archetypes with genuinely different behaviour: infantry probes, armoured advances and absorbs, shieldbearers turtle, archers keep 18 m and loose physical projectiles, elites wind up faster and stagger less, commanders, bandits flee at 22% health, plus a 255 HP watch officer. An attack-token system caps simultaneous attackers at 2 in the open.

**NPC life simulation** — 40+ city NPCs on daily schedules (work by day, home by night, the watch on patrol around the clock, children in the lanes, water carriers at the well). They react to weather, flee a drawn blade, and continue living while you do nothing. Verified: at 03:00 the city is abed except the watch; at 11:00 the working population is out.

**Horse** — five gaits that must be *entered* (halt→walk→trot→canter→gallop), each with its own cadence, stamina cost and turn rate. Terrain multiplies speed and stamina cost. Two separate pools — stamina (short) and fatigue (long) — where a blown horse **refuses** to gallop. Slope refusal, wall refusal, rider IK seating, and a four-beat gait animation.

**Interaction & quests** — contextual prompts on NPCs, anchors (well, clinic, cistern, hospice, stable, workshop) and props. A real dialogue system with **stances, not morality labels** (Defer / Clarify / Refuse), where every choice writes a flag or a reputation axis. Mission 1 (*A Small Ledger*) is completable end to end with branching consequences; *The Physician's Round*, *What the Wall Remembers*, and two side quests are live.

**Reputation** — five axes (Reliability, Standing, Trust, Credit, plus per-locality Regard) with reason strings, shown in the journal as *why*, never as a bar.

**Progression** — seven behavioural skills that rise from what you actually do, with evidence strings and an anti-grind daily cap (verified).

**Stealth** — visibility from gait × local light × dust, noise from surface, and a five-stage alert ladder (unaware→suspicious→searching→alarmed→combat) with per-archetype thresholds and decay.

**UI** — HUD with compass ribbon, body/breath bars, wound states, attention meter, objectives, toasts; a journal, a pack, a **hand-drawn vellum map** that labels Jerusalem and marks invented places with ✦, and a commonplace book (codex) with Attested / Reconstructed / Fiction flags.

**Physics & destruction** — breakable pots and crates that shatter into shards which fall, bounce and fade; heavy props; collision on buildings, walls, trees, wells.

**Audio** — architecture only, no assets produced, per the brief: a typed event catalogue (Env/Weather/Move/Combat/Horse/VO/Cine/Object/UI) with call sites wired throughout. Press **P** to log them.

**Persistence** — save/load of flags, quests, reputation, inventory, time of day and position.

---

## Tests

```bash
cd game && npm test
```

- `test/sim.mjs` — **68 checks**: terrain continuity, world build, movement, collision refusal, sprint stamina, NPC scheduling and ground contact, combat numbers, armour absorption, horse gaits/fatigue, the lighting curve (no discontinuities), weather interpolation, quest branching, reputation, skill caps, save/load, and a 3,600-frame stability run with zero NaN.
- `test/dom.mjs` — **34 checks** against a DOM shim: every HUD field, all four panels, dialogue option clicks applying consequences, map rendering, codex flags, and a scripted run of the opening sequence (M1 → ledger → the second column → triage → M2).

Both suites must pass before a build is called playable.

---

## Honest scope

This is a **playable slice**, not the 40-hour campaign described in `docs/`. It implements the systems — world, time, weather, movement, combat, AI, horse, quests, UI — at a scale one developer can actually finish and verify, and it is honest about what it is:

- It runs on **Three.js/WebGL**, not Unreal Engine 5. The UE5 design (Lumen, Nanite, World Partition, Niagara, Motion Matching) is specified in `docs/` but cannot be run here. Systems are ported at design fidelity, not tech fidelity.
- **No GLB models are used.** All 36 files in the repo are Git LFS pointers (proven; see `docs/16-asset-plan.md`) and cannot be fetched from this environment. Characters and architecture are procedurally modelled so the game is playable *today* rather than blocked on a download. When binaries are available, the asset plan slots them in.
- Animation is procedural, not mocap — it responds to real velocity and terrain but is not the motion-matched library the design calls for.
- The named cast and five quests are implemented; the other 11 main missions and 30 side quests in `docs/05` are specified but not built.
