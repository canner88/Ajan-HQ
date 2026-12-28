import {spawn} from 'node:child_process';
import {join} from 'node:path';
export function localTTS(root,{text,rate=100,pitch=0}){
 if(process.platform!=='win32'||typeof text!=='string'||!text.trim()||text.length>2000)return Promise.reject(Error('local TTS unavailable'));
 return new Promise((resolve,reject)=>{const proc=spawn('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',join(root,'tools','speak-response.ps1')],{windowsHide:true,stdio:['pipe','pipe','ignore']});let s='',done=false;
 const end=(err,x)=>{if(done)return;done=true;clearTimeout(timer);err?reject(err):resolve(x)};
 const timer=setTimeout(()=>{proc.kill();end(Error('local TTS timeout'))},45000);
 proc.on('error',e=>end(e));proc.stdin.on('error',e=>end(e));proc.stdout.on('data',b=>{s+=b.toString('ascii');if(s.length>12_000_000){proc.kill();end(Error('voice too large'))}});
 proc.on('close',code=>{if(code!==0)return end(Error('local TTS failed'));const b=Buffer.from(s.trim(),'base64');if(b.length<44||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE')return end(Error('invalid WAV'));end(null,b)});
 // UTF8 string is passed via base64 to avoid Windows console codepage issues.
 const payload=JSON.stringify({text,rate,pitch});proc.stdin.end(payload,'utf8');
 });
}
