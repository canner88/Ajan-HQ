import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),native=path.dirname(here),web=path.resolve(process.env.HQ_PUBLIC_WEB_ROOT??path.resolve(native,'..'));
const target=process.argv[2],allowed=['sophia_formal','aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart'];
if(!allowed.includes(target))throw Error('Only clean diversity pilots are allowed');
const baseOut=path.join(native,'SourceAssets','ExperimentalDeskMotions'),out=path.join(baseOut,'SeatedIdle',target),shared=path.join(web,'shared-src');
const baseline=JSON.parse(await fs.readFile(target==='sophia_formal'?path.join(native,'SourceAssets','CharacterPilotClean','report.json'):path.join(native,'SourceAssets',['aisha_formal','daniel_formal','kenji_formal'].includes(target)?'CharacterDiversity':'CharacterDiversityWave2',target,'report.json'),'utf8'));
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
const box=(name,x0,x1,y0,y1,z0,z1)=>({name,x0,x1,y0,y1,z0,z1});
const boxes=[
 box('desk',-.75,.75,.72,.76,.48,1.34),
 box('keyboard',-.22,.22,.76,.79,.635,.805),
 box('seat',-.245,.245,.40,.48,-.245,.245),
 box('back',-.265,.265,.49,1.09,-.295,-.225),
 box('cabinet',.495,.825,0,.56,.585,1.235),
 box('modesty',-.74,.74,.76,1.16,1.30,1.34),
 box('mouse',.295,.365,.76,.81,.68,.80),
 box('monitor',-.295,.295,.76,1.216,1.0575,1.2825),
 box('tower',-.665,-.495,.765,1.215,1.08,1.30)
];
for(const z of [.58,1.24])for(const x of [-.66,.66])boxes.push(box("deskleg",x-.025,x+.025,0,.74,z-.025,z+.025));
for(let row=0;row<4;row++)for(let col=0;col<14;col++){const z=.66+row*.035,x=-.19+col*.029;boxes.push(box('key',x-.012,x+.012,.79,.798,z-.0125,z+.0125));}
const solidBoxes=boxes.filter(b=>b.name!=='key');const rawAnkle=['Left','Right'].map(side=>P(bones[side+'Foot'])),rawToe=['Left','Right'].map((side,i)=>P(bones[side+'ToeBase']).sub(rawAnkle[i]).normalize());
function geometry(){const hits={},v=V(),shoeSide=[Infinity,Infinity],seatNear=[],typing=[],fingerMin={},bodyMin=Infinity;let floor=Infinity;
 root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let n=0;n<o.geometry.attributes.position.count;n++){
  o.getVertexPosition(n,v).applyMatrix4(o.matrixWorld);floor=Math.min(floor,v.y);shoeSide[v.x>=0?0:1]=Math.min(shoeSide[v.x>=0?0:1],v.y);
  if(Math.abs(v.x)<.245&&Math.abs(v.z)<.245&&v.y>.32&&v.y<.75)seatNear.push(v.y);
  if(Math.abs(v.x)<.22&&v.z>.635&&v.z<.805&&v.y>.77&&v.y<.90)typing.push(v.y);
  if(Math.abs(v.x)<.22&&v.z>.635&&v.z<.805&&v.y>.75&&v.y<.9){
   const idx=o.geometry.attributes.skinIndex,w=o.geometry.attributes.skinWeight;if(idx&&w){let k=0;for(let m=1;m<4;m++)if(w.getComponent(n,m)>w.getComponent(n,k))k=m;const bone=o.skeleton.bones[idx.getComponent(n,k)]?.name??'';
    const digit=bone.match(/(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)/)?.[0];
    if(digit&&boxes.some(b=>b.name==='key'&&v.x>=b.x0&&v.x<=b.x1&&v.z>=b.z0&&v.z<=b.z1))fingerMin[digit]=Math.min(fingerMin[digit]??Infinity,v.y-.798);
   }
  }
  for(const b of (v.y>.789&&v.y<.799&&Math.abs(v.x)<.23&&v.z>.63&&v.z<.81?boxes:solidBoxes)){const depth=Math.min(v.x-b.x0,b.x1-v.x,v.y-b.y0,b.y1-v.y,v.z-b.z0,b.z1-v.z);if(depth>.001){const x=hits[b.name]??={count:0,max:0,example:[]};x.count++;if(depth>x.max){x.max=depth;x.example=[...v.toArray(),o.name]}}}
 }});
 return {floor,shoeSide,seatContact:Math.min(...seatNear),keyboardHover:Math.min(...typing),fingerMin,hits};
}
function handOrient(side,sign){
 const h=bones[side+'Hand'],f=P(bones[side+'HandMiddle1']).sub(P(h)).normalize();
 let l=P(bones[side+'HandIndex1']).sub(P(bones[side+'HandPinky1']));l.addScaledVector(f,-l.dot(f)).normalize();
 const normal=f.clone().cross(l).normalize(),basis=new T.Matrix4().makeBasis(l,normal,f);
 const d=V(0,-.09,1).normalize(),lat=V(-sign,0,0),target=new T.Matrix4().makeBasis(lat,d.clone().cross(lat).normalize(),d);
 const delta=Q().setFromRotationMatrix(target.multiply(basis.transpose())),world=delta.multiply(h.getWorldQuaternion(Q()));
 h.quaternion.copy(h.parent.getWorldQuaternion(Q()).invert().multiply(world));root.updateMatrixWorld(true);
}
const rawFloor=geometry().floor,rawHip=P(bones.Hips).y;const cfg={hipY:.606,hipZ:.14,lean:.22,wristY:.862,wristZ:.55,wristX:.12,ankleY:rawAnkle[0].y+.002-rawFloor,ankleZ:.45,ankleX:clamp(Math.abs(rawAnkle[0].x),.10,.15),curl:.11,spine:.22,thumb:-.10};
function pose(phase,taps={}){
 const t=phase*2*Math.PI;for(const [b,q] of originalQ)b.quaternion.copy(q);
 root.position.copy(origin).add(V(0,cfg.hipY-P(bones.Hips).y,cfg.hipZ));root.updateMatrixWorld(true);
 rotate(bones.Spine,X,cfg.spine);rotate(bones.Spine1,X,cfg.lean*.65);rotate(bones.Spine2,X,cfg.lean*.35+.009*Math.cos(t));rotate(bones.Head,X,-(cfg.lean+cfg.spine)*.65+.02*Math.sin(t));
 for(const [i,side] of ['Left','Right'].entries()){
  const sign=i===0?1:-1,hip=bones[side+'UpLeg'],knee=bones[side+'Leg'],foot=bones[side+'Foot'],toe=bones[side+'ToeBase'];
  solve(hip,knee,foot,V(sign*cfg.ankleX,cfg.ankleBySide?.[i]??cfg.ankleY,cfg.ankleZ),V(sign*(cfg.kneePoleX??.02),0,1));aim(foot,toe,rawToe[i]);
  const shoulder=bones[side+'Arm'],elbow=bones[side+'ForeArm'],hand=bones[side+'Hand'];
  solve(shoulder,elbow,hand,V(sign*cfg.wristX,cfg.wristY,cfg.wristZ),V(sign*.25,-1,.4));handOrient(side,sign);rotate(bones[side+"HandThumb1"],X,cfg.thumb);
  for(const digit of ['Index','Middle','Ring','Pinky']){
   const amount=cfg.curl+(taps[side+digit]??0);rotate(bones[side+'Hand'+digit+'1'],X,amount);
   rotate(bones[side+'Hand'+digit+'2'],X,amount*.65);
  }
 }
}
function clippedSeat(){
 let min=Infinity;const v=V();
 const clip=(p,axis,bound,sgn)=>{const res=[];for(let j=0;j<p.length;j++){const a=p[j],b=p[(j+1)%p.length],da=(a[axis]-bound)*sgn,db=(b[axis]-bound)*sgn;if(da>=0)res.push(a);if((da>=0)!=(db>=0))res.push(a.clone().lerp(b,da/(da-db)));}return res;};
 root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();const pts=[];for(let i=0;i<o.geometry.attributes.position.count;i++)pts.push(o.getVertexPosition(i,V()).applyMatrix4(o.matrixWorld));const idx=o.geometry.index;const n=idx?.count??pts.length;
  for(let i=0;i<n;i+=3){let p=[pts[idx?idx.getX(i):i],pts[idx?idx.getX(i+1):i+1],pts[idx?idx.getX(i+2):i+2]];if(p.every(v=>v.y>.75)||p.every(v=>v.y<.32))continue;
   for(const [axis,bound,sign] of [['x',-.245,1],['x',.245,-1],['z',-.245,1],['z',.245,-1]]){p=clip(p,axis,bound,sign);if(!p.length)break;}
   for(const q of p)if(q.y>.32&&q.y<.75)min=Math.min(min,q.y);
  }
 });return min;
}
const typingFolder=target==='sophia_formal'?path.join(native,'SourceAssets','SeatedPilot',target):path.join(baseOut,target);
const typingQa=JSON.parse(await fs.readFile(path.join(typingFolder,'original-seated-roundtrip-report.json'),'utf8'));
if(!typingQa.passed||typingQa.external_clip_frames!==0||typingQa.target!==target)throw Error('Accepted per-rig typing calibration required');
const input=JSON.parse(await fs.readFile(path.join(typingFolder,target==='sophia_formal'?'original-seated-world-samples.json':'source-calibration-report.json'),'utf8'));
if(!input.config)throw Error('Missing accepted contact calibration');
Object.assign(cfg,input.config);
if(target==='sophia_formal')Object.assign(cfg,{wristX:.12,ankleX:.115,thumb:-.10,kneePoleX:.02,ankleBySide:null});
const frames=[],metrics=[],seatTriangles=[],first={},drift={},fingerDrift={},fingerFirst={},fingerGaps={};
const tracked=['LeftFoot','RightFoot','LeftToeBase','RightToeBase','LeftHand','RightHand','Head','Hips'];
const digits=Object.keys(bones).filter(n=>/^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)[1-3]$/.test(n));
const failures=[];
for(let i=0;i<=steps;i++){
 pose(i/steps,{}); // no finger tap activity at any phase
 frames.push({frame:i+1,phase:i/steps,matrices:getMatrices()});
 const g=geometry();metrics.push(g);if(i%30===0)seatTriangles.push(clippedSeat());
 if(Object.keys(g.hits).length)failures.push({frame:i+1,hits:g.hits});
 for(const n of tracked){const v=P(bones[n]);if(i===0)first[n]=v.clone();drift[n]=Math.max(drift[n]??0,v.distanceTo(first[n]));}
 for(const n of digits){const v=P(bones[n]);if(i===0)fingerFirst[n]=v.clone();fingerDrift[n]=Math.max(fingerDrift[n]??0,v.distanceTo(fingerFirst[n]));}
 for(const [n,gap] of Object.entries(g.fingerMin)){const r=fingerGaps[n]??=[Infinity,-Infinity];r[0]=Math.min(r[0],gap);r[1]=Math.max(r[1],gap);}
}
const ranges=k=>[Math.min(...metrics.map(m=>m[k])),Math.max(...metrics.map(m=>m[k]))];
const closure=Math.max(...Object.keys(rest).flatMap(k=>frames[0].matrices[k].map((v,n)=>Math.abs(v-frames.at(-1).matrices[k][n]))));
const data={format:1,source:'original-seated-idle-analytic-ik-v1',target,coordinate:'Chair-relative floor origin, no standing sole offset',fps,seconds,frames,rest,sourceGround:ranges('floor'),sourceSeat:ranges('seatContact'),sourceClippedSeatTriangleMin:Math.min(...seatTriangles),sourceKeyboardHover:ranges('keyboardHover'),sourceDrift:drift,sourceFingerDrift:fingerDrift,sourceNeutralFingerGap:fingerGaps,sourceKeyPeaks:[],sourceCollisionFrames:failures.length,sourcePenetratingVertices:failures.reduce((n,x)=>n+Object.values(x.hits).reduce((a,h)=>a+h.count,0),0),closureMaxMatrixDelta:closure,authoredFrames:0,proxyBoxes:boxes,config:cfg};
const stable=Math.max(...Object.entries(drift).filter(([n])=>n!=='Head').map(([,v])=>v),...Object.values(fingerDrift));
const passed=!failures.length&&data.sourceClippedSeatTriangleMin>.4805&&closure<1e-6&&data.sourceGround.every(y=>y>=.001&&y<=.004)&&data.sourceSeat.every(y=>y>=.479&&y<=.487)&&stable<.002&&drift.Head>.002;
await fs.mkdir(out,{recursive:true});
const qa={...data,frames:frames.length,rest:undefined,proxyBoxes:undefined,stableMaxDrift:stable,passed,failures:failures.slice(0,3),typingActivity:false};
await fs.writeFile(path.join(out,'source-idle-report.json'),JSON.stringify(qa,null,2));
console.log(JSON.stringify({target,passed,ground:data.sourceGround,seat:data.sourceSeat,stableMaxDrift:stable,head:drift.Head,sourceCollisionFrames:failures.length,firstFailures:failures.slice(0,1)}));
if(!passed)throw Error('Seated idle source contact check failed');
await fs.writeFile(path.join(out,'original-seated-idle-world-samples.json'),JSON.stringify(data),{flag:'wx'});