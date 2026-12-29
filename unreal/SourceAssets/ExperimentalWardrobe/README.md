# Experimental wardrobe variants

12 lossless body-color atlas variants for 10 existing MIT base humans. Each base has one alternate, and Sophia has two additional suit colors. New people, faces, body geometry, hair, rigs, shoes, normal maps and motion are NOT created.

Source: local authorized Avatar Studio GLB assets; MIT notices and source commit included. All edits are original procedural color-grading of clearly selected clothing texels. Audit uses Outfit_original UV triangles and excludes every other consumer of the same source atlas, including Skin_original and shared Shoes, with a 6-pixel protection margin. Manual exposed-skin atlas guards and conservative chroma restrictions protect skin-like pixels painted onto outfit meshes. Uncertain clothing color regions stay original, including some seams/cuffs. Original GLB files are read-only.

Evidence:
- UV-audit.json and UV-audit-contact-sheet.jpg: garment UV/skin/shoe maps, per-base SHA and coverage.
- wardrobe-variants-report.json and Wardrobe-variants-contact-sheet.jpg: before/after color atlas, per-variant exact mask, alpha/source invariance.
- wardrobe-pixel-verify.json: independent lossless diff/mask/source SHA verification for all 12 variants.
- 12 PNGs are texture-only, not entire new model exports. The matching changed_mask PNGs prove precisely which pixels changed.

Optional manual UE binding is not executed. The script optional-bind-wardrobe.py requires an explicit copied experimental Unreal project under this folder and HQ_WARDROBE_EXPERIMENTAL_PROJECT matching that project's resolved path; it refuses stable project or existing wardrobe destination. It duplicates only the matching body material into /Game/ExperimentalWardrobe, preserves non-base graph inputs, creates a parameterized base-color master and alternate Material Instance Constants, and checks the binding. Use a component-level material override on one duplicated/secondary avatar slot only; never alter the shared skeletal model or the original materials. Native render and mipmap skin-edge verification remain prerequisites before any approved integration.

No external models, installations, network uploads/downloads, stable PC package or public repository changes were performed.
