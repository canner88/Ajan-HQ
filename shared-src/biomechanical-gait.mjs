import data from './gait-reference.json' with {type:'json'};
// Comfortable overground reference, not a clinical simulator. Retarget
// relative motion onto each shod avatar while preserving navigation constraints.
export const CYCLE_METERS=.88, STANCE_FRACTION=.6;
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

// Travel phase follows metres actually moved, including shortened stride near
// furniture. Re-time the support leg on a stride change to preserve its
// longitudinal target as closely as possible instead of scaling a moving pose.
export const OPEN_WALK_RADIUS=.55,SHORT_STRIDE=.68,OPEN_WALK_SPEED=.87,SHORT_WALK_SPEED=.62;
export function advanceTravelPhase(phase,metres,stride=1,previousStride=stride){
 let q=Number.isFinite(phase)?phase:.25;const scale=clamp(Number.isFinite(stride)?stride:1,.35,1),old=clamp(Number.isFinite(previousStride)?previousStride:scale,.35,1);
 if(Math.abs(scale-old)>.0001){const a=phase01(q),b=phase01(q+.5),support=a<STANCE_FRACTION&&b<STANCE_FRACTION?Math.min(a,b):a<STANCE_FRACTION?a:b;const next=clamp(STANCE_FRACTION*.5-(old/scale)*(STANCE_FRACTION*.5-support),0,STANCE_FRACTION-1e-6);q+=next-support;}
 return q+Math.max(0,Number.isFinite(metres)?metres:0)/(CYCLE_METERS*scale);
}

// Measured physical envelope caps for broad stock rigs, from actual skinned
// vertex QA. Same frame timing/foot targets; slower short steps maintain cadence.
const GAIT_PROFILES=Object.freeze({'agent-model-04':Object.freeze({open:.80,short:.36}),'agent-model-09':Object.freeze({open:.92,short:.48}),'agent-model-08':Object.freeze({open:1,short:.64}),'agent-model-10':Object.freeze({open:1,short:.64}),'agent-model-14':Object.freeze({open:1,short:.64})});
const DEFAULT_PROFILE=Object.freeze({open:1,short:SHORT_STRIDE});
export const gaitClearanceProfile=name=>GAIT_PROFILES[name]??DEFAULT_PROFILE;
