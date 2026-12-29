import {isStockCalibrated,stockSolePoints,stockRestZ} from './stock-calibration.mjs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {socialStep,socialOffsets} from './social-motion.mjs';
import {motionCurve,postureMix,facePose,fingerTap} from './human-performance.mjs';
import {gaitFoot,gaitTorso,CYCLE_METERS,STANCE_FRACTION,gaitClearanceProfile} from './biomechanical-gait.mjs';
import {loadOpenGameMotionLibrary,bindOpenGameMotion} from './opengame-motion.mjs';
let gameMotionPromise;
function gameMotionLibrary(){return gameMotionPromise??=loadOpenGameMotionLibrary().catch(()=>null);}
function gameMotionSample(a,name,phase,weight=.2,upperBody=true,loop=true){return !!a.gameMotion?.sample(name,phase,{upperBody,weight,loop});}
export const HUMAN_FILES=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart','sophia_formal'];
export const HUMAN_ROLES={elif:'sophia_formal',product:'olivia_smart',research:'aisha_formal',engineering:'daniel_formal',creative:'emma_casual',qa:'mei_casual',knowledge:'kenji_formal',operations:'andre_casual',growth:'leo_smart',finance:'arjun_smart'};
export const humanFor=role=>HUMAN_ROLES[role]??'daniel_formal';
const loader=new GLTFLoader(),cache=new Map(),v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const localAvatar=name=>/^agent-model-(?:0[1-9]|1[0-9]|20)$/.test(name);
function load(name){if(!HUMAN_FILES.includes(name)&&!localAvatar(name))return Promise.reject(new Error('Unknown avatar'));const url=(localAvatar(name)?'/local-agent-models/':'/humans/')+name+'.glb';if(!cache.has(name))cache.set(name,loader.loadAsync(url).catch(e=>{cache.delete(name);throw e}));return cache.get(name)}
function boneMap(root){const map={};root.traverse(o=>{if(o.isBone)map[o.name.replace(/^mixamorig[:_]?/,'')]=o});return map}
function worldPos(b){return b.getWorldPosition(v())}
function worldRotation(root,bone,axis,angle){if(!bone)return;root.updateMatrixWorld(true);const world=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());bone.quaternion.copy(parent.invert().multiply(new THREE.Quaternion().setFromAxisAngle(axis,angle).multiply(world)));root.updateMatrixWorld(true)}
function aim(root,bone,child,dir){if(!bone||!child)return;root.updateMatrixWorld(true);const cur=worldPos(child).sub(worldPos(bone)).normalize();if(cur.lengthSq()<.1)return;const q=new THREE.Quaternion().setFromUnitVectors(cur,dir.clone().normalize()),world=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());bone.quaternion.copy(parent.invert().multiply(q.multiply(world)));root.updateMatrixWorld(true)}
function twoBoneArm(root,b,side,sign,target,forward,bendOut=.30){
 root.updateMatrixWorld(true);const shoulder=b[side+'Arm'],elbow=b[side+'ForeArm'],wrist=b[side+'Hand'];
 const S=worldPos(shoulder),l1=S.distanceTo(worldPos(elbow)),l2=worldPos(elbow).distanceTo(worldPos(wrist));
 const delta=target.clone().sub(S),dist=THREE.MathUtils.clamp(delta.length(),Math.abs(l1-l2)+.015,l1+l2-.025),d=delta.normalize(),T=S.clone().addScaledVector(d,dist);
 const along=(l1*l1-l2*l2+dist*dist)/(2*dist),bend=Math.sqrt(Math.max(0,l1*l1-along*along)),down=v(sign*bendOut,-1,0);down.addScaledVector(d,-down.dot(d)).normalize();
 const E=S.clone().addScaledVector(d,along).addScaledVector(down,bend);aim(root,shoulder,elbow,E.sub(S));aim(root,elbow,wrist,T.sub(worldPos(elbow)));
 const mid=b[side+'HandMiddle1'],idx=b[side+'HandIndex1'],pink=b[side+'HandPinky1'];forward=forward.clone().normalize();if(mid)aim(root,wrist,mid,forward);
 if(idx&&pink){const lateral=worldPos(idx).sub(worldPos(pink));lateral.addScaledVector(forward,-lateral.dot(forward)).normalize();const target=v(-sign,0,0);target.addScaledVector(forward,-target.dot(forward)).normalize();const angle=Math.atan2(forward.dot(lateral.clone().cross(target)),lateral.dot(target));worldRotation(root,wrist,forward,angle)}
}
const X=v(1,0,0),Y=v(0,1,0),Z=v(0,0,1);
function solePoints(root){return isStockCalibrated(root)?stockSolePoints(root,THREE.Vector3):meshPoints(root,o=>/shoe/i.test(o.name))}
// Sample the actual deformed visible mesh, not a skeleton proxy. At rig setup
// the root is unparented, so these positions are in avatar space.
function meshPoints(root,accept){
 const pts=[],point=v();root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isSkinnedMesh||!accept(o))return;o.skeleton.update();
 for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,point);pts.push(point.clone().applyMatrix4(o.matrixWorld))}});
 return pts
}
function fitRest(root,b,side,preferred,pts,key){
 // Position the wrist above the actual clothed thigh and align it to the knee;
 // the hand extends forward, so use its full projected contact strip.
 const hip=worldPos(b[side+'UpLeg']),knee=worldPos(b[side+'Leg']);
 const z=stockRestZ(root,side,key,preferred[2],THREE.MathUtils.clamp),center=hip.clone().lerp(knee,(z-hip.z)/(knee.z-hip.z));
 const x=center.x+(side==='Left'?1:-1)*.02;
 const near=pts.filter(p=>Math.abs(p.x-x)<.055&&p.z>z-.018&&p.z<z+.115&&p.y>center.y-.035&&p.y<center.y+.15);
 const top=near.length?Math.max(...near.map(p=>p.y)):center.y+.07;
 return v(x,top+.035,z)
}

// State-driven poses. Coordinates are in the seated avatar's local Y-up frame.
const P={
 withdrawHigh:{lean:.01,side:0,yaw:0,look:.06,l:[.29,.99,.09],r:[-.29,.99,.09],forward:[0,-.06,1]},
 withdrawLow:{lean:-.035,side:0,yaw:0,look:.03,l:[.26,.69,.12],r:[-.26,.69,.12],forward:[0,-.15,1]},
 workA:{lean:.115,side:.025,yaw:.015,look:.12,l:[.20,.911,.40],r:[-.20,.911,.40],forward:[0,-.05,1]},
 workB:{lean:.082,side:-.025,yaw:-.015,look:.10,l:[.19,.910,.405],r:[-.23,.910,.38],forward:[0,-.04,1]},
 idleA:{lean:-.115,side:.045,yaw:.16,look:.015,l:[.18,.65,.26],r:[-.18,.65,.24],forward:[0,-.16,1]},
 idleB:{lean:-.072,side:-.045,yaw:-.19,look:-.01,l:[.20,.66,.23],r:[-.17,.66,.27],forward:[0,-.18,1]},
 blockedA:{lean:-.09,side:-.035,yaw:.25,look:.035,l:[.18,.66,.24],r:[-.30,.68,.10],forward:[0,-.12,1]},
 blockedB:{lean:-.05,side:.065,yaw:.08,look:-.02,l:[.27,.69,.12],r:[-.18,.65,.26],forward:[0,-.11,1]},
 reviewA:{lean:.067,side:.055,yaw:-.09,look:.16,l:[.18,.67,.23],r:[-.22,.66,.24],forward:[0,-.07,1]},
 reviewB:{lean:.025,side:-.025,yaw:.10,look:.09,l:[.19,.67,.24],r:[-.20,.67,.22],forward:[0,-.09,1]},
 doneA:{lean:-.105,side:.04,yaw:-.24,look:-.025,l:[.19,.65,.23],r:[-.20,.65,.22],forward:[0,-.15,1]},
 doneB:{lean:-.055,side:-.055,yaw:.14,look:.02,l:[.22,.66,.20],r:[-.19,.65,.27],forward:[0,-.16,1]}
};
export const MOTION_STATES={running:['workA','workB'],queued:['idleA','idleB'],blocked:['blockedA','blockedB'],review:['reviewA','reviewB'],done:['doneA','doneB'],awaiting_owner:['idleA','idleB']};
export function poseRig(root){
 const b=boneMap(root);for(const k of ['Hips','Spine','Spine1','Spine2','Head','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'])if(!b[k])throw Error('Missing rig joint '+k);
 const bindPose=Object.fromEntries(Object.entries(b).map(([n,j])=>[n,j.quaternion.clone()])),bindY=root.position.y,bindX=root.position.x;
 for(const [side,sign] of [['Left',1],['Right',-1]]){aim(root,b[side+'UpLeg'],b[side+'Leg'],v(sign*.13,-.09,.99));aim(root,b[side+'Leg'],b[side+'Foot'],v(sign*.015,-.99,-.10));aim(root,b[side+'Foot'],b[side+'ToeBase'],v(sign*.12,-.14,1))}
 root.updateMatrixWorld(true);const shoe=solePoints(root),feet=[b.LeftToeBase,b.RightToeBase,b.LeftFoot,b.RightFoot].filter(Boolean);
 const sole=shoe.length?Math.min(...shoe.map(p=>p.y)):Math.min(...feet.map(f=>worldPos(f).y))-.035;
 root.position.y+=.004-sole;root.updateMatrixWorld(true);
 // Some imported bind matrices lag the first transformed skeleton update.
 // Re-evaluate the visible sole after moving the root.
 if(shoe.length){const corrected=solePoints(root);root.position.y+=.004-Math.min(...corrected.map(p=>p.y));root.updateMatrixWorld(true)}
 const thigh=meshPoints(root,o=>!/(shoe|hair)/i.test(o.name));
 const all=Object.entries(b),base=Object.fromEntries(all.map(([name,joint])=>[name,joint.quaternion.clone()])),poses={};
 for(const [key,p] of Object.entries(P)){
  for(const [n,joint] of all)joint.quaternion.copy(base[n]);root.updateMatrixWorld(true);
  // Rocketbox's converted UpLeg joints are parented to Spine, not Hips.
  // Rotating Spine dragged both planted shoes and the pelvis through furniture.
  // Distribute torso lean above the hip attachment so feet never drift.
  worldRotation(root,b.Spine1,X,p.lean*.65);worldRotation(root,b.Spine2,X,p.lean*.35);
  worldRotation(root,b.Spine1,Z,p.side);worldRotation(root,b.Neck,Y,p.yaw*.28);worldRotation(root,b.Head,Y,p.yaw*.72);worldRotation(root,b.Head,X,p.look);
  // Slight asymmetric shoulders and anatomically bounded elbow bend.
  const rest=!key.startsWith('work')&&!key.startsWith('withdraw');
  const armL=rest?fitRest(root,b,'Left',p.l,thigh,key):v(...p.l),armR=rest?fitRest(root,b,'Right',p.r,thigh,key):v(...p.r);
  twoBoneArm(root,b,'Left',1,armL,rest?v(.055,-.035,1):v(...p.forward),rest?.22:.30);
  twoBoneArm(root,b,'Right',-1,armR,rest?v(-.055,-.035,1):v(...p.forward),rest?.22:.30);
  poses[key]=Object.fromEntries(all.map(([name,joint])=>[name,joint.quaternion.clone()]));
 }
 // The room's floor/shadow layer finishes at ~1.7 cm. Correct the final
 // visibly posed soles to that plane without changing any joint geometry.
 for(const [n,joint] of all)joint.quaternion.copy(poses.idleA[n]);
 const finalSoles=solePoints(root);
 if(finalSoles.length)root.position.y+=.018-Math.min(...finalSoles.map(p=>p.y));
 root.updateMatrixWorld(true);
 const morphs=[];root.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary&&o.morphTargetInfluences)morphs.push(o)});
 const fingerAxes={};
 for(const [side,sign] of [['Left',1],['Right',-1]]){
  const hand=b[side+'Hand'],mid=b[side+'HandMiddle1'],idx=b[side+'HandIndex1'],pink=b[side+'HandPinky1'];if(!hand||!mid||!idx||!pink)continue;
  const f=worldPos(mid).sub(worldPos(hand)).normalize(),l=worldPos(idx).sub(worldPos(pink)).normalize(),normal=f.cross(l).normalize().multiplyScalar(sign);
  for(const digit of ['Index','Middle','Ring','Pinky'])for(const segment of [1,2]){
   const n=side+'Hand'+digit+segment,j=b[n],child=b[side+'Hand'+digit+(segment+1)];if(!j||!child)continue;
   const d=worldPos(child).sub(worldPos(j)).normalize(),axis=d.cross(normal).normalize().applyQuaternion(j.getWorldQuaternion(new THREE.Quaternion()).invert());
   if(axis.lengthSq()>.9)fingerAxes[n]=axis;
  }
 }
 return {root,b,all,poses,morphs,bones:all.length,bindPose,bindY,bindX,seatedY:root.position.y,seatedX:root.position.x,fingerAxes};
}
export function applyBlend(actor,left,right,mix){restoreSeatedRoot(actor);for(const [n,joint] of actor.all)joint.quaternion.slerpQuaternions(actor.poses[left][n],actor.poses[right][n],mix);actor.root.updateMatrixWorld(true);actor.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()})}
export function applyPose(actor,key){const pose=actor.poses[key];if(!pose)return;restoreSeatedRoot(actor);for(const [n,joint] of actor.all)joint.quaternion.copy(pose[n]);actor.root.updateMatrixWorld(true);actor.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()})}
// Calibrated standing and distance-synchronized walking. Authored full-body
// gait is baked once per rig with planted-foot IK corrections.
// The avatar faces local +Z; phase is cycles; measured office-safe stride from biomechanics module.
// This deliberately changes only the rig/root height, not its group trajectory.
const WALK_FRAMES=60,TRANSITION_FRAMES=16,locomotionCache=new Map();
function restoreSeatedRoot(a){if(a.locomotionMode){a.root.position.y=a.seatedY;a.root.position.x=a.seatedX;a.locomotionMode=null;a.last=0;a.transition=null;a.motionStatus=undefined;}}
function rigFrame(a){return {y:a.root.position.y,x:a.root.position.x,pose:Object.fromEntries(a.all.map(([n,j])=>[n,j.quaternion.clone()]))};}
function assignFrame(a,frame){a.root.position.y=frame.y;a.root.position.x=frame.x??a.seatedX;for(const [n,j] of a.all)j.quaternion.copy(frame.pose[n]);a.root.updateMatrixWorld(true);}
function floorRig(a){
 const pts=solePoints(a.root),sole=pts.length?Math.min(...pts.map(p=>p.y)):Math.min(worldPos(a.b.LeftToeBase??a.b.LeftFoot).y,worldPos(a.b.RightToeBase??a.b.RightFoot).y)-.02;
 if(Number.isFinite(sole))a.root.position.y+=.018-sole;a.root.updateMatrixWorld(true);
}
function aimLeg(a,side,sign,target,toeDir,bendHint=null){
 const {root,b}=a,hip=b[side+'UpLeg'],knee=b[side+'Leg'],ankle=b[side+'Foot'];
 const H=worldPos(hip),l1=H.distanceTo(worldPos(knee)),l2=worldPos(knee).distanceTo(worldPos(ankle)),delta=target.clone().sub(H),d=delta.clone().normalize(),len=THREE.MathUtils.clamp(delta.length(),Math.abs(l1-l2)+.012,l1+l2-.009);
 const along=(l1*l1-l2*l2+len*len)/(2*len),bend=Math.sqrt(Math.max(0,l1*l1-along*along)),front=v(sign*.055,0,1);
 front.addScaledVector(d,-front.dot(d)).normalize();if(bendHint){const h=bendHint.clone().addScaledVector(d,-bendHint.dot(d));if(h.lengthSq()>.001&&h.z>0)front.lerp(h.normalize(),.45).normalize()}
 const K=H.clone().addScaledVector(d,along).addScaledVector(front,bend),F=H.clone().addScaledVector(d,len);
 aim(root,hip,knee,K.sub(H));aim(root,knee,ankle,F.sub(worldPos(knee)));aim(root,ankle,b[side+'ToeBase'],toeDir);
}
function poseStandingArms(a,phase=0,walking=false,authored=null){
 const {root,b}=a;
 for(const [side,sign] of [['Left',1],['Right',-1]]){
  const shoulder=worldPos(b[side+'Arm']),elbow=worldPos(b[side+'ForeArm']),wrist=worldPos(b[side+'Hand']);
  const reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.035,z=walking?-sign*.15*Math.cos(phase*Math.PI*2):.035,x=sign*.075;
  const y=-Math.sqrt(Math.max(.01,reach*reach-x*x-z*z)),offset=v(x,y,z);
  if(authored){const source=v(...authored[sign===1?'l':'r']).multiplyScalar(reach+.035);
   // Retarget only the upper body; existing shoe/contact solving stays authoritative.
   // Bound the authored swing to the office's measured navigation envelope.
   source.x=sign*THREE.MathUtils.clamp(Math.abs(source.x),.035,.12);source.z=THREE.MathUtils.clamp(source.z,-.19,.19);
   offset.lerp(source,.48);
  }
  twoBoneArm(root,b,side,sign,shoulder.clone().add(offset),v(sign*.035,-1,.10+offset.z*.35),.18);
 }
}
function prepareLocomotion(a){
 if(a.locomotion)return a.locomotion;
 const sourceReady=!!a.gameMotion?.names?.includes('standard_walk'),cacheKey=a.name?a.name+'|'+(sourceReady?'authored':'fallback'):null;
 if(cacheKey&&locomotionCache.has(cacheKey)){a.locomotion=locomotionCache.get(cacheKey);return a.locomotion;}
 // Calibration is synchronous and performed once per model, detached so every
 // sample is in the same local frame regardless of actor heading or floor.
 const {root,b}=a,parent=root.parent,prior=rigFrame(a);let authoredFrames=0;
 if(parent)parent.remove(root);
 try{
  assignFrame(a,{y:a.bindY,x:a.bindX,pose:a.bindPose});const toeDirs={};
  for(const [side,sign] of [['Left',1],['Right',-1]]){
   toeDirs[side]=worldPos(b[side+'ToeBase']).sub(worldPos(b[side+'Foot'])).normalize();
   aim(root,b[side+'UpLeg'],b[side+'Leg'],v(sign*.055,-1,.045));aim(root,b[side+'Leg'],b[side+'Foot'],v(sign*.022,-1,-.055));aim(root,b[side+'Foot'],b[side+'ToeBase'],toeDirs[side]);
  }
  poseStandingArms(a);floorRig(a);const stand=rigFrame(a),ankles={Left:worldPos(b.LeftFoot),Right:worldPos(b.RightFoot)},walk=[],transition=[];
  for(let i=0;i<WALK_FRAMES;i++){
   const phase=i/WALK_FRAMES,authored=motionCurve(a.name?.includes('formal')?'formal':'casual',phase);assignFrame(a,stand);
   const bio=gaitTorso(phase);root.position.x=stand.x+bio.shift;root.updateMatrixWorld(true);
   worldRotation(root,b.Spine2,Y,bio.counterYaw+THREE.MathUtils.clamp(authored.twist,-.14,.14)*.16);
   worldRotation(root,b.Spine1,Z,bio.side);
   worldRotation(root,b.Spine1,X,.025+bio.lean+THREE.MathUtils.clamp(authored.lean,0,.18)*.10);
   poseStandingArms(a,phase,true,authored);
   const usedSource=sourceReady&&gameMotionSample(a,'standard_walk',phase+.22,.60,false,true);if(usedSource)authoredFrames++;
   const authoredLow=usedSource?Math.min(worldPos(b.LeftFoot).y,worldPos(b.RightFoot).y):0;
   const legs=[['Left',1],['Right',-1]].map(([side,sign])=>{const o=gaitFoot(phase+(sign<0?.5:0)),hint={};if(usedSource){const H=worldPos(b[side+'UpLeg']),K=worldPos(b[side+'Leg']),F=worldPos(b[side+'Foot']),axis=F.clone().sub(H).normalize();hint.bend=K.clone().sub(H);hint.bend.addScaledVector(axis,-hint.bend.dot(axis));hint.knee=THREE.MathUtils.radToDeg(Math.PI-K.clone().sub(H).normalize().angleTo(F.clone().sub(K).normalize().negate()));hint.lift=Math.max(0,F.y-authoredLow);hint.toe=worldPos(b[side+'ToeBase']).sub(F).normalize();}return {side,sign,o,hint}});
   // Solve a shared support height from measured knee flexion. Keep a small
   // reach margin for shoes and the fixed office collision envelope.
   const support=legs.filter(l=>l.o.stance).map(({side,o,hint})=>{
    const H=worldPos(b[side+'UpLeg']),K=worldPos(b[side+'Leg']),F=worldPos(b[side+'Foot']);
    const l1=H.distanceTo(K),l2=K.distanceTo(F),target=ankles[side].clone().add(v(0,0,o.z));
    const bend=THREE.MathUtils.degToRad(THREE.MathUtils.clamp(Number.isFinite(hint.knee)?o.kneeDegrees*.7+hint.knee*.3:o.kneeDegrees,8,35));
    const reach=Math.min(l1+l2-.010,Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(bend)));
    const horizontal=(H.x-target.x)**2+(H.z-target.z)**2;
    return H.y-target.y-Math.sqrt(Math.max(.001,reach*reach-horizontal));
   });
   const contactHeight=THREE.MathUtils.clamp(Math.max(...support),.012,.050);
   for(const {side,sign,o,hint} of legs){
    const swingU=o.stance?0:(o.phase-STANCE_FRACTION)/(1-STANCE_FRACTION);const lift=o.stance?0:Number.isFinite(hint.lift)?o.y*.72+Math.min(.11,hint.lift)*.28*Math.sin(Math.PI*swingU):o.y;
    const target=ankles[side].clone().add(v(0,contactHeight+lift,o.z));
    const toe=toeDirs[side].clone().applyAxisAngle(X,o.pitch).applyAxisAngle(Y,sign*o.turnout);
    if(!o.stance&&hint.toe)toe.lerp(hint.toe,.30).normalize();aimLeg(a,side,sign,target,toe,hint.bend);
   }
   floorRig(a);walk.push(rigFrame(a));
  }
  const clearance=gaitClearanceProfile(a.name),walkProfiles=new Map([[1,walk]]);for(const scale of new Set([clearance.open,clearance.short]))if(scale<1){const frames=[];for(const frame of walk){interpolateFrame(a,frame,frame,0,stand,scale);floorRig(a);frames.push(rigFrame(a))}walkProfiles.set(scale,frames)}
  const seated={y:a.seatedY,x:a.seatedX,pose:a.poses.idleA};
  for(let i=0;i<=TRANSITION_FRAMES;i++){
   const p=i/TRANSITION_FRAMES,t=p*p*(3-2*p);root.position.y=THREE.MathUtils.lerp(seated.y,stand.y,t);root.position.x=THREE.MathUtils.lerp(seated.x,stand.x,t);
   for(const [n,j] of a.all)j.quaternion.slerpQuaternions(seated.pose[n],stand.pose[n],t);
   root.updateMatrixWorld(true);worldRotation(root,b.Spine1,X,Math.sin(Math.PI*p)*.24);floorRig(a);transition.push(rigFrame(a));
  }
  a.locomotion={stand,walk,walkProfiles,clearance,transition,authoredSource:authoredFrames===WALK_FRAMES?'standard_walk':null,authoredFrames};if(cacheKey)locomotionCache.set(cacheKey,a.locomotion);return a.locomotion;
 }finally{assignFrame(a,prior);if(parent)parent.add(root);root.updateMatrixWorld(true);}
}
function interpolateFrame(a,left,right,mix,stand=null,stride=1){
 const y=THREE.MathUtils.lerp(left.y,right.y,mix),q=a.locomotionScratch??(a.locomotionScratch=new THREE.Quaternion());
 a.root.position.y=stand?THREE.MathUtils.lerp(stand.y,y,stride):y;
 const x=THREE.MathUtils.lerp(left.x,right.x,mix);a.root.position.x=stand?THREE.MathUtils.lerp(stand.x,x,stride):x;
 for(const [n,j] of a.all){q.slerpQuaternions(left.pose[n],right.pose[n],mix);if(stand)j.quaternion.slerpQuaternions(stand.pose[n],q,stride);else j.quaternion.copy(q);}
 a.root.updateMatrixWorld(true);a.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()});
}
export const LOCOMOTION_CYCLE_METERS=CYCLE_METERS;
export function applyLocomotion(a,{mode='stand',phase=0,progress=0,speed=1,blend=1,idleTime=null}={}){
 const L=prepareLocomotion(a);a.locomotionMode=mode;
 if(mode==='transition'){
  const u=THREE.MathUtils.clamp(Number.isFinite(progress)?progress:0,0,1)*TRANSITION_FRAMES,i=Math.floor(u);
  interpolateFrame(a,L.transition[i],L.transition[Math.min(TRANSITION_FRAMES,i+1)],u-i);return;
 }
 if(mode==='walk'){
  const u=((Number.isFinite(phase)?phase:0)%1+1)%1*WALK_FRAMES,i=Math.floor(u),stride=THREE.MathUtils.clamp(Number.isFinite(blend)?blend:1,0,1);
  // The path controller derives phase from actual distance. Holding stride
  // constant avoids foot skating at low speeds; explicit blend is only for
  // brief stationary gait-entry/exit when desired.
  const calibrated=L.walkProfiles?.get(stride);if(calibrated)interpolateFrame(a,calibrated[i],calibrated[(i+1)%WALK_FRAMES],u-i);else interpolateFrame(a,L.walk[i],L.walk[(i+1)%WALK_FRAMES],u-i,L.stand,stride);return;
 }
 interpolateFrame(a,L.stand,L.stand,0);
 if(Number.isFinite(idleTime)){
  const authored=motionCurve('standing',(idleTime+(a.phase??0))/2.5),carrier=a.root.parent?.getWorldQuaternion(new THREE.Quaternion())??new THREE.Quaternion();
  worldRotation(a.root,a.b.Spine2,X.clone().applyQuaternion(carrier),THREE.MathUtils.clamp(authored.lean-.04,-.05,.05)*.22);
  worldRotation(a.root,a.b.Head,Y.clone().applyQuaternion(carrier),Math.sin(idleTime*.74+(a.phase??0))*.035);
  if(a.gameMotion)gameMotionSample(a,'breathing_idle',(idleTime+(a.phase??0))/(a.gameMotion.duration('breathing_idle')??9.93),.18,true,true);
 }
}
// Apply after a standing locomotion pose. Phase is elapsed seconds; it is
// purely visual, not inferred speech. Every frame restarts at the same calibrated
// stand pose, so gesture changes never accumulate or move the planted legs.
export function applySocialGesture(a,{phase=0,intensity=1,lead=false}={}){
 if(a.locomotionMode!=='stand')return false;
 const t=Number.isFinite(phase)?phase:0,I=THREE.MathUtils.clamp(Number.isFinite(intensity)?intensity:1,0,1);
 const {root,b}=a,L=prepareLocomotion(a);assignFrame(a,L.stand);if(!I)return true;
 // Carrier orientation converts avatar-local anatomical directions into world
 // axes even when agents turn or face each other at a diagonal.
 const heading=root.parent?.getWorldQuaternion(new THREE.Quaternion())??new THREE.Quaternion();
 const ax=X.clone().applyQuaternion(heading),ay=Y.clone().applyQuaternion(heading),az=Z.clone().applyQuaternion(heading);
 const wave=.5-.5*Math.cos(t*2.05),soft=.5-.5*Math.cos(t*1.60+.6);
 const nod=I*(lead?.045*Math.sin(t*2.4):.105*Math.sin(t*2.0));
 worldRotation(root,b.Head,ax,nod);worldRotation(root,b.Head,ay,I*.055*Math.sin(t*1.2+.3));
 if(b.LeftEye)worldRotation(root,b.LeftEye,ay,I*.018*Math.sin(t*.93));
 if(b.RightEye)worldRotation(root,b.RightEye,ay,I*.018*Math.sin(t*.93));
 if(lead){
  // Keep the elbows near the torso and articulate the forearm and wrist: the
  // hand rises on the same side without crossing in front of the other arm.
  worldRotation(root,b.RightArm,ax,-I*.055*wave);
  worldRotation(root,b.RightForeArm,ax,-I*.28*wave);
  worldRotation(root,b.RightHand,ax,I*.065*wave);
  worldRotation(root,b.RightHand,ay,I*.07*Math.sin(t*1.8)*wave);
  worldRotation(root,b.LeftForeArm,ax,-I*.055*soft);
 }else{
  // Listening posture, a restrained elbow shift rather than an imitation
  // of speaking. Only changes above the hips: feet never move.
  worldRotation(root,b.LeftForeArm,ax,-I*.075*soft);
  worldRotation(root,b.RightForeArm,ax,-I*.04*wave);
 }
 root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()});return true;
}
export async function makeHuman(name,options={}){
 const gltf=await load(name),root=clone(gltf.scene);root.name='Human_'+name;if(localAvatar(name)&&!options.geometrySame&&Number.isFinite(options.height)&&options.height>.8&&options.height<4){root.scale.multiplyScalar(1.78/options.height);root.userData.stockCalibration=name;root.updateMatrixWorld(true);}let meshes=0,maps=0;root.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.receiveShadow=true;o.castShadow=(Array.isArray(o.material)?o.material:[o.material]).every(m=>!m.transparent);meshes++;for(const mat of (Array.isArray(o.material)?o.material:[o.material]))if(mat?.map)maps++}});
 if(localAvatar(name)?meshes<1||maps<1:meshes<3||maps<3)throw Error('Human textures missing');const actor=poseRig(root);actor.texturedMaterials=maps;actor.phase=0;actor.last=0;actor.target=new THREE.Quaternion();actor.micro=new THREE.Quaternion();actor.group=new THREE.Group();actor.group.rotation.y=Math.PI;actor.group.add(root);actor.name=name;applyPose(actor,'idleA');try{const lib=await gameMotionLibrary();if(lib)actor.gameMotion=bindOpenGameMotion(actor.root,lib,{bindPose:actor.bindPose});}catch{}return actor
}
export function animateHuman(a,seconds,status,focus=null){
 const pair=MOTION_STATES[status]??MOTION_STATES.queued,phase=a.phase??0,active=status==='running',blend=postureMix(seconds,phase,active);
 const dt=a.last?Math.min(.1,Math.max(.001,seconds-a.last)):.03;a.last=seconds;const damping=1-Math.exp(-dt*5);
 a.socialState=socialStep(a.socialState,focus,dt,seconds,phase);const social=socialOffsets(a.socialState);
 if(a.motionStatus===undefined)a.motionStatus=status;
 else if(a.motionStatus!==status){const wasActive=a.motionStatus==='running';a.transition={start:seconds,from:Object.fromEntries(a.all.map(([n,j])=>[n,j.quaternion.clone()])),route:wasActive?['withdrawHigh','withdrawLow']:active?['withdrawLow','withdrawHigh']:['withdrawLow']};a.motionStatus=status;}
 let trans=a.transition,elapsed=trans?seconds-trans.start:0;if(trans&&elapsed>=(trans.route.length+1)*.65){a.transition=null;trans=null;}
 for(const [key,joint] of a.all){
  let target=a.target.slerpQuaternions(a.poses[pair[0]][key],a.poses[pair[1]][key],blend);
  // Hands are first withdrawn into the safe space behind the desk edge; only then change posture.
  if(trans){const leg=Math.min(trans.route.length,Math.floor(elapsed/.65)),t=THREE.MathUtils.smoothstep(elapsed-leg*.65,0,.65);const from=leg? a.poses[trans.route[leg-1]][key]:trans.from[key],to=leg<trans.route.length?a.poses[trans.route[leg]][key]:target.clone();target.slerpQuaternions(from,to,t)}
  let amp=0,axis=Z;
  if(key==='Head'){amp=Math.sin(seconds*.9+phase)*.025;axis=Y}
  else if(key==='Spine2'){const breath=motionCurve('seated',(seconds+phase)/1.66667);amp=THREE.MathUtils.clamp((breath.lean-.14)*.045,-.004,.004)+Math.sin(seconds*1.16+phase)*.002;axis=X}
  else if(key==='LeftEye'||key==='RightEye'){amp=Math.sin(seconds*1.7+phase)*.018;axis=Y}
  else if(active&&!trans&&a.fingerAxes?.[key]){
   const digit=['Index','Middle','Ring','Pinky'].findIndex(n=>key.includes(n)),side=key.startsWith('Left')?'Left':'Right';
   amp=fingerTap(seconds,phase,digit,side)*(key.endsWith('1')?.045:.065);axis=a.fingerAxes[key];
  }
  else if(active&&!trans&&key.endsWith('ForeArm')){amp=Math.sin(seconds*7+phase+(key.startsWith('Right')?1.8:0))*.009;axis=Z}
  if(amp)target.multiply(a.micro.setFromAxisAngle(axis,amp));const gaze=social[key];if(gaze){target.multiply(a.micro.setFromAxisAngle(Y,gaze.yaw));target.multiply(a.micro.setFromAxisAngle(X,gaze.pitch))}joint.quaternion.slerp(target,damping);
 }
}
export function animateFace(a,seconds,status='queued',speech=0){
 const pose=facePose(seconds,a.phase??0,status,speech),dt=a.lastFace==null?.05:Math.min(.2,Math.max(.001,seconds-a.lastFace));a.lastFace=seconds;
 for(const mesh of a.morphs){const d=mesh.morphTargetDictionary,w=mesh.morphTargetInfluences;
  for(const [key,goal] of Object.entries(pose)){if(d[key]===undefined)continue;const alpha=key.startsWith('eyeBlink')?1:1-Math.exp(-dt*13);w[d[key]]+=(goal-w[d[key]])*alpha}
 }
}
