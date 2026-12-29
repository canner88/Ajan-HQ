import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
const MODEL=/^agent-model-(?:0[1-9]|1[0-9]|20)$/;
const AGENT=/^[a-f0-9]{24}$/;
const BASE=/^(?:aisha_formal|andre_casual|arjun_smart|daniel_formal|emma_casual|kenji_formal|leo_smart|mei_casual|olivia_smart|sophia_formal)$/;
export const MOTION_IDS=Object.freeze(['breathing_idle','look_around_idle','bored_idle','happy_idle','standard_walk','happy_walk','clapping','cheering','jump','falling_idle','hard_landing']);
export function validateLocalModels(parsed){
  const entries=Array.isArray(parsed?.models)?parsed.models:[];
  if(entries.length>20)return [];
  const used=new Set(),agents=new Set(),out=[];
  for(const row of entries){
    if(!MODEL.test(row?.id)||!AGENT.test(row?.agentId)||row.assetPath!==row.id+'.glb'||!BASE.test(row.fallbackAvatar)||used.has(row.id)||agents.has(row.agentId))continue;
    used.add(row.id);agents.add(row.agentId);
    const height=Number(row.height),sha256=/^[a-f0-9]{64}$/.test(row.sha256??"")?row.sha256:null;const fit=row.calibratedFit;let accepted=null;if(row.geometrySame!==true){if(!sha256||!fit||!Number.isFinite(height)||height<.7||height>4||![fit.table,fit.keyboard,fit.chairBack,fit.seat,fit.accessories].every(v=>v===0)||!Number.isFinite(fit.seatY)||fit.seatY<.36||fit.seatY>.46||!Number.isFinite(fit.backZ)||fit.backZ<1.1||fit.backZ>1.18||!Number.isInteger(fit.poses)||fit.poses<28||!Number.isInteger(fit.sampled)||fit.sampled<10000)continue;accepted={table:0,keyboard:0,chairBack:0,seat:0,accessories:0,seatY:fit.seatY,backZ:fit.backZ,poses:fit.poses,sampled:fit.sampled};}
    out.push({id:row.id,agentId:row.agentId,assetPath:row.assetPath,fallbackAvatar:row.fallbackAvatar,
      slug:typeof row.slug==='string'?row.slug.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,90):'',height:Number.isFinite(height)&&height>0.7&&height<4?height:null,geometrySame:row.geometrySame===true,sha256,calibratedFit:accepted});
  }return out;
}
async function canonicalDir(dir){const s=await fs.lstat(dir);if(!s.isDirectory()||s.isSymbolicLink())throw Error('not a regular local directory');return fs.realpath(dir);}
async function safeRead(dir,name,max=20_000_000){
  const actual=await canonicalDir(dir);const file=path.join(actual,name),s=await fs.lstat(file);
  if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>max||s.size<20)throw Error('not a regular local asset');
  if(path.dirname(await fs.realpath(file))!==actual)throw Error('path outside local folder');
  const raw=await fs.readFile(file);if(raw.length!==s.size)throw Error('inconsistent file size');return raw;
}
export async function localModels(root){
  try {const dir=path.join(root,'local-agent-models');const raw=await safeRead(dir,'manifest.json',160_000);return validateLocalModels(JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,'')));}
  catch{return [];}
}
function glb(bytes){return bytes.length>=20&&bytes.toString('ascii',0,4)==='glTF'&&bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length;}
export async function modelAsset(root,id){
  if(!MODEL.test(id))return null;
  try{const row=(await localModels(root)).find(x=>x.id===id);if(!row)return null;const b=await safeRead(path.join(root,'local-agent-models'),row.assetPath);return glb(b)&&(!row.sha256||createHash("sha256").update(b).digest("hex")===row.sha256)?b:null;}catch{return null;}
}
// Full local motion catalogue: only verified, hash-pinned pure animation assets.
const MOTION=/^[a-z0-9_-]{1,90}$/;
const GROUP=/^[a-z0-9_-]{1,60}$/;
export function validateMotionCatalog(raw){
 const rows=Array.isArray(raw?.entries)?raw.entries:[];if(rows.length>1000)return [];
 const seen=new Set(),out=[];
 for(const r of rows){if(!r||r.status!=='verified'||!MOTION.test(r.id)||seen.has(r.id)||typeof r.path!=='string'||!Number.isInteger(r.bytes)||r.bytes<20||r.bytes>2_000_000||!(/^[a-f0-9]{64}$/.test(r.sha256??'')))continue;
 const group=r.path.split('/')[0];if(!GROUP.test(group)||r.path!==group+'/'+r.id+'.glb')continue;
 seen.add(r.id);out.push({id:r.id,name:String(r.name??r.id).slice(0,100),group:String(r.group??group).slice(0,80),folder:group,path:r.path,bytes:r.bytes,sha256:r.sha256,seconds:Number.isFinite(r.seconds)&&r.seconds>0?r.seconds:null,loops:!!r.loops,core:MOTION_IDS.includes(r.id),previewOnly:!MOTION_IDS.includes(r.id)});
 }return out;
}
function motionRoot(root){return path.resolve(root,'..','..','Elif-Pet','local-opengame')}
export async function motionCatalog(root){
 try{const d=path.join(motionRoot(root),'movement-catalog-v1'),b=await safeRead(d,'inventory.json',800_000);return validateMotionCatalog(JSON.parse(b.toString('utf8').replace(/^\uFEFF/,'')));}
 catch{return []}
}
export async function motionAsset(root,id){
 if(!MOTION.test(id))return null;
 try{const folder=motionRoot(root);
 if(MOTION_IDS.includes(id)){const b=await safeRead(folder,id+'.glb',2_000_000);return glb(b)?b:null;}
 const row=(await motionCatalog(root)).find(x=>x.id===id);if(!row)return null;
 const base=await canonicalDir(path.join(folder,'movement-catalog-v1'));const group=await canonicalDir(path.join(base,row.folder));if(path.dirname(group)!==base)return null;
 const b=await safeRead(group,id+'.glb',2_000_000);return glb(b)&&b.length===row.bytes&&createHash('sha256').update(b).digest('hex')===row.sha256?b:null;
 }catch{return null;}
}
