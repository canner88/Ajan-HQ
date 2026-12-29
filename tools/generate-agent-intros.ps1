param([string]$Root)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'}|Select-Object -First 1
$voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|Where-Object {$_.Language -eq 'tr-TR' -and $_.DisplayName -like '*Tolga*'}|Select-Object -First 1
if(!$voice -or !$asTask){throw 'Local Turkish voice unavailable'}
$profiles=(Get-Content -LiteralPath (Join-Path $Root 'agent-assignments.json') -Raw -Encoding UTF8|ConvertFrom-Json).profiles
$dest=Join-Path $Root 'agent-voices'
if(!(Test-Path -LiteralPath $dest)){New-Item -ItemType Directory -Path $dest|Out-Null}
$synth=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$synth.Voice=$voice
$count=0
try{
 foreach($p in $profiles){
 if($p.id -notmatch '^[a-f0-9]{24}$' -or !$p.identity.greeting -or $p.identity.greeting.Length -gt 250){throw 'Invalid profile'}
 $path=Join-Path $dest ($p.id+'.wav')
 if(Test-Path -LiteralPath $path){continue}
 $rate=[Math]::Max(70,[Math]::Min(130,[int]($p.rate*100)))
 $pitch=[Math]::Max(-30,[Math]::Min(30,[int](($p.pitch-1)*100)))
 $greeting=[Security.SecurityElement]::Escape([string]$p.identity.greeting)
 $ssml='<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="tr-TR"><prosody rate="'+$rate+'%" pitch="'+$pitch+'%">'+$greeting+'</prosody></speak>'
 $op=$synth.SynthesizeSsmlToStreamAsync($ssml)
 $task=$asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($op));$task.Wait()
 $stream=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.Result)
 $out=New-Object IO.MemoryStream
 try{$stream.CopyTo($out);$bytes=$out.ToArray();if($bytes.Length -le 44 -or $bytes.Length -gt 12000000 -or [Text.Encoding]::ASCII.GetString($bytes,0,4) -ne 'RIFF' -or [Text.Encoding]::ASCII.GetString($bytes,8,4) -ne 'WAVE'){throw 'Invalid WAV'};$file=[IO.File]::Open($path,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write);try{$file.Write($bytes,0,$bytes.Length)}finally{$file.Dispose()};$count++}finally{$out.Dispose();$stream.Dispose();$task.Result.Dispose()}
 }
}finally{$synth.Dispose()}
[pscustomobject]@{voice=$voice.DisplayName;created=$count}|ConvertTo-Json -Compress
