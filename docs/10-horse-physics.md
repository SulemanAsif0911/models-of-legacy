# 10 — HORSE RIDING AND MOUNT PHYSICS
### THE AGE OF THE EAGLE

**Thesis:** a horse is not a car with legs. It has a will, a stamina reserve, a fear response, and a gait it must physically enter. The player's job is to *ask*, not to steer.

---

## 1. Gaits and base values

| Gait | Speed (km/h) | Stamina cost | Turning radius | Cantered stride | Transition time |
|---|---|---|---|---|---|
| Halt | 0 | regen 6/s | — | — | 1.4 s from walk |
| Walk | 6.5 | 0 | 2.2 m | — | — |
| Trot | 13 | 1.2/s | 3.4 m | — | 0.9 s |
| Canter | 22 | 3.5/s | 5.5 m | 3-beat | 1.1 s |
| Gallop | 40 | 8.5/s | 9.0 m (wide) | 4-beat, extended | 1.3 s |
| Hand-gallop (short burst) | 48 | 14/s | 11 m | — | 0.6 s, max 6 s |

**No instant gait change.** Each transition plays a gait-change montage and applies an accel curve (walk→trot 260 cm/s², trot→canter 210, canter→gallop 190). An input held during an invalid transition is *queued*, and the horse refuses some transitions when fatigued (visual: ear pin, head toss).

## 2. Stamina and fatigue (two separate values)

- **Stamina** (0–100): the short reserve. Gallop drains 8.5/s; recovery 4/s at trot, 7/s at walk, 9/s at halt.
- **Fatigue** (0–100, slow): accumulates while stamina is below 20 (`+2/s`) and from hard terrain; recovers only at halt with water, or overnight at a stable. Fatigue caps max stamina (`max = 100 − fatigue × 0.6`), lowers gait ceilings (at fatigue 70, gallop is refused), and increases stumble chance.

**Consequence:** the player cannot gallop from Jerusalem to the frontier. The map is sized so that a fully rested horse covers ~9 km at a mix of gaits, and the design deliberately puts a *reason* to walk (an NPC conversation, a water stop) on the long routes.

## 3. Terrain and surface coupling

| Terrain | Speed mult | Stamina mult | Hazard |
|---|---|---|---|
| Sand (packed) | 0.90 | 1.3 | dust cloud |
| Deep sand/dune | 0.45 | 2.2 | high stumble, no gallop |
| Rock/scree | 0.75 | 1.5 | stumble chance 3%/s at canter+ |
| Limestone paving | 1.00 | 1.0 | hoof-slip on wet: 8%/s |
| Dirt road | 1.00 | 0.9 | — |
| Wet stone | 0.85 | 1.1 | slip 18%/s at canter+ |
| Steep uphill (grade > 15%) | ×(1−grade×1.6) | 2.0 | gait capped at trot |
| Steep downhill (grade > 18%) | ×(1−grade) | 1.6 | forced collected canter, stumble risk |
| Water crossing | 0.35 | 2.5 | refusal if depth > 60 cm |
| Narrow pass (< 1.6 m) | — | — | **dismount required** |

**Grade gating** is a hard rule: no mounted traversal of the Eagle Pass (doc 06). The horse animation set includes a "refusal" — the horse stops, paws, and will not proceed; the player must dismount.

## 4. Rider–horse coupling

- The rider is **attached to a saddle socket** with a 2-bone IK solve for legs and a spine-follow that inherits the horse's vertical motion at 0.85 gain (the rider's head lags the horse's bounce, which is what sells weight).
- **Rein input:** steering is a *curve*, not a stick — a turn request ramps over 0.35 s and the horse's head/neck leads the turn by 0.15 s.
- **Seat:** trot and above add an authored rider-post rhythm; the player can time a "post" input for a small stamina saving on the horse (a mastery mechanic that matters over long rides).
- **Combat from horseback:** one-handed attacks with a 220° frontal arc, lance charge (single impact, then discarded), and a horse-rear (hold back + attack) that is powerful, costly, and requires the horse to have stamina > 40.

## 5. Physics and contacts

- The horse capsule is a **capsule + 4 IK foot traces** (not a vehicle rig, not a full ragdoll). Body pitch/roll follow the terrain normal at 0.6 gain with a 0.12 s lag.
- **Hoof contacts** emit: dust Niagara (per surface, per gait), a sound *hook* (event id only — no audio produced), and a small decal on soft ground (capped, ring-buffered).
- **Collision response:** obstacles below 40 cm are stepped over (with an animation), 40–90 cm are jumped if the player requests it (horse jump animation, only at trot+), above 90 cm the horse refuses and the player must dismount.
- **Not a vehicle:** there is no drifting, no instant 180° turns, and turning at gallop is physically punished (wide arc, stumble risk, rider lean).

## 6. Fear, will and handling

The horse has a `Calm` value (0–100):
- Gunfire-equivalent (none in this period — instead: **sudden crowd noise, fire, a falling body, a hostile animal**) drops Calm.
- Calm < 30: the horse refuses gallop, shies from banners, and drifts.
- Calm < 10: the horse may buck the rider (dismount + 1.5 s stun) and bolt 20 m.
- Calm recovers by walking, by the rider's calm-input (hold), and in stables.
- **Different breeds** have different Calm curves: the desert-bred horse ✦ (fast, low stamina cost in heat, nervous around fire) vs. the Frankish destrier type ✦ (heavy, high Calm, expensive to feed, poor in deep sand) vs. mule (slow, unshakable, carries more) vs. rouncey (balanced).

## 7. Mount / dismount

- Mount requires a valid side approach within 1.8 m, clear of obstacles; animation is a full authored mount (foot in stirrup, swing, settle) with the horse's head turning to the rider.
- Dismount has a fast variant (combat, 0.6 s, less graceful) and a normal variant (1.4 s).
- **Mounted enemies** (doc 08 archetype 5) use the same system; a dismounted rider fights worse for 3 s (the game shows it as a stumble, not a stat).

## 8. Horse AI when riderless

A riderless horse: returns to the nearest hitch/stable if within 60 m, otherwise stands, grazes, and flees combat. It can be called with a whistle if Calm > 40 and distance < 80 m — otherwise the player must walk (an honest consequence).

## 9. Technical budget

| Item | Budget |
|---|---|
| Horse skeletal mesh | 28k tris LOD0, 4 LODs, 42 bones + 6 for tack |
| Rider IK solve | ≤ 0.12 ms |
| Foot traces | 4 per frame, no more than 2 simultaneous horses near player |
| Niagara hoof emitters | 4 pools, 60 particles each, culled beyond 45 m |
| Max horses simulated near player | 6 (rest are schedule-aggregated) |

## 10. QA gates

- T-401: gallop→halt stopping distance on dry dirt = 7.4 m ± 0.8.
- T-402: no gait change faster than its authored transition on any input pattern.
- T-403: fatigue model verified — full map traverse at gallop must fail (horse refuses), at mixed gait must succeed.
- T-404: rider feet never penetrate the horse mesh on the 6 terrain test beds.
- T-405: refusal behaviour triggers on Eagle Pass and on water > 60 cm.
- T-406: horse Calm reactions fire from the 5 defined stimuli and only those.
