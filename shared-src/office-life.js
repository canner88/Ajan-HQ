import {officeIntent} from './office-routine.mjs';
import {advanceTravelPhase,OPEN_WALK_RADIUS,SHORT_STRIDE,OPEN_WALK_SPEED,SHORT_WALK_SPEED,gaitClearanceProfile} from './biomechanical-gait.mjs';
import * as THREE from 'three';
import {boxRect,walkable,bounds} from './walk.mjs';
import {BODY_RADIUS,MIN_AGENT_DISTANCE,findRoute,safeMove,segmentClear,circleObstacle,rectOverlap,pairSpots,approachAngle,distance} from './crowd-motion.mjs';
// Visual behavioral simulation. OpenBot's actual activity is separate; these
// independent visits never send messages, run tasks or claim real meetings.
const SLIDE=.94,RISING=1.15,SOCIAL_TIME=7.5,MAX_WAIT=21;
const ambientTypes=Object.freeze({coffee:'coffee-break',meal:'meal-break',book:'quiet-break',plant:'quiet-break',rest:'rest-break',meeting:'social-visit'});
const ambientDuration=Object.freeze({'coffee-break':8.5,'meal-break':10.5,'quiet-break':9,'rest-break':11,'social-visit':SOCIAL_TIME});
function ambientActivity(zone,solo,intent){const type=ambientTypes[intent?.type]??(solo?(['coffee','bistro'].includes(zone)?'coffee-break':['archive','library','winter-garden'].includes(zone)?'quiet-break':'rest-break'):'social-visit');return {type,simulated:true,evidence:'local-visual-visit',actualMeeting:false,actualConversation:false,duration:ambientDuration[type]};}
const local=(s,x=0,z=.87)=>{const p=new THREE.Vector3(x,0,z);s.g.localToWorld(p);return {x:p.x,z:p.z}};
const eased=t=>t*t*(3-2*t);
// Object3D.attach decomposes the preserved quaternion into Euler XYZ. For
// headings near pi it may return x,z=pi and y near zero, despite the body
// actually facing -Z. Always recover the anatomical +Z direction from the
// quaternion and use a pure Y rotation: editing just Euler.y can invert it.
const bodyYaw=group=>{const f=new THREE.Vector3(0,0,1).applyQuaternion(group.quaternion);return Math.atan2(f.x,f.z)};
const setBodyYaw=(group,yaw)=>group.rotation.set(0,yaw,0);
const pos=s=>{const p=s.actor.group.getWorldPosition(new THREE.Vector3());return {x:p.x,z:p.z}};
const chairRect=(s,shift)=>{const p=local(s,0,.96+shift);return boxRect(p.x,p.z,.72,.88)};
const sweepRect=(a,b)=>({xmin:Math.min(a.xmin,b.xmin),xmax:Math.max(a.xmax,b.xmax),zmin:Math.min(a.zmin,b.zmin),zmax:Math.max(a.zmax,b.zmax)});
function chairShift(s,amount){
 if(!s.chairParts||!s.chairObstacle)return;
 for(const item of s.chairParts)item.mesh.position.z=item.z+amount;
 Object.assign(s.chairObstacle,chairRect(s,amount));
}
export function createOfficeLife({scene,stations,obstacles,zones,applyLocomotion,applyPose,applySocialGesture=null,player=()=>null,engaged=()=>false,active=()=>true,onChairShift=()=>{},focus=()=>null,permitIdleVisit=()=>true,onVisitStart=()=>{},rankPeople=x=>x,rankZones=(_s,x)=>x,preferSolo=()=>false,allowSolo=false,onSocialStart=()=>{},onVisitEnd=()=>{},maxGroups=1,maxMovers=2,spawnInterval=3.2,routine=null}){
 const motions=new Map(),groups=new Map();
 const groupLimit=Math.max(1,Math.min(4,Math.floor(Number(maxGroups)||1))),moverLimit=Math.max(1,Math.min(6,Math.floor(Number(maxMovers)||2)));
 const spawnGap=Math.max(1.8,Math.min(12,Number(spawnInterval)||3.2));
 let elapsed=0,cooldown=2.3,sequence=0,visitId=0,enabled=true,finishedVisits=0,preferred=null,intentRequest=null,lastPlan={};
 const all=()=>[...stations.values()];
 const humans=()=>all().filter(s=>s.actor&&s.agent&&s.actor.group.visible);
 const pendingZones=['lounge','meeting','design','archive','tech','coffee','bistro','library','living','winter-garden'];
 const groupOf=m=>groups.get(m?.groupId);
 function reservedGoals(exceptGroup){
  return [...groups.values()].filter(g=>g.id!==exceptGroup).flatMap(g=>g.goals);
 }
 function reservedChairs(s){
  return [...motions.values()].filter(m=>m.s!==s).map(m=>m.chairSweep??m.chairTarget);
 }
 function otherBodies(s,includeGoals=false){
  const list=humans().filter(x=>x!==s).map(x=>({...pos(x),distance:MIN_AGENT_DISTANCE}));
  if(includeGoals)for(const goal of reservedGoals(motions.get(s)?.groupId))list.push({...goal,distance:MIN_AGENT_DISTANCE});
  const p=player();if(p)list.push({...p,distance:.70});return list;
 }
 function eligible(s,manual=false){
  return s.actor&&s.agent&&s.actor.group.visible&&s.agent.phase==='idle'&&s.agent.source!=='dot-explicit-lifecycle'&&s.agent.name!=='boss'&&!engaged(s)&&s.chairObstacle&&s.chairParts&&!motions.has(s)&&![...groups.values()].some(g=>g.members.includes(s))&&(manual===true||preferred!==null||intentRequest!==null||permitIdleVisit(s));
 }
 function slidePlan(s){
  const target=chairRect(s,SLIDE),old=s.chairObstacle,sweep=sweepRect(old,target);
  if(target.xmin<bounds.xmin+.03||target.xmax>bounds.xmax-.03||target.zmin<bounds.zmin+.03||target.zmax>bounds.zmax-.03||obstacles.some(o=>o!==old&&rectOverlap(sweep,o,0))||reservedChairs(s).some(o=>rectOverlap(sweep,o,0)))return null;
  // A rolling chair must not sweep through any visible body or reserved spot.
  for(const p of otherBodies(s,true))if(rectOverlap(sweep,circleObstacle(p,.26),0))return null;
  return {s,target,sweep,seatHome:local(s),home:local(s,0,1.0)};
 }
 function setChair(s,amount){chairShift(s,amount);onChairShift(s,amount)}
 function clearChair(s,amount,next){
  const r=sweepRect(s.chairObstacle,chairRect(s,amount));
  if(reservedChairs(s).some(o=>rectOverlap(r,o,0)))return false;
  return !otherBodies(s,true).some(p=>rectOverlap(r,circleObstacle(p,.26),0)||(next&&distance(next,p)<(p.distance??MIN_AGENT_DISTANCE)-1e-6));
 }
 function plannedObstacles(plans){
  const base=obstacles.map(o=>plans.find(h=>h.s.chairObstacle===o)?.target??o);
  // Other groups may still be sliding chairs; their future positions are
  // reserved as well as their current obstacle footprints.
  for(const m of motions.values())if(['waiting-start','rising'].includes(m.state))base.push(m.chairSweep??m.chairTarget);
  for(const g of reservedGoals())base.push(circleObstacle(g,MIN_AGENT_DISTANCE-BODY_RADIUS-.00001));
  return base;
 }
 function markReturning(group,reason){
  if(!group||group.returning)return;group.returning=true;group.reason=reason;
 }
 const intentView=i=>i?{type:i.type,label:i.label,source:i.source,daypart:i.daypart??null,daypartLabel:i.daypartLabel??null,simulated:true}:null;
 function notifyEnd(g,completed){
  if(g.endNotified)return;g.endNotified=true;
  if(completed)finishedVisits++;if(g.intent?.source==='routine')routine?.mark(g.intent,completed?'completed':'preempted');
  onVisitEnd(g.members,g.zone,!!g.solo,{groupId:g.id,completed,reason:g.reason??(completed?'visit-completed':'cancelled'),intent:intentView(g.intent),activity:{...g.activity},simulated:true});
 }
 function beginGroup(zone,plans,goals,routes,solo,intent=null){
  const routeLengths=routes.map(route=>route.slice(1).reduce((d,p,i)=>d+distance(route[i],p),0));const travelTimes=routeLengths.map((d,i)=>d/(SHORT_WALK_SPEED*gaitClearanceProfile(plans[i].s.actor.name).short/SHORT_STRIDE));const budget=Math.max(48,Math.min(120,travelTimes.reduce((a,b)=>a+b,0)+RISING*plans.length+SOCIAL_TIME+16));const partnerWait=Math.max(MAX_WAIT,Math.min(60,(travelTimes[1]??0)+12));
  const activity=ambientActivity(zone.id,solo,intent);const g={activity,budget:budget+activity.duration-SOCIAL_TIME,partnerWait,id:'visit-'+(++visitId),zone:zone.id,members:plans.map(h=>h.s),memberIds:plans.map(h=>h.s.agent.id??h.s.role),goals:goals.map(p=>({...p})),started:elapsed,socialAt:null,returning:false,solo,endNotified:false,reason:null,intent};
  groups.set(g.id,g);sequence++;if(preferred===zone.id)preferred=null;if(intent?.source==='interactive')intentRequest=null;if(intent?.source==='routine')routine?.mark(intent,'started');
  for(let i=0;i<plans.length;i++){
   const h=plans[i],s=h.s,actor=s.actor;scene.attach(actor.group);
   const homeYaw=bodyYaw(actor.group);setBodyYaw(actor.group,homeYaw);onVisitStart(s);
   motions.set(s,{s,actor,groupId:g.id,chairTarget:h.target,chairSweep:h.sweep,nextReplanAt:0,home:h.home,seatHome:h.seatHome,homeYaw,goal:goals[i],route:routes[i],index:1,state:i===0?'rising':'waiting-start',age:0,phase:.25,stuck:0,gaitBlend:0,travelSpeed:0,stride:gaitClearanceProfile(actor.name).short,wide:false,wasTurning:false,requestReturn:false});
  }
  return true;
 }
 function soloSpot(waypoint,obs,occupied){const [x,z]=waypoint;for(const dx of [0,.25,-.25,.5,-.5])for(const dz of [0,.25,-.25,.5,-.5]){const p={x:x+dx,z:z+dz};if(walkable(p.x,p.z,obs,BODY_RADIUS)&&occupied.every(o=>distance(p,o)>=MIN_AGENT_DISTANCE))return p}return null}
 function trySolo(plans,available,intent=null){
  if(!allowSolo||preferred!==null||intent?.solo===false||!plans.length||motions.size>=moverLimit)return false;
  // Bound planning to the leading three candidates and available zones.
  for(const h of plans.filter(h=>!intent?.agentId||h.s.agent.id===intent.agentId).slice(0,3)){
   const s=h.s,obs=plannedObstacles([h]),occupied=[...humans().filter(x=>x!==s).map(pos),...reservedGoals()],p=player();if(p)occupied.push(p);
   for(const zone of available){
    const goal=intent?soloSpot(zone.waypoint,obs,occupied):pairSpots(zone.waypoint,obs,occupied)?.[0];if(!goal)continue;const route=findRoute(h.home,goal,obs);
    if(!route||!walkable(h.home.x,h.home.z,obs,BODY_RADIUS))continue;
    lastPlan.reason='solo visit planned';return beginGroup(zone,[h],[goal],[route],true,intent);
   }
  }return false;
 }
 function tryGroup(){
  if(!enabled||!active()||groups.size>=groupLimit||motions.size>=moverLimit)return false;
  let availablePeople=rankPeople(humans().filter(eligible));if(intentRequest?.agentId)availablePeople=[...availablePeople].sort((a,b)=>Number(b.agent.id===intentRequest.agentId)-Number(a.agent.id===intentRequest.agentId));let candidates=availablePeople.map(slidePlan).filter(Boolean).slice(0,6);
  lastPlan={eligible:availablePeople.length,slideable:candidates.length,reason:'need participants',attempted:0};
  if(!candidates.length)return false;
  const usedZones=new Set([...groups.values()].map(g=>g.zone));
  let intent=intentRequest,available=(preferred?[preferred]:intent?intent.zoneIds:pendingZones).map(id=>zones.find(z=>z.id===id)).filter(z=>z&&!usedZones.has(z.id));
  if(!available.length){lastPlan.reason='no unreserved zone';return false}
  if(!preferred&&!intent&&routine&&allowSolo){const due=candidates.map(h=>({h,plan:routine.plan(h.s.agent,available,{connected:active()})})).find(x=>x.plan);if(due){intent=due.plan;candidates=[due.h,...candidates.filter(h=>h!==due.h)];available=intent.zoneIds.map(id=>available.find(z=>z.id===id)).filter(Boolean)}}
  if(!preferred&&!intent)available=rankZones(candidates[0].s,available);
  if(intent?.solo===true)return trySolo(candidates,available,intent);
  if(!intent&&(candidates.length===1||preferSolo(candidates[0].s)||moverLimit-motions.size<2)&&trySolo(candidates,available))return true;
  if(candidates.length<2||moverLimit-motions.size<2)return false;
  let attempted=0;
  for(let k=0;k<available.length;k++){
   const zone=available[groupLimit===1?(sequence+k)%available.length:k];
   for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
    lastPlan.attempted=++attempted;if(attempted>10){sequence++;return groupLimit>1&&!intent?trySolo(candidates,available):false}
    const a=candidates[i],b=candidates[j];if(intent?.agentId&&a.s.agent.id!==intent.agentId&&b.s.agent.id!==intent.agentId)continue;const plans=[a,b],obs=plannedObstacles(plans);
    if(rectOverlap(a.sweep,b.sweep,0)){lastPlan.reason='chair swept paths conflict';continue}
    const occupied=[...humans().filter(s=>s!==a.s&&s!==b.s).map(pos),...reservedGoals()],p=player();if(p)occupied.push(p);
    const goals=pairSpots(zone.waypoint,obs,occupied);
    if(!goals){lastPlan.reason='no separated destination';continue}
    if(distance(a.home,goals[1])+distance(b.home,goals[0])<distance(a.home,goals[0])+distance(b.home,goals[1]))goals.reverse();
    const routes=plans.map((h,i)=>findRoute(h.home,goals[i],obs));
    if(routes.some(r=>!r)){lastPlan.reason='no clearance route';continue}
    if(plans.some(h=>!walkable(h.home.x,h.home.z,obs,BODY_RADIUS))){lastPlan.reason='home clearance';continue}
    lastPlan.reason='visit planned';return beginGroup(zone,plans,goals,routes,false,intent);
   }
  }
  return groupLimit>1&&!intent?trySolo(candidates,available):false;
 }
 function putBack(s,{restore=true}={}){
  const m=motions.get(s),g=groupOf(m);motions.delete(s);if(s.chairParts)setChair(s,0);
  if(restore&&s.actor){s.g.attach(s.actor.group);s.actor.group.position.set(0,0,.87);s.actor.group.rotation.set(0,Math.PI,0);applyPose(s.actor,'idleA');s.actor.motionStatus=undefined;s.actor.transition=null;s.actor.socialState=null;s.actor.last=0}
  markReturning(g,'member-returned');
 }
 function routeTo(m,goal,dynamicOnly=false){
  const a=pos(m.s),others=otherBodies(m.s,true);
  let route=findRoute(a,goal,[...obstacles,...others.filter(o=>distance(a,o)>.89&&distance(goal,o)>.89).map(o=>circleObstacle(o,(o.distance??MIN_AGENT_DISTANCE)-BODY_RADIUS-.00001))]);
  if(!route&&!dynamicOnly)route=findRoute(a,goal,obstacles);
  if(!route)return false;m.route=route;m.index=1;m.goal=goal;m.stuck=0;return true;
 }
 function requestHome(m){
  if(m.state==='waiting-start'){putBack(m.s);return}if(m.state==='rising'){m.requestReturn=true;return}
  if(m.state==='waiting-return'&&m.age<2)return;if(m.state==='sitting'||m.state==='turn-home'||m.state==='returning')return;
  if(routeTo(m,m.home)){m.state='returning';m.age=0}else{m.state='waiting-return';m.age=0}
 }
 function setStand(m,dt,focus=null){
  m.gaitBlend=Math.max(0,(m.gaitBlend??0)-dt*3.5);if(m.gaitBlend>0)applyLocomotion(m.actor,{mode:'walk',phase:m.phase,speed:0,blend:m.gaitBlend});else applyLocomotion(m.actor,{mode:'stand',phase:m.phase,speed:0,idleTime:elapsed});
  if(focus){const here=pos(m.s),yaw=Math.atan2(focus.x-here.x,focus.z-here.z);setBodyYaw(m.actor.group,approachAngle(bodyYaw(m.actor.group),yaw,dt*2.2))}
 }
 function travelBodies(m,wide){
  const extra=wide?OPEN_WALK_RADIUS-BODY_RADIUS:0,list=humans().filter(s=>s!==m.s).map(s=>{const moving=motions.get(s),otherExtra=moving?.wide&&['outbound','returning'].includes(moving.state)?OPEN_WALK_RADIUS-BODY_RADIUS:0;return {...pos(s),distance:MIN_AGENT_DISTANCE+extra+otherExtra}});
  for(const goal of reservedGoals(m.groupId))list.push({...goal,distance:MIN_AGENT_DISTANCE+extra});const p=player();if(p)list.push({...p,distance:.70+extra});return list;
 }
 function followRoute(m,dt){
  const a=pos(m.s),target=m.route?.[m.index];if(!target)return true;const d=distance(a,target);
  if(d<.003){m.index++;return m.index>=m.route.length}
  const yaw=Math.atan2(target.x-a.x,target.z-a.z),before=bodyYaw(m.actor.group),after=approachAngle(before,yaw,dt*3.2);setBodyYaw(m.actor.group,after);
  const facing=Math.abs(Math.atan2(Math.sin(yaw-after),Math.cos(yaw-after)));
  // Walking and body heading must agree. Larger corners are deliberate small
  // in-place steps, not sideways translating feet or a rigid fast pivot.
  if(facing>.025){m.travelSpeed=Math.max(0,m.travelSpeed-dt*2.2);m.wide=false;m.wasTurning=true;m.turnPhase=(m.turnPhase??m.phase)+Math.abs(Math.atan2(Math.sin(after-before),Math.cos(after-before)))*.4;applyLocomotion(m.actor,{mode:'walk',phase:m.turnPhase,blend:.30,speed:0});return false}
  const clearance=gaitClearanceProfile(m.actor.name);if(m.wasTurning){m.phase=.25;m.stride=clearance.short;m.wasTurning=false;m.travelSpeed=0}
  const look=Math.min(d,.42),peek={x:a.x+(target.x-a.x)*look/d,z:a.z+(target.z-a.z)*look/d},wideBodies=travelBodies(m,true);
  let wide=segmentClear(a,peek,obstacles,OPEN_WALK_RADIUS)&&wideBodies.every(p=>distance(a,p)>=p.distance+.025&&distance(peek,p)>=p.distance+.025);
  let stride=wide?clearance.open:clearance.short,r=wide?OPEN_WALK_RADIUS:BODY_RADIUS,cap=wide?OPEN_WALK_SPEED*clearance.open:SHORT_WALK_SPEED*clearance.short/SHORT_STRIDE;
  m.wide=wide;const desired=Math.min(cap,Math.sqrt(Math.max(0,2*1.8*d)));m.travelSpeed=Math.min(cap,m.travelSpeed+dt*1.65);const speed=Math.min(m.travelSpeed,desired);
  let move=safeMove(a,target,dt,speed,obstacles,travelBodies(m,wide),{r});if(wide&&move.moved<.0001){wide=false;m.wide=false;stride=clearance.short;r=BODY_RADIUS;move=safeMove(a,target,dt,Math.min(speed,SHORT_WALK_SPEED*clearance.short/SHORT_STRIDE),obstacles,travelBodies(m,false),{r})}m.actor.group.position.set(move.x,0,move.z);
  if(move.moved>.0001){m.phase=advanceTravelPhase(m.phase,move.moved,stride,m.stride);m.stride=stride;m.stuck=0;m.gaitBlend=stride;applyLocomotion(m.actor,{mode:'walk',phase:m.phase,speed:move.moved/Math.max(dt,.001),blend:stride})}
  else{m.travelSpeed=0;m.wide=false;m.stuck+=dt;setStand(m,dt)}
  if(distance(move,target)<.003){m.index++;if(m.index>=m.route.length){m.travelSpeed=0;m.wide=false;return true}}
  if(m.stuck>2.5&&elapsed>=m.nextReplanAt){m.nextReplanAt=elapsed+1.2;if(!routeTo(m,m.goal,true)&&m.stuck>7){if(m.state==='outbound'){m.requestReturn=true;markReturning(groupOf(m),'route-blocked')}else{m.state='waiting-return';m.age=0}}}
  return false;
 }
 function tick(dt){
  dt=Math.max(0,Math.min(.15,dt));elapsed+=dt;cooldown-=dt;if(intentRequest&&(elapsed>=intentRequest.expiresAt||!enabled||!active()))intentRequest=null;
  if(!enabled||!active())for(const g of groups.values())markReturning(g,'inactive');
  if(groups.size<groupLimit&&motions.size<moverLimit&&cooldown<=0&&enabled&&active()){const started=tryGroup();cooldown=started?spawnGap:3}
  for(const g of groups.values()){
   if(g.members.some(s=>!s.agent||!s.actor||!motions.has(s)||s.agent.phase!=='idle'||s.agent.source==='dot-explicit-lifecycle'))markReturning(g,'member-unavailable');
   // A user's live conversation supersedes ambient social dialogue. Stop its
   // visual/audio callback immediately, but keep physical movement safe.
   if(g.members.some(engaged))markReturning(g,'live-interaction');
   if(elapsed-g.started>g.budget)markReturning(g,'visit-timeout');
   if(g.returning&&!g.endNotified)notifyEnd(g,false);
  }
  for(const [s,m] of [...motions]){
   if(!s.agent||s.actor!==m.actor){putBack(s,{restore:false});continue}
   const g=groupOf(m);m.age+=dt;
   if(g?.returning||m.requestReturn){const first=g?.members.find(x=>motions.has(x));const queuedReturn=m.state==='social'&&first&&first!==s&&motions.get(first)?.state!=='social'&&s.agent.phase==='idle';if(!queuedReturn)requestHome(m)}
   if(!motions.has(s))continue;
   if(m.state==='waiting-start'){const leader=g?.members.find(x=>x!==s&&motions.has(x)),first=leader?motions.get(leader):null;if(!first||first.state==='social'){m.state='rising';m.age=0;applyLocomotion(m.actor,{mode:'transition',phase:0,progress:0})}continue}
   if(m.state==='rising'){
    const progress=Math.min(1,m.age/RISING),u=eased(progress),next={x:m.seatHome.x+(m.home.x-m.seatHome.x)*u,z:m.seatHome.z+(m.home.z-m.seatHome.z)*u};
    if(!clearChair(s,SLIDE*u,next)){m.age-=dt;continue}setChair(s,SLIDE*u);m.actor.group.position.set(next.x,0,next.z);applyLocomotion(m.actor,{mode:'transition',phase:0,progress:u});
    if(progress===1){m.state='outbound';m.age=0;if(m.requestReturn||g?.returning)requestHome(m)}continue;
   }
   if(m.state==='sitting'){
    const progress=1-Math.min(1,m.age/RISING),u=eased(progress),next={x:m.seatHome.x+(m.home.x-m.seatHome.x)*u,z:m.seatHome.z+(m.home.z-m.seatHome.z)*u};
    if(!clearChair(s,SLIDE*u,next)){m.age-=dt;continue}setChair(s,SLIDE*u);m.actor.group.position.set(next.x,0,next.z);applyLocomotion(m.actor,{mode:'transition',phase:0,progress:u});if(progress<=0)putBack(s);continue;
   }
   if(m.state==='waiting-return'){setStand(m,dt);if(m.age>2){requestHome(m);if(m.state==='waiting-return')m.age=0}continue}
   if(active()&&s.agent.phase==='idle'&&engaged(s)&&!['rising','sitting','turn-home','waiting-start'].includes(m.state)){setStand(m,dt,focus(s));continue}
   if(m.state==='outbound'){if(followRoute(m,dt)){m.state='social';m.age=0;setStand(m,dt)}continue}
   if(m.state==='social'){
    const other=g?.members.find(x=>x!==s&&motions.has(x)),focus=other?pos(other):null;
    setStand(m,dt,focus);
    if(other&&applySocialGesture&&!g?.returning&&g?.socialAt!==null&&g?.socialAt!==undefined&&m.gaitBlend<.005){
     const t=elapsed-g.socialAt,turn=Math.floor(t/2.5),u=(t%2.5)/2.5,lead=g.members[turn%2]===s,intensity=Math.sin(Math.PI*u)*(lead?.93:.72);applySocialGesture(m.actor,{phase:t,intensity,lead})
    }else{const head=m.actor.b?.Head;if(head)head.rotateX(Math.sin(elapsed*2.05+s.index)*.018)}
    if(m.age>(g?.partnerWait??MAX_WAIT)&&g&&g.socialAt===null)markReturning(g,'partner-timeout');continue;
   }
   if(m.state==='returning'){if(followRoute(m,dt)){m.state='turn-home';m.age=0;setStand(m,dt)}continue}
   if(m.state==='turn-home'){
    setStand(m,dt);setBodyYaw(m.actor.group,approachAngle(bodyYaw(m.actor.group),m.homeYaw,dt*2.6));
    const err=Math.abs(Math.atan2(Math.sin(m.homeYaw-bodyYaw(m.actor.group)),Math.cos(m.homeYaw-bodyYaw(m.actor.group))));
    if(err<.025&&!otherBodies(s,true).some(p=>distance(m.home,p)<(p.distance??MIN_AGENT_DISTANCE)-1e-6)){m.actor.group.position.set(m.home.x,0,m.home.z);setBodyYaw(m.actor.group,m.homeYaw);m.state='sitting';m.age=0}
   }
  }
  for(const g of [...groups.values()]){
   if(!g.returning&&g.members.every(s=>motions.get(s)?.state==='social')){
    if(g.socialAt===null){g.socialAt=elapsed;if(g.intent?.source==='routine')routine?.mark(g.intent,'arrived');onSocialStart(g.members,g.zone,!!g.solo,{groupId:g.id,completed:false,reason:'arrival',intent:intentView(g.intent),activity:{...g.activity},simulated:true})}
    if(elapsed-g.socialAt>=g.activity.duration){markReturning(g,'visit-completed');notifyEnd(g,true)}
   }
   if(!g.members.some(s=>motions.has(s))){notifyEnd(g,false);groups.delete(g.id);if(groupLimit===1)cooldown=4}
  }
 }
 const summaries=()=>[...groups.values()].map(g=>({id:g.id,zone:g.zone,solo:g.solo,memberIds:[...g.memberIds],social:!g.returning&&g.members.length===2&&g.members.every(s=>motions.get(s)?.state==='social'),returning:g.returning,activity:{...g.activity},simulated:true,intent:intentView(g.intent)}));
 return {
  tick,hasVisit:s=>motions.has(s),isMoving:s=>motions.has(s)&&motions.get(s).state!=='waiting-start',
  reset:s=>putBack(s),
  setEnabled:v=>{enabled=!!v;if(!enabled){preferred=null;intentRequest=null;for(const g of groups.values())markReturning(g,'disabled')}},
  requestVisit:id=>{if(!enabled||!active()||!pendingZones.includes(id)||!zones.some(z=>z.id===id))return false;preferred=id;intentRequest=null;cooldown=0;return true},
  requestIntent:(type,options={})=>{const intent=officeIntent(type,options);if(!intent||!enabled||!active()||(intent.solo&&!allowSolo)||!intent.zoneIds.some(id=>zones.some(z=>z.id===id))||intent.agentId&&!humans().some(s=>s.agent.id===intent.agentId&&eligible(s,true)))return false;preferred=null;intentRequest={...intent,expiresAt:elapsed+45};cooldown=0;return true},
  dynamicObstacles:()=>[...motions.values()].map(m=>circleObstacle(pos(m.s),m.wide?OPEN_WALK_RADIUS:BODY_RADIUS)),
  status:()=>{const rows=summaries();return {enabled,walking:[...motions.values()].filter(m=>['outbound','returning','turn-home'].includes(m.state)).length,roaming:motions.size,solo:rows.some(g=>g.solo),social:rows.filter(g=>g.social).length,zone:rows[0]?.zone??null,groups:rows,requested:preferred??intentRequest?.zoneIds[0]??null,requestedIntent:intentView(intentRequest),routine: routine?.current?.()??null,lastPlan,finishedVisits}},
  entries:()=>[...motions.values()].map(m=>({role:m.s.role,state:m.state,position:pos(m.s),groupId:m.groupId,attention:engaged(m.s)?'local-interaction':groupOf(m)?.returning?'safe-return':m.state==='social'?groupOf(m)?.activity.type:'ambient-travel',activity:{...groupOf(m)?.activity},simulated:true,intent:intentView(groupOf(m)?.intent)}))
 };
}
