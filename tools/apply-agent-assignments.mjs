import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {localCredentials} from '../src/openbot-chat.mjs';
const alias=id=>createHash('sha256').update(id).digest('hex').slice(0,24);
const config=JSON.parse(fs.readFileSync('agent-assignments.json','utf8'));
const automationRoot=process.env.AJAN_HQ_OPENBOT_AUTOMATION || (process.env.APPDATA?path.join(process.env.APPDATA,'OpenBot','automation'):null);
if(!automationRoot)throw Error('Set AJAN_HQ_OPENBOT_AUTOMATION to your own OpenBot automation directory.');
const creds=()=>localCredentials(automationRoot);
async function call(p,opts={}){const {origin,token}=creds(),r=await fetch(origin+p,{...opts,headers:{authorization:'Bearer '+token,...opts.headers},redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('HTTP '+r.status);const raw=await r.text();if(raw.length>200000)throw Error('response bounds');return JSON.parse(raw)}
const list=await call('/v1/agents'),receipt=[];
const marker='<!-- AJAN-HQ-PROFILE-V1 -->',endMarker='<!-- END-AJAN-HQ-PROFILE-V1 -->';
for(const p of config.profiles){
 const a=list.find(x=>alias(x.id)===p.id&&x.name===p.name);
 let result='not-permitted';
 if(a){
  const url='/v1/agents/'+encodeURIComponent(a.id)+'/instructions';
  try{
   const before=await call(url);const old=before.text;if(typeof old!=='string'||old.length>27000||old.toLowerCase().includes('[redacted'))throw Error('existing content unsafe to modify');
   const installed=p.localSkills.filter(x=>x.installed).map(x=>x.name).join(', ')||'Henüz eşleşen kurulu beceri yok';
   const pending=p.localSkills.filter(x=>!x.installed).map(x=>x.name).join(', ')||'Yok';
   const block=[marker,'## Ajan HQ — atanmış çalışma profili','Rol: '+p.role,'Hazır görev paketi (yalnız kullanıcının açık iş emriyle başlat): '+p.task,'Kurulu ve öncelikli yerel beceriler: '+installed,'Kütüphanede mevcut, etkinleştirme bekleyen beceriler: '+pending,'Notion beceri referansları: '+p.skills.map(k=>k.name).join('; '),'Mevcut talimat, izin ve güvenlik sınırları korunur. Kısa ve kanıtlı çalışma; toplu çağrı, otomatik görev başlatma, mesaj gönderimi veya izin yükseltme yok. İş emrini bekle.',endMarker].join('\n');
   if(old.includes(marker)){result=old.includes(block)?'already-applied':'existing-hq-block-preserved'}
   else{
    const text=old+(old.endsWith('\n')?'\n':'\n\n')+block+'\n';
    const saved=await call(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text,expected:old})});if(saved.text!==text){result='write-unverified'}else{const check=await call(url);result=check.text===text?'applied':'write-unverified'}
   }
  }catch(e){result=String(e.message).startsWith('HTTP ')?e.message:'not-applied-safe-stop'}
 }
 receipt.push({name:p.name,id:p.id,result});
 // Stop on undocumented route or uncertain writes; no blind retries.
 if(result==='HTTP 404'||result==='write-unverified')break;
}
fs.writeFileSync('evidence/agent-assignment-apply.json',JSON.stringify({time:new Date().toISOString(),results:receipt},null,2));
for(const x of receipt){const p=config.profiles.find(p=>p.id===x.id);p.providerAssignment=x.result}
fs.writeFileSync('agent-assignments.json',JSON.stringify(config,null,2));
console.log(JSON.stringify({verified:receipt.filter(x=>['applied','already-applied'].includes(x.result)).length,attempted:receipt.length,summary:Object.fromEntries([...new Set(receipt.map(x=>x.result))].map(r=>[r,receipt.filter(x=>x.result===r).length]))}));
