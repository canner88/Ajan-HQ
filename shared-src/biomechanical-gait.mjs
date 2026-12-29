import data from './gait-reference.json' with {type:'json'};
// Comfortable overground reference, not a clinical simulator. Retarget
// relative motion onto each shod avatar while preserving navigation constraints.
export const CYCLE_METERS=.62, STANCE_FRACTION=.6;
const rad=Math.PI/180, clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const phase01=p=>((Number.isFinite(p)?p:0)%1+1)%1;
const smooth=t=>t*t*(3-2*t);
export function gaitReference(phase){
 const u=phase01(phase)*50,i=Math.floor(u),t=u-i;
 return Object.fromEntries(Object.entries(data.curves).map(([k,a])=>[k,a[i]+(a[i+1]-a[i])*t]));
}
export function gaitFoot(phase){
 const p=phase01(phase),r=gaitReference(p),swing=p>=STANCE_FRACTION;
 const u=swing?(p-STANCE_FRACTION)/(1-STANCE_FRACTION):0;
 // Feet move at exactly the negative path speed during contact.
 // Swing lift follows the measured knee-flexion waveform with soft endpoints.
 const knee=clamp((r.knee_flexion-10)/52,0,1);
 const lift=swing?.083*Math.sin(Math.PI*u)*(.55+.45*knee):0;
 const z=swing?CYCLE_METERS*STANCE_FRACTION*(smooth(u)-.5):CYCLE_METERS*(STANCE_FRACTION*.5-p);
 const pitch=clamp((r.ankle_dorsiflexion-3)*rad*.44,-.105,.105);
 const turnout=clamp((r.foot_progression-10)*rad*.35,-.06,.06);
 return {z,y:lift,pitch,turnout,knee,kneeDegrees:r.knee_flexion,stance:!swing,phase:p};
}
export function gaitTorso(phase){
 const r=gaitReference(phase);
 return {counterYaw:clamp(-r.pelvic_rotation*rad*.56,-.075,.075),
         side:clamp(r.pelvic_obliquity*rad*.45,-.048,.048),
         shift:clamp(r.pelvic_obliquity*.002,-.012,.012),
         lean:clamp((r.pelvic_tilt-10.4)*rad*.55,-.025,.025)};
}
