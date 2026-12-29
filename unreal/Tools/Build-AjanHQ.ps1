[CmdletBinding()]
param(
  [string]$EngineRoot,
  [ValidateSet('Build','Launch','Package')][string]$Action='Build',
  [string]$ArchiveDirectory,
  [ValidateRange(1,4)][int]$MaxParallelActions=2
)
$ErrorActionPreference='Stop'
$Project=(Resolve-Path (Join-Path $PSScriptRoot '..\AjanHQ.uproject')).Path
$ProjectRoot=Split-Path $Project -Parent
if (-not $EngineRoot) {
    $candidates=@($env:UE_59_ROOT, "$env:ProgramFiles\Epic Games\UE_5.9", "$env:USERPROFILE\Epic Games\UE_5.9")
    $EngineRoot=$candidates | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'Engine\Binaries\Win64\UnrealEditor.exe')) } | Select-Object -First 1
}
if (-not $EngineRoot) { throw 'Unreal Engine 5.9 not found. Supply -EngineRoot or set UE_59_ROOT.' }
$EngineRoot=(Resolve-Path -LiteralPath $EngineRoot).Path
$Engine=Join-Path $EngineRoot 'Engine'
$Editor=Join-Path $Engine 'Binaries\Win64\UnrealEditor.exe'
$Build=Join-Path $Engine 'Build\BatchFiles\Build.bat'
$UAT=Join-Path $Engine 'Build\BatchFiles\RunUAT.bat'
if (!(Test-Path -LiteralPath $Editor) -or !(Test-Path -LiteralPath $Build)) { throw 'EngineRoot is not a complete Unreal installation.' }
if ($Action -eq 'Launch') {
  if (!(Test-Path -LiteralPath (Join-Path $ProjectRoot 'Binaries\Win64\UnrealEditor-AjanHQ.dll'))) { throw 'Run Build first.' }
  Start-Process -FilePath $Editor -ArgumentList @("`"$Project`"",'/Engine/Maps/Entry','-game','-windowed','-ResX=1280','-ResY=720','-d3d11','-NoSplash')
  exit 0
}
$systemDrive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($env:SystemRoot))
if ($systemDrive.AvailableFreeSpace -lt 12GB) { throw 'At least 12 GiB free on the system drive is required before building.' }
if ($Action -eq 'Build') {
  & $Build AjanHQEditor Win64 Development "-Project=$Project" -WaitMutex -NoHotReloadFromIDE "-MaxParallelActions=$MaxParallelActions" -NoXGE -NoUBA
  if ($LASTEXITCODE -ne 0) { throw "Ajan HQ editor build failed: $LASTEXITCODE" }
  exit 0
}
if (-not $ArchiveDirectory) { throw 'Package requires an explicit -ArchiveDirectory on a drive with sufficient free disk space.' }
$ArchiveDirectory=[IO.Path]::GetFullPath($ArchiveDirectory)
$archiveDrive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($ArchiveDirectory))
if ($archiveDrive.AvailableFreeSpace -lt 12GB) { throw 'At least 12 GiB free on the archive drive is required.' }
if (Test-Path -LiteralPath $ArchiveDirectory) {
   if (@(Get-ChildItem -LiteralPath $ArchiveDirectory -Force).Count -gt 0) { throw 'Archive directory must be empty to avoid overwriting a previous release.' }
}
& $UAT BuildCookRun "-project=$Project" -noP4 -platform=Win64 -clientconfig=Development -build -cook -stage -pak -archive "-archivedirectory=$ArchiveDirectory" -map=/Engine/Maps/Entry -utf8output -unattended -NoXGE -NoUBA
if ($LASTEXITCODE -ne 0) { throw "Packaging failed: $LASTEXITCODE" }

