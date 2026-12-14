# THE AGE OF THE EAGLE — Design Corpus

**Project codename:** `AOT` · **Target:** Unreal Engine 5.4+ (Lumen / Nanite / World Partition / Niagara / Enhanced Input / Motion Matching)
**Setting:** Bilād al-Shām and the Frankish coast, 1183–1187 CE
**Status:** DESIGN PHASE — no implementation begun. Deliverable 0 is this corpus.

---

## Read in this order

| # | Document | File | Purpose |
|---|----------|------|---------|
| 1 | Game Design Document | [`01-gdd.md`](01-gdd.md) | The whole game: pillars, loops, systems, scope |
| 2 | Complete storyline | [`02-storyline.md`](02-storyline.md) | Prologue → ending, 16 main missions, consequences |
| 3 | Character biographies | [`03-characters.md`](03-characters.md) | Protagonist, cast, historical figures & their portrayal rules |
| 4 | Faction descriptions | [`04-factions.md`](04-factions.md) | 6 factions, interests, reputation model |
| 5 | Mission design | [`05-mission-design.md`](05-mission-design.md) | Mission template, 16 main + 32 side quests |
| 6 | World map specification | [`06-world-map.md`](06-world-map.md) | Regions, coordinates, roads, fast travel |
| 7 | Jerusalem district layout | [`07-jerusalem.md`](07-jerusalem.md) | Gates, quarters, streets, tunnels, landmarks |
| 8 | Combat design | [`08-combat.md`](08-combat.md) | Stance, stamina, weapons, enemy archetypes |
| 9 | Movement & animation spec | [`09-movement-animation.md`](09-movement-animation.md) | Locomotion, traversal, Motion Matching, IK |
| 10 | Horse physics spec | [`10-horse-physics.md`](10-horse-physics.md) | Gaits, stamina, terrain coupling, contacts |
| 11 | Day/night simulation | [`11-day-night.md`](11-day-night.md) | 24 h sun/moon/exposure/lighting schedule |
| 12 | Weather & particles | [`12-weather-particles.md`](12-weather-particles.md) | 6 Niagara dust layers, sandstorm, shelter logic |
| 13 | NPC AI architecture | [`13-npc-ai.md`](13-npc-ai.md) | Schedule-driven life sim, crowds, guards |
| 14 | Inventory & progression | [`14-inventory-progression.md`](14-inventory-progression.md) | Items, weight, condition, behavioural skills |
| 15 | UI/UX specification | [`15-ui-ux.md`](15-ui-ux.md) | HUD states, diegetic map, menus, accessibility |
| 16 | Asset integration plan | [`16-asset-plan.md`](16-asset-plan.md) | **Inventory audit + 36 assets triaged + missing-asset list** |
| 17 | Performance budget | [`17-performance-budget.md`](17-performance-budget.md) | Frame/memory/streaming budgets, quality tiers |
| 18 | Development roadmap | [`18-roadmap.md`](18-roadmap.md) | **Prioritised 20-stage plan, gates & acceptance tests** |
| 19 | Testing & QA plan | [`19-testing-qa.md`](19-testing-qa.md) | Test matrix, automation, historical review gates |
| + | Project standards (appendix) | [`20-standards.md`](20-standards.md) | Naming, C++/BP split, data contracts, ability-architecture decision |

**Supporting artefacts**
- [`../assets/lfs-manifest.csv`](../assets/lfs-manifest.csv) — all 36 tracked assets: path, SHA-256, byte size, LFS status.
- [`../tools/glb_inspect.py`](../tools/glb_inspect.py) — dependency-free GLB auditor (geometry, bounds, skins, clips, materials). **Validated** against known-good rigged GLBs; returns exit 3 on LFS pointers.
- [`../tools/asset-audit.md`](../tools/asset-audit.md) — how to run the audit on real binaries.

---

## The one blocking fact you need to know

The repository contains **36 `.glb` files, every one of them a 132–134 byte Git LFS pointer**, not geometry. The binaries total **2,471.4 MB** per their LFS `size` fields and live on GitHub's LFS object store.

In this build sandbox, only `github.com`, `codeload.github.com` and `api.github.com` resolve. The LFS batch API succeeds and hands back signed URLs, but every binary host (`media.githubusercontent.com`, `objects.githubusercontent.com`, `github-cloud.githubusercontent.com`) fails at TLS handshake (`SSL_ERROR_SYSCALL`). **Therefore no model has been visually inspected, measured, or screenshot.** Document 16 marks all 36 assets `UNVERIFIED` and states exactly what must be checked the moment the binaries are available. Nothing in the design *depends* on an unverified model — the asset plan is written so assets are slotted in after inspection rather than designed around.

Run this where the binaries are reachable:

```bash
git lfs install && git lfs pull
python3 tools/glb_inspect.py --dir . --out assets/inventory.json
```

---

## Scope discipline (read before proposing additions)

The creative brief asks for a AAA open world. This document set is honest about what is achievable and orders the work so that **a complete, polished vertical slice ships before breadth**: one district of Jerusalem, one desert valley, one fortress, horseback travel between them, one full 24-hour cycle, one weather event, and 3 missions. Everything else is layered on after that slice is proven.

No feature in this corpus is claimed as implemented. Section 18 lists each stage with an explicit acceptance test; nothing is marked done until that test passes in a packaged build.

---

## Historical stance (applies to every document)

- **Real places** keep their real names and approximate real geography; where terrain is compressed for gameplay, document 06 says so per region.
- **Fictional places and people are marked `✦`** everywhere, and a fiction register in doc 06/03 keeps them separable from attested facts.
- **Real historical figures are not given invented private dialogue.** Where they must speak, they paraphrase positions attested in the sources, and a *Codex* entry cites the source class (e.g. Ibn Shaddād, Imād al-Dīn, William of Tyre). Anything invented is a fictional character's line or a clearly framed reconstruction.
- **No anachronisms by default:** the Ottoman "New Gate" (1889), gunpowder, plate armour beyond mail-and-coat-of-plates, and Gothic tracery are excluded. Doc 07/16 carry this as a review checklist.
- **Civilian communities are portrayed as communities** — with labour, disagreement, worship, trade and fear — not as scenery or as a monolith.
