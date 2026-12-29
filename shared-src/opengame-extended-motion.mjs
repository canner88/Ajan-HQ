import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {bindOpenGameMotion} from './opengame-motion.mjs';

const required=['Hips','Spine','Spine1','Spine2','Head','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'];
const keyOf=n=>n.replace(/^mixamorig[:_]?/i,'');
const safeId=/^[a-z0-9_]{1,96}$/;
const validQ=q=>q&&[q.x,q.y,q.z,q.w].every(Number.isFinite)&&q.lengthSq()>.5;
const validTrack=t=>t?.times?.length>0&&t.values.length===t.times.length*4&&Array.from(t.times).every(Number.isFinite)&&Array.from(t.values).every(Number.isFinite);

// The catalog is data, not a URL list. Only downloaded, validated, explicit
// IDs are addressable; never use catalog remote source URLs or arbitrary paths.
export function validateExtendedCatalog(inventory){
 const local=inventory?.schemaVersion===1&&Array.isArray(inventory.entries),api=inventory?.version===1&&Array.isArray(inventory.motions); if(!local&&!api)throw Error('Invalid movement catalog');
 const entries=new Map(),rejected=[];
 for(const entry of (local?inventory.entries:inventory.motions)){
  const id=entry?.id;
  if(typeof id!=='string'||!safeId.test(id))throw Error('Invalid movement ID');
  if(entries.has(id))throw Error('Duplicate movement ID '+id);
  entries.set(id,null);
  if(local&&!['downloaded','verified'].includes(entry.status)){rejected.push({id,reason:entry.reason||entry.status||'unavailable'});continue}
  if(typeof entry.path!=='string'||!new RegExp('^[a-z0-9-]+/'+id+'\\.glb$').test(entry.path)||!Number.isInteger(entry.bytes)||entry.bytes<20||(local&&(entry.validation?.meshCount!==0||entry.validation?.animations!==1))||!(/^[a-f0-9]{64}$/i.test(entry.sha256??''))){
   rejected.push({id,reason:'invalid verified local asset metadata'});continue
  }
  entries.set(id,Object.freeze({id,name:String(entry.name??id),group:String(entry.group??''),loops:entry.loops===true,seconds:Number(entry.seconds),bytes:entry.bytes,path:entry.path,sha256:entry.sha256.toLowerCase(),core:entry.core===true,previewOnly:entry.previewOnly!==false}));
 }
 return {eligible:[...entries.values()].filter(Boolean),rejected};
}
// Build the same model-space rest descriptor as the shared 11-clip core.
export function extractExtendedMotionSource(gltf,id){
 if(!gltf?.scene||gltf.animations?.length!==1)throw Error('Expected one skeleton animation');
 const clip=gltf.animations[0];
 if(!Number.isFinite(clip.duration)||clip.duration<=0)throw Error('Invalid duration');
 const root=gltf.scene,nodes=new Map(),global=new Map(),local=new Map(),positions=new Map();
 let duplicate=false,meshCount=0;
 function walk(node,parentQ,parentMatrix){
  if(node.isMesh)meshCount++;
  const key=keyOf(node.name),matched=/^mixamorig/i.test(node.name);
  const q=node===root?new THREE.Quaternion():node.quaternion.clone().normalize();
  const w=parentQ.clone().multiply(q);
  const m=node===root?parentMatrix.clone():parentMatrix.clone().multiply(new THREE.Matrix4().compose(node.position,q,node.scale));
  if(matched){if(nodes.has(key))duplicate=true;nodes.set(key,node);global.set(key,w);local.set(key,q);positions.set(key,new THREE.Vector3().setFromMatrixPosition(m))}
  for(const child of node.children)walk(child,w,m);
 }
 walk(root,new THREE.Quaternion(),new THREE.Matrix4());
 if(meshCount||duplicate||required.some(k=>!nodes.has(k)||!validQ(local.get(k))||!validQ(global.get(k))))throw Error('Incompatible source skeleton');
 const ancestor=(child,parent)=>{for(let n=nodes.get(child)?.parent;n;n=n.parent)if(n===nodes.get(parent))return true;return false};
 if(!['Left','Right'].every(s=>ancestor(s+'ForeArm',s+'Arm')&&ancestor(s+'Hand',s+'ForeArm')&&ancestor(s+'Leg',s+'UpLeg')&&ancestor(s+'Foot',s+'Leg')&&ancestor(s+'Leg','Hips'))||!ancestor('Head','Spine'))throw Error('Invalid source anatomy');
 const tracked=new Set(clip.tracks.filter(t=>t.name.endsWith('.quaternion')&&validTrack(t)).map(t=>keyOf(t.name.slice(0,-11))));
 if(required.some(k=>!tracked.has(k)))throw Error('Required animated bone missing');
 return {id,source:{root,nodes,global,local,positions,duplicate},clip};
}

export function createExtendedMotionLibrary(inventory,{baseUrl='/local-agent-motions/',loader=new GLTFLoader(),maxCached=8}={}){
 const {eligible,rejected}=validateExtendedCatalog(inventory),allowed=new Map(eligible.map(e=>[e.id,e]));
 const cache=new Map(),pending=new Map(),diagnostics=new Map(rejected.map(r=>[r.id,r.reason]));
 const limit=Math.max(1,Math.min(24,Number.isInteger(maxCached)?maxCached:8));
 const prefix=baseUrl.endsWith('/')?baseUrl:baseUrl+'/';
 async function load(id){
  if(typeof id!=='string'||!allowed.has(id))return null;
  if(cache.has(id)){const v=cache.get(id);cache.delete(id);cache.set(id,v);return v}
  if(pending.has(id))return pending.get(id);
  const task=Promise.resolve().then(async()=>{
   try{
    const parsed=extractExtendedMotionSource(await loader.loadAsync(prefix+id+'.glb'),id);
    diagnostics.delete(id);cache.set(id,parsed);
    if(cache.size>limit)cache.delete(cache.keys().next().value);
    return parsed;
   }catch(e){diagnostics.set(id,String(e?.message??e));return null}
   finally{pending.delete(id)}
  });
  pending.set(id,task);return task;
 }
 async function bind(model,id,options={}){
  const loaded=await load(id);if(!loaded)return null;
  return bindOpenGameMotion(model,{clips:new Map([[id,loaded]])},options);
 }
 return {catalog:Object.freeze(eligible),rejected:Object.freeze(rejected),load,bind,status:id=>!allowed.has(id)?{state:'unavailable',reason:diagnostics.get(id)||'not allowlisted'}:pending.has(id)?{state:'loading'}:cache.has(id)?{state:'ready'}:diagnostics.has(id)?{state:'error',reason:diagnostics.get(id)}:{state:'available'},clear(){cache.clear()},cachedCount:()=>cache.size};
}
