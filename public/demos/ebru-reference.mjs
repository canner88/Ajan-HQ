// Experimental CPU calibration oracle, not integrated into the Three.js solver.
// Source: Sun 2024 thesis Ch.4 Fig.4.2C (approximate visual readings), 4.3–4.5.
// Jaffer mathematical radial drop map; finite influence mass/Jacobian extension is original.
export const LAB_POINTS=Object.freeze([[0,10],[5,25],[10,33],[20,44],[30,50],[33,52]].map(Object.freeze));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function finite(v,a,b,name){if(!Number.isFinite(v)||v<a||v>b)throw new RangeError(name);return v}
// Piecewise visual digitization: not an exact raw experimental dataset, not universal chemistry.
export function labRadiusMm(t){
 t=finite(t,0,1e6,'time');
 if(t>=LAB_POINTS.at(-1)[0])return LAB_POINTS.at(-1)[1];
 for(let i=1;i<LAB_POINTS.length;i++){
  const [t1,r1]=LAB_POINTS[i],[t0,r0]=LAB_POINTS[i-1];
  if(t<=t1)return r0+(r1-r0)*(t-t0)/(t1-t0);
 }
}
export function calibratedDropRadius(finalRadius,elapsedSeconds,{durationSeconds=33}={}){
 finite(finalRadius,0,100000,'radius');finite(elapsedSeconds,0,1e6,'time');finite(durationSeconds,.05,3600,'duration');
 return finalRadius*labRadiusMm(Math.min(33,elapsedSeconds/durationSeconds*33))/52;
}
// Existing v0.20 film-flow.js growth model, for purpose-limited comparison only.
export function baselineRadius(finalRadius,elapsedSeconds,durationSeconds){
 const u=clamp(elapsedSeconds/durationSeconds,0,1);
 return finalRadius*(.18+.82*(1-(1-u)**2.4));
}
export function labGrowthError(radiusFunction){
 const diffs=LAB_POINTS.map(([t,r])=>radiusFunction(52,t,33)-r);
 return Math.sqrt(diffs.reduce((s,x)=>s+x*x,0)/diffs.length)/52;
}
// Physical dimensional reference: 1 cm/s speed × .2 cm tool / 1 cm²/s ν = 0.2.
export function reynolds({speedMmS,toolDiameterMm,kinematicViscosityM2S}){
 return finite(speedMmS,0,5000,'speed')*.001*finite(toolDiameterMm,.05,150,'diameter')*.001/finite(kinematicViscosityM2S,1e-7,.1,'viscosity');
}
export function suggestedBathViscosity(kitre,fluidity=.23){
 const k=finite(kitre,0,1,'kitre'),f=finite(fluidity,0,1,'fluidity');
 // Illustrative log mapping anchored to the published example (not actual measured gum-tragacanth).
 const base=k<=.65?2e-6*(1e-4/2e-6)**(k/.65):1e-4*(3e-4/1e-4)**((k-.65)/.35);
 return clamp(base*2**((.23-f)*1.5),1e-6,5e-4);
}
// Bounded smooth inverse mapping and exact radial area Jacobian for a compact influence disk.
// old/new/outer radii are in the same physical units. A source density must be multiplied by J
// to conserve deposited mass under area compression/expansion. The old color alone is not mass.
// This 2-D thin-film approx is only for disks fully supported inside the tray. Wall contact
// requires a separate bounded boundary adapter; never silently clip the map and call it conservative.
export function radialInverse(r,oldRadius,newRadius,outerRadius){
 finite(r,0,1e9,'r');finite(oldRadius,0,1e9,'old');finite(newRadius,0,1e9,'new');finite(outerRadius,1e-9,1e9,'outer');
 if(oldRadius>newRadius||newRadius>=outerRadius)throw new RangeError('require 0 <= old <= new < outer');
 const delta=newRadius**2-oldRadius**2;
 if(delta===0||r>=outerRadius)return {sourceR:r,jacobian:1,fresh:false};
 if(r<newRadius){
  if(oldRadius===0)return {sourceR:0,jacobian:0,fresh:true};
  const k=oldRadius/newRadius;return {sourceR:k*r,jacobian:k*k,fresh:false};
 }
 const a=(r-newRadius)/(outerRadius-newRadius);
 const w=1-a*a*(3-2*a);
 const sourceR=Math.sqrt(Math.max(0,r*r-delta*w));
 const jacobian=1+delta*3*a*(1-a)/(r*(outerRadius-newRadius));
 return {sourceR,jacobian,fresh:false};
}
export function ringRadii(radii,insert){
 finite(insert,0,1e6,'insert');
 return radii.map(x=>Math.sqrt(finite(x,0,1e6,'ring')**2+insert**2));
}
// Numerical integral of mapped area (fresh layer excluded) over whole local influence disk.
// Density J preserves original film measure under the mapping; sample integrations demonstrate it.
export function integrateMappedArea(oldR,newR,outerR,n=8192){
 let area=0;
 const dr=outerR/n;
 for(let i=0;i<n;i++){
  const r=(i+.5)*dr,a=radialInverse(r,oldR,newR,outerR);
  if(!a.fresh)area+=2*Math.PI*r*dr*a.jacobian;
 }
 return area;
}
