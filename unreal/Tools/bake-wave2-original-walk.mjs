import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),native=path.dirname(here),web=path.resolve(native,'..');
const target=process.argv[2],allowed=['andre_casual','arjun_smart','emma_casual','leo_smart','mei_casual','olivia_smart'];
if(!allowed.includes(target))throw Error('Only clean diversity pilots are allowed');
const out=path.join(native,'SourceAssets','CharacterDiversityWave2',target),shared=path.join(web,'shared-src');
const baseline=JSON.parse(await fs.readFile(path.join(out,'report.json'),'utf8'));
if(!baseline.passed||baseline.source!==target+'.glb'||baseline.original.meshes!==baseline.original.skinned_meshes)throw Error('No clean verified baseline');
const T=await import(pathToFileURL(path.join(shared,'node_modules/three/build/three.module.js')));
const {GLTFLoader}=await import(pathToFileURL(path.join(shared,'node_modules/three/examples/jsm/loaders/GLTFLoader.js')));
const LOCOMOTION_CYCLE_METERS=Number(process.argv[3]??.88);if(LOCOMOTION_CYCLE_METERS<.65||LOCOMOTION_CYCLE_METERS>.88||!Number.isFinite(LOCOMOTION_CYCLE_METERS))throw Error('Cycle outside office clearance bounds');
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent{};
const loader=new GLTFLoader(),modelPath=path.join(web,'humans',target+'.glb');
const raw=await fs.readFile(modelPath),len=raw.readUInt32LE(12),j=JSON.parse(raw.toString('utf8',20,20+len));
j.buffers[0].uri='data:application/octet-stream;base64,'+raw.subarray(28+len).toString('base64');delete j.extensionsUsed;delete j.extensionsRequired;delete j.images;delete j.textures;j.materials=j.materials.map(x=>({name:x.name}));
const parsed=await loader.parseAsync(JSON.stringify(j),'');const root=parsed.scene;root.updateMatrixWorld(true);
const joints=[];root.traverse(o=>{if(o.isBone)joints.push(o)});
if(joints.length!==80||new Set(joints.map(x=>x.name)).size!==80)throw Error('Unexpected baseline bones');
const originalName=b=>j.nodes[parsed.parser.associations.get(b)?.nodes]?.name??b.name;const getMatrices=()=>Object.fromEntries(joints.map(b=>[originalName(b),b.matrixWorld.toArray()]));if(new Set(joints.map(originalName)).size!==80)throw Error('Ambiguous original names');
const rest=getMatrices(),originalQ=new Map(joints.map(b=>[b,b.quaternion.clone()])),origin=root.position.clone();
const bones=Object.fromEntries(joints.map(b=>[b.name.replace(/^mixamorig[:_]?/i,''),b]));
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),P=b=>b.getWorldPosition(V()),Y=V(0,1,0),X=V(1,0,0),Z=V(0,0,1);
const Q=()=>new T.Quaternion(),clamp=T.MathUtils.clamp;
function aim(j,child,targetDir){const from=P(child).sub(P(j)).normalize(),to=targetDir.clone().normalize();const delta=Q().setFromUnitVectors(from,to),world=delta.multiply(j.getWorldQuaternion(Q()));j.quaternion.copy(j.parent.getWorldQuaternion(Q()).invert().multiply(world));root.updateMatrixWorld(true);}
function rotate(j,axis,angle){const world=Q().setFromAxisAngle(axis,angle).multiply(j.getWorldQuaternion(Q()));j.quaternion.copy(j.parent.getWorldQuaternion(Q()).invert().multiply(world));root.updateMatrixWorld(true);}
function solve(a,b,c,target,pole){
 const A=P(a),B=P(b),C=P(c),l1=A.distanceTo(B),l2=B.distanceTo(C),d=target.clone().sub(A),r=clamp(d.length(),Math.abs(l1-l2)+.005,l1+l2-.004),u=d.normalize();
 const x=(l1*l1-l2*l2+r*r)/(2*r),y=Math.sqrt(Math.max(0,l1*l1-x*x)),p=pole.clone().addScaledVector(u,-pole.dot(u)).normalize();
 const bend=A.clone().addScaledVector(u,x).addScaledVector(p,y),end=A.clone().addScaledVector(u,r);
 aim(a,b,bend.sub(A));aim(b,c,end.sub(P(b)));
}
const phase01=p=>((p%1)+1)%1,pi=Math.PI;
function gaitFoot(phase){const p=phase01(phase),stance=p<.6,u=stance?0:(p-.6)/.4,smooth=u*u*(3-2*u);return {phase:p,stance,z:LOCOMOTION_CYCLE_METERS*.6*(stance?.5-p/.6:smooth-.5),lift:stance?0:.085*Math.sin(pi*u)**1.5,pitch:stance?0:.12*Math.sin(2*pi*u)};}
function floor(){let min=Infinity,v=V();root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let n=0;n<o.geometry.attributes.position.count;n++){o.getVertexPosition(n,v).applyMatrix4(o.matrixWorld);min=Math.min(min,v.y)}});return min;}
function radius(){let max=0,v=V();root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let n=0;n<o.geometry.attributes.position.count;n++){o.getVertexPosition(n,v).applyMatrix4(o.matrixWorld);max=Math.max(max,Math.hypot(v.x,v.z))}});return max;}
const ankle={},toe={};for(const side of ['Left','Right']){ankle[side]=P(bones[side+'Foot']);toe[side]=P(bones[side+'ToeBase']).sub(ankle[side]).normalize();}
const frames=[],planted=[[],[]],ground=[],radii=[];
for(let i=0;i<=60;i++){
 const phase=i/60,t=phase*2*pi;for(const [b,q] of originalQ)b.quaternion.copy(q);
 root.position.copy(origin).add(V(.009*Math.sin(t),-.052+.007*Math.cos(2*t),0));root.updateMatrixWorld(true);
 rotate(bones.Spine1,X,.026);rotate(bones.Spine1,Z,.026*Math.sin(t));rotate(bones.Spine2,Y,.052*Math.sin(t));
 for(const [idx,side] of ['Left','Right'].entries()){
  const sign=idx===0?1:-1,f=gaitFoot(phase+idx*.5);
  const hip=bones[side+'UpLeg'],knee=bones[side+'Leg'],foot=bones[side+'Foot'],toeBase=bones[side+'ToeBase'];
  solve(hip,knee,foot,ankle[side].clone().add(V(0,f.lift,f.z)),V(sign*.02,0,1));
  aim(foot,toeBase,toe[side].clone().applyAxisAngle(X,f.pitch));
  const shoulder=bones[side+'Arm'],elbow=bones[side+'ForeArm'],hand=bones[side+'Hand'];
  const len=P(shoulder).distanceTo(P(elbow))+P(elbow).distanceTo(P(hand))-.035,z=-sign*.16*Math.cos(t),x=sign*.055;
  solve(shoulder,elbow,hand,P(shoulder).add(V(x,-Math.sqrt(Math.max(.015,len*len-x*x-z*z)),z)),V(sign*.04,.08,.8));
 }
 root.position.y+=.018-floor();root.updateMatrixWorld(true);
 frames.push({frame:i+1,phase,matrices:getMatrices()});
 for(const [n,key] of ['LeftFoot','RightFoot'].entries()){const f=gaitFoot(phase+n*.5);if(f.stance)planted[n].push(P(bones[key]).z+LOCOMOTION_CYCLE_METERS*f.phase)}
 if(i%5===0){ground.push(floor());radii.push(radius());}
}
const drift=planted.map(x=>Math.max(...x)-Math.min(...x));
await fs.mkdir(out,{recursive:true});const payload={format:1,source:'original-analytic-ik-v1',target,coordinate:'glTF x-right y-up z-forward meters, column-major',fps:60,cycleMeters:LOCOMOTION_CYCLE_METERS,frames,rest,sourceDrift:drift,sourceGround:ground,sourceRadius:Math.max(...radii),sourceRadiusMin:Math.min(...radii),authoredFrames:0};
if(!process.argv.includes('--metrics-only'))await fs.writeFile(path.join(out,'original-walk-world-samples.json'),JSON.stringify(payload),{flag:'wx'});
console.log(JSON.stringify({target,cycle:LOCOMOTION_CYCLE_METERS,bones:joints.length,frames:frames.length,sourceDrift:drift,sourceGround:ground,minRadius:payload.sourceRadiusMin,maxRadius:payload.sourceRadius,externalClipFrames:0}));
if(Math.max(...drift)>.007||payload.sourceRadius>.55||ground.some(y=>y<.014||y>.024))throw Error('Original gait failed geometry checks');