$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'}|Select-Object -First 1
$voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|Where-Object {$_.Language -eq 'tr-TR'}|Select-Object -First 1
if(!$voice -or !$asTask){throw 'Local TTS unavailable'}
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false);$raw=[Console]::In.ReadToEnd();$j=$raw|ConvertFrom-Json;$text=[string]$j.text
if(!$text -or $text.Length -gt 2000){throw 'Text bounds'}
$rate=[Math]::Max(70,[Math]::Min(130,[int]$j.rate));$pitch=[Math]::Max(-30,[Math]::Min(30,[int]$j.pitch))
$synth=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer;$synth.Voice=$voice
$escaped=[Security.SecurityElement]::Escape($text)
$ssml='<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="tr-TR"><prosody rate="'+$rate+'%" pitch="'+$pitch+'%">'+$escaped+'</prosody></speak>'
$op=$synth.SynthesizeSsmlToStreamAsync($ssml);$task=$asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($op));$task.Wait()
$stream=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.Result);$out=New-Object IO.MemoryStream
try{$stream.CopyTo($out);[Console]::Write([Convert]::ToBase64String($out.ToArray()))}finally{$out.Dispose();$stream.Dispose();$task.Result.Dispose();$synth.Dispose()}
