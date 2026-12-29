import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),native=path.dirname(here),web=path.resolve(process.env.HQ_PUBLIC_WEB_ROOT??path.resolve(native,'..'));
const target=process.argv[2],allowed=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart'];
if(!allowed.includes(target))throw Error('Only clean diversity pilots are allowed');
const baseOut=path.join(native,'SourceAssets','ExperimentalDeskMotions'),out=path.join(baseOut,target),shared=path.join(web,'shared-src');
const baseline=JSON.parse(await fs.readFile(path.join(native,'SourceAssets',['aisha_formal','daniel_formal','kenji_formal'].includes(target)?'CharacterDiversity':'CharacterDiversityWave2',target,'report.json'),'utf8'));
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
await fs.mkdir(out,{recursive:true});
const summary={source:'original-generalized-seated-ik-v1',target,rawHip,rawFloor,rawAnkle:rawAnkle.map(v=>v.toArray()),sourceGeometryHeight:baseline.original.bounds_m[2],externalClipFrames:0};
const saveFailure=async(reason,meta={})=>{await fs.writeFile(path.join(out,'source-calibration-report.json'),JSON.stringify({...summary,passed:false,reason,...meta},null,2));console.log(JSON.stringify({...summary,passed:false,reason,...meta}));};
function elbowData(){
 const angles=[],errors=[];
 for(const [i,s] of ['Left','Right'].entries()){
  const a=P(bones[s+'Arm']),b=P(bones[s+'ForeArm']),c=P(bones[s+'Hand']),target=V((i===0?1:-1)*cfg.wristX,cfg.wristY,cfg.wristZ);
  angles.push(Math.acos(clamp(b.clone().sub(a).normalize().dot(c.clone().sub(b).normalize()),-1,1))*180/Math.PI);errors.push(c.distanceTo(target));
 }return {angles,errors};
}
const lower=[],lowerNear=[];const local=process.argv.includes('--local'),refine=process.argv.includes('--refine')||local,plan=[];
if(local){
 const prior=JSON.parse(await fs.readFile(path.join(out,'source-calibration-report.json'),'utf8'));
 if(prior.passed||!Array.isArray(prior.nearest)||!prior.nearest.length)throw Error('Local refinement requires explicit nearest failed fit');
 for(const near of prior.nearest.slice(0,4))for(const width of [-.015,-.0075,0,.0075,.015])for(const pole of [.005,.02,.04])for(const dz of [-.012,0,.012]){
  const c=near.cfg;plan.push({...c,ankleX:clamp(c.ankleX+width,.095,.15),kneePoleX:pole,ankleZ:clamp(c.ankleZ+dz,.34,.58),ankleBySide:[...c.ankleBySide]});
 }
}else for(const hipZ of (refine?[.06,.08,.10,.12,.14,.16,.18]:[.08,.11,.14,.16]))for(const ankleZ of (refine?[.35,.39,.43,.45,.47,.49,.51,.54,.57]:[.39,.43,.45,.48,.51,.54]))for(const spine of (refine?[.14,.22,.30]:[.22])){
 plan.push({...cfg,hipZ,ankleZ,hipY:.606+(rawHip-.923)*.25,ankleY:rawAnkle[0].y+.002-rawFloor,ankleBySide:refine?rawAnkle.map(v=>v.y+.002-rawFloor):null,spine,lean:.22,kneePoleX:.02});
}
summary.localRefinement=local;summary.lowerCandidates=plan.length;
for(const candidate of plan){
 Object.assign(cfg,candidate,{ankleBySide:candidate.ankleBySide?[...candidate.ankleBySide]:null});
 const {hipZ,ankleZ}=cfg;
 for(let k=0;k<(refine?6:4);k++){
  pose(0);const g=geometry();
  if(!Number.isFinite(g.seatContact)||!Number.isFinite(g.floor))break;
  cfg.ankleY=clamp(cfg.ankleY+.002-g.floor,.07,.16);if(refine)cfg.ankleBySide=cfg.ankleBySide.map((y,i)=>clamp(y+.002-g.shoeSide[i],.07,.16));
  cfg.hipY=clamp(cfg.hipY+((local?.4864:.484)-g.seatContact)*1.1,.56,.69);
 }
 pose(0);let g=geometry(),clip=clippedSeat();
 if(Number.isFinite(clip)&&clip<.4808){
  cfg.hipY=clamp(cfg.hipY+(.4811-clip)*1.4,.56,.69);pose(0);g=geometry();clip=clippedSeat();
 }
  const error=Math.max(0,.4805-clip)+Math.max(0,.479-g.seatContact,g.seatContact-.487)+Math.max(0,.001-g.floor,g.floor-.004)+g.shoeSide.reduce((n,v)=>n+Math.max(0,.001-v,v-.004),0)+(g.hits.seat?.max??0)+(g.hits.back?.max??0);
 if(refine)lowerNear.push({cfg:{...cfg},seat:g.seatContact,clip,floor:g.floor,shoeSide:g.shoeSide,hits:{seat:g.hits.seat,back:g.hits.back},error});
 if(!Number.isFinite(clip)||clip<.4805||g.seatContact<.479||g.seatContact>.487||g.floor<.001||g.floor>.004||g.shoeSide.some(y=>y<.001||y>.004)||g.hits.seat||g.hits.back)continue;
 const score=Math.abs(g.seatContact-.484)*4+Math.abs(hipZ-.14)*.12+Math.abs(ankleZ-.45)*.12;
 lower.push({cfg:{...cfg},g,clip,score});
}
lower.sort((a,b)=>a.score-b.score);summary.lowerFeasible=lower.length;
if(!lower.length){await saveFailure('No fixed-chair lower-body solution within measured seat/floor bounds',{refine,nearest:lowerNear.sort((a,b)=>a.error-b.error).slice(0,4)});process.exitCode=2;}else{
 const neutral=[];
 for(const choice of lower.slice(0,3)){
  for(const lean of [.18,.22,.28,.34])for(const wristZ of [.52,.54,.56,.58])for(const wristX of [.10,.12,.14]){
   Object.assign(cfg,choice.cfg,{lean,wristZ,wristX,wristY:.862+(rawHip-.923)*.08,thumb:-.15,curl:.11});
   for(let k=0;k<3;k++){
    pose(0);const g=geometry(),ds=Object.entries(g.fingerMin).filter(([n])=>!n.includes('Thumb')).map(([,v])=>v);
    if(ds.length<6)break;
    const min=Math.min(...ds);cfg.wristY=clamp(cfg.wristY+(.006-min)*.8,.83,.90);
   }
   pose(0);let g=geometry(),e=elbowData();
   if(g.fingerMin.LeftHandThumb<.002||g.fingerMin.RightHandThumb<.002){cfg.thumb=-.23;pose(0);g=geometry();e=elbowData();}
   if(Object.keys(g.hits).length||e.errors.some(x=>x>.004)||e.angles.some(a=>a<22||a>115))continue;
   const gaps=Object.entries(g.fingerMin).filter(([n])=>!n.includes('Thumb')).map(([,v])=>v);
   if(gaps.length!==8||gaps.some(x=>x<.001||x>.027))continue;
   const score=choice.score+gaps.reduce((n,x)=>n+Math.abs(x-.009),0)*.4+e.angles.reduce((n,x)=>n+Math.abs(x-55),0)*.0002;
   neutral.push({cfg:{...cfg},score,g,e,clip:choice.clip});
  }
 }
 neutral.sort((a,b)=>a.score-b.score);summary.neutralFeasible=neutral.length;
 let selected=null;
 for(const candidate of neutral.slice(0,5)){
  Object.assign(cfg,candidate.cfg);const amps={},gaps={};let valid=true;
  for(const side of ['Left','Right'])for(const digit of ['Index','Middle','Ring','Pinky']){
   let best=null;const name=side+'Hand'+digit;
   for(let k=0;k<=18;k++){const a=k*.02;pose(0,{[side+digit]:a});const g=geometry(),gap=g.fingerMin[name];if(!Number.isFinite(gap)||gap<-.0005||Object.keys(g.hits).length)continue;const score=Math.abs(gap-.001);if(!best||score<best.score)best={a,gap,score};}
   if(best){const center=best.a;for(let k=-3;k<=3;k++){const a=clamp(center+k*.005,0,.36);pose(0,{[side+digit]:a});const g=geometry(),gap=g.fingerMin[name];if(!Number.isFinite(gap)||gap<-.0005||Object.keys(g.hits).length)continue;const score=Math.abs(gap-.001);if(score<best.score)best={a,gap,score};}}
   if(!best||best.gap>.003){valid=false;break;}amps[side+digit]=best.a;gaps[side+digit]=best.gap;
  }
  if(valid&&Object.keys(amps).length===8){selected={...candidate,amps,gaps};break;}
 }
 if(!selected){await saveFailure('No neutral wrist pose and all eight calibrated digit tap amplitudes passed fixed keyboard constraints',{neutralFeasible:neutral.length,lowerFeasible:lower.length,bestNeutral:neutral[0]??null});process.exitCode=3;}
 else {
Object.assign(cfg,selected.cfg);
const pulseDigits=['LeftIndex','RightMiddle','LeftRing','RightIndex','LeftMiddle','RightRing','LeftPinky','RightPinky','LeftIndex','RightMiddle'];
const schedule=pulseDigits.map((d,i)=>[10+11*i,d,selected.amps[d]]);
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
if(!passed){await saveFailure('Full 121-frame key/geometry/loop check failed',{config:cfg,sourceCollisionFrames:failures.length,sourceSeat:data.sourceSeat,sourceGround:data.sourceGround,sourceKeyPeaks:peaks,firstFailures:failures.slice(0,3)});process.exitCode=4;}else{
await fs.writeFile(path.join(out,'original-seated-world-samples.json'),JSON.stringify(data),{flag:'wx'});await fs.writeFile(path.join(out,'source-calibration-report.json'),JSON.stringify({...summary,passed:true,config:cfg,tapAmplitudes:selected.amps,tapGapCalibration:selected.gaps,elbow:selected.e,sourceGround:data.sourceGround,sourceSeat:data.sourceSeat,sourceClippedSeatTriangleMin:data.sourceClippedSeatTriangleMin,sourceCollisionFrames:0,sourceKeyPeaks:peaks},null,2));}}}