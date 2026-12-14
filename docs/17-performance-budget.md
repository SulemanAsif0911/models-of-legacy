# 17 — PERFORMANCE BUDGET
### THE AGE OF THE EAGLE

**Honest frame:** these numbers are targets for a **mid-range PC and a Series S-class device**, not a fantasy of "60 fps at 4K max on everything". The design accepts lower fidelity in exchange for a world that stays alive, and the budget is written so that the *cheapest* thing to cut is always a visual flourish, never a system.

---

## 1. Target hardware and frame targets

| Tier | Hardware reference | Resolution | Target | Frame budget |
|---|---|---|---|---|
| **Minimum** | Series S-class / GTX 1060 6 GB / Ryzen 5 2600 | 900p upscaled to 1080p | 30 fps locked | 33.3 ms |
| **Recommended** | RX 6700 XT / RTX 3060 Ti / Ryzen 5 5600 | 1440p upscaled | 60 fps | 16.6 ms |
| **High** | RTX 4070 / Ryzen 7 5800X3D | 1440p native | 60 fps | 16.6 ms |
| **Epic** | RTX 4080+ | 4K upscaled | 60 fps | 16.6 ms |

**CPU and GPU are budgeted separately** and both must pass. A scene that is GPU-fine and CPU-bound is a fail.

## 2. Frame budget breakdown (16.6 ms, High tier, city market at 14:00)

| Category | Budget (ms) | Notes |
|---|---|---|
| Game thread (gameplay, AI, physics dispatch) | 4.2 | AI 1.5, gameplay 1.4, animation 0.9, physics 0.4 |
| Draw / render thread | 5.4 | ~3,400 draws at High in the busiest market |
| GPU base pass (Nanite, materials, lighting) | 7.8 | including Lumen final gather 2.6 |
| Lumen scene + reflections | 3.1 | reflections at half-res, screen-space fallback |
| Volumetric fog + clouds | 1.4 | High tier |
| Niagara (all layers) | 1.4 | |
| Post (bloom, tonemap, TAA/TSR, DOF) | 1.2 | |
| Slate/UI | 0.4 | |
| **Headroom** | **1.9** | never planned away |

**At 33.3 ms (minimum tier):** every category above scales by a documented table; the biggest cuts are Lumen → probe fallback (−5.2), shadows 4→2 cascades (−1.9), Niagara 40% (−0.8), draws capped at 1,900 (−2.1).

## 3. Draw call and geometry budget

| Item | Budget |
|---|---|
| Total draws, worst scene (market, High) | 3,400 |
| Total draws, open desert | 1,200 |
| Nanite meshes on screen | ≤ 90 clusters visible, 12M tris total |
| Non-Nanite hero characters | ≤ 12 on screen, 120k tris LOD0 |
| Crowd | ≤ 90 instanced/VAT agents, ≤ 25k tris each |
| Foliage instances (all) | ≤ 12,000 (instanced, 3 LODs, cull 60 m) |
| Unique materials in a frame | ≤ 220 |
| Texture streaming pool | 3.5 GB (High), 2.2 GB (Medium), 1.4 GB (Min) |

## 4. Memory budget (High tier, PC)

| Item | Budget |
|---|---|
| Total process RAM | 9.5 GB |
| Texture pool | 3.5 GB |
| Mesh/Nanite | 2.2 GB |
| Animation (MM database + clips) | 1.6 GB |
| Audio (future) reserve | 400 MB |
| World Partition + level data | 900 MB |
| Niagara/rendering transient | 700 MB |
| Headroom | 900 MB |
| VRAM target | 7.5 GB at 1440p upscaled |

## 5. World Partition and streaming

- Cell size 128 m; HLOD layers at 4×4 km (region) and 512 m (district).
- Streaming budget: ≤ 12 ms per frame of async loading; a hard cap of 3 concurrent level loads.
- **Hitch rule:** no frame may exceed 2× the frame budget (33 ms at 60 fps) during scripted traversal. Automated test T-1004 rides the full road network and asserts this.
- Preload zones at every gate and pass (a 400 m trigger volume loads the destination cell set).

## 6. AI and simulation budget

| Item | Budget |
|---|---|
| Total AI tick (city, 40 T0 + 120 T1) | 1.5 ms |
| Off-screen aggregation timer | 0.15 ms / 5 s |
| Max pathfinding requests | 8/frame |
| Navmesh rebuilds | doors only (11), async |
| Combat director | 0.2 ms |
| NPC animation update | 0.9 ms total (staggered) |

## 7. Quality tiers (what actually changes)

| Feature | Low | Medium | High | Epic |
|---|---|---|---|---|
| Global illumination | Baked probes + SSAO | Lumen SW, low quality | Lumen HW/SW | Lumen HW, high |
| Reflections | SSR only | SSR + probe | Lumen reflections half-res | Lumen reflections full |
| Shadows | 2 cascades, 1024 | 3, 2048 | 4, 4096 | 4, 4096 + contact |
| Nanite | on | on | on | on |
| Virtual shadow maps | off | on (low) | on | on |
| Volumetric fog | off | off | on 1/8 | on 1/4 |
| Niagara | 3.5k particles | 10k | 22k | 42k |
| Sandstorm layer 6 | **off (fog only)** | reduced | full | full + ribbons |
| Cloth (Chaos) | off (WPO fake) | 1 asset | 3 assets | 5 assets |
| Crowd | 40 agents | 65 | 90 | 120 |
| NPC T0 count | 18 | 28 | 40 | 48 |
| Texture pool | 1.4 GB | 2.2 GB | 3.5 GB | 4.5 GB |
| Upscaler | TSR performance | TSR balanced | TSR quality | TSR quality/native |

**Rule:** no tier removes a *gameplay* system. Low tier removes *density and fidelity*, never the day/night cycle, schedules, weather logic (the storm still reduces visibility via fog), or faction behaviour.

## 8. Measurement method (so the numbers mean something)

- `stat unit`, `stat gpu`, `stat scenerendering`, `stat niagara`, `stat AI`, `stat animation` captured by an **automated profiling harness** at 6 fixed benchmark scenes (market noon, market night, desert sandstorm at gallop, fortress interior, tunnel, battle plain) — run on every CI build for the target tiers.
- Budgets live in a data asset (`DA_PerfBudget`) and the harness **fails the build** if a budget is exceeded by > 10% for 3 consecutive runs.
- Memory tracked via `memreport -full`, compared to a baseline; a 5% regression fails CI.
- **No budget claim in this document is verified.** They are targets derived from comparable UE5 open-world projects, and they must be re-baselined after the vertical slice (roadmap stage S14).

## 9. Honest risk statement

The combination of (a) a dense living city with 200+ simulated NPCs, (b) full Lumen with hardware ray tracing, (c) volumetric fog and clouds, and (d) a sandstorm with 6k particles, is **not simultaneously affordable at 60 fps on the recommended tier**. The design therefore mandates:
1. Lumen HW is *optional*, not base.
2. The sandstorm reduces particle *count* over distance aggressively and always prefers fog density + wind + audio hooks to brute particle counts.
3. The city's crowd uses T2 aggregation (no actors) beyond 45 m — this is the single biggest CPU saving and is a **design requirement, not an optimisation**.
4. Interiors never use volumetric fog except the cistern/tunnel.
