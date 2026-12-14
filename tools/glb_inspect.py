#!/usr/bin/env python3
"""glb_inspect.py — dependency-free GLB/glTF inspector for THE AGE OF THE EAGLE asset audit.

Reads a .glb container, parses the JSON chunk, and reports everything the GDD's
asset-integration rules require before an asset may be used in-project:

  * true bounding box (metres) and therefore real-world SCALE
  * node hierarchy and mesh/material/texture counts
  * skeleton (skin) presence, joint count, joint names
  * animation clip names and durations
  * material names, PBR factors, texture slots and image MIME/byte sizes
  * triangle count estimate from accessor counts
  * embedded vs external image references
  * LFS-pointer detection (so a pointer is never mistaken for geometry)

Usage:
    python3 tools/glb_inspect.py <file.glb> [--json] [--out report.json]
    python3 tools/glb_inspect.py --dir assets/binaries --out assets/inventory.json

Exit codes: 0 ok, 2 not a GLB / unusable, 3 LFS pointer (binary missing).

No third-party libraries. Blender/UE5 are NOT required to run the audit.
"""
from __future__ import annotations

import argparse
import base64
import json
import struct
import sys
from pathlib import Path

GLB_MAGIC = 0x46546C67          # 'glTF'
CHUNK_JSON = 0x4E4F534A         # 'JSON'
CHUNK_BIN = 0x004E4942          # 'BIN\0'
LFS_PREFIX = b"version https://git-lfs"

COMPONENT_SIZE = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TYPE_COUNT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}
COMPONENT_FMT = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}


class NotGLB(Exception):
    pass


def read_glb(path: Path):
    """Return (gltf_json_dict, bin_chunk_bytes)."""
    raw = path.read_bytes()
    if raw.startswith(LFS_PREFIX):
        raise NotGLB("LFS_POINTER")
    if len(raw) < 20:
        raise NotGLB("file too small to be a GLB")
    magic, version, length = struct.unpack_from("<III", raw, 0)
    if magic != GLB_MAGIC:
        raise NotGLB(f"bad magic 0x{magic:08x} (not a GLB)")
    if version != 2:
        raise NotGLB(f"unsupported glTF container version {version}")
    off, js, binchunk = 12, None, b""
    while off + 8 <= min(length, len(raw)):
        clen, ctype = struct.unpack_from("<II", raw, off)
        data = raw[off + 8: off + 8 + clen]
        if ctype == CHUNK_JSON:
            js = json.loads(data.decode("utf-8").rstrip("\x00 "))
        elif ctype == CHUNK_BIN:
            binchunk = data
        off += 8 + clen + ((4 - clen % 4) % 4 if clen % 4 else 0)
    if js is None:
        raise NotGLB("no JSON chunk")
    return js, binchunk


def accessor_minmax(g, idx):
    a = g["accessors"][idx]
    return a.get("min"), a.get("max")


def node_matrix_scale(node):
    """Scale implied by a node's TRS or matrix. Non-uniform scale is flagged by callers."""
    if "matrix" in node:
        m = node["matrix"]
        # column-major; length of each basis column
        sx = (m[0] ** 2 + m[1] ** 2 + m[2] ** 2) ** 0.5
        sy = (m[4] ** 2 + m[5] ** 2 + m[6] ** 2) ** 0.5
        sz = (m[8] ** 2 + m[9] ** 2 + m[10] ** 2) ** 0.5
        return [round(sx, 6), round(sy, 6), round(sz, 6)]
    return [round(v, 6) for v in node.get("scale", [1.0, 1.0, 1.0])]


def world_bounds(g):
    """Approximate world-space AABB by walking node hierarchy and transforming
    each mesh primitive's accessor min/max corners. 8 corners per primitive."""
    import math

    def mat_mul(a, b):
        return [sum(a[r * 4 + k] * b[k * 4 + c] for k in range(4)) for r in range(4) for c in range(4)]

    def trs_matrix(n):
        if "matrix" in n:
            return list(n["matrix"])
        t = n.get("translation", [0, 0, 0])
        r = n.get("rotation", [0, 0, 0, 1])
        s = n.get("scale", [1, 1, 1])
        x, y, z, w = r
        rot = [
            1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
            2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
            2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
            0, 0, 0, 1,
        ]
        for c in range(3):
            for r_ in range(3):
                rot[c * 4 + r_] *= s[c]
        rot[12], rot[13], rot[14] = t[0], t[1], t[2]
        return rot

    ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    lo = [math.inf] * 3
    hi = [-math.inf] * 3
    nodes = g.get("nodes", [])
    meshes = g.get("meshes", [])
    scene = g.get("scene", 0)
    roots = g.get("scenes", [{}])[scene].get("nodes", []) if g.get("scenes") else list(range(len(nodes)))

    stack = [(i, ident) for i in roots]
    seen_guard = 0
    while stack and seen_guard < 100000:
        seen_guard += 1
        ni, parent = stack.pop()
        n = nodes[ni]
        world = mat_mul(parent, trs_matrix(n))
        if "mesh" in n:
            for prim in meshes[n["mesh"]].get("primitives", []):
                pos = prim.get("attributes", {}).get("POSITION")
                if pos is None:
                    continue
                mn, mx = accessor_minmax(g, pos)
                if not mn or not mx:
                    continue
                for bx in (mn[0], mx[0]):
                    for by in (mn[1], mx[1]):
                        for bz in (mn[2], mx[2]):
                            v = [bx, by, bz, 1.0]
                            w = [sum(world[r * 4 + k] * v[k] for k in range(4)) for r in range(3)]
                            for i in range(3):
                                lo[i] = min(lo[i], w[i])
                                hi[i] = max(hi[i], w[i])
        for ch in n.get("children", []):
            stack.append((ch, world))
    if lo[0] == math.inf:
        return None
    size = [round(hi[i] - lo[i], 4) for i in range(3)]
    return {"min": [round(v, 4) for v in lo], "max": [round(v, 4) for v in hi], "size": size}


def inspect(path: Path) -> dict:
    g, binchunk = read_glb(path)
    rep: dict = {"file": str(path), "bytes": path.stat().st_size, "ok": True}

    rep["generator"] = g.get("asset", {}).get("generator", "unknown")
    rep["gltf_version"] = g.get("asset", {}).get("version", "2.0")
    rep["extensions_used"] = g.get("extensionsUsed", [])
    rep["extensions_required"] = g.get("extensionsRequired", [])

    meshes = g.get("meshes", [])
    tris = 0
    prim_count = 0
    for m in meshes:
        for p in m.get("primitives", []):
            prim_count += 1
            if p.get("mode", 4) != 4:
                continue
            idx = p.get("indices")
            if idx is not None:
                tris += g["accessors"][idx]["count"] // 3
            else:
                pos = p.get("attributes", {}).get("POSITION")
                if pos is not None:
                    tris += g["accessors"][pos]["count"] // 3
    rep["mesh_count"] = len(meshes)
    rep["primitive_count"] = prim_count
    rep["triangles"] = tris
    rep["node_count"] = len(g.get("nodes", []))
    rep["material_count"] = len(g.get("materials", []))
    rep["texture_count"] = len(g.get("textures", []))
    rep["image_count"] = len(g.get("images", []))

    # --- images: embedded vs uri ---
    images = []
    for im in g.get("images", []):
        info = {"name": im.get("name", ""), "mime": im.get("mimeType", "")}
        if "bufferView" in im:
            bv = g["bufferViews"][im["bufferView"]]
            info["embedded_bytes"] = bv.get("byteLength", 0)
            info["source"] = "embedded"
        elif "uri" in im:
            uri = im["uri"]
            if uri.startswith("data:"):
                head, _, payload = uri.partition(",")
                info["embedded_bytes"] = int(len(payload) * 3 / 4)
                info["source"] = "data_uri"
                info["mime"] = info["mime"] or head.split(":")[1].split(";")[0]
            else:
                info["source"] = "external"
                info["uri"] = uri
        images.append(info)
    rep["images"] = images
    rep["external_dependencies"] = [i["uri"] for i in images if i.get("source") == "external"]

    # --- materials ---
    mats = []
    for m in g.get("materials", []):
        pbr = m.get("pbrMetallicRoughness", {})
        slots = sorted(k for k in m.keys() if k.endswith("Texture"))
        slots += sorted(k for k in pbr.keys() if k.endswith("Texture"))
        mats.append({
            "name": m.get("name", ""),
            "base_color": pbr.get("baseColorFactor"),
            "metallic": pbr.get("metallicFactor"),
            "roughness": pbr.get("roughnessFactor"),
            "alpha_mode": m.get("alphaMode", "OPAQUE"),
            "double_sided": m.get("doubleSided", False),
            "texture_slots": slots,
        })
    rep["materials"] = mats

    # --- skins / skeletons ---
    skins = []
    for s in g.get("skins", []):
        joints = s.get("joints", [])
        names = [g["nodes"][j].get("name", f"node_{j}") for j in joints]
        skins.append({"name": s.get("name", ""), "joint_count": len(joints),
                      "has_ibm": "inverseBindMatrices" in s, "joints": names})
    rep["skins"] = skins
    rep["is_rigged"] = bool(skins)

    # --- animations ---
    anims = []
    for a in g.get("animations", []):
        dur = 0.0
        for smp in a.get("samplers", []):
            mn, mx = accessor_minmax(g, smp["input"])
            if mx:
                dur = max(dur, float(mx[0]))
        anims.append({"name": a.get("name", ""), "duration_s": round(dur, 3),
                      "channels": len(a.get("channels", []))})
    rep["animations"] = anims
    rep["animation_count"] = len(anims)

    # --- bounds / scale ---
    wb = world_bounds(g)
    rep["world_bounds"] = wb
    scales = [node_matrix_scale(n) for n in g.get("nodes", [])]
    rep["node_scales_sample"] = scales[:12]
    if wb:
        h = wb["size"][1]
        # glTF is Y-up, metres by spec. Height bucket guides UE import scale.
        rep["height_m"] = h
        if h < 0.5:
            rep["scale_hint"] = "very small — likely authored in metres but cm-scaled; check import scale x100"
        elif h > 60:
            rep["scale_hint"] = "large environment/diorama — treat as level kit, not character"
        elif 1.3 <= h <= 2.3:
            rep["scale_hint"] = "human-scale — plausible 1:1 character"
        else:
            rep["scale_hint"] = "outside human range — verify units before use"
    else:
        rep["height_m"] = None
        rep["scale_hint"] = "no POSITION bounds found"

    rep["has_bin_chunk"] = bool(binchunk)
    return rep


def main(argv=None):
    ap = argparse.ArgumentParser(description="Inspect GLB files for the AGE OF THE EAGLE asset audit")
    ap.add_argument("files", nargs="*", type=Path)
    ap.add_argument("--dir", type=Path, help="inspect every .glb under this directory")
    ap.add_argument("--json", action="store_true", help="emit JSON instead of a text report")
    ap.add_argument("--out", type=Path, help="write the collected JSON inventory here")
    args = ap.parse_args(argv)

    targets = list(args.files)
    if args.dir:
        targets += sorted(args.dir.rglob("*.glb"))
    if not targets:
        ap.error("no input files")

    results, failures = [], []
    for t in targets:
        try:
            results.append(inspect(t))
        except NotGLB as e:
            failures.append({"file": str(t), "reason": str(e)})
        except (struct.error, ValueError, KeyError, IndexError, json.JSONDecodeError) as e:
            failures.append({"file": str(t), "reason": f"parse error: {type(e).__name__}: {e}"})

    if args.out:
        payload = {"inspected": len(results), "failed": len(failures),
                   "assets": results, "failures": failures}
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(payload, indent=2))
        print(f"wrote {args.out} ({len(results)} ok, {len(failures)} failed)")

    if args.json:
        print(json.dumps({"assets": results, "failures": failures}, indent=2))
    else:
        for r in results:
            print(f"\n== {r['file']}")
            print(f"   tris={r['triangles']:,}  meshes={r['mesh_count']}  mats={r['material_count']}  "
                  f"textures={r['texture_count']}  nodes={r['node_count']}")
            print(f"   height={r['height_m']}  size={r['world_bounds']['size'] if r['world_bounds'] else None}")
            print(f"   scale_hint: {r['scale_hint']}")
            print(f"   rigged={r['is_rigged']}  skins={[s['joint_count'] for s in r['skins']]}  "
                  f"anims={r['animation_count']}")
            if r["external_dependencies"]:
                print(f"   !! external deps: {r['external_dependencies']}")
        for f in failures:
            print(f"\n!! {f['file']}: {f['reason']}")

    if failures and not results:
        return 3 if all(f["reason"] == "LFS_POINTER" for f in failures) else 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
