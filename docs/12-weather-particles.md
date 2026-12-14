# 12 — WEATHER AND PARTICLE SYSTEM DESIGN
### THE AGE OF THE EAGLE — six Niagara dust layers + weather state machine

**Thesis:** dust is the game's signature atmosphere and its cheapest lie. The design uses **one continuous particle vocabulary** (a shared dust material family + a shared wind field) so that 6 layers cost roughly what 3 would, and so a sandstorm feels like the same air as a horseman's wake.

---

## 1. Weather state machine

A `UAOTWeatherSubsystem` owns a `FWeatherState` (a struct of continuous parameters, never enum-only):

```
WindSpeed (0–28 m/s), WindDir (deg), Gustiness (0–1),
Turbidity (0–1), Humidity (0–1), CloudCover (0–1), CloudType (0–3),
Precipitation (0–1), Visibility (m), DustLoad (0–1), Temperature (°C, derived from t + season)
```

**Presets are targets, not switches.** Six presets (Clear, Light wind, Strong wind, Dusty, Sandstorm, Cloudy/Rain), each a target parameter vector; the subsystem **interpolates over 4–14 real minutes** (sandstorm onset 6 min, with a 90 s "the light changes first" warning beat). Transitions are Markov-chained with region and season weighting.

| Preset | Wind | Turbidity | DustLoad | Visibility | Duration |
|---|---|---|---|---|---|
| Clear | 2–5 | 0.1 | 0.05 | 6,000 m | hours |
| Light wind | 6–9 | 0.15 | 0.12 | 5,500 m | hours |
| Strong wind | 14–19 | 0.25 | 0.28 | 4,000 m | 40–90 min |
| Dusty | 8–12 | 0.55 | 0.5 | 1,600 m | 30–70 min |
| **Sandstorm** | 22–28 | 0.9 | 1.0 | **90 m** | 8–18 min (rare, 3 scripted + random) |
| Cloudy | 4–8 | 0.3 | 0.08 | 5,000 m | hours |
| Rain (coastal only) | 5–11 | 0.45 | 0.05 | 2,200 m | 20–50 min |

Region gates: sandstorms never occur on the coast (humidity gate); rain never occurs in the deep desert except a rare dry-storm (design: 1 scripted, no random, for M13's thematic rain on the coast road).

## 2. The six Niagara layers

All six share `M_DustParticle` (a lit translucent material with a depth-fade, a soft-particle fade, and a wind-aligned UV stretch) and sample a **global wind field** (`MPC_GlobalWind`: speed, dir, gust phase) so they move coherently.

| # | Layer | System | Emitter type | Budget (Epic / High) | Cull |
|---|---|---|---|---|---|
| 1 | **Fine atmospheric particles** | `NS_Dust_Atmospheric` | camera-attached box, 40 m, GPU sprite, 1,200–2,400 | 2,400 | never |
| 2 | **Ground-level drifting dust** | `NS_Dust_GroundDrift` | world-space scatter in 60 m around player, size 40–120 cm, 400–900 | 900 | 80 m |
| 3 | **Footstep dust** | `NS_Dust_Footstep` | one-shot burst at foot socket, 8–14 particles, per surface | 4 pools × 64 | 25 m |
| 4 | **Horse dust** | `NS_Dust_Horse` | one-shot per hoof contact, 12–20, scaled by gait and surface | 4 pools × 80 | 45 m |
| 5 | **Large environmental dust clouds** | `NS_Dust_CloudBank` | authored volumes (wadi, ridge, dust devil), 200–800 particles | 6 volumes in view | 400 m |
| 6 | **Sandstorm particles** | `NS_Dust_Sandstorm` | camera-attached + world streak ribbons, 3,000–6,000 | 6,000 | never (storm only) |

**Scalability per tier** (doc 17): Low = layers 1,3 only at 30% counts; Medium adds 2,4; High adds 5; Epic adds 6 at full and a ribbon-streak variant for layer 6. Layer 6 is *never* enabled on Low (a sandstorm on Low becomes a fog + wind-audio-only event — honest and playable).

## 3. Dust response rules (the brief's requirement, made testable)

| Input | Response |
|---|---|
| Wind direction | all particle velocities sampled from the MPC wind vector, with a 0.6 s lag on direction changes |
| Wind speed | emission rate multiplier on layers 1,2,5,6; particle lifetime stretch |
| Character movement | layer 3 burst on foot plant; sprint adds a 2-particle trail every 0.25 s on sand/dirt |
| Horse movement | layer 4 on 4 hoof contacts; gallop emits a continuous low trail from layer 2 near the horse |
| Environmental collisions | layer 2 particles collide with `DustCollide` channel (walls, ground) using a cheap GPU depth collision, one bounce, no particle-particle |
| Lighting | `M_DustParticle` is lit and receives Lumen indirect; forward scattering boost at sun angles 5–25° above horizon (the golden-hour shafts) |

## 4. Sandstorm: what it actually does

1. **Visibility** ramps to 90 m over 90 s (fog density + layer 6 + a `VisibilityVolume`).
2. **Navigation** — the compass degrades (detail is lost, not disabled), landmarks beyond 120 m lose emissive/nanite detail, distant audio hooks are suppressed.
3. **Movement** — outdoor walk speed −12%, sprint −20%, stamina drain ×1.4; horses refuse gallop; bows have −40% accuracy.
4. **Shelter** — indoors and in 4 authored lee-volumes (cave mouths, a wadi's north bank, two gate arches) the storm's exposure effect is removed, dust layer 6 is faded locally, and NPC behaviour switches to "sheltering" (doc 13). A HUD-less visual cue (the wind drops, particles thin) tells the player they're safe. **The design does not use a "sheltered" icon.**
5. **Aftermath** — a 3-minute settling phase leaves dust decals on rooftops, raised dust in the air, and NPCs brushing off garments (an authored ambient).

## 5. Rain (coastal / scripted)

Rain is a *material and surface* system more than a particle one: wetness mask (a global scalar driving roughness/metallic on the 4 masters), puddle decals with parallax, rain Niagara (2 layers: near-camera streaks + mid-distance sheets), and the gameplay effects (slippery stone, horse slips, bowstrings, reduced visibility). Rain deliberately does **not** use a fluid simulation; puddles are placed, wetness is a constant.

## 6. Seasonal and regional variation

`Temperature` and `DustLoad` are modulated by a season parameter (the campaign spans spring 1183 → summer 1187), which changes: sun intensity curve ±6%, haze baseline, foliage colour, and the probability table of presets. The 4 July 1187 battle (M12) is authored to a specific hot, still, smoke-heavy state — the design specifies it as a **hand-authored weather override** for that mission, with the heat-haze maxed at ground level to sell the historical conditions without pretending to simulate them.

## 7. Volumetric fog and performance discipline

- `ExponentialHeightFog`: 1 global volume + up to 3 local volumes (cistern, tunnels, valley) with distance culling.
- Volumetric fog: **on only at High/Epic**, resolution 1/8 (High) and 1/4 (Epic), with `Volumetric Fog Distance` 6,000 cm; Low/Medium use height fog only.
- Fog is never used to hide a streaming hitch without being placed in a scene where fog belongs.

## 8. Technical budgets

| Item | Epic | High | Medium | Low |
|---|---|---|---|---|
| Total particle count (all emitters) | 42k | 22k | 10k | 3.5k |
| Niagara GPU ms | 2.4 | 1.4 | 0.7 | 0.3 |
| Volumetric fog ms | 1.8 | 1.0 | — | — |
| Max simultaneous one-shot pools | 12 | 10 | 6 | 3 |

## 9. QA gates

- T-601: particle count on screen never exceeds the tier budget in a 5-minute automated sandstorm/horse/gallop capture (GPU stat capture, not eyeball).
- T-602: all six layers respond to wind vector changes within 0.8 s.
- T-603: sandstorm visibility measured at 90 m ± 15 m using a fog-density probe, and shelter volumes remove exposure within 3 s of entry.
- T-604: hoof dust emits exactly 4 bursts per gait cycle at trot and above (event count assertion).
- T-605: no particle emitter runs while its owning actor is beyond its cull distance (hitch/leak test).
- T-606: Low tier remains ≥ 55 fps in the sandstorm scenario (with layer 6 disabled by design).
