# assets/

Working folder for the asset audit. **No model binaries live here** — sources stay in
`characters/` and `maps-and-models/` (see `docs/16-asset-plan.md`).

| File | Contents |
|---|---|
| `lfs-manifest.csv` | All 36 tracked `.glb` files: path, category, SHA-256 (the LFS oid), expected byte size, whether the file on disk is a pointer |
| `inventory.json` | *(to be generated)* the structural audit from `tools/glb_inspect.py` |
| `provenance.csv` | *(to be created)* source + licence + date per asset |
| `changelog.csv` | *(to be created)* what was changed in each working copy |
| `screenshots/blender/` | *(to be created)* 3 renders per asset + scale reference |
| `screenshots/ue/` | *(to be created)* in-engine captures at gameplay distance |

## Status

All 36 `.glb` files in this repository are **Git LFS pointers (132–134 bytes)**. The real
binaries total 2,471.4 MB and have not been pulled. Nothing in `docs/` claims otherwise;
`docs/16-asset-plan.md` §2 is explicitly provisional until the audit in
`tools/asset-audit.md` runs.
