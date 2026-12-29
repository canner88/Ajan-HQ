import {CYCLE_METERS} from './biomechanical-gait.mjs';
import * as THREE from 'three';
import {boxRect,walkable,bounds} from './walk.mjs';
import {BODY_RADIUS,MIN_AGENT_DISTANCE,findRoute,safeMove,circleObstacle,rectOverlap,pairSpots,approachAngle,distance} from './crowd-motion.mjs';
// Visual behavioral simulation. The actual OpenBot phase stays separate;
// these visits neither send messages nor claim real work or real meetings.
const SLIDE=.94,RISING=1.15,SOCIAL_TIME=7.5,MAX_WAIT=21;
const local=(s,x=0,z=.87)=>{const p=new THREE.Vector3(x,0,z);s.g.localToWorld(p);return {x:p.x,z:p.z}};
const eased=t=>t*t*(3-2*t);
const pos=s=>{const p=s.actor.group.getWorldPosition(new THREE.Vector3());return {x:p.x,z:p.z}};
const chairRect=(s,shift)=>{const p=local(s,0,.96+shift);return boxRect(p.x,p.z,.72,.88)};
function chairShift(s,amount){
 if(!s.chairParts||!s.chairObstacle)return;
 for(const item of s.chairParts)item.mesh.position.z=item.z+amount;
 Object.assign(s.chairObstacle,chairRect(s,amount));
}
export function createOfficeLife({scene,stations,obstacles,zones,applyLocomotion,applyPose,applySocialGesture=null,player=()=>null,engaged=()=>false,active=()=>true,onChairShift=()=>{},focus=()=>null}){
 const motions=new Map();let elapsed=0,cooldown=2.3,pair=null,sequence=0,enabled=true,finishedVisits=0,preferred=null,lastPlan={};
 const all=()=>[...stations.values()];
 const humans=()=>all().filter(s=>s.actor&&s.agent&&s.actor.group.visible);
 const pendingZones=['lounge','meeting','design','archive','tech','coffee'];
 function otherBodies(s){const list=humans().filter(x=>x!==s).map(x=>({...pos(x),distance:MIN_AGENT_DISTANCE}));const p=player();if(p)list.push({...p,distance:.70});return list;}
 function eligible(s){return s.actor&&s.agent&&s.actor.group.visible&&s.agent.phase==='idle'&&s.agent.name!=='boss'&&!engaged(s)&&s.chairObstacle&&s.chairParts&&!motions.has(s);}
 function slidePlan(s){
 const target=chairRect(s,SLIDE),old=s.chairObstacle,sweep={xmin:Math.min(old.xmin,target.xmin),xmax:Math.max(old.xmax,target.xmax),zmin:Math.min(old.zmin,target.zmin),zmax:Math.max(old.zmax,target.zmax)};
 if(target.xmin<bounds.xmin+.03||target.xmax>bounds.xmax-.03||target.zmin<bounds.zmin+.03||target.zmax>bounds.zmax-.03||obstacles.some(o=>o!==old&&rectOverlap(sweep,o,0)))return null;
 // A rolling chair must not sweep through the player or another visible body.
 for(const p of otherBodies(s)){if(rectOverlap(sweep,circleObstacle(p,.26),0))return null;}
 return {s,target,seatHome:local(s),home:local(s,0,1.0)};
 }
 function setChair(s,amount){chairShift(s,amount);onChairShift(s,amount);}
 function clearChair(s,amount){const r=chairRect(s,amount);return !otherBodies(s).some(p=>rectOverlap(r,circleObstacle(p,.26),0));}
 function plannedObstacles(plans){return obstacles.map(o=>plans.find(h=>h.s.chairObstacle===o)?.target??o);}
 function tryPair(){
 if(!enabled||!active()||pair||motions.size)return;
 const availablePeople=humans().filter(eligible),candidates=availablePeople.map(slidePlan).filter(Boolean).slice(0,6);lastPlan={eligible:availablePeople.length,slideable:candidates.length,reason:'need two',attempted:0};if(candidates.length<2)return;
 const available=(preferred?[preferred]:pendingZones).map(id=>zones.find(z=>z.id===id)).filter(Boolean);if(!available.length)return;let attempted=0;
 for(let k=0;k<available.length;k++){
  const zone=available[(sequence+k)%available.length];
  for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
   lastPlan.attempted=++attempted;if(attempted>10){sequence++;return;}const a=candidates[i],b=candidates[j],plans=[a,b],obs=plannedObstacles(plans);
   if(rectOverlap(a.target,b.target,0)){lastPlan.reason='chair targets conflict';continue;}
   const occupied=humans().filter(s=>s!==a.s&&s!==b.s).map(pos),p=player();if(p)occupied.push(p);
   const goals=pairSpots(zone.waypoint,obs,occupied);if(!goals){lastPlan.reason='no separated destination';continue;}if(distance(a.home,goals[1])+distance(b.home,goals[0])<distance(a.home,goals[0])+distance(b.home,goals[1]))goals.reverse();
   const routes=plans.map((h,i)=>findRoute(h.home,goals[i],obs));if(routes.some(r=>!r)){lastPlan.reason='no clearance route';continue;}
   if(plans.some((h,i)=>!walkable(h.home.x,h.home.z,obs,BODY_RADIUS))){lastPlan.reason='home clearance';continue;}lastPlan.reason='visit planned';
   pair={zone:zone.id,members:plans.map(h=>h.s),started:elapsed,socialAt:null,returning:false};sequence++;if(preferred===zone.id)preferred=null;
   for(let n=0;n<2;n++){
    const h=plans[n],s=h.s,actor=s.actor;scene.attach(actor.group);
    const homeYaw=actor.group.rotation.y;
    motions.set(s,{s,actor,home:h.home,seatHome:h.seatHome,homeYaw,goal:goals[n],route:routes[n],index:1,state:n===0?'rising':'waiting-start',age:0,phase:0,stuck:0,gaitBlend:0,requestReturn:false});
   }
   return;
  }
 }
 }
 function putBack(s,{restore=true}={}){
 const m=motions.get(s);motions.delete(s);if(s.chairParts)setChair(s,0);
 if(restore&&s.actor){s.g.attach(s.actor.group);s.actor.group.position.set(0,0,.87);s.actor.group.rotation.set(0,Math.PI,0);applyPose(s.actor,'idleA');s.actor.motionStatus=undefined;s.actor.transition=null;s.actor.socialState=null;s.actor.last=0;}
 if(pair&&pair.members.includes(s))pair.returning=true;
 }
 function routeTo(m,goal,dynamicOnly=false){
 const a=pos(m.s),others=otherBodies(m.s);
 let route=findRoute(a,goal,[...obstacles,...others.filter(o=>distance(a,o)>.89&&distance(goal,o)>.89).map(o=>circleObstacle(o,(o.distance??MIN_AGENT_DISTANCE)-BODY_RADIUS-.00001))]);
 if(!route&&!dynamicOnly)route=findRoute(a,goal,obstacles);
 if(!route)return false;m.route=route;m.index=1;m.goal=goal;m.stuck=0;return true;
 }
 function requestHome(m){if(m.state==='waiting-start'){putBack(m.s);return;}if(m.state==='rising'){m.requestReturn=true;return;}if(m.state==='waiting-return'&&m.age<2)return;if(m.state==='sitting'||m.state==='turn-home'||m.state==='returning')return;
 if(routeTo(m,m.home)){m.state='returning';m.age=0;}else{m.state='waiting-return';m.age=0;}}
 function setStand(m,dt,focus=null){
 m.gaitBlend=Math.max(0,(m.gaitBlend??0)-dt*3.5);if(m.gaitBlend>0)applyLocomotion(m.actor,{mode:'walk',phase:m.phase,speed:0,blend:m.gaitBlend});else applyLocomotion(m.actor,{mode:'stand',phase:m.phase,speed:0,idleTime:elapsed});
 if(focus){const here=pos(m.s),yaw=Math.atan2(focus.x-here.x,focus.z-here.z);m.actor.group.rotation.y=approachAngle(m.actor.group.rotation.y,yaw,dt*2.2);}
 }
 function followRoute(m,dt){
 const a=pos(m.s),target=m.route?.[m.index];if(!target)return true;
 const d=distance(a,target);
 if(d<.025){m.index++;return m.index>=m.route.length;}
 const yaw=Math.atan2(target.x-a.x,target.z-a.z);m.actor.group.rotation.y=approachAngle(m.actor.group.rotation.y,yaw,dt*4);
 // Do not slide sideways while the torso is turning more than 55 degrees.
 const facing=Math.abs(Math.atan2(Math.sin(yaw-m.actor.group.rotation.y),Math.cos(yaw-m.actor.group.rotation.y)));
 const speed=.87*Math.max(0,1-facing/.96);
 const move=safeMove(a,target,dt,speed,obstacles,otherBodies(m.s));
 m.actor.group.position.set(move.x,0,move.z);
 if(move.moved>.0001){m.phase+=move.moved/CYCLE_METERS;m.stuck=0;m.gaitBlend=Math.min(1,(m.gaitBlend??0)+dt*3.8);applyLocomotion(m.actor,{mode:'walk',phase:m.phase,speed:speed,blend:m.gaitBlend});}
 else{m.stuck+=dt;setStand(m,dt);}
 if(move.arrived){m.index++;if(m.index>=m.route.length)return true;}
 if(m.stuck>2.5){if(!routeTo(m,m.goal,true)&&m.stuck>7){if(m.state==='outbound'){m.requestReturn=true;pair&&(pair.returning=true);}else{m.state='waiting-return';m.age=0;}}}
 return false;
 }
 function tick(dt){
 dt=Math.max(0,Math.min(.15,dt));elapsed+=dt;cooldown-=dt;
 if(!enabled||!active()){if(pair)pair.returning=true;}
 if(!pair&&cooldown<=0&&enabled&&active()){tryPair();if(!pair)cooldown=3;}
 if(pair&&pair.members.some(s=>!s.agent||!s.actor||!motions.has(s)||s.agent.phase!=='idle'))pair.returning=true;
 if(pair&&elapsed-pair.started>48)pair.returning=true; // bounded visual visit
 for(const [s,m] of [...motions]){
  if(!s.agent||s.actor!==m.actor){putBack(s,{restore:false});continue;}
  m.age+=dt;
  if(pair?.returning||m.requestReturn){const first=pair?.members.find(x=>motions.has(x));const queuedReturn=m.state==='social'&&first&&first!==s&&motions.get(first)?.state!=='social'&&s.agent.phase==='idle';if(!queuedReturn)requestHome(m);}
  if(!motions.has(s))continue;
  if(m.state==='waiting-start'){const leader=pair?.members.find(x=>x!==s&&motions.has(x)),first=leader?motions.get(leader):null;if(!first||first.state==='social'){m.state='rising';m.age=0;applyLocomotion(m.actor,{mode:'transition',phase:0,progress:0});}continue;}
  if(m.state==='rising'){
   const progress=Math.min(1,m.age/RISING);if(!clearChair(s,SLIDE*eased(progress))){m.age-=dt;continue;}setChair(s,SLIDE*eased(progress));const u=eased(progress);m.actor.group.position.set(m.seatHome.x+(m.home.x-m.seatHome.x)*u,0,m.seatHome.z+(m.home.z-m.seatHome.z)*u);
   applyLocomotion(m.actor,{mode:'transition',phase:0,progress:u});
   if(progress===1){m.state='outbound';m.age=0;if(m.requestReturn||pair?.returning)requestHome(m);}
   continue;
  }
  if(m.state==='sitting'){
   const progress=1-Math.min(1,m.age/RISING);if(!clearChair(s,SLIDE*eased(progress))){m.age-=dt;continue;}setChair(s,SLIDE*eased(progress));const u=eased(progress);m.actor.group.position.set(m.seatHome.x+(m.home.x-m.seatHome.x)*u,0,m.seatHome.z+(m.home.z-m.seatHome.z)*u);
   applyLocomotion(m.actor,{mode:'transition',phase:0,progress:u});
   if(progress<=0)putBack(s);
   continue;
  }
  if(m.state==='waiting-return'){setStand(m,dt);if(m.age>2){requestHome(m);if(m.state==='waiting-return')m.age=0;}continue;}
  if(engaged(s)){setStand(m,dt,focus(s));continue;}
  if(m.state==='outbound'){
   if(followRoute(m,dt)){m.state='social';m.age=0;setStand(m,dt);}
   continue;
  }
  if(m.state==='social'){
   const other=pair?.members.find(x=>x!==s&&motions.has(x)),focus=other?pos(other):null;
   setStand(m,dt,focus);
   // A small nod is a visual idle gesture, never generated speech.
   if(applySocialGesture&&pair?.socialAt!==null&&pair?.socialAt!==undefined&&m.gaitBlend<.005){
    const t=elapsed-pair.socialAt,turn=Math.floor(t/2.5),u=(t%2.5)/2.5,lead=pair.members[turn%2]===s,intensity=Math.sin(Math.PI*u)*(lead?.93:.72);
    applySocialGesture(m.actor,{phase:t,intensity,lead});
   }else{const head=m.actor.b?.Head;if(head){head.rotateX(Math.sin(elapsed*2.05+s.index)*.018);}}
   if(m.age>MAX_WAIT&&pair&&!pair.socialAt)pair.returning=true;
   continue;
  }
  if(m.state==='returning'){
   if(followRoute(m,dt)){m.state='turn-home';m.age=0;setStand(m,dt);}
   continue;
  }
  if(m.state==='turn-home'){
   setStand(m,dt);m.actor.group.rotation.y=approachAngle(m.actor.group.rotation.y,m.homeYaw,dt*2.6);
   const err=Math.abs(Math.atan2(Math.sin(m.homeYaw-m.actor.group.rotation.y),Math.cos(m.homeYaw-m.actor.group.rotation.y)));
   if(err<.025){m.actor.group.position.set(m.home.x,0,m.home.z);m.actor.group.rotation.y=m.homeYaw;m.state='sitting';m.age=0;}
  }
 }
 if(pair){
  if(!pair.returning&&pair.members.every(s=>motions.get(s)?.state==='social')){
   if(pair.socialAt===null)pair.socialAt=elapsed;
   if(elapsed-pair.socialAt>=SOCIAL_TIME){pair.returning=true;finishedVisits++;}
  }
  if(!pair.members.some(s=>motions.has(s))){pair=null;cooldown=4;}
 }
 }
 return {tick,hasVisit:s=>motions.has(s),isMoving:s=>motions.has(s)&&motions.get(s).state!=='waiting-start',reset:s=>putBack(s),setEnabled:v=>{enabled=!!v;if(!enabled){preferred=null;if(pair)pair.returning=true;}},requestVisit:id=>{if(!enabled||!active()||!pendingZones.includes(id)||!zones.some(z=>z.id===id))return false;preferred=id;cooldown=0;return true;},dynamicObstacles:()=>[...motions.keys()].map(s=>circleObstacle(pos(s),.44)),status:()=>({enabled,walking:[...motions.values()].filter(m=>['outbound','returning','turn-home'].includes(m.state)).length,roaming:motions.size,social:pair&&pair.members.every(s=>motions.get(s)?.state==='social')?1:0,zone:pair?.zone??null,requested:preferred,lastPlan,finishedVisits}),entries:()=>[...motions.values()].map(m=>({role:m.s.role,state:m.state,position:pos(m.s)}))};
}
