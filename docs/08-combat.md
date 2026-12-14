# 08 — COMBAT DESIGN
### THE AGE OF THE EAGLE

**Combat thesis.** A fight is a negotiation with stamina, reach, footing and friends. The player wins by *refusing* bad fights, not by out-damaging. Target: a competent player wins 1v1 reliably, 2v1 with effort, 3v1 by using terrain, and never wins 5v1 in the open.

---

## 1. Stance and control model

Three stances, switched instantly (no animation lock): **Guard** (default, weapon ready), **Low** (crouched guard for stealth approach and dagger), **Open** (aggressive, faster attacks, no block — high risk). Stance changes the attack table and the block geometry.

**Input map (Enhanced Input):**
| Action | Note |
|---|---|
| Light attack | chains 1→2→3 within a weapon-specific window |
| Heavy attack | longer wind-up, guard-breaks, huge stamina cost |
| Directional modifier + attack | high / mid / low / thrust (weapon-dependent) |
| Block (hold) | drains stamina per absorbed hit; direction-sensitive |
| Parry (tap, in a 0.22 s window) | the skill ceiling; opens a 1.2 s riposte |
| Dodge (direction) | costs 18 stamina; i-frames 0.18 s, punishable on whiff |
| Shove | breaks guard posture, no damage, high stamina |
| Disengage (hold back + dodge) | the *taught* escape; enemy AI respects it |
| Sheathe/draw | affects movement speed and NPC reaction |

## 2. Stamina economy (the core number set)

Base: 100 max, 22/s regen when idle, 9/s when walking in Guard, **0 regen for 1.2 s after any attack, block-hit, or dodge**. Blocking a hit costs 8–26 depending on weapon class and angle. Armour adds a `Mass` term that reduces max stamina and regen:

| Loadout | Max stam | Regen/s | Move mult |
|---|---|---|---|
| Unarmoured cloth | 100 | 22 | 1.00 |
| Padded + mail shirt | 92 | 18 | 0.94 |
| Mail hauberk + helmet | 80 | 14 | 0.87 |
| Mail + coat-of-plates + helm | 68 | 10 | 0.79 |

At <25 stamina the character enters **Winded**: attacks are 30% slower, block is unreliable (25% chip-through), and a distinct breathing animation set plays. Winded is the game's real health bar.

## 3. Weapons (11 classes)

| Class | Reach (m) | Speed | Damage | Guard break | Notes |
|---|---|---|---|---|---|
| Dagger | 0.6 | very fast | low | none | ×2.4 damage from Behind/Undetected; stealth tool |
| Short sword (*sayf* pattern) | 1.0 | fast | medium | low | Karim's baseline |
| Curved sabre | 1.05 | fast | medium | low-mid | better on unarmoured, worse vs mail |
| Straight longsword | 1.15 | medium | medium-high | mid | Frankish; thrust-focused |
| Falchion/messer | 1.0 | medium | high | mid | cheap, brutal, poor reach |
| Spear | 2.1 | medium | medium | high | the best weapon in group fights; poor indoors |
| Lance (mounted) | 2.6 | — | very high | n/a | single-impact, then useless |
| Mace | 0.85 | slow | high | very high | anti-mail, low reach |
| Axe | 0.9 | slow | high | high | staggers shields |
| Shield (off-hand) | — | — | — | — | passive block arc + active bash |
| Bow | 30 m+ | draw 0.9 s | medium | n/a | stamina per draw; arrow drop modelled |
| Crossbow | 45 m | reload 3.2 s | high | n/a | F3/garrison only; no player use in Act I |

**Rule:** every weapon has one clear weakness listed in its UI card (reach, indoor, armour, stamina). No weapon is "best".

## 4. Armour model

Damage = `weapon.dmg × hitzone × armourAbsorb × angleMod × momentumMod`.
- **Absorb** by armour at hitzone: cloth 0.95, padded 0.8, mail 0.55 (slash) / 0.75 (thrust worse — mail is weak to thrust points) / 0.9 (blunt, mail barely helps), coat-of-plates 0.4 (blunt) / 0.6 (thrust).
- **Hitzones:** head (×2.0), neck (×2.4, small), torso (×1.0), arms (×0.72, can disable weapon arm for 4 s at high damage), legs (×0.8, can cause stumble), hands (×0.6).
- **Condition:** armour loses integrity per absorbed hit; at 0 integrity it provides half absorb and the visual torn/bloodied state. Repair at a workshop (Q11), cost in coin and in-game hours.

## 5. Enemy archetypes (8 + 3 story)

| # | Archetype | Health | Behaviour core | Counter-play |
|---|---|---|---|---|
| 1 | **Infantry** (spear/light) | 100 | probes, keeps 1.8 m, retreats when winded | close the distance, break the spear line |
| 2 | **Armored infantry** | 160, mail | advances, absorbs, heavy overhead | thrust, shove, stamina drain over time |
| 3 | **Shieldbearer** | 140 + shield 90 | turtle, blocks frontal, shield-bashes | flank, mace/axe, kick the shield |
| 4 | **Archer** | 70 | keeps 20–30 m, moves to line of sight, panics in melee | cover, close, use dust for concealment |
| 5 | **Mounted soldier** | 180 (rider) + horse | circles, charges, disengages | spear brace, horse-rear (see doc 10 §7), terrain |
| 6 | **Elite guard** | 220 | feints, parries, punishes whiffs | do not trade; bait a parry and use a shove |
| 7 | **Commander** | 200 | stays behind, buffs morale, calls retreat | morale-break kills the group |
| 8 | **Skirmisher** | 80 | throws, hit-and-run, uses obstacles | chase into a corner or ignore |
| B1 | **The Officer** (M15) | 260 | armoured, brutal, uses the crowd as a shield | evidence-based talk-down is possible |
| B2 | **Mounted champion** (M8 optional) | 240 | lance + sword, dismounts when horse is hurt | horse-targeting |
| B3 | **The Sergeant** (M12, optional) | 200 | desperate, fights dirty, will surrender | accepts surrender |

**AI architecture per archetype (doc 13 §4):** behaviour tree + utility scoring, with a shared `AOTCombatDirector` that limits simultaneous attackers (`MaxAttackers`: 2 in the open, 1 in a corridor) and issues "circle", "hold", "flank" tokens. This is what makes group fights readable and fair rather than a mob.

**Morale:** every enemy group has a morale value. Losing 50% of the group, losing the commander, being flanked, or taking a heavy wound reduces it. At zero, enemies rout (infantry/skirmishers) or surrender (elites/sergeants). **Surrender is a real state** — killing surrendered men has faction and regard consequences (doc 04 §5).

## 6. Feints, tells and readability

- Every enemy attack has a **tell**: a foot-plant, a shoulder drop, a weapon-angle change, minimum 0.28 s before impact.
- Feints exist only on Elite/Commander archetypes, and their feint tell is *different* (a hesitation at the wind-up apex), never a random animation cancel.
- Player attacks have honest wind-ups; there is no input-mashing combo inflation.
- **Hitstop:** 40 ms on light, 80 ms on heavy, 0 on blocks (blocks get a spark, a sound hook, and a stamina flash instead).

## 7. Stealth and detection

**Visibility model** (`UAOTStealthComponent`, per-NPC):
```
visibility = base(crouch 0.35 / walk 0.6 / jog 0.85 / sprint 1.0)
           × lightFactor (0.45 in deep shade … 1.25 in direct sun/ torchlight)
           × coverFactor (0.3 behind hard cover … 1.0 exposed)
           × crowdFactor (0.55 in a dense crowd, if dressed appropriately)
           × dustFactor (0.6–0.85 during dust/sandstorm outdoors)
noise      = gaitNoise × surfaceNoise(stone 1.4, dirt 1.0, sand 0.6, rubble 1.15, water 1.3)
detectionRate = visibility × noise × distanceFalloff × archetypeAlertness
```
**Alert ladder:** Unaware → Suspicious (stops, turns, barks) → Searching (moves to last known, checks cover, 25 s) → Alarmed (calls, +1 patrol) → Combat. Decay: Suspicious→Unaware 8 s, Searching→Suspicious 30 s, Alarmed→Searching only after losing the player for 20 s.

**Disguise:** the M9 system is a lightweight version — garments set a `PerceivedFaction` which modifies *initial* detection and dialogue options, never combat stats. Bad disguise reveals itself through an accent check (dialogue) rather than a meter.

**Environment coupling (must be tested):** darkness, dust, crowds and surface all measurable; running on limestone paving must be provably louder than walking on sand (doc 19 test T-308).

## 8. Environmental combat

- Ledges (shove an enemy off — non-lethal, disabling), stairs (reach advantage to the higher fighter), narrow alleys (limits MaxAttackers to 1), market stalls (breakable, create noise and debris), water (slows movement, ruins bowstrings), doors (bottleneck, breakable), fire (a hazard the player can create at a brazier; no fire-spreading simulation, only authored volumes).
- **No fantasy:** nothing glows, no slow-motion finishers except one authored per-boss cinematic, no executions that teleport the player.

## 9. Damage feedback and death

- Directional damage indicator (arc, not a red screen edge), blood decals capped at 64 per frame budget with a ring buffer, wound states (3 levels per limb) that change animation flinch intensity.
- Player death: no checkpoint spam. Reload to a **mission-aware soft checkpoint** (typically the last *conversation*, not the last doorway). Death screen is a period-style line, no "You Died" bombast.
- Enemy death: ragdoll with a settle-and-fade at 12 s, corpse loot prompt, and a persistent "this person has a name" tag for the ~40 named non-speaking NPCs.

## 10. Combat balance targets (QA gates)

| Metric | Target |
|---|---|
| TTK, player vs. Infantry (light blade) | 4.5 s ± 0.8 |
| TTK, Infantry vs. player (unarmoured) | 9 s ± 1.5 (player has more health than damage) |
| 1v1 win rate, competent playtest | ≥ 85% |
| 1v3 win rate, open ground | ≤ 35% |
| Parry window forgiveness | 0.22 s (Balanced), 0.30 s (Story) |
| Stamina regen delay after action | 1.2 s |
| Max simultaneous attackers | 2 (open) / 1 (corridor) |

## 11. What combat is *not*

No combo score, no loot rarity combat bonuses, no elemental damage, no abilities on cooldown, no ultimate, no enemy health bars floating over non-boss enemies (bosses get a thin period-styled bar at the bottom), no critical-hit numbers.
