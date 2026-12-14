# 16 — EXISTING ASSET INTEGRATION PLAN
### THE AGE OF THE EAGLE

> **Read §1 before trusting anything in this document.**
> The repository's 36 `.glb` files are **Git LFS pointers (132–134 bytes each)**. No geometry, skeleton, material, texture or scale has been inspected. Every suitability judgement below is **provisional and filename-derived**, and is explicitly marked as such. This document is designed so that nothing in the game's design depends on an unverified asset.

---

## 1. Audit status — what is and is not known

**Verified facts** (from the LFS pointers; see `assets/lfs-manifest.csv`):

| Fact | Value |
|---|---|
| Tracked `.glb` files | **36** (the brief says 37 — the repo has 36) |
| Files that are real GLB binaries | **0** |
| Files that are LFS pointers | **36** (all) |
| Total binary payload per LFS `size` fields | **2,471.4 MB** (the README says ~1.18 GB — also inaccurate) |
| Character files | 22 (6 crusaders + 9 "muslim fighters" + 7 NPCs) |
| Architecture/map files | 14 |
| Largest file | `castle_of_consuegra_toledo_spain.glb` — 277.3 MB |
| Smallest file | `mendicant_monk_low_poly.glb` — 1.03 MB |

**Why the binaries are not here:** this build environment can reach `github.com`, `codeload.github.com` and `api.github.com`, but every binary host that LFS redirects to (`media.githubusercontent.com`, `objects.githubusercontent.com`, `github-cloud.githubusercontent.com`) fails the TLS handshake (`SSL_ERROR_SYSCALL`). The LFS batch API responds correctly with signed download URLs for all 36 objects (verified), but the download itself cannot complete here. `git-lfs` and Blender are also not installed.

**Therefore:** no screenshots exist, no scale is known, no rig is known, no material is known. Any claim otherwise would be fabrication.

### 1.1 The audit gate (must pass before any asset enters the project)

```bash
# 1. get the binaries
git lfs install && git lfs pull          # or download the 36 objects externally

# 2. structural audit (no Blender needed) — already written and tested
python3 tools/glb_inspect.py --dir . --out assets/inventory.json

# 3. visual audit — a render sheet per asset
#    in Blender: import, frame the object, 3 views (front/3-4/top), a scale reference human 178 cm,
#    export PNG to assets/screenshots/<category>/<name>_{front,iso,top}.png

# 4. flag anything that fails the checklist in §3
```

`tools/glb_inspect.py` reports, per file: triangle count, mesh/primitive count, true world-space bounding box in metres, an import-scale hint, rig presence + joint count + joint names, animation clip names and durations, material names + PBR factors + texture slots, embedded-vs-external dependencies, and required glTF extensions. It **fails loudly** on LFS pointers (exit 3) so a pointer is never mistaken for geometry.

**Validated** against known-good rigged GLBs (a 19-joint skinned character, a 24-joint animated quadruped, morph-animated and multi-material samples): joint lists, clip durations, material slots and world bounds all read correctly.

**What the audit must answer for each asset, before use:**
1. Real-world height in metres (glTF is metres by spec; exporters lie).
2. Rig: yes/no, joint count, is it a standard humanoid (a UE5 Manny-compatible skeleton or convertible), does it have a root motion setup.
3. Animations: which clips exist, how long, do they loop, are they in-place.
4. Materials: PBR-correct, or stylised/hand-painted; texture resolution; UV quality; how many materials per mesh (draw-call cost).
5. Art-direction fit: does this read as 12th-century Levant? Almost certainly not for several of them.
6. Legal/provenance note (where the asset came from, if known) — recorded, not assumed.

---

## 2. Provisional triage (filename-derived, pending audit)

Five tiers:

- **T1 — Use as intended** (probable fit, verify then integrate)
- **T2 — Repurpose** (different role than the name suggests, or as a base to edit)
- **T3 — Kitbash source only** (harvest geometry/materials; never ship whole)
- **T4 — Reject for the world** (retain for animation/physics/test purposes)
- **T5 — Blocked** (needs a decision from the project owner)

### 2.1 Characters — crusaders/ (6)

| Asset | Size | Provisional tier | Rationale / required check |
|---|---|---|---|
| `crusader.glb` | 46.1 MB | **T1 candidate** | Generic Latin infantry — the most plausible direct fit. **Check:** mail vs. plate (plate would be anachronistic for 1183–87), helmet form, whether the rig is a standard humanoid, and whether it has animation clips or is a static/A-pose. |
| `the_holy_rider__mounted_crusader.glb` | 114.2 MB | **T2** | Mounted knight. Must confirm whether a **horse is included** (a huge win if so) and whether the horse is rigged and animated; if not, this is an armour set only. **Check:** saddle geometry quality, horse scale vs. our horse spec (doc 10). |
| `kaeldrin__the_wolfcrest_defender.glb` | 55.1 MB | **T2** | The name reads fantasy (heraldic "wolfcrest"). Likely has fantasy heraldry/armour embellishment. Usable after removing or re-texturing the crest — **if** the underlying silhouette is plausible mail/helm. Check for spikes, oversized pauldrons, glowing trim. |
| `draevorn__the_rustbound_warden.glb` | 52.3 MB | **T3** | "Rustbound Warden" suggests heavy stylised armour. Possibly good as a **weathered armour study / material reference** and as a base for an elite guard after heavy edit. Check for fantasy proportion. |
| `final boss.glb` | 86.5 MB | **T4** | A boss is, by definition, designed to be spectacular. Nothing in this game may be spectacular. If it survives the audit as a plausible armoured man, it becomes **M15's antagonist body** (fictional, no heraldry). Otherwise rejected. |
| `aeldric__the_silver_oathblade.glb` | 106.1 MB | **T4** | "Silver Oathblade" reads heroic-fantasy. Highest probability of glowing/ornate elements. Retain as a **hero-rig test asset** and a *pbr material study*. Do not ship. |

### 2.2 Characters — "muslim fighters/" (9)

> Note the directory name contains a space, which must be normalised for UE import paths (`muslim_fighters`). Flagged as a repo hygiene task.

| Asset | Size | Provisional tier | Rationale |
|---|---|---|---|
| `an_unreal_engine_5_qu_1202131418_refine_fbx.glb` | 3.9 MB | **T2** | A generic UE5 character export (name is a marketplace artefact). Small size suggests a simple rigged body — **the most likely candidate to supply a clean humanoid base mesh + skeleton** for our own silhouette work. High audit priority. |
| `desert_silent_assassin_model_low_poly.glb` | 6.9 MB | **T2** | "Low poly" + desert + hooded — plausible as a **crowd/traveller body** after de-assassin-ifying (remove blades-on-back, fill the hood). Check triangle count (low-poly may be too low for LOD0 hero). |
| `dark_hooded_assassin_knight.glb` | 5.7 MB | **T3** | Hooded knight silhouette. Usable as a **night watchman / bandit** body after edits. Check for fantasy weapons and glow. |
| `iron_vagabond__the_nameless_swordsman.glb` | 20.7 MB | **T2** | "Vagabond swordsman" is a believable 12th-century archetype (*mujarrad*/wandering fighter). Good candidate for **Dāwūd ✦** or a bandit elite, pending material work. |
| `varghen__the_ashen_shieldbearer.glb` | 66.2 MB | **T3** | "Ashen Shieldbearer" — shield geometry may be excellent; the rest is likely fantasy. Harvest the shield, rebuild the man. |
| `warlord__the_last_conqueror.glb` | 72.0 MB | **T4** | Warlord archetype will read as fantasy commander. Test asset only. |
| `shadow_assassin_-_dual_curved_daggers.glb` | 114.3 MB | **T4** | Dual blades, "shadow" — pure fantasy game DNA. Rejected. |
| `plague_assassin_-_dark_fantasy_character.glb` | 108.2 MB | **T4** | Explicitly "dark fantasy". Rejected (and thematically harmful: plague imagery around 1187 is a different century's trauma). |
| `stealth_nano_assassin_operative.glb` | 63.3 MB | **T4** | "Nano" — science fiction. Rejected outright. Retained only as a rig/animation stress-test asset. |

**Honest assessment:** of the 15 "fighter" characters, **roughly 4 are plausible after significant material work, 4 are possibly harvestable for parts, and 7 are fantasy/sci-fi and cannot appear in this game.** That is the single most important finding of this document. The cast of this game cannot be built from this pack. It must be built, and doc 16 §6 lists what is missing.

### 2.3 Characters — npcs/ (7)

| Asset | Size | Provisional tier | Rationale |
|---|---|---|---|
| `islamic_figure.glb` / `islamic_figure (1).glb` | 7.8 / 9.7 MB | **T1 candidate** | The most directly useful character assets in the repo, if the audit shows period-plausible dress (robe, head covering) and a usable rig. **Check:** does the garment read 12th-c. (not modern Gulf/20th-c. dress), is the face detailed enough for a supporting role, is there a skeleton. |
| `islamic_women.glb` | 8.0 MB | **T1 candidate** | Same. Critical: **check the garment's modesty and period-appropriateness**, and that the mesh is not sexualised (a common failure in marketplace assets and unacceptable here). If it fails, rebuild from the base body. |
| `islamic_kid.glb`, `islamic_kid (1).glb`, `islamic_kid (2).glb` | 9.5 / 8.2 / 9.3 MB | **T1 candidate** | Three child variants — valuable, since children are central to the prologue and M2. **Check** proportions and rig; a child rig that is a scaled adult will look wrong and should not ship. |
| `mendicant_monk_low_poly.glb` | 1.03 MB | **T2** | "Mendicant monk" is a *13th-century* mendicant-order archetype; for 1187 the correct figures are monastic (Benedictine/Augustinian) or hermits. Usable as a **hermit/pilgrim** with a re-textured garment, or as a distant crowd body. Low-poly = crowd only. |

### 2.4 Architecture and map assets (14)

**This is the category with the biggest historical problem.** Nine of the fourteen are **named Spanish monuments** (11th–16th century, Spain), which cannot appear in Jerusalem or the Levant unchanged. The design rules require rejecting them as shipped architecture — but they are still valuable as **modular kitbash sources and material references**, provided the audit confirms they are photogrammetry-style meshes with usable textures.

| Asset | Size | Provisional tier | Use |
|---|---|---|---|
| `calatrava_la_vieja_ciudad_real_spain.glb` | 206.0 MB | **T3** | A 12th-c. Iberian fortress — **the closest thing in the pack to our period**. Not usable as a whole (Iberian military architecture ≠ Levantine), but its **stone masonry, wall coursing, arrow-loop and rubble materials** are a legitimate source for our `KIT_CityWall` material work. |
| `castillo_de_alhama_de_murcia.glb` | 181.8 MB | **T3** | Same. Its **tower massing** is a useful modelling reference for `Burj al-Nisr ✦`, not a shipment. |
| `castle_of_consuegra_toledo_spain.glb` | 277.3 MB | **T3** | Largest file. Castle + windmills context? (Consuegra is famous for windmills — if the GLB includes them, they are **15th-c.-and-later Castilian** and must not appear anywhere.) Audit must check what is actually inside. |
| `la_motilla_del_azuer_-_daimiel_spain.glb` | 89.6 MB | **T3** | A Bronze-Age motilla — **anachronistic by ~2,500 years**. Materials only (mud-brick/stone blend), never the form. |
| `medieval_church_calatrava_la_nueva_spain.glb` | 126.8 MB | **T4** | A Spanish church form. Do not ship. Could supply **Romanesque stone detail** for the Frankish coastal town (`Mīnā al-Aḥmar ✦`) if and only if the audit shows it is a plain Romanesque shell — and even then only as a component, heavily re-dressed. |
| `medieval_hermitage_of_santa_coloma_in_albendiego.glb` | 115.5 MB | **T4** | Small Romanesque hermitage. Same rule: possibly one component for a rural shrine in the coastal region, never in Jerusalem. |
| `santa_maria_de_melque_toledo_spain.glb` | 91.1 MB | **T4** | A large church. Rejected for shipping. Material/reference only. |
| `neoclassical_bridge_alameda_de_cervera_spain.glb` | 149.7 MB | **T4** | **Neoclassical = 18th century.** Flatly anachronistic. Rejected except as a *stone-bridge construction reference* for a fictional wadi crossing (rebuild, don't ship). |
| `ancient_corinth.glb` | 59.4 MB | **T2** | "Ancient Corinth" — Greek/Roman classical ruins. **Genuinely useful** for the desert-ruin discovery content (doc 06 L16), because the Levant is full of Roman-Byzantine fabric and this reads as such. Verify scale and whether it is a diorama. |
| `ancient_houses.glb` | 23.1 MB | **T2** | Generic ancient dwellings — plausible for **abandoned village** content in R2/R3 after material rework. Check they read as stone-and-mud vernacular, not Pompeian. |
| `ancient_arch.glb` | 5.4 MB | **T2** | A ruined arch — useful **ruin dressing**. Verify it is not a triumphal arch of a Roman civic type that would imply a false landmark. |
| `ancient_stone_gate_ruin_-_moss_covered.glb` | 111.4 MB | **T3** | Moss-covered gate ruin: **moss is wrong for the Judaean desert** — would need a material swap to dry lichen/lichen-free stone. Good silhouette for a `KIT_Ruin` piece. |
| `ancient_tunnel.glb` | 35.7 MB | **T2 candidate** | Potentially the **best functional fit in the entire pack**: the cistern/tunnel network (doc 07 §6) needs exactly this kind of interior. Verify dimensions (a 1.8 m-wide tunnel is usable; a 0.8 m tunnel is not), and whether it's a closed diorama or an open-ended module. |
| `stone_tool.glb` | 23.8 MB | **T2** | A stone tool. 23 MB is absurd for a hand tool — audit will reveal why (probably a high-res scan). Useful as a **prop in a ruin context** or as a museum-style codex illustration, not as a gameplay item. |

**Tally:** 1 T1-candidate character family (the 7 NPC files), ~9 T2/T3 repurposable, ~13 T4 rejected-for-shipping, 14 T3/T4 architecture files. **There is no Jerusalem in this pack.** There is no city kit, no wall kit, no market, no interior house, no horse (unless the mounted crusader carries one), and no Levantine village.

---

## 3. Per-asset acceptance checklist (all 8 must pass or the asset is rejected)

- [ ] **Scale** — measured height/dimensions match the intended real-world size (glTF metres). Record `height_m` from the auditor.
- [ ] **Rig** — if it is a character, it has a skeleton that can be retargeted to the project's humanoid rig, or it is explicitly a static prop.
- [ ] **Animation** — clips exist and are usable (loops, in-place or root-motion as declared). No clip is used "as a still".
- [ ] **Materials** — PBR-valid; no baked lighting in albedo; no stylised outlines; texture resolution ≥ 1K for hero, ≥ 512 for crowd.
- [ ] **Period fit** — the silhouette passes the art-direction review (no plate, no spaulders, no fantasy crests, no 15th-c.+ elements, no sci-fi).
- [ ] **Historical fit** — if it depicts a real monument, it is either used as a component (not as itself) or not used. Spanish monuments never ship as Levantine buildings.
- [ ] **Provenance** — the source and licence are recorded in `assets/provenance.csv`.
- [ ] **Performance** — triangle count and material count fit the tier (doc 17): hero ≤ 120k tris LOD0, crowd ≤ 25k, architecture uses Nanite or ≤ 40 draws per 100 m².

---

## 4. Integration workflow (preserve originals, duplicate for experimentation)

```
/source/<category>/<original>.glb          ← untouched originals (read-only)
/work/blender/<asset>/<asset>_v01.blend    ← editable working file
/work/export/<asset>_UE_v01.fbx            ← UE-import export
/Game/AOT/Characters/<Asset>/              ← UE content, LODs, materials
/Game/AOT/Environment/Kits/<Kit>/           ← modular kits
```

Rules:
1. **Originals are never edited.** Work is always on a copy.
2. Each working asset gets a **version suffix** and a changelog line in `assets/changelog.csv` (what was changed: geometry removed, material replaced, scale applied).
3. Every import is followed by a **screenshot in-engine** at a fixed camera with the 178 cm reference capsule, stored in `assets/screenshots/ue/` — this is the evidence that the asset works in UE, not just in Blender.
4. **No asset enters a level without passing §3.** A failing asset is reported as *missing*, never silently substituted (per the brief's rule).

## 5. Material adaptation strategy (making the pack fit the art direction)

Six standard operations, each a documented Blender + Substance/UE pass:

1. **De-fantasise:** delete crests, spikes, glowing trim, floating elements, extra blades; fill holes; re-UV if needed.
2. **Re-periodise cloth:** replace garment meshes/textures with period-plausible linen/wool, correct drape, no modern seams or zips (a surprisingly common finding).
3. **Desert-weather stone:** swap moss/wet materials for dry, sun-bleached limestone with dust accumulation on upward normals (doc 01 §10).
4. **Palette lock:** the project's 6-colour environment palette (limestone pale, ochre, dust grey, indigo, olive, oxidised brass) applied via a shared LUT and material parameter range so that assets from different sources read as one world.
5. **Silhouette audit at 40 m:** every asset is viewed at gameplay distance; details that only read up close get simplified (they cost draws and add nothing).
6. **Nanite decision:** architecture with > 100k tris goes Nanite (no manual LODs); characters and props with deformation or transparency use hand LODs.

## 6. Missing assets — prioritised list (this is the real deliverable)

**P0 — blocks the vertical slice (nothing playable without these):**

| # | Asset | Why it is blocking | Est. effort |
|---|---|---|---|
| 1 | **Levantine city kit** (wall segments, towers, gate arch, courtyard house ×3, arcade, stairs, roof parapet, sābāṭ overpass) | There is no Jerusalem. Every city moment needs this. | 6–9 weeks, 1 env artist |
| 2 | **Market kit** (stalls, awnings, crates, jars, barrels, scales, sacks, baskets) | The city reads as a market or not at all | 3 weeks |
| 3 | **Humanoid base rig + 4 body types + 12 garment sets** (Levantine + Latin, men/women/children) | The pack's characters are mostly fantasy; the cast must be built | 5–7 weeks + rigging |
| 4 | **Animation set** (locomotion MM database, combat ×11 classes, traversal, interaction, medical) | Zero animation exists in the repo | 12–16 weeks or a licensed library (recommended: licence, then author 20% bespoke) |
| 5 | **Horse** (rigged, 6 gait animations + tack) | No confirmed horse in the pack | 4 weeks + licence option |
| 6 | **Cistern/tunnel interior kit** | M3 is the act's centrepiece; `ancient_tunnel.glb` may help but is unverified | 3 weeks |
| 7 | **Desert terrain materials + rock kit** | The desert is 40% of the map | 4 weeks |
| 8 | **Ubiquitous props**: water skins, lanterns, tools, weapons (11 classes), armour (9 sets), documents/scrolls/books, coins | Everything the player touches | 6 weeks |

**P1 — needed for Act I–II completion:**

| # | Asset | Note |
|---|---|---|
| 9 | Frontier kit (watchtower, dry-stone wall, mountain rock, scree) | Burj al-Nisr ✦ |
| 10 | Fortress kit (curtain wall, keep, barracks, well, gatehouse) | Qalʿat al-Ramād ✦ (Spanish castles are reference only) |
| 11 | Village kit (flat-roof houses, terrace walls, threshing floor, olive press, well) | Bayt Samīn ✦ |
| 12 | Coastal kit (harbour, warehouse, Romanesque-plain church shell, jetty) | Mīnā al-Aḥmar ✦ |
| 13 | Interior kit (furniture, textiles, shelves, lamps, cooking) ×4 wealth tiers | ~40 interiors |
| 14 | 8 hero character heads + hair/beard variants (MetaHuman-class or sculpted) | Hero dialogue scenes |
| 15 | Crowd: 6 bodies × 4 garment sets, VAT-ready | Market density |
| 16 | Horse tack variants ×4 | Doc 10 breeds |

**P2 — polish and Act III:**

| # | Asset |
|---|---|
| 17 | Battle-field kit (tents, banners, carts, casualties, smoke sources) |
| 18 | Siege kit (ladders, mangonels as background props, rubble) |
| 19 | Sacred-architecture exterior detail (colonnade fragments, paving, steps) — exterior only |
| 20 | 60 codex illustrations (map fragments, documents, marginal drawings) |
| 21 | UI atlas: vellum, ink, brass, wax seal, compass rose, map parchment |
| 22 | Weather props (dust devil cards, distant haze planes) |

**Recommended sourcing order:** (a) commission/licence the humanoid rig + animation library first — it is the longest lead time and everything else attaches to it; (b) author the city kit second because the vertical slice needs it; (c) buy or licence a horse; (d) build the rest region by region as the roadmap reaches them.

## 7. Repo hygiene tasks (do these now, they cost nothing)

1. Normalise `characters/muslim fighters/` → `characters/muslim_fighters/` (the space will break paths and tooling).
2. Fix `README.md` (says 27 files / ~1.18 GB; actual 36 files / 2,471.4 MB).
3. Add `assets/provenance.csv` and fill it as assets are confirmed.
4. Add a `assets/README.md` explaining the LFS pointer situation so the next person does not repeat this investigation.
5. Decide whether the 2.4 GB of GLBs belong in Git LFS at all, or on external storage with a manifest (recommended: keep LFS for the ≤ 20 MB files, move the 200 MB+ scans to external storage — the repo is otherwise unclonable for most contributors).
