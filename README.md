# Legacy GLB Models

Public collection of legacy .glb models used by the **THE AGE OF THE EAGLE** project.

## Contents

- `characters/crusaders/` — 6 character models
- `characters/muslim fighters/` — 9 character models
- `characters/npcs/` — 7 character models
- `maps-and-models/` — 14 architecture / environment / prop models

**Total: 36 GLB files, 2,471.4 MB** (per the LFS `size` fields; see `assets/lfs-manifest.csv` for the per-file breakdown, SHA-256 and expected byte sizes).

> Note: an earlier version of this README said "27 GLB files (~1.18 GB)". That was wrong — there are 36, and they total ~2.4 GB.

## Important: these files are Git LFS pointers

`.glb` is tracked by Git LFS (`.gitattributes`). In a fresh checkout **without Git LFS installed**, every `.glb` is a 132–134 byte text pointer, not geometry. To get the real models:

```bash
git lfs install
git lfs pull
```

Verify with:

```bash
python3 tools/glb_inspect.py --dir . --out assets/inventory.json   # exit code 3 == still pointers
```

## Design documentation

The game design corpus for this asset set lives in [`docs/`](docs/00-index.md) — start with the
[Game Design Document](docs/01-gdd.md) and the
[prioritised development roadmap](docs/18-roadmap.md).

The [asset integration plan](docs/16-asset-plan.md) is the relevant document for these models: it
triages all 36 files and lists what is missing. **It is provisional** — no model has been
inspected yet because the binaries are not present in the design workspace.

## Tooling

- [`tools/glb_inspect.py`](tools/glb_inspect.py) — dependency-free GLB auditor: geometry counts,
  true bounding box / scale, rigs, animation clips, materials, texture dependencies.
- [`tools/asset-audit.md`](tools/asset-audit.md) — the audit procedure (structural + Blender renders + UE spot-check).
