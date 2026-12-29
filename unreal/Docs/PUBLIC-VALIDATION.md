# Native public-source validation

This record is a summary of observed local development tests, not a guarantee of a user's installation, visual acceptance or arbitrary hardware performance.

## Current functional milestone

- Unreal 5.9 full ten-character Development editor build succeeded. Five native C++ automation tests passed.
- Fresh editor exact skeletal verification: three first-wave and six Wave2 bases, source 80 bone names and parent relationships preserved with one extra native Rig wrapper; twelve Wave2 original walk/idle clips imported to their own skeletons. Ten unique MIT-derived human bases total, independent original standing idle and gait per actor.
- Connected headless runtime: 10/10 walk+idle passed. Nine distinct actual live identities, with Elif remaining visual-only. Provider task/profile contents are not included in this release.
- Independent explicit offline runtime: 10/10 local visual pilots; zero live identities and zero provider tasks. No AI activity invented.
- Maximum straight-lane planted-foot drift 1.203 cm and signed toe-forward 0.962. No unintended route collisions or ground rejects. Earlier intentional real-wall test correctly stopped at 53.96 cm.
- Four annex rooms, two clear capsule-door sweeps, 230 cm hall, 2736 scene instances, 75 imported furniture instances and 170 separate collision proxies.
- Five original furniture meshes and eleven original materials freshly verified. Material graphs/instanced-static-mesh usage flags, base colors/original oak texture, roughness and metallic values match saved expected values.

## Rendered milestones

Earlier local RTX 4060 D3D11 at 1280x720: one-pilot capped median 60 FPS, p95 frame time 29.827 ms; four-pilot graphical smoke passed 4/4, capped median 60 FPS, p95 29.653 ms. These earlier builds visibly rendered textured pilots and lit office. Final ten-character annex RTX 4060 graphical smoke **passed at 1920x1080**: 333 measured samples, capped median 60 FPS / 16.667 ms, p95 29.795 ms. All ten route/idle checks, nine actual live identities and both annex-door checks passed in the same run. Textured warm oak/charcoal office and pilot rendering were visible in captured local screenshots; no filtered missing instanced-static-mesh material flags. This capped, finite local smoke is not an uncapped benchmark, user visual approval, a packaged .exe result or a 20-character performance claim. The sanitized package build and runtime remain separate acceptance gates.

## Source exclusions

The native files are MIT-derived models plus original analytical locomotion/standing idle, original furniture geometry and deterministic oak texture. No copyrighted external motion is distributed. The OpenGame-based local experimental walk is excluded. Raw workstation FBX, source BLEND/PNG, compressed world matrices and personal OpenBot records/voice assets are excluded; supported scripts reproduce generated files locally when needed. Web validation remains separate.
## Packaged Windows acceptance - 30 December 2026

- Sanitized source checkout copied to an isolated drive and verified: 333 files and no local provider records or restricted clips. The first cook failed solely because Unreal 5.9's renderer settings referenced two Cascade GPU simulation CVars while the built-in Cascade plugin was disabled. Enabling only that installed engine module and explicitly targeting the already tested D3D11 SM5 shaders resolved it. BuildCookRun completed Success (exit 0) after the correction; the release configuration matches that package.
- Windows standalone bootstrap and actual game executable were produced (Development package, approximately 603 MiB). The actual bootstrap launched a full ten-character offline smoke: all ten passes, original materials/furniture, both accessible annex doors, and zero live profiles or tasks. No Unreal editor or provider connection was required for that offline run.
- The packaged executable also ran on the actual NVIDIA RTX 4060 Laptop GPU using D3D11, 1920×1080, offscreen, capped 60 FPS: 438 frame samples, median 16.667 ms, p95 16.667 ms. All ten motion, idle blend, floor/door and offline gates passed. This short capped test is not an uncapped benchmark or a guarantee on other hardware.
- The Windows executable is a portable local package; the public repository contains buildable source and permitted content, not engine/runtime redistributables or private files.

The packaged bootstrap also passed the separate connected read-only local test: ten motion pilots qualified, nine matched live identities, Elif visual-only, and provider snapshot availability verified. No live task execution was dispatched.
