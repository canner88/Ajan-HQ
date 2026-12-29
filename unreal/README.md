# Ajan HQ — Unreal Engine PC native preview

This is the native companion to the Web Light application at the repository root. Both use the same loopback HQ data contract. The native client reads local snapshots and shows office, characterized pilots, management HUD and agent inspection. It does not perform provider dispatch or claim animated work as a real AI task.

## Build and use on Windows

Install Unreal Engine 5.9, Visual Studio C++ build tools and Windows SDK separately. Build script uses at most two parallel actions by default, requires 12 GiB free on the system drive, and locates a standard UE installation or `UE_59_ROOT`.

From repository root:
```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\unreal\Tools\Build-AjanHQ.ps1 -Action Build
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\unreal\Tools\Build-AjanHQ.ps1 -Action Launch
```
For non-default installs supply `-EngineRoot "D:\Epic Games\UE_5.9"` or set `$env:UE_59_ROOT`. Optional connected mode: start the local Web Light server separately, without or with your own authorized OpenBot connection:
```powershell
node tools/start.mjs --port 4798
# Optional, for an authenticated local OpenBot installation:
# node tools/start.mjs --port 4798 --live
```
Native starts without inventing profiles when the server is not available. Explicit offline mode disables provider snapshot reads entirely. Set `UE_59_ROOT` to your UE install, then from repository root:
```powershell
$project = (Resolve-Path .\unreal\AjanHQ.uproject).Path
& "$env:UE_59_ROOT\Engine\Binaries\Win64\UnrealEditor.exe" "$project" /Engine/Maps/Entry -game -windowed -ResX=1280 -ResY=720 -d3d11 -HQOffline
```

Optional Windows packaging (explicit empty archive folder with at least 12 GiB free on its drive):
```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\unreal\Tools\Build-AjanHQ.ps1 -Action Package -ArchiveDirectory D:\AjanHQ-Package
```
The package operation builds, cooks and stages Win64 Development using UE's RunUAT. The 20-role plus Elif native Windows package passed a connected 1080p RTX 4060 test (430 samples, capped median 60 FPS, p95 16.667 ms). See validation for separate offline and connected tests. Do not expose the local web server to the network.

## Controls and scope

WASD/mouse move; Shift sprint; Space jump; V overview; P next marker page; H management HUD; Q graphics quality; E or left click inspect a visible seated or standing agent; M explicitly opens the local Web Light management page. The native office includes a central working area, meeting/management space and four additional living rooms connected by a 230 cm hall. Ten distinct MIT-derived body/face bases supply twenty independent role instances (nine roaming and eleven seated), plus Elif as a neutral visual coordinator, not a verified likeness. Connected mode maps actual distinct profiles; it does not invent identities without provider data. Offline shows zero live identities and zero provider tasks.

## Public assets and evidence

- [Character provenance](SourceAssets/CharacterPilotClean/ROCKETBOX-NOTICES.md) and [MIT Avatar Studio notice](SourceAssets/CharacterPilotClean/AVATAR-STUDIO-LICENSE.txt).
- [Three additional character bases](SourceAssets/CharacterDiversity/README.md), [six Wave2 bases](SourceAssets/CharacterDiversityWave2/README.md).
- [Original standing idle](SourceAssets/IdlePilot/README.md); [original furniture and material data](SourceAssets/OfficeFurniture-v1/README.md).
- [Native release validation](Docs/PUBLIC-VALIDATION.md).

No restricted OpenGame clips/stock assets, private profile/receipts/voice data, raw FBX/BLEND/PNG exports, motion sample matrices, generated UE caches or provider credentials are included. Reproducible analytical scripts and numerical reports accompany the already imported .uasset files. Twenty unique body/face geometries, actual voice/mimic conversations, final photorealistic quality, VR and user acceptance remain separate work.
## Desk population and original surfaces

Current native release: 20 role instances using 10 distinct MIT human geometries, plus Elif visual-only. Nine roaming and eleven seated roles, original seated typing/idle pairs, independently authored wardrobe color variants and mathematically generated office surfaces. This is not 20 unique faces or an indication of real task execution. See Docs/PUBLIC-VALIDATION.md for exact connected/offline, graphical and package acceptance boundaries. The new package passed separate actual Windows offline, connected and 1080p RTX tests; read-only status and visual animation do not execute tasks.
