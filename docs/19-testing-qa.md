# 19 — TESTING AND QUALITY ASSURANCE PLAN
### THE AGE OF THE EAGLE

**Principle:** every design claim in this corpus has a test with a number in it. If a claim cannot be tested, it is marketing, and it is removed.

---

## 1. Test levels

| Level | What | When | Owner |
|---|---|---|---|
| L1 **Unit / data validation** | data tables schema-valid, every item reachable, every codex entry flagged, every flag written is read | every commit (CI) | engineering |
| L2 **System** | one system's contracts (AI tick, particle counts, IK penetration, stamina math) | every build (CI on 6 benchmark scenes) | system owners |
| L3 **Feature** | a stage's acceptance gate (doc 18 gates G00–G19) | stage close | feature owner |
| L4 **Integration / play** | missions end-to-end, consequence propagation, save/load | weekly + every milestone | QA |
| L5 **Experience** | external playtests: is it legible, alive, fair, respectful | milestones (G13, G17, G18) | design lead |
| L6 **Historical & ethical review** | accuracy, portrayal, anachronism, respectful representation | each content drop | historical reviewer + narrative lead |

## 2. Automated test catalogue (the ones that must exist)

### Data validation (L1)
- `T-101` Every `DA_ItemDefinition` has mass, category, icon, model, and either a use action or a `nonusable` tag.
- `T-102` Every codex entry has `Attested | Reconstructed | Fiction` plus a source field.
- `T-103` Every mission id in `DT_Missions` has a unique id, a location anchor that exists, and at least one non-combat solution (except the flagged M12).
- `T-104` Every consequence flag written by a mission is read by at least one other asset (no orphan flags).
- `T-105` Every schedule anchor is referenced by ≥ 1 role; every role's hours sum to 24.
- `T-106` No asset path outside `/Game/AOT/**`; no spaces in any path.
- `T-107` Every weapon class has the full animation set count declared in doc 09 §6.

### Systems (L2)
| Id | Test | Threshold |
|---|---|---|
| T-201 | Heel slip over 30 s recorded run, per surface | ≤ 6 cm |
| T-202 | Max joint rotation delta per frame (5-min traversal script) | ≤ 0.08 normalised |
| T-203 | Traversal cancellation on invalid target | 100%, ≤ 0.2 s |
| T-204 | Foot IK ground penetration, 6 terrains | ≤ 2 cm |
| T-301 | TTK matrix (player vs. 8 archetypes, 11 weapons) | within doc 08 §10 |
| T-302 | Armour absorb matrix | exact match to table, 24 assertions |
| T-303 | Parry window measured | 0.22 s ± 1 frame, 3 devices |
| T-304 | Attack-through-wall | 0 occurrences in 200 scripted swings |
| T-305 | Max simultaneous attackers | ≤ 2 open / ≤ 1 corridor, 0 violations |
| T-306 | Morale → rout threshold | fires at defined values, 8 archetypes |
| T-307 | Surrender state reachable + consequences fire | 100% |
| T-308 | Surface noise ratio: sprint on limestone vs. walk on sand | ≥ 2.0 |
| T-401 | Horse gallop→halt distance | 7.4 m ± 0.8 |
| T-402 | Invalid gait transition count | 0 |
| T-403 | Full-map gallop traverse | must fail (refusal fires) |
| T-404 | Rider foot penetration into horse | 0 on 6 terrains |
| T-405 | Refusals (pass, water) | 100% trigger |
| T-406 | Horse calm stimuli | exactly 5 sources, no others |
| T-501 | Timelapse luminance pop | ≤ 6%/frame |
| T-502 | Lantern staging ramp | 2.5 s ± 0.3 |
| T-503 | Night door identification at 8 m | pass by 3 testers at 1080p |
| T-601 | Particle count vs. tier budget (5-min capture) | ≤ 100% |
| T-602 | Dust wind-follow latency | ≤ 0.8 s |
| T-603 | Sandstorm visibility | 90 m ± 15 m |
| T-604 | Hoof bursts per gait cycle | exactly 4 |
| T-605 | Emitters beyond cull distance | 0 |
| T-701 | T1↔T2 pop | 0 visible |
| T-702 | AI tick in busiest hour | ≤ 1.5 ms |
| T-703 | Timetable coverage validator | 100% anchors |
| T-704 | Sandstorm sheltering | ≥ 80% in 120 s |
| T-705 | Bark repetition | < 1 per 6 min per NPC |
| T-706 | Visible teleports | 0 |
| T-707 | Crime report spam | exactly 1 per witness |
| T-801 | Item reachability + sellability | 100% of intended |
| T-802 | Economy exploits (12 scripted loops) | 0 infinite/negative |
| T-803 | Skill gain sources | only intended actions, 0 false positives |
| T-901–907 | UI (see doc 15 §10) | as specified |
| T-1004 | Streaming hitch during full road traverse | no frame > 2× budget |

### Performance (L2, per tier)
- 6 benchmark scenes × 4 tiers, captured by the harness every CI build; budget breach > 10% for 3 runs fails the build.
- `memreport -full` compared to baseline; 5% regression fails.

## 3. Feature gates (L3)

Each stage gate in doc 18 is a checklist that must be *evidenced* — a test log, a capture, a measurement — not asserted in a chat. The stage is not closed until the evidence is attached to the milestone.

## 4. Integration & consequence testing (L4)

- **Mission walkthrough matrix:** each main mission tested in ≥ 3 playstyles (non-violent, stealth, combat) and, where applicable, in both "success" and "soft-fail" states.
- **Consequence suite (table-driven):** for every row in doc 05 §6's propagation matrix, an automated test writes the flag via the intended action and asserts every reader observes it. **Total: 12 flags × their readers.**
- **Save/load integrity:** save at 20 fixed points (mid-mission, mid-dialogue, mid-combat, mid-ride, during a sandstorm, inside a tunnel, at night), reload, and assert: player state, inventory, reputation, faction posture, time of day, weather state, mission state, NPC schedule positions, ransom list, and physics props' settled positions. Any divergence is a P1.
- **Long-run stability:** 8-hour automated session (idle in market, then a scripted route) — memory must plateau within 2% after hour 2, no actor leaks (`obj list class=`), no Niagara leaks.

## 5. Historical and ethical review (L6) — the gate this project cannot skip

Run before every content drop, signed by a named reviewer. Checklist:

1. **Attested vs. invented** — every place and person in the build is flagged in data; the codex states which is which.
2. **No invented private speech by real historical figures.** Any line by Saladin, Balian, etc. is a paraphrase of a recorded position, cited in the codex entry for that scene.
3. **No real figure assigned fictional atrocities, affairs, or secret motives.**
4. **Anachronism sweep** — the review checks: no gunpowder, no plate armour beyond coat-of-plates, no Gothic tracery, no Ottoman gates/minarets, no 19th–20th-c. dress, no Spanish monuments as Levantine buildings, no windmills, no neoclassical forms.
5. **Sacred sites** — exterior-only rule and 40 m respect volumes verified in-game; no violence, loot, or parkour in them.
6. **Civilian representation** — communities have labour, disagreement, worship, family and fear; no group is a monolith; no group is only a victim or only an aggressor. Checked by reading every NPC line tied to a community.
7. **Dress and body** — no sexualised meshes; period-plausible garments; the audit explicitly checks imported assets for this.
8. **Language** — Arabic script correctly shaped and RTL; transliteration consistent (one scheme, documented); no misuse of religious terms as exclamations.

**Failure of any item blocks the drop.** This is not a polish pass.

## 6. Playtest programme (L5)

| Milestone | Participants | Method | Success criteria |
|---|---|---|---|
| G13 slice | 5 external, mixed experience | 45-min observed session + post-interview | 4/5 "alive", 4/5 explain a consequence, 5/5 complete unaided |
| G17 mid | 12 | 90-min session, telemetry + interview | mission comprehension, no stuck states, faction legibility |
| G18 late | 20 | full critical path | completion within 35–45 h, ending comprehension, no P0 |
| Continuous | 3 internal daily | "does it feel right" | subjective, logged, not gated |

Playtest rules: **no leading questions**, record sessions, log every moment a tester is confused for > 10 seconds, and treat confusion as a design bug (not a player failure).

## 7. Bug severity and exit criteria

| Severity | Definition | Fix requirement |
|---|---|---|
| **P0** | Crash, save corruption, progression blocker, respect-volume violation | fix before any build ships |
| **P1** | Mission-breaking, consequence not firing, AI freeze, perf budget breach | fix before milestone close |
| **P2** | Visual/audio/animation glitch, minor nav issue | scheduled, may ship with a known-issues note |
| **P3** | Cosmetic | backlog |

**Exit criteria for a release candidate:** 0 P0, 0 P1, P2 under a documented cap with owner and date, all gates G00–G19 evidenced, historical review signed, accessibility matrix complete, performance green on all 4 tiers for 5 consecutive builds.

## 8. What this QA plan refuses to do

- It does not accept "tested by playing it for a bit" as evidence.
- It does not accept a claim that a feature works because the code exists.
- It does not accept screenshots as proof of performance.
- It does not accept "historically accurate" without a cited source class and a named reviewer.
