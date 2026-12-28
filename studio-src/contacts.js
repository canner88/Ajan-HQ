import * as THREE from 'three';
import {applyPose,applyBlend,MOTION_STATES} from './human.js';
import {TABLE,KEYBOARD,ACCESSORIES,inside,playerClear} from './collision-math.mjs';
export {playerClear};
function points(actor,desk,step=3){
 desk.updateMatrixWorld(true);actor.root.updateMatrixWorld(true);const inv=desk.matrixWorld.clone().invert(),p=new THREE.Vector3(),out=[];
 actor.root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;mesh.skeleton.update();const tr=inv.clone().multiply(mesh.matrixWorld),count=mesh.geometry.attributes.position.count;for(let i=0;i<count;i+=step){mesh.getVertexPosition(i,p);p.applyMatrix4(tr);out.push(p.clone())}});
 return out
}
export function fitContacts(actor,desk){
 const report={poses:0,sampled:0,table:0,keyboard:0,chairBack:0,seat:0,accessories:0,backZ:1.27,seatY:.45};
 let back=-Infinity,seat=Infinity;const clouds=[];report.byPose={};
 function capture(name,pts){report.poses++;report.sampled+=pts.length;clouds.push([name,pts]);for(const p of pts){if(Math.abs(p.x)<.245&&p.y>.5&&p.y<1.03&&p.z>.87)back=Math.max(back,p.z);if(Math.abs(p.x)<.245&&Math.abs(p.z-.96)<.245&&p.y>.20&&p.y<.68)seat=Math.min(seat,p.y)}}
 for(const name of Object.keys(actor.poses)){applyPose(actor,name);capture(name,points(actor,desk,3))}
 // Blend midpoints and the safe withdrawal transition as well as endpoint poses.
 for(const [left,right] of new Map(Object.values(MOTION_STATES).map(pair=>[pair.join('/'),pair])).values()){applyBlend(actor,left,right,.5);capture(left+'→'+right,points(actor,desk,5))}
 for(const name of Object.keys(actor.poses).filter(n=>!n.startsWith('withdraw'))){const bridge=name.startsWith('work')?'withdrawHigh':'withdrawLow';applyBlend(actor,name,bridge,.5);capture(name+'→'+bridge,points(actor,desk,5))}applyBlend(actor,'withdrawLow','withdrawHigh',.5);capture('withdrawLow→withdrawHigh',points(actor,desk,5))
 // Fit furniture to the posed body rather than running the body into a fixed box.
 report.backZ=Number.isFinite(back)?Math.max(1.14,Math.min(1.52,back+.024)):1.27;
 report.seatY=Number.isFinite(seat)?Math.max(.24,Math.min(.54,seat-.037)):0.45;
 const backBox={min:[-.265,report.seatY+.032,report.backZ-.018],max:[.265,report.seatY+.595,report.backZ+.065]};
 // Mesh back curves away at its edges. Test the actual front surface, not
 // the old flat ±5 cm slab (which forced a visually floating chair).
 const backSurface=p=>{const t=(p.y-(report.seatY+.032))/.55,u=p.x/(.245*(.87+.13*Math.sin(t*Math.PI)));return report.backZ+.037*u*u-.018*Math.sin(t*Math.PI)};
 const backPenetrates=p=>inside(p,backBox,.003)&&p.z>backSurface(p)+.008;
 const seatBox={min:[-.29,report.seatY-.03,.65],max:[.29,report.seatY+.03,1.24]};
 for(const [name,pts] of clouds){const row={table:0,keyboard:0,chairBack:0,seat:0,tableRange:[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],keyboardRange:[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]};function range(key,p){const r=row[key];for(const [i,q] of [p.x,p.y,p.z].entries()){r[i]=Math.min(r[i],q);r[i+3]=Math.max(r[i+3],q)}}for(const p of pts){if(inside(p,TABLE)){report.table++;row.table++;range('tableRange',p)}if(inside(p,KEYBOARD,.004)){report.keyboard++;row.keyboard++;range('keyboardRange',p)}if(backPenetrates(p)){report.chairBack++;row.chairBack++}if(ACCESSORIES.some(b=>inside(p,b,.012)))report.accessories++;if(Math.abs(p.x)<.233&&Math.abs(p.z-.96)<.233&&p.y>seatBox.min[1]+.012&&p.y<seatBox.max[1]-.012){report.seat++;row.seat++}}report.byPose[name]=row;}
 applyPose(actor,'idleA');
 return report
}
