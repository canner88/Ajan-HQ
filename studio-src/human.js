import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
export const HUMAN_FILES=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart','sophia_formal'];
export const HUMAN_ROLES={elif:'sophia_formal',product:'olivia_smart',research:'aisha_formal',engineering:'daniel_formal',creative:'emma_casual',qa:'mei_casual',knowledge:'kenji_formal',operations:'andre_casual',growth:'leo_smart',finance:'arjun_smart'};
export const humanFor=role=>HUMAN_ROLES[role]??'daniel_formal';
const loader=new GLTFLoader(),cache=new Map(),v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function load(name){if(!HUMAN_FILES.includes(name))return Promise.reject(new Error('Unknown avatar'));if(!cache.has(name))cache.set(name,loader.loadAsync('/humans/'+name+'.glb').catch(e=>{cache.delete(name);throw e}));return cache.get(name)}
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
// Sample the actual deformed visible mesh, not a skeleton proxy. At rig setup
// the root is unparented, so these positions are in avatar space.
function meshPoints(root,accept){
 const pts=[],point=v();root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isSkinnedMesh||!accept(o))return;o.skeleton.update();
 for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,point);pts.push(point.clone().applyMatrix4(o.matrixWorld))}});
 return pts
}
function fitRest(root,b,side,preferred,pts){
 // Position the wrist above the actual clothed thigh and align it to the knee;
 // the hand extends forward, so use its full projected contact strip.
 const hip=worldPos(b[side+'UpLeg']),knee=worldPos(b[side+'Leg']);
 const z=THREE.MathUtils.clamp(preferred[2],.17,.27),center=hip.clone().lerp(knee,(z-hip.z)/(knee.z-hip.z));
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
 for(const [side,sign] of [['Left',1],['Right',-1]]){aim(root,b[side+'UpLeg'],b[side+'Leg'],v(sign*.13,-.09,.99));aim(root,b[side+'Leg'],b[side+'Foot'],v(sign*.015,-.99,-.10));aim(root,b[side+'Foot'],b[side+'ToeBase'],v(sign*.12,-.14,1))}
 root.updateMatrixWorld(true);const shoe=meshPoints(root,o=>/shoe/i.test(o.name)),feet=[b.LeftToeBase,b.RightToeBase,b.LeftFoot,b.RightFoot].filter(Boolean);
 const sole=shoe.length?Math.min(...shoe.map(p=>p.y)):Math.min(...feet.map(f=>worldPos(f).y))-.035;
 root.position.y+=.004-sole;root.updateMatrixWorld(true);
 // Some imported bind matrices lag the first transformed skeleton update.
 // Re-evaluate the visible sole after moving the root.
 if(shoe.length){const corrected=meshPoints(root,o=>/shoe/i.test(o.name));root.position.y+=.004-Math.min(...corrected.map(p=>p.y));root.updateMatrixWorld(true)}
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
  const armL=rest?fitRest(root,b,'Left',p.l,thigh):v(...p.l),armR=rest?fitRest(root,b,'Right',p.r,thigh):v(...p.r);
  twoBoneArm(root,b,'Left',1,armL,rest?v(.055,-.035,1):v(...p.forward),rest?.22:.30);
  twoBoneArm(root,b,'Right',-1,armR,rest?v(-.055,-.035,1):v(...p.forward),rest?.22:.30);
  poses[key]=Object.fromEntries(all.map(([name,joint])=>[name,joint.quaternion.clone()]));
 }
 // The room's floor/shadow layer finishes at ~1.7 cm. Correct the final
 // visibly posed soles to that plane without changing any joint geometry.
 for(const [n,joint] of all)joint.quaternion.copy(poses.idleA[n]);
 const finalSoles=meshPoints(root,o=>/shoe/i.test(o.name));
 if(finalSoles.length)root.position.y+=.018-Math.min(...finalSoles.map(p=>p.y));
 root.updateMatrixWorld(true);
 const morphs=[];root.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary&&o.morphTargetInfluences)morphs.push(o)});
 return {root,b,all,poses,morphs,bones:all.length};
}
export function applyBlend(actor,left,right,mix){for(const [n,joint] of actor.all)joint.quaternion.slerpQuaternions(actor.poses[left][n],actor.poses[right][n],mix);actor.root.updateMatrixWorld(true);actor.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()})}
export function applyPose(actor,key){const pose=actor.poses[key];if(!pose)return;for(const [n,joint] of actor.all)joint.quaternion.copy(pose[n]);actor.root.updateMatrixWorld(true);actor.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update()})}
export async function makeHuman(name){
 const gltf=await load(name),root=clone(gltf.scene);root.name='Human_'+name;let meshes=0,maps=0;root.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.receiveShadow=true;meshes++;for(const mat of (Array.isArray(o.material)?o.material:[o.material]))if(mat?.map)maps++}});
 if(meshes<3||maps<3)throw Error('Human textures missing');const actor=poseRig(root);actor.texturedMaterials=maps;actor.phase=0;actor.last=0;actor.target=new THREE.Quaternion();actor.micro=new THREE.Quaternion();actor.group=new THREE.Group();actor.group.rotation.y=Math.PI;actor.group.add(root);actor.name=name;applyPose(actor,'idleA');return actor
}
export function animateHuman(a,seconds,status){
 const pair=MOTION_STATES[status]??MOTION_STATES.queued,phase=a.phase??0,active=status==='running',blend=(1+Math.sin(seconds*(active?.58:.34)+phase))/2;
 const dt=a.last?Math.min(.1,Math.max(.001,seconds-a.last)):.03;a.last=seconds;const damping=1-Math.exp(-dt*5);
 if(a.motionStatus===undefined)a.motionStatus=status;
 else if(a.motionStatus!==status){const wasActive=a.motionStatus==='running';a.transition={start:seconds,from:Object.fromEntries(a.all.map(([n,j])=>[n,j.quaternion.clone()])),route:wasActive?['withdrawHigh','withdrawLow']:active?['withdrawLow','withdrawHigh']:['withdrawLow']};a.motionStatus=status;}
 let trans=a.transition,elapsed=trans?seconds-trans.start:0;if(trans&&elapsed>=(trans.route.length+1)*.65){a.transition=null;trans=null;}
 for(const [key,joint] of a.all){
  let target=a.target.slerpQuaternions(a.poses[pair[0]][key],a.poses[pair[1]][key],blend);
  // Hands are first withdrawn into the safe space behind the desk edge; only then change posture.
  if(trans){const leg=Math.min(trans.route.length,Math.floor(elapsed/.65)),t=THREE.MathUtils.smoothstep(elapsed-leg*.65,0,.65);const from=leg? a.poses[trans.route[leg-1]][key]:trans.from[key],to=leg<trans.route.length?a.poses[trans.route[leg]][key]:target.clone();target.slerpQuaternions(from,to,t)}
  let amp=0,axis=Z;
  if(key==='Head'){amp=Math.sin(seconds*.9+phase)*.025;axis=Y}
  else if(key==='Spine2'){amp=Math.sin(seconds*1.5+phase)*.006;axis=X}
  else if(key==='LeftEye'||key==='RightEye'){amp=Math.sin(seconds*1.7+phase)*.018;axis=Y}
  else if(active&&!trans&&/Hand(Index|Middle|Ring|Pinky)[12]$/.test(key)){amp=Math.sin(seconds*(9+(key.length%3))+phase+key.charCodeAt(0))*.06;axis=Z}
  else if(active&&!trans&&key.endsWith('ForeArm')){amp=Math.sin(seconds*7+phase+(key.startsWith('Right')?1.8:0))*.009;axis=Z}
  if(amp)target.multiply(a.micro.setFromAxisAngle(axis,amp));joint.quaternion.slerp(target,damping);
 }
 const period=3.6+(phase%1.3),t=(seconds+phase)%period,blink=t<.18?Math.sin(t/.18*Math.PI):0;
 for(const mesh of a.morphs){const d=mesh.morphTargetDictionary,w=mesh.morphTargetInfluences;for(const k of ['eyeBlinkLeft','eyeBlinkRight'])if(d[k]!==undefined)w[d[k]]=blink;for(const k of ['mouthSmileLeft','mouthSmileRight'])if(d[k]!==undefined)w[d[k]]=status==='done'?.10:0;}
}
