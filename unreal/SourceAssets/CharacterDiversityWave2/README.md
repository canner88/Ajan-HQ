# Native character diversity — Wave2
Six separate licensed source GLBs, all matched the existing Avatar Studio/Microsoft Rocketbox MIT manifest SHA-256. Both notices are copied; no sources changed/downloaded. Each model is a **distinct base human**, not a duplicate or a claim of 20 completed humans.

| Model | Height cm | Triangles | Skinned meshes | Joints |
|---|---:|---:|---:|---:|
| Andre Casual | 180.685 | 7336 | 4 | 80 |
| Arjun Smart | 181.022 | 7564 | 4 | 80 |
| Emma Casual | 174.335 | 9170 | 5 | 80 |
| Leo Smart | 182.086 | 8202 | 5 | 80 |
| Mei Casual | 174.339 | 9648 | 5 | 80 |
| Olivia Smart | 174.319 | 10270 | 5 | 80 |

The clean Ultimate 3D Blender 5.3.1 baseline FBX roundtrips pass exactly against each source rig, preserve the original triangle count, one armature/root, and remove only the named non-skinned Icosphere helper. Every candidate has independently exported original analytic walk (.88m cycle, 1s, 60fps, 61 samples) and standing idle (4s, 30fps, 121 samples). All 12 FBX animation reopen tests passed. Zero external motion frames. Max walk ankle drift 5.11mm, idle drift .14mm, no idle loop closure jump, walk radius ≤.50m, idle radius ≤.32m, sole plane .018m. Per-model exact values are in runtime-source-metrics.json.

Inventory includes 54 embedded source texture identities decoded as hashed PNG, 22 material slots, isolated asset names and source/FBX hashes. Arjun and Emma each include a distinct historical .tga-suffixed roughness image; the explicit legal Unreal alias ends _tga (not merged with the other roughness image). Alpha hair remains provisional masked until rendered QA.

## Optional native import
Tools/import-all-character-wave2.py: one opt-in editor Python commandlet, calls mesh/texture import, original walks+idles import and strict read-only verification. All destinations under /Game/Characters/DiversityWave2, refuse existing destinations, never overwrite ElifPilot or Wave1. Expected records in Saved: CharacterDiversityWave2Import.json, CharacterWave2MotionImport.json, CharacterWave2Verify.json. Fresh verify-character-wave2.py can run separately. No script was executed in Unreal during this preparation; native appearance/contact and real-time runtime acceptance remain pending.

## Reproduction and compact source package
- Existing GLBs are preserved in repository-root humans, checked SHA-256. Regenerate exact clean Blender file in a new output directory with Ultimate 3D Blender-CharacterPilot.ps1, source GLB, exclude Icosphere. Copy regenerated character.blend temporarily to the relevant Wave2 model folder only for baking. Intermediate BLEND hashes/reproduction are recorded; the six reproducible generated BLENDs were omitted to keep final package below 100 MB. No original GLB was removed.
- Tools/bake-wave2-original-walk.mjs and Tools/bake-wave2-original-idle.mjs reproduce the original world sample JSON from individual exact rig. Export with Tools/export-wave2-original-walk.py / export-wave2-original-idle.py in Blender background factory startup. Verified FBX files refuse overwrites.
- The original 12 sample matrices were omitted from the public package, including their gzip copies; regenerate locally with the bake scripts. The compressed-sample-manifest.json retains historical hash metadata only.
- Tools/prepare-character-wave2.py rebuilds inventory and texture plans from approved GLBs/FBX reports. No automatic download/install/UE launch.
Public status: six mesh imports, twelve original motion imports and fresh exact bone/parent verifier passed; see verification/*.json. All ten local native pilots including these six passed connected and offline headless runtime. Raw FBX/BLEND/PNG and sample matrices are not part of this source release.
