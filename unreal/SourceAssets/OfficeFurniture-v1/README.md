# Original native office furniture

Five original metric meshes (ergonomic chair, chair arms, desk, monitor, cabinet), eleven original materials and one deterministic oak texture were procedurally generated for this project by Tools/generate-hq-office-assets.py. No copied/downloaded art was used. The public release includes imported Unreal packages rather than raw FBX/BLEND/PNG exports.

Report.json describes source dimensions and file hashes. The verification folder records fresh asset, repaired material and material-graph reopen passes. Each material supports instanced static meshes; base colors or oak texture, roughness and metallic graph values match the expected originals. The imported mesh bounds and independent collision proxies are handled separately by native scene code. Current headless annex milestone: 75 imported furniture instances and 170 collision proxies; user-level visual acceptance is separate.

Optional regeneration uses Blender 5.3.1 and the included generation/import/repair/verify scripts. Imports refuse unsafe overwrites. The distributed native packages work without regenerating the source files.