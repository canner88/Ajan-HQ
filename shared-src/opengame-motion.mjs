import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

// Only named local assets explicitly supplied by the owner. No copied media in repository.
export const MOTION_IDS=Object.freeze(['breathing_idle','look_around_idle','bored_idle','happy_idle','standard_walk','happy_walk','clapping','cheering','jump','falling_idle','hard_landing']);
export const MOTION_ALIASES=Object.freeze({idle:'breathing_idle',alert:'look_around_idle',walk:'standard_walk',clap:'clapping',cheer:'cheering',fall:'falling_idle',landing:'hard_landing'});
const idOf=name=>MOTION_ALIASES[name]??name;
const canonical=name=>name.replace(/^mixamorig[:_]?/i,'');
const required=['Hips','Spine','Spine1','Spine2','Head','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'];
const lower=/^(Hips|(?:Left|Right)(?:UpLeg|Leg|Foot|ToeBase|Toe_End))/;
const finiteQ=q=>q&&[q.x,q.y,q.z,q.w].every(Number.isFinite)&&q.lengthSq()>.5;
const finiteArray=a=>Array.from(a).every(Number.isFinite);
const normalized=q=>q.clone().normalize();

// model-space rest transforms, excluding display-root yaw and translation.
function rig(root, bindPose={},bonesOnly=false){
 const nodes=new Map(),global=new Map(),local=new Map(),positions=new Map(); let duplicate=false;
 function walk(node,parentQ,parentMatrix){
  const key=canonical(node.name),matched=/^mixamorig/i.test(node.name);
  const q=node===root?new THREE.Quaternion():normalized((matched&&bindPose[key])||node.quaternion);
  const world=parentQ.clone().multiply(q);
  const matrix=node===root?parentMatrix.clone():parentMatrix.clone().multiply(new THREE.Matrix4().compose(node.position,q,node.scale));
  if(matched&&(!bonesOnly||node.isBone)){
   if(nodes.has(key))duplicate=true;
   nodes.set(key,node);global.set(key,world);local.set(key,q);positions.set(key,new THREE.Vector3().setFromMatrixPosition(matrix));
  }
  node.children.forEach(child=>walk(child,world,matrix));
 }
 walk(root,new THREE.Quaternion(),new THREE.Matrix4());
 return {root,nodes,global,local,positions,duplicate};
}
function dimensions(r){
 const keys=required;
 if(r.duplicate||keys.some(k=>!r.nodes.has(k)||!finiteQ(r.global.get(k))||!finiteQ(r.local.get(k)))) return false;
 // Standard humanoid rest geometry must have distinct arm/leg chains, and mapped bones may
 // differ in parent offsets; reject if essential ancestry does not match anatomical topology.
 function ancestor(child,parent){
  let o=r.nodes.get(child)?.parent; while(o){if(o===r.nodes.get(parent))return true;o=o.parent}return false;
 }
 return ['Left','Right'].every(s=>ancestor(s+'ForeArm',s+'Arm')&&ancestor(s+'Hand',s+'ForeArm')&&ancestor(s+'Leg',s+'UpLeg')&&ancestor(s+'Foot',s+'Leg'))&&ancestor('Head','Spine')&&['Left','Right'].every(s=>ancestor(s+'Leg','Hips'));
}
export async function loadOpenGameMotionLibrary({baseUrl='/local-agent-motions/',loader=new GLTFLoader()}={}){
 const prefix=baseUrl.endsWith('/')?baseUrl:baseUrl+'/';
 const clips=new Map(),errors=new Map();
 await Promise.all(MOTION_IDS.map(async id=>{
  try{
   const gltf=await loader.loadAsync(prefix+id+'.glb');
   const clip=gltf.animations?.find(a=>a.name===id)||gltf.animations?.[0];
   if(!clip||!Number.isFinite(clip.duration)||clip.duration<=0)throw Error('No valid animation');
   const source=rig(gltf.scene);
   if(!dimensions(source))throw Error('Incompatible source skeleton');
   clips.set(id,{source,clip});
  }catch(e){errors.set(id,String(e?.message??e))}
 }));
 return {clips,errors};
}
// Align anatomical rest directions before borrowing motion (not just Mixamo names).
// The current HQ rigs are A-pose, OpenGame clips are T-pose. Compensating those
// directions prevents the arm swing from inheriting the A/T offset twice.
const primary={Hips:'Spine',Spine:'Spine1',Spine1:'Spine2',Spine2:'Neck',Neck:'Head',Head:'HeadTop_End'};
for(const side of ['Left','Right'])for(const [bone,next] of Object.entries({Shoulder:'Arm',Arm:'ForeArm',ForeArm:'Hand',Hand:'HandMiddle1',UpLeg:'Leg',Leg:'Foot',Foot:'ToeBase',ToeBase:'Toe_End'}))primary[side+bone]=side+next;
function nextKey(key,source,target){
 let n=primary[key];
 if(!n&&/Hand(?:Thumb|Index|Middle|Ring|Pinky)[1-3]$/.test(key))n=key.slice(0,-1)+(Number(key.at(-1))+1);
 return n&&source.positions.has(n)&&target.positions.has(n)?n:null;
}
function axisCorrection(key,source,target){
 const next=nextKey(key,source,target);
 if(next){
  const s=source.positions.get(next).clone().sub(source.positions.get(key));
  const t=target.positions.get(next).clone().sub(target.positions.get(key));
  if(s.lengthSq()>1e-10&&t.lengthSq()>1e-10)return new THREE.Quaternion().setFromUnitVectors(t.normalize(),s.normalize());
 }
 // For tips without a directional child, inherit the nearest anatomical correction.
 const node=target.nodes.get(key);let p=node?.parent;
 while(p){const k=canonical(p.name);if(source.nodes.has(k)&&target.nodes.has(k)&&nextKey(k,source,target))return axisCorrection(k,source,target);p=p.parent}
 return new THREE.Quaternion();
}
function mapTrack(track,source,target,key){
 if(!finiteArray(track.times)||!finiteArray(track.values)||track.values.length!==track.times.length*4)return null;
 for(let i=0;i<track.values.length;i+=4)if(!finiteQ(new THREE.Quaternion().fromArray(track.values,i)))return null;
 const sourceWorld=source.global.get(key),targetWorld=target.global.get(key);
 if(![sourceWorld,targetWorld].every(finiteQ))return null;
 return {key,interpolant:track.createInterpolant(),basis:sourceWorld.clone().invert().multiply(axisCorrection(key,source,target)).multiply(targetWorld)};
}
export function bindOpenGameMotion(model,library,{bindPose={}}={}){
 if(!model?.traverse||!library?.clips)return null;
 const target=rig(model,bindPose,true);
 if(!dimensions(target))return null;
 // Some converted Rocketbox skeletons parent the thigh joints to Spine.
 // Upper-body retarget must protect all ancestors of lower-body joints, not
 // merely the leg bones themselves, otherwise planted shoes drift in world space.
 const lowerAncestors=new Set();for(const [key,node] of target.nodes)if(lower.test(key))for(let p=node.parent;p&&p!==model;p=p.parent)lowerAncestors.add(p);
 const bound=new Map();
 for(const [id,{source,clip}] of library.clips){
  const tracks=[];
  for(const track of clip.tracks){
   if(!track.name.endsWith('.quaternion'))continue;
   const key=canonical(track.name.slice(0,-11));
   if(!target.nodes.has(key)||!source.nodes.has(key))continue;
   const converted=mapTrack(track,source,target,key); if(converted)tracks.push(converted);
  }
  if(!required.every(key=>tracks.some(t=>t.key===key)))continue;
  bound.set(id,{duration:clip.duration,source,tracks:new Map(tracks.map(t=>[t.key,t]))});
 }
 if(!bound.size)return null;
 let active=null;
 const q=new THREE.Quaternion();
 function sample(name,normalizedPhase=0,{upperBody=false,weight=1,loop=true}={}){
  const b=bound.get(idOf(name));if(!b||!Number.isFinite(normalizedPhase)||!Number.isFinite(weight))return false;
  const n=loop?((normalizedPhase%1)+1)%1:THREE.MathUtils.clamp(normalizedPhase,0,1);
  const w=THREE.MathUtils.clamp(weight,0,1);
  // Source animation model-space rotations; translation remains untouched.
  const world=new Map();
  function sourceWalk(node,parent){
   const k=canonical(node.name),t=b.tracks.get(k);
   const local=node===b.source.root?new THREE.Quaternion():(t?new THREE.Quaternion().fromArray(t.interpolant.evaluate(n*b.duration)).normalize():node.quaternion);
   const global=parent.clone().multiply(local);
   if(t)world.set(k,global);
   node.children.forEach(child=>sourceWalk(child,global));
  }
  function targetWalk(node,parent){
   const k=canonical(node.name),t=b.tracks.get(k);
   if(t&&target.nodes.get(k)===node&&!(upperBody&&(lower.test(k)||lowerAncestors.has(node)))){
    q.copy(parent).invert().multiply(world.get(k)).multiply(t.basis).normalize();
    if(w===1)node.quaternion.copy(q);else node.quaternion.slerp(q,w);
   }
   const global=node===model?parent:parent.clone().multiply(node.quaternion);
   node.children.forEach(child=>targetWalk(child,global));
  }
  sourceWalk(b.source.root,new THREE.Quaternion());
  targetWalk(model,new THREE.Quaternion());
  model.updateMatrixWorld(true);
  model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()});
  return true;
 }
 function play(name,options={}){
  const b=bound.get(idOf(name));if(!b)return false;
  active={name,options,phase:options.phase??0,rate:options.speed??1};
  return sample(name,active.phase,options);
 }
 function update(dt){
  if(!active||!Number.isFinite(dt)||dt<0)return false;
  active.phase+=dt*active.rate/bound.get(idOf(active.name)).duration;
  if(active.options.loop===false&&active.phase>=1){sample(active.name,1,active.options);active=null;return true}
  return sample(active.name,active.phase,active.options);
 }
 function stop(){active=null}
 return {compatible:true,names:[...bound.keys()],duration:name=>bound.get(idOf(name))?.duration??null,sample,play,update,stop,dispose:stop};
}
