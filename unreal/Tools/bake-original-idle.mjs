import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),native=path.dirname(here),web=path.resolve(native,'..');
const target=process.argv[2],allowed=['sophia_formal','aisha_formal','daniel_formal','kenji_formal'];
if(!allowed.includes(target))throw Error('Only clean diversity pilots are allowed');
const out=path.join(native,'SourceAssets','IdlePilot',target),shared=path.join(web,'shared-src');
const baseline=JSON.parse(await fs.readFile(target==='sophia_formal'?path.join(native,'SourceAssets','CharacterPilotClean','report.json'):path.join(native,'SourceAssets','CharacterDiversity',target,'report.json'),'utf8'));
if(!baseline.passed||baseline.source!==target+'.glb'||baseline.original.meshes!==baseline.original.skinned_meshes)throw Error('No clean verified baseline');
const T=await import(pathToFileURL(path.join(shared,'node_modules/three/build/three.module.js')));
const {GLTFLoader}=await import(pathToFileURL(path.join(shared,'node_modules/three/examples/jsm/loaders/GLTFLoader.js')));
const fps=30,seconds=4,steps=fps*seconds;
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
const pi=Math.PI;
const ankleRaw=['Left','Right'].map(side=>P(bones[side+'Foot'])),mid=ankleRaw[0].clone().add(ankleRaw[1]).multiplyScalar(.5),half=Math.abs(ankleRaw[0].x-ankleRaw[1].x)/2;
const restToe=['Left','Right'].map((side,i)=>P(bones[side+'ToeBase']).sub(ankleRaw[i]).normalize());
const forward=restToe[0].clone().add(restToe[1]).normalize();
const ankle=[mid.clone().add(V(half,0,0)),mid.clone().add(V(-half,0,0))];
function geometry(){
 let floor=Infinity,radius=0,v=V(),sideFloor=[Infinity,Infinity];root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let n=0;n<o.geometry.attributes.position.count;n++){o.getVertexPosition(n,v).applyMatrix4(o.matrixWorld);floor=Math.min(floor,v.y);radius=Math.max(radius,Math.hypot(v.x,v.z));const side=v.x>=mid.x?0:1;sideFloor[side]=Math.min(sideFloor[side],v.y)}});
 return {floor,radius,sideFloor};
}
const frames=[],ground=[],footGround=[[],[]],radii=[],ankleDrift=[0,0],toeDrift=[0,0],toeForward=[],firstAnkles=[],firstToes=[],headPoints=[],wristPoints=[[],[]];
for(let i=0;i<=steps;i++){
 const phase=i/steps,t=phase*2*pi;for(const [b,q] of originalQ)b.quaternion.copy(q);
 // slow inhalation/exhalation and a subtle periodic weight transfer, with
 // fixed bilateral ankle targets. No downloaded curves or motion data.
 root.position.copy(origin).add(V(.004*Math.sin(t),-.035+.0022*Math.cos(t),0));root.updateMatrixWorld(true);
 rotate(bones.Spine1,X,.018+.009*Math.cos(t));rotate(bones.Spine1,Z,.009*Math.sin(t));
 rotate(bones.Spine2,X,.010*Math.cos(t));rotate(bones.Spine2,Y,.012*Math.sin(t));
 rotate(bones.Neck,Y,.013*Math.sin(t));rotate(bones.Head,Y,.021*Math.sin(t));rotate(bones.Head,X,-.007*Math.cos(t));
 for(const [idx,side] of ['Left','Right'].entries()){
  const sign=idx===0?1:-1,hip=bones[side+'UpLeg'],knee=bones[side+'Leg'],foot=bones[side+'Foot'],toe=bones[side+'ToeBase'];
  solve(hip,knee,foot,ankle[idx],V(sign*.025,0,1));
  aim(foot,toe,forward.clone().applyAxisAngle(Y,sign*.025));
  const shoulder=bones[side+'Arm'],elbow=bones[side+'ForeArm'],hand=bones[side+'Hand'];
  const length=P(shoulder).distanceTo(P(elbow))+P(elbow).distanceTo(P(hand))-.048;
  const z=.048+sign*.005*Math.sin(t),x=sign*(.067+.003*Math.cos(t));
  solve(shoulder,elbow,hand,P(shoulder).add(V(x,-Math.sqrt(Math.max(.015,length*length-x*x-z*z)),z)),V(sign*.04,.08,.8));
 }
 root.position.y+=.018-geometry().floor;root.updateMatrixWorld(true);
 frames.push({frame:i+1,phase,matrices:getMatrices()});
 for(const [n,side] of ['Left','Right'].entries()){
  const a=P(bones[side+'Foot']),toe=P(bones[side+'ToeBase']),dir=toe.clone().sub(a);dir.y=0;
  if(i===0){firstAnkles[n]=a.clone();firstToes[n]=toe.clone();}
  ankleDrift[n]=Math.max(ankleDrift[n],a.distanceTo(firstAnkles[n]));toeDrift[n]=Math.max(toeDrift[n],toe.distanceTo(firstToes[n]));toeForward.push(dir.normalize().z);
  wristPoints[n].push(P(bones[side+'Hand']));
 }
 headPoints.push(P(bones.Head));
 if(i%3===0){const g=geometry();ground.push(g.floor);radii.push(g.radius);for(const k of [0,1])footGround[k].push(g.sideFloor[k]);}
}
const range=p=>[Math.min(...p),Math.max(...p)],excursion=p=>Math.max(...p.map(v=>v.distanceTo(p[0])));
const closure=Math.max(...Object.keys(rest).flatMap(k=>frames[0].matrices[k].map((v,n)=>Math.abs(v-frames.at(-1).matrices[k][n]))));
const payload={format:1,source:'original-standing-analytic-ik-v1',target,coordinate:'glTF x-right y-up z-forward meters, column-major',fps,seconds,frames,rest,sourceAnkleDrift:ankleDrift,sourceToeDrift:toeDrift,sourceGround:range(ground),sourceShoeSides:footGround.map(range),sourceRadius:Math.max(...radii),sourceMinToeForward:Math.min(...toeForward),sourceHeadExcursion:excursion(headPoints),sourceWristExcursion:wristPoints.map(excursion),closureMaxMatrixDelta:closure,authoredFrames:0};
const passed=Math.max(...ankleDrift,...toeDrift)<.005&&footGround.flat().every(y=>y>=.014&&y<=.028)&&payload.sourceRadius<=.55&&payload.sourceMinToeForward>.85&&closure<1e-6&&payload.sourceHeadExcursion>.002&&payload.sourceHeadExcursion<.05;
console.log(JSON.stringify({...payload,frames:frames.length,rest:undefined,passed}));
if(!passed)throw Error('Idle failed contact, anatomy or loop closure');
await fs.mkdir(out,{recursive:true});
await fs.writeFile(path.join(out,'original-idle-world-samples.json'),JSON.stringify(payload),{flag:'wx'});