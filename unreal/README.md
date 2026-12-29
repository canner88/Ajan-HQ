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
The package operation builds, cooks and stages Win64 Development using UE's RunUAT. The ten-character editor/native runtime is validated at 1080p on RTX 4060 (333 samples, capped median 60 FPS, p95 29.795 ms). A source build alone does not establish packaged executable acceptance; see validation. Do not expose the local web server to the network.

## Controls and scope

WASD/mouse move; Shift sprint; Space jump; V overview; P next marker page; H management HUD; Q graphics quality; E or left click inspect an agent marker; M explicitly opens the local Web Light management page. The native office includes a central working area, meeting/management space and four additional living rooms connected by a 230 cm hall. Ten distinct MIT-derived character bases with separately authored stand/walk clips form a native preview, not a 20-character delivery. Elif is a neutral visual pilot, not a verified likeness; the connected identity presenter associates actual nine distinct live profiles when available and does not invent identities without provider data. Offline shows zero live identities and zero provider tasks.

## Public assets and evidence

- [Character provenance](SourceAssets/CharacterPilotClean/ROCKETBOX-NOTICES.md) and [MIT Avatar Studio notice](SourceAssets/CharacterPilotClean/AVATAR-STUDIO-LICENSE.txt).
- [Three additional character bases](SourceAssets/CharacterDiversity/README.md), [six Wave2 bases](SourceAssets/CharacterDiversityWave2/README.md).
- [Original standing idle](SourceAssets/IdlePilot/README.md); [original furniture and material data](SourceAssets/OfficeFurniture-v1/README.md).
- [Native release validation](Docs/PUBLIC-VALIDATION.md).

No restricted OpenGame clips/stock assets, private profile/receipts/voice data, raw FBX/BLEND/PNG exports, motion sample matrices, generated UE caches or provider credentials are included. Reproducible analytical scripts and numerical reports accompany the already imported .uasset files. Future full 20-character, advanced interaction, final photorealistic quality, VR and user acceptance remain separate work.