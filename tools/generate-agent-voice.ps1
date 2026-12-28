param([string]$Root)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'} | Select-Object -First 1
if (!$asTask) {throw 'WinRT AsTask unavailable'}
$voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object {$_.Language -eq 'tr-TR'} | Select-Object -First 1
if (!$voice) {throw 'No installed Turkish voice'}
$synth=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$synth.Voice=$voice
$profiles=(Get-Content -LiteralPath (Join-Path $Root 'agent-assignments.json') -Raw -Encoding UTF8 | ConvertFrom-Json).profiles
$dest=Join-Path $Root 'agent-voices'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
foreach ($p in $profiles) {
 if ($p.id -notmatch '^[a-f0-9]{24}$') {throw 'Bad id'}
 $name=[Security.SecurityElement]::Escape([string]$p.name)
 $role=[Security.SecurityElement]::Escape([string]$p.role)
 $pitch=[int](($p.pitch-1)*100)
 $rate=[int]($p.rate*100)
 $ssml='<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="tr-TR"><prosody rate="'+$rate+'%" pitch="'+$pitch+'%">Merhaba. Ben '+$name+'. '+$role+' olarak görev paketim hazır.</prosody></speak>'
 $op=$synth.SynthesizeSsmlToStreamAsync($ssml)
 $task=$asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($op))
 $task.Wait()
 $stream=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.Result)
 $output=[IO.File]::Create((Join-Path $dest ($p.id+'.wav')))
 try {$stream.CopyTo($output)} finally {$output.Dispose();$stream.Dispose();$task.Result.Dispose()}
}
$synth.Dispose()
[pscustomobject]@{voice=$voice.DisplayName;count=(Get-ChildItem -LiteralPath $dest -Filter '*.wav').Count}|ConvertTo-Json
