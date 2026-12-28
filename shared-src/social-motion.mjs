// A visual gaze controller, not an inference of the agent's thoughts or work.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function gazeTarget(direction){
 if(!direction||![direction.x,direction.y,direction.z].every(Number.isFinite))return {yaw:0,pitch:0};
 const horizontal=Math.hypot(direction.x,direction.z);
 if(horizontal<.01)return {yaw:0,pitch:0};
 return {yaw:clamp(Math.atan2(direction.x,direction.z),-.47,.47),pitch:clamp(-Math.atan2(direction.y,horizontal),-.13,.13)};
}
export function socialStep(previous,focus,dt,t,phase=0){
 const prev=previous??{yaw:0,pitch:0,weight:0};
 const alpha=1-Math.exp(-Math.max(0,Math.min(.3,dt))*4.8),target=focus?gazeTarget(focus.direction):{yaw:0,pitch:0};
 const level=focus?.speaking?clamp(focus.level??0,0,1):0;
 const nod=focus?.speaking?Math.sin(t*3.2+phase)*.018*level:0;
 return {yaw:prev.yaw+(target.yaw-prev.yaw)*alpha,pitch:prev.pitch+(target.pitch+nod-prev.pitch)*alpha,weight:prev.weight+((focus?1:0)-prev.weight)*alpha};
}
// Converted Rocketbox shoulders descend from Neck; rotating Neck moves hands.
// Head-only correction preserves desk contact and planted soles.
export const socialOffsets=s=>({Head:{yaw:s.yaw,pitch:s.pitch}});
