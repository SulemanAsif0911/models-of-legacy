# 11 — DAY / NIGHT SIMULATION DESIGN
### THE AGE OF THE EAGLE

**Principle:** one continuous curve, never a preset swap. Every visual change is a function of a single normalised time value `t ∈ [0,1)` (0 = midnight), and everything downstream reads `t` — the sun, the sky, the exposure, the lanterns, the NPC schedules, the guard shifts, the gate policy.

---

## 1. Time scale

- 1 in-game **minute** = 1.2 real seconds at default (`DayLengthHours = 48` real minutes per 24 h day).
- Player-configurable day length: 24 / 48 / 96 real minutes, and a "1:1 for photography" debug mode.
- Time advances always (including in menus — but the game pauses the *world clock* in menus and dialogues to avoid punishing the player for reading; stated in UI).
- **Sleeping** advances to a chosen hour and applies a fatigue model (sleeping in a safe bed > sleeping rough).
- Missions can request a **time window** (`TimeOfDayWindow` in doc 05), which biases quest availability rather than forcing a teleport.

## 2. The lighting schedule (keyframes on the sun/moon/sky systems)

| Time | Sun elevation | Colour temp (K) | Sun intensity (lux equiv) | Sky / Atmosphere notes |
|---|---|---|---|---|
| 00:00 | −38° | — | 0 | Moon at 0.06 lux, star field at full |
| 04:30 | −14° | — | 0 | First grey; horizon warms; dew on stone (roughness −0.05) |
| 05:20 | −4° | 2400 | 40 | Civil twilight; lanterns still lit; sky gradient cyan-amber |
| 06:10 | +4° | 3200 | 1,800 | Sunrise: long shadows (ratio 1:14), haze particles lift |
| 08:00 | +26° | 4800 | 32,000 | Pale blue; shadows tighten |
| 12:00 | +78° | 5800 | 95,000 | Near-vertical; heat shimmer starts; ground albedo brightens |
| 15:00 | +48° | 5300 | 62,000 | Warm shift begins; shadow ratio 1:1.1 |
| 17:30 | +14° | 3600 | 14,000 | Golden hour; dust in the air becomes visible as shafts |
| 18:40 | +1° | 2200 | 900 | Sunset; long shadows across the whole city; lanterns begin to light |
| 19:30 | −8° | — | 0 | Blue hour; exposure ramps up 2.5 stops over 12 min |
| 21:00 | −26° | — | 0 | Full dark; moon path; only firelight in unlit alleys |
| 23:30 | −36° | — | 0 | Cold blue cast; NPC population drops to 8% outdoors |

**Systems that must read this table:** `SkyAtmosphere` (Rayleigh/Mie), `VolumetricCloud` (coverage + density curve), `DirectionalLight` (sun, with `AtmosphereSunLight`), a second `DirectionalLight` (moon, 0.04–0.09 intensity, cool), `SkyLight` (captured per 2 in-game hours into a small set of cubemaps, not per frame), `ExponentialHeightFog` (density from humidity weather state), and post-process `ExposureCompensation` (a curve, not a fixed value).

## 3. Exposure and the eye-adaptation problem

The brief says "different NPC behaviour" and "not a colour filter at night". Physically, a game must fake adaptation or night is unplayable. The design does it *honestly*:
- **Manual exposure** is the default during gameplay: the player's exposure is a curve keyed to `t` plus a small local adaptation when entering interiors.
- Entering a dark interior triggers a **2.8 s adaptation** (brightening), exiting triggers a **4 s adaptation** (darkening) — simulated with `EyeAdaptation` post-process and a designed curve, and it can be disabled for accessibility.
- At night, an unlit alley is *genuinely* unlit — the player uses a lantern (a real inventory item with oil). Lantern light is a spot light + a small Niagara flame card, not a levitating glow sphere.

## 4. Artificial light: how the city wakes and sleeps

| Time | Event | Implementation |
|---|---|---|
| 05:10 | Muezzin call (first) | **audio hook only**; NPC time-of-day state change; no audio asset |
| 05:30 | Gates open | gate actor state, guard schedule swap |
| 06:00 | Market stalls open | stall actors animate awnings open (3 variants), vendor NPCs move to post |
| 07:00 | Workshops fire up | forge emissive + point light + Niagara smoke, 12 instances max in city |
| 18:30 | Lanterns lit (staged, not instant) | a `LanternController` lights 8 lanterns/second nearest-first, each with a flicker curve |
| 19:40 | Gates closed | gate state, crowd re-routes, patrol density rises |
| 20:30 | Market closes | vendors pack (animations), crowd path graph changes |
| 22:00 | Most domestic lights out (staggered per house) | window emissive masks driven by a per-house schedule |
| 02:00–04:00 | Lowest activity | 3 NPCs per quarter outdoors, all watchmen |

**Flicker:** every flame uses a shared time-offset noise curve (deterministic, seeded per light so it looks organic but is cheap). No per-light random every frame.

## 5. Shadow management

- Cascaded shadow maps: 4 cascades, 4096 max, `Dynamic Shadow Distance` 12,000 cm, far cascade at 0.35 resolution scale.
- The sun's shadow map is re-rendered when sun rotation exceeds 0.4° (not every frame): ~every 8 s of real time at default day length.
- **Night:** moon shadows only within 4,000 cm; beyond that, ambient occlusion from a baked ASM (ambient shadow map) + SSAO. This is a stated trade so the moonlight over the desert does not cost a 6-cascade shadow pass.
- Interiors: lightmaps are **not** used (Lumen); instead a `LightProbeVolume` per room with a 30 cm grid gives cheap bounce reference for gameplay lighting queries (stealth visibility, NPC "is it dark here").

## 6. Gameplay coupling (this is why the doc exists)

| System | Reads | Effect |
|---|---|---|
| NPC schedules (doc 13) | `t`, day-of-week, faction posture | who is where, doing what |
| Gates | `t` + `Standing` | entry/exit policy |
| Stealth (doc 08 §7) | local light level + `t` | visibility factor |
| Shops/prices | `t`, market open state | availability, day prices |
| Horse fatigue | `t` (heat) | midday gallop costs ×1.25 stamina in summer |
| Weather front | `t` | storm likelihood ladder (doc 12) |
| Quest availability | `TimeOfDayWindow` | "the mason is at the workshop until the fourth hour" |
| Enemy patrols | `t` | shift changes at 06:00/14:00/22:00, gaps in coverage at handover |

## 7. Performance strategy for the cycle

- Only **one** directional light casts dynamic shadows at a time (sun by day, moon by night, with a 40-minute overlap window handled by disabling moon shadows).
- `SkyLight` recapture: 12 fixed cubemap positions across the map, captured at 8 times of day offline into an array; runtime blends two nearest. This avoids runtime capture hitches entirely.
- Lumen: `Final Gather` quality scales per tier; at Low tier, Lumen is replaced by a baked-probe + SSAO fallback — **this must be verified, not assumed** (roadmap stage S02 acceptance).
- Global illumination updates are throttled: `Lumen Scene` update every 2nd frame at High, 4th at Medium.

## 8. QA gates

- T-501: a 24-hour timelapse recorded from one fixed camera in the Damascus Gate plaza shows **no visible pop** — automated per-frame delta of the frame's mean luminance must not exceed 6% between consecutive frames outside of defined weather transitions.
- T-502: lantern lighting is staged, never all-at-once (assert `LanternController` ramp duration 2.5 s ± 0.3).
- T-503: night playability — a tester must be able to navigate an unlit alley with the lantern at 1080p with default gamma and identify a door at 8 m.
- T-504: exposure adaptation never exceeds 2.9 s and never causes a full white/black frame.
- T-505: NPC population curve per hour matches the schedule table within ±10%.
- T-506: shadow-acne and peter-panning checks on the 6 test surfaces at 4 times of day.
