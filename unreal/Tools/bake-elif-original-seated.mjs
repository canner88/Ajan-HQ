import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),native=path.dirname(here),web=path.resolve(process.env.HQ_PUBLIC_WEB_ROOT??path.resolve(native,'..'));
const target=process.argv[2],allowed=['sophia_formal'];
if(!allowed.includes(target))throw Error('Only clean diversity pilots are allowed');
const out=path.join(native,'SourceAssets','SeatedPilot',target),shared=path.join(web,'shared-src');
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
const rawAnkle=['Left','Right'].map(side=>P(bones[side+'Foot'])),rawToe=['Left','Right'].map((side,i)=>P(bones[side+'ToeBase']).sub(rawAnkle[i]).normalize());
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
  for(const b of boxes){const depth=Math.min(v.x-b.x0,b.x1-v.x,v.y-b.y0,b.y1-v.y,v.z-b.z0,b.z1-v.z);if(depth>.001){const x=hits[b.name]??={count:0,max:0,example:[]};x.count++;if(depth>x.max){x.max=depth;x.example=[...v.toArray(),o.name]}}}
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
const cfg={hipY:.606,hipZ:.14,lean:.22,wristY:.862,wristZ:.55,ankleY:.1064,ankleZ:.45,curl:.11,spine:.22};
function pose(phase,taps={}){
 const t=phase*2*Math.PI;for(const [b,q] of originalQ)b.quaternion.copy(q);
 root.position.copy(origin).add(V(0,cfg.hipY-P(bones.Hips).y,cfg.hipZ));root.updateMatrixWorld(true);
 rotate(bones.Spine,X,cfg.spine);rotate(bones.Spine1,X,cfg.lean*.65);rotate(bones.Spine2,X,cfg.lean*.35+.009*Math.cos(t));rotate(bones.Head,X,-(cfg.lean+cfg.spine)*.65+.02*Math.sin(t));
 for(const [i,side] of ['Left','Right'].entries()){
  const sign=i===0?1:-1,hip=bones[side+'UpLeg'],knee=bones[side+'Leg'],foot=bones[side+'Foot'],toe=bones[side+'ToeBase'];
  solve(hip,knee,foot,V(sign*.115,cfg.ankleY,cfg.ankleZ),V(sign*.02,0,1));aim(foot,toe,rawToe[i]);
  const shoulder=bones[side+'Arm'],elbow=bones[side+'ForeArm'],hand=bones[side+'Hand'];
  solve(shoulder,elbow,hand,V(sign*.12,cfg.wristY,cfg.wristZ),V(sign*.25,-1,.4));handOrient(side,sign);rotate(bones[side+"HandThumb1"],X,-.10);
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
const schedule=[
 [10,'LeftIndex',.14],[21,'RightMiddle',.06],[32,'LeftRing',.13],[43,'RightIndex',.14],
 [54,'LeftMiddle',.06],[65,'RightRing',.13],[76,'LeftPinky',.15],[87,'RightPinky',.15],
 [98,'LeftIndex',.14],[109,'RightMiddle',.06]
];
const frames=[],metrics=[],peaks=[],seatTriangles=[],firstPoints={},drift={},gaitPoints=['LeftFoot','RightFoot','LeftToeBase','RightToeBase','LeftHand','RightHand','Head','Hips'];
let count=0;const failures=[];
for(let i=0;i<=steps;i++){
 const taps={};for(const [at,digit,a] of schedule){const d=Math.abs(i-at);if(d<=4)taps[digit]=a*(.5+.5*Math.cos(Math.PI*d/4));}
 pose(i/steps,taps);
 frames.push({frame:i+1,phase:i/steps,matrices:getMatrices()});
 const g=geometry();metrics.push(g);if(i%30===0)seatTriangles.push(clippedSeat());
 for(const n of gaitPoints){const v=P(bones[n]);if(i===0)firstPoints[n]=v.clone();drift[n]=Math.max(drift[n]??0,v.distanceTo(firstPoints[n]));}
 for(const [at,digit,a] of schedule)if(i===at){const name=digit.replace(/^(Left|Right)/,'$1Hand'),gap=g.fingerMin[name];peaks.push({frame:i+1,digit,gap});}
 const h=Object.values(g.hits);if(h.length){failures.push({frame:i+1,hits:g.hits});count+=h.reduce((n,x)=>n+x.count,0);}
}
const min=(a,k)=>Math.min(...a.map(x=>x[k])),max=(a,k)=>Math.max(...a.map(x=>x[k]));
const closure=Math.max(...Object.keys(rest).flatMap(k=>frames[0].matrices[k].map((v,n)=>Math.abs(v-frames.at(-1).matrices[k][n]))));
const data={format:1,source:'original-seated-keyboard-ik-v1',target,coordinate:'glTF meters; x lateral, y up, z forward; origin = chair center projected onto room floor; no standing sole offset',fps,seconds,frames,rest,sourceGround:[min(metrics,'floor'),max(metrics,'floor')],sourceSeat:[min(metrics,'seatContact'),max(metrics,'seatContact')],sourceClippedSeatTriangleMin:Math.min(...seatTriangles),sourceKeyboardHover:[min(metrics,'keyboardHover'),max(metrics,'keyboardHover')],sourceDrift:drift,sourceKeyPeaks:peaks,sourceCollisionFrames:failures.length,sourcePenetratingVertices:count,closureMaxMatrixDelta:closure,authoredFrames:0,proxyBoxes:boxes,config:cfg};
const passed=Math.min(...seatTriangles)>.4805&&!failures.length&&closure<1e-6&&data.sourceGround.every(y=>y>=.001&&y<=.004)&&data.sourceSeat.every(y=>y>=.479&&y<=.487)&&peaks.length===schedule.length&&peaks.every(p=>Number.isFinite(p.gap)&&p.gap>=-.001&&p.gap<=.003)&&Math.max(drift.LeftFoot,drift.RightFoot,drift.LeftToeBase,drift.RightToeBase)<.002&&drift.Head>.002;
console.log(JSON.stringify({...data,frames:frames.length,rest:undefined,proxyBoxes:undefined,passed,failures:failures.slice(0,4)}));
if(!passed)throw Error('Seated contact or typing checks failed');
await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'original-seated-world-samples.json'),JSON.stringify(data),{flag:'wx'});