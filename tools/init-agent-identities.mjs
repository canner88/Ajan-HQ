import fs from 'node:fs';
import path from 'node:path';
import {createIdentity,AGENT_ID} from '../shared-src/agent-identity.mjs';
const root=path.resolve(import.meta.dirname,'..');
const file=path.join(root,'agent-assignments.json');
const before=fs.readFileSync(file,'utf8'),data=JSON.parse(before);
if(data.version!==1||!Array.isArray(data.profiles)||new Set(data.profiles.map(p=>p.id)).size!==data.profiles.length||data.profiles.some(p=>!AGENT_ID.test(p.id)))throw Error('Invalid profiles');
const verified=process.argv.includes('--verify-voice');
const wavValid=p=>{try{const b=fs.readFileSync(path.join(root,'agent-voices',p.id+'.wav'));return b.length>44&&b.length<12_000_000&&b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WAVE';}catch{return false}};
for(const [idx,p] of data.profiles.entries()){
 if(!p.identity||p.identity.version!==1)Object.assign(p,createIdentity(p,idx));
 if(verified){const ok=wavValid(p);p.identity.voiceStatus=ok?'local-intro':'configured';p.identity.voiceEngine=ok?'Microsoft Tolga (tr-TR) · pitch/rate':null;}
}
const out=JSON.stringify(data,null,2)+'\n';if(Buffer.byteLength(out)>150000)throw Error('Too large');
const temp=file+'.identity-tmp-'+process.pid;if(fs.readFileSync(file,'utf8')!==before)throw Error('Changed while reading');
fs.writeFileSync(temp,out,{flag:'wx',mode:0o600});fs.renameSync(temp,file);
console.log(JSON.stringify({profiles:data.profiles.length,voice:data.profiles.filter(p=>p.identity.voiceStatus==='local-intro').length,distinctPersona:new Set(data.profiles.map(p=>p.persona)).size}));
