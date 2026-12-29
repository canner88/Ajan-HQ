// Room amenities are visual-only local actions, never provider commands.
// The physical anchors reuse existing furniture footprints.
export const AMENITIES=Object.freeze([
 Object.freeze({id:'bistro-coffee',kind:'coffee',zone:'bistro',label:'Kahve hazırla',anchor:[-7.354,1.02,8.23],footprint:'bistro-counter',duration:2600,cooldown:3400}),
 Object.freeze({id:'library-book',kind:'read',zone:'library',label:'Kitabı aç',anchor:[3.45,.76,6.05],footprint:'library-desk',duration:2200,cooldown:3000}),
 Object.freeze({id:'garden-water',kind:'water',zone:'winter-garden',label:'Bitkileri sula',anchor:[3.75,.81,9.41],footprint:'garden-console',effectAnchor:[7.26,1.16,10.03],effectFootprint:'garden-plant-east1',duration:2400,cooldown:3200}),
 Object.freeze({id:'meeting-bell',kind:'bell',zone:'meeting',label:'Toplantı zili',anchor:[4.4,.80,4.40],footprint:'meeting-table',duration:1250,cooldown:2200})
]);
export const amenityById=id=>AMENITIES.find(a=>a.id===id);
const timeOK=t=>Number.isFinite(t)&&t>=0;
/** Small local state machine. Callback notification is not proof of an agent
 * visit or a provider action. The caller owns any visual group visit request. */
export function createAmenityActions(emit=()=>{}){
 const states=new Map();
 function activate(id,now){const a=amenityById(id);if(!a||!timeOK(now))return {ok:false,reason:'invalid'};const old=states.get(id);if(old&&now<old.cooldownUntil)return {ok:false,reason:'cooldown'};
  const state={id,startedAt:now,endsAt:now+a.duration,cooldownUntil:now+a.cooldown};states.set(id,state);const event={kind:a.kind,zone:a.zone};let callbackOk=true;
  try{emit(event)}catch{callbackOk=false;}return {ok:true,event,callbackOk};
 }
 function frame(id,now){const a=amenityById(id),s=states.get(id);if(!a||!s||!timeOK(now)||now<s.startedAt||now>=s.endsAt)return {active:false,progress:0};return {active:true,progress:(now-s.startedAt)/(s.endsAt-s.startedAt)};}
 function status(now){return AMENITIES.map(a=>({id:a.id,kind:a.kind,zone:a.zone,...frame(a.id,now),cooldown:Math.max(0,(states.get(a.id)?.cooldownUntil??now)-now)}));}
 return {activate,frame,status,reset:()=>states.clear()};
}
