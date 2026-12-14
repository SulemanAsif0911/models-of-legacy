# Running the asset audit

The repository's 36 `.glb` files are **Git LFS pointers**, not geometry. Until the binaries are pulled, no model can be inspected and doc 16 stays provisional.

## Why the binaries are not in this workspace

`git-lfs` and Blender are not installed here, and this environment can only reach `github.com`, `codeload.github.com` and `api.github.com`. GitHub's LFS batch API works (it returns signed URLs for all 36 objects), but every host those URLs point at — `media.githubusercontent.com`, `objects.githubusercontent.com`, `github-cloud.githubusercontent.com` — fails the TLS handshake here (`SSL_ERROR_SYSCALL`). So the download cannot complete in this sandbox. It is a network egress restriction, not a permissions problem.

## Step 1 — get the real binaries (on a machine with full internet)

```bash
git lfs install
git lfs pull
# sanity check: files must no longer be ~132 bytes
ls -l characters/npcs/*.glb | head
python3 - <<'PY'
import pathlib
bad=[p for p in pathlib.Path('.').rglob('*.glb') if p.stat().st_size < 1024]
print(f"{len(bad)} files are still pointers")
PY
```

Expected total: **2,471.4 MB** across 36 files (see `assets/lfs-manifest.csv` for the per-file expected byte size and SHA-256 — verify these, because a truncated download silently produces a corrupt GLB).

## Step 2 — structural audit (no Blender needed)

```bash
python3 tools/glb_inspect.py --dir . --out assets/inventory.json
```

Per asset this reports:

- triangle / mesh / primitive count (draw-call and Nanite decisions)
- **true world-space bounding box in metres** and a scale hint (characters must land at 1.3–2.3 m tall; anything wildly off means the exporter wrote centimetres or a diorama scale)
- rig presence, joint count and joint names (is it a standard humanoid? can it retarget?)
- animation clips with durations (do usable loops exist?)
- material names, PBR factors, texture slots, alpha modes
- embedded vs. external image dependencies (external deps break on import)
- required glTF extensions (KHR_draco, KHR_texture_basisu etc. need enabling in the importer)

Exit codes: `0` ok, `2` not a GLB, `3` LFS pointer (i.e. you have not pulled the binaries yet).

Validated against known-good rigged and animated GLBs: a 19-joint skinned character, a 24-joint animated quadruped, morph-animated and multi-material samples. Joint lists, clip durations, material slots and world bounds all read correctly.

## Step 3 — visual audit (Blender)

For each asset, import and export three renders into `assets/screenshots/<category>/`:

```python
# run inside Blender: blender --background --python this_script.py
import bpy, os, math, sys
path = sys.argv[-2]; outdir = sys.argv[-1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)

# 178 cm human reference for scale
bpy.ops.mesh.primitive_cube_add(size=1)
ref = bpy.context.object
ref.scale = (0.445, 0.26, 1.78)   # rough human volume
ref.location = (1.2, 0, 0.89)
ref.data.materials.append(bpy.data.materials.new("ScaleRef"))

# frame all objects
bpy.ops.object.select_all(action='SELECT')
bpy.ops.view3d.camera_to_view_selected()  # needs a camera; create one first in background mode
```

Simpler and more reliable: import, then use `bpy.ops.object.camera_add()` with an orthographic camera framing the object's bounding box, and render `front`, `iso` (3/4 high), `top` at 1024×1024 with the scale cube visible. Store the three PNGs.

Check by eye, and record in the inventory:
- real proportions and **actual silhouette** (never trust the filename)
- whether the model reads as 12th-century Levant or as fantasy/sci-fi
- texturing quality, UV seams, baked-lighting artefacts
- for characters: is it in a bind pose, does it have a skeleton drawn, are the hands modelled

## Step 4 — record the verdict

For each asset fill the 8-item checklist in `docs/16-asset-plan.md` §3 and assign a final tier:

- **T1** use as intended · **T2** repurpose · **T3** kitbash source only · **T4** reject for the world (keep as test asset) · **T5** blocked, needs a decision

Then update `docs/16-asset-plan.md` §2 with measured facts and delete the "provisional / filename-derived" warnings for each verified row.

## Step 5 — UE import spot-check

Import a T1 candidate into UE and screenshot it at gameplay distance (40 m) with a 178 cm capsule beside it. This is the only proof that matters for the final decision: assets that look acceptable in Blender often fail in-engine once lighting, LOD and the art-direction palette (doc 16 §5) are applied.
