# 09 — MOVEMENT AND ANIMATION SPECIFICATION
### THE AGE OF THE EAGLE

**Target architecture:** UE5 Motion Matching (Pose Search + Chooser) for humanoid locomotion, with authored montages for one-shots. Horses use an authored state machine (doc 10) because motion matching a quadruped with rider IK is not the right first investment.

---

## 1. Movement model

**Character capsule:** 34 cm radius × 178 cm half-height in Guard; 34 × 120 when crouched; 30 × 60 when crawling. Step height 45 cm, walkable slope 45°, slide slope > 55°.

| Mode | Speed (cm/s) | Stamina | Noise | Notes |
|---|---|---|---|---|
| Crouch-walk | 90 | 1.5/s | 0.25 | stealth default |
| Crawl | 55 | 2.5/s | 0.2 | requires ≤ 60 cm clearance |
| Walk | 160 | 0 | 0.55 | |
| Jog | 340 | 0 | 0.85 | default traversal |
| Sprint | 560 | 6/s | 1.0 | |
| Strafe (Guard) | 190 lateral | 0 | 0.7 | |
| Backward (Guard) | 150 | 0 | 0.6 | |
| Climb | 110 | 4/s | 0.5 | only on `Climbable` surfaces |
| Horse gait (doc 10) | 200–1,450 | — | — | |

**Acceleration & deceleration:** 900 cm/s² ground accel, 1,400 decel, 0.12 s turn-rate blend (character rotates to velocity direction over 90–140 ms; Guard mode uses orientation-based strafing). **No instant velocity changes.**

**Weight coupling (must be measurable):** the `Mass` term from doc 08 §2 multiplies max speed (`0.79–1.00`), accel, and jump height; and adds inertia to stopping (a mail-clad character overshoots ~35 cm and has a 3-frame heavier plant animation).

**Terrain coupling:**
| Surface | Friction | Speed mult | Slide |
|---|---|---|---|
| Sand | 0.55 | 0.92 | on slopes > 38° |
| Dirt | 0.75 | 1.00 | — |
| Limestone paving | 0.90 | 1.02 | — |
| Rubble/scree | 0.60 | 0.80 | micro-slides |
| Wet stone | 0.45 | 0.85 | > 30° |
| Wood | 0.70 | 0.95 | — |
| Water (shallow) | — | 0.65 | — |

**No foot sliding:** locomotion speed is authored to the animation's root-motion stride length, and the `MaxAcceleration` is clamped per gait so that the capsule cannot outrun the pose. QA test T-201 measures heel-slip in cm across a 30 s recorded run and fails above 6 cm total.

## 2. Traversal set

| Action | Trigger | Constraint | Animation |
|---|---|---|---|
| Vault | forward + jump at waist-height obstacle | height ≤ 100 cm, depth ≤ 120 cm | 3 vault variants by height |
| Low climb | jump at chest-height obstacle | ≤ 150 cm | mantle |
| Wall climb | interaction prompt on `Climbable` (walls with handholds, rough stone, ladders) | authored climbable surfaces only | 2 cycles + turn + top-out |
| Ledge cross | shimmy on narrow footing | width ≤ 350 cm | lateral shimmy, 2 speeds |
| Ladder | interaction | vertical only | climb up/down, 2 speeds |
| Squeeze | walk into a narrow gap | gap ≥ 45 cm | side-step squeeze |
| Slide | crouch while sprinting downhill on slope ≥ 25° | slope-driven | slide with 1.2 s recovery |
| Fall & land | — | fall < 3 m = land; 3–6 m = heavy land + damage; > 6 m = ragdoll + injury | 4 landings by height/direction |
| Balance beam | automatically on ledge width ≤ 40 cm | — | balance walk, wind sway |

**Rule:** the player never teleports vertically. Every climb is animated; every ledge grab has a hand-plant.

## 3. Animation state architecture

```
ABP_Karim
├── Locomotion (Motion Matching: Pose Search DB, 2.4 GB target, 28 min of authored motion)
│    ├── poses: idle/walk/jog/sprint/crouch/crawl/strafe/backward/turns/slopes/stairs
│    ├── trajectory: 0.3 s history, 0.5 s prediction
│    └── Chooser: by stance, weapon, armour mass, surface, speed band
├── Traversal layer (montage slots + warp targets)
├── UpperBody overlay (weapon actions, medical actions, interactions) — additive, bone-space mask from spine_02 up
├── Hit reactions (additive, physical animation on spine/arms)
├── Ragdoll transition (Chaos, blend 0.18 s)
└── Facial layer (hero only, additive, 60-blend shape set)
```

**Blend standards:** locomotion↔combat 0.18 s; stance change 0.12 s (no lock); draw/sheathe 0.55 s (interruptible at 0.3 s); hit reaction 0.1 s in / 0.25 s out.

## 4. Inverse kinematics

- **Foot IK:** line-trace per foot from the pelvis, pelvis offset solved first (max drop 22 cm), foot rotation aligned to normal (max 40°), with a "locked" state when the animation plants. Disabled above 350 cm/s to save cost; enabled on stairs and slopes always.
- **Hand IK:** weapon two-hand grip alignment (left hand to a `GripTarget` socket on the weapon with a 6 cm tolerance), ladder rungs, wall-climb holds, interaction warp targets.
- **Weapon attachment:** sockets on the skeleton with a per-weapon offset data asset; drawing from the back/scabbard uses a hand-off montage (no floating swap).
- **Aim offset:** additive spine/neck aim toward the camera in Guard and bow-draw; ±55° yaw, ±30° pitch, blended out during attacks.

## 5. Root motion policy

Root motion **on** for: attacks, dodges, vaults, climbs, mount/dismount, all horse locomotion, cinematic warps.
Root motion **off** for: base locomotion (motion matching drives the capsule), strafing in Guard, and any state where the player must retain precise control (crowd navigation).

## 6. Animation content budget

| Set | Clips | Source plan |
|---|---|---|
| Locomotion MM database | ~420 poses-clips (28 min) | mocap or licensed library; **not** available in repo |
| Combat, 11 weapon classes | 11 × (3 light + 2 heavy + 2 block + 1 parry + 2 dodge + 1 shove) ≈ 121 | must be authored |
| Traversal | 34 | authored |
| Medical/interaction | 26 | authored (signature set for Karim) |
| Horse + rider | 32 | authored (doc 10) |
| Crowd/ambient | 48 | shared library |
| Facial | 8 hero roles × 24 expressions | MetaHuman-class or FACS solve |

**Honest statement:** the repository contains **no animation assets**. Every clip above is missing and is the single largest content risk in the project (doc 16 §6, doc 18 S05).

## 7. Animation quality gates

- T-201 heel slip ≤ 6 cm / 30 s.
- T-202 no animation pop > 0.08 in any joint's normalised rotation across a 5-minute automated traversal script.
- T-203 every traversal action has a fail-safe: if the warp target is unreachable, the action cancels within 0.2 s and returns control.
- T-204 foot IK never penetrates ground by > 2 cm on the 6 test terrains.
- T-205 all one-shots interruptible per the spec table (no "stuck in animation" states).
