import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Original low-poly details. All desk parts stay in the existing tabletop footprint;
// only the peripheral faces and rear wire route receive new surface geometry.
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
const tube=(points,r)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),12,r,5,false);
const batch=(parent,items,m,name)=>{
 if(!items.length)return;
 const geo=mergeGeometries(items.map(([g,x=0,y=0,z=0])=>g.translate(x,y,z)),false);
 for(const [g] of items)g.dispose();
 const mesh=new THREE.Mesh(geo,m);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
};
export function enhanceStation(g,mat,index=0){
 const root=new THREE.Group();root.name='HQ workstation finish '+(index+1);g.add(root);
 // Thin contrasting edge-banding and two modest drawer perimeter details.
 const wood=[],metal=[],composite=[],paper=[];
 for(const sign of [-1,1]){
  wood.push([box(.007,.048,.948),sign*1.043,.76,0]);
  metal.push([box(.012,.020,.76),sign*.91,.70,0]);
 }
 wood.push([box(2.07,.022,.008),0,.777,.484],[box(2.07,.018,.008),0,.748,.484]);
 // Slender cable risers and strain-relief paths run beneath existing rear channel.
 composite.push([box(.075,.061,.06),.68,.581,-.36],[box(.075,.061,.06),-.65,.581,-.36]);
 for(const x of [-.65,.68]){
  composite.push([tube([[x,.558,-.36],[x,.49,-.38],[x+.035,.34,-.38],[x+.035,.23,-.36]],.008)]);
  metal.push([box(.036,.012,.038),x,.535,-.38]);
 }
 // Small brushed-metal ID bezel on the front of the pre-existing acoustic divider.
 // Decorative markings only; no fabricated telemetry or live agent identity.
 const left=-.57;
 metal.push([box(.22,.062,.006),left,1.08,-.448]);
 composite.push([box(.202,.045,.007),left,1.08,-.443]);
 const ticks=(index%5)+1;
 for(let i=0;i<ticks;i++)paper.push([box(.012,.018,.002),left-.075+i*.026,1.08,-.438]);
 // Narrow peripheral pen tray and paper tabs: no new items in the centre/reach zone.
 composite.push([box(.105,.013,.185),.963,.806,-.24]);
 metal.push([box(.105,.016,.009),.963,.814,-.328],[box(.105,.016,.009),.963,.814,-.152]);
 for(let n=0;n<2;n++)paper.push([box(.026,.0018,.13),.941+n*.031,.814,-.24]);
 // Recessed drawer detail, within the original .35m pedestal footprint.
 for(let i=0;i<3;i++){
  metal.push([box(.022,.006,.002),.89,.152+i*.18,.264]);
 }
 batch(root,wood,mat.walnut,'Veneer edge-band');
 batch(root,metal,mat.frame,'Brackets and trim');
 batch(root,composite,mat.charcoal,'Wire strain relief and tray');
 batch(root,paper,mat.white,'Station marks');
 return root;
}
// Rear reinforcement moves with the fitted chair back and does not move the
// human-facing panel: every added point is behind its existing contact mesh.
export function enhanceChair(back,mat){
 const root=new THREE.Group();root.name='HQ rear chair construction';back.add(root);
 const support=[],seams=[];
 for(const s of [-1,1]){
  support.push([tube([[s*.17,-.23,.065],[s*.126,-.035,.075],[s*.12,.155,.061],[s*.17,.245,.058]],.008)]);
  seams.push([tube([[s*.155,-.235,.058],[s*.11,-.04,.065],[s*.105,.15,.058],[s*.155,.225,.055]],.004)]);
 }
 support.push([box(.14,.034,.01),0,-.123,.075],[box(.10,.025,.01),0,.17,.067]);
 batch(root,support,mat.frame,'Rear backrest brace');
 batch(root,seams,mat.charcoal,'Rear textile seam');
 return root;
}

