
import * as THREE from 'three';
import {ISLAND_SPINE_WIDTH} from './office-layout.mjs';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Static parts are fused by surface for ten workstations, not a draw call per wheel.
function batch(parent, items, material){
 const geo=mergeGeometries(items.map(([g,x,y,z,rx=0,ry=0,rz=0])=>{g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);return g}),false);
 const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);for(const [g] of items)g.dispose();return mesh;
}
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z),cyl=(r,h,n=12)=>new THREE.CylinderGeometry(r,r,h,n);
export function chairBase(parent,mat){
 const outer=new THREE.Group();outer.position.z=.96;parent.add(outer);
 const spokes=[],wheels=[],hubs=[];
 for(let i=0;i<5;i++){
  const a=i*Math.PI*2/5,dx=Math.sin(a),dz=Math.cos(a),cx=.27*dx,cz=.27*dz;
  spokes.push([box(.046,.038,.24),.14*dx,.086,.14*dz,0,a,0]);
  spokes.push([cyl(.027,.045),cx,.071,cz]);
  for(const s of [-1,1]){
   const x=cx+s*.022*Math.cos(a),z=cz-s*.022*Math.sin(a);
   wheels.push([cyl(.036,.021,12),x,.054,z,Math.PI/2,a+Math.PI/2,0]);
   hubs.push([cyl(.014,.023,10),x,.054,z,Math.PI/2,a+Math.PI/2,0]);
  }
 }
 spokes.push([cyl(.082,.07),0,.085,0]);
 batch(outer,spokes,mat.black);batch(outer,wheels,mat.charcoal);batch(outer,hubs,mat.frame);
 return outer;
}
export function deskDetails(parent,mat){
 const steel=[],rubber=[];
 for(const x of [-.91,.91])for(const z of [-.36,.36]){
  steel.push([box(.07,.019,.07),x,.026,z]);rubber.push([box(.059,.012,.059),x,.006,z]);
 }
 // Cable channel stays behind the desk and outside seated reach.
 steel.push([box(1.38,.075,.08),0,.66,-.40],[box(1.38,.018,.16),0,.615,-.37]);
 rubber.push([cyl(.028,.004),-.65,.802,-.30]);rubber.push([cyl(.017,.005),.68,.802,-.30]);
 batch(parent,steel,mat.frame);batch(parent,rubber,mat.charcoal);
}

// Bench details are small, bounded pieces rather than imported decorative bulk.
// Three island spines bridge only the unusable gap between facing desk backs.
export function makeIslandSpine(parent,mat,island){
 const g=new THREE.Group();g.name=island.label;g.position.set(island.x,0,island.z);parent.add(g);
 // Concealed common wiring rail between the two rows; no floor protrusions.
 batch(g,[[box(ISLAND_SPINE_WIDTH,.055,.10),0,.745,0],[box(ISLAND_SPINE_WIDTH-.03,.018,.10),0,.803,0]],mat.frame);
 // A narrow upper cap aligns the two facing acoustic panels visually.
 batch(g,[[box(ISLAND_SPINE_WIDTH-.10,.026,.14),0,1.207,0],...[-1,1].map(side=>[box(.025,.13,.14),side*(ISLAND_SPINE_WIDTH/2-.02),1.08,0])],mat.charcoal);
 // Small divider-end identification plates, original typography, no external assets.
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const c=canvas.getContext('2d');
  c.fillStyle='#25292a';c.fillRect(0,0,256,128);c.fillStyle='#d8d4c8';c.font='bold 48px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(island.label,128,64);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const material=new THREE.MeshBasicMaterial({map});
  for(const side of [-1,1]){const badge=new THREE.Mesh(new THREE.PlaneGeometry(.22,.11),material);badge.rotation.y=side*Math.PI/2;badge.position.set(side*(ISLAND_SPINE_WIDTH/2-.006),1.08,0);g.add(badge);}
 }
 return g;
}
// Refined monitor/drawer/desktop furniture: surfaces kept outside measured hand
// and keyboard reach. The desk stays a separate module in each island.
export function finishBenchDesk(parent,mat,index){
 const g=new THREE.Group();g.name='Bench finish';parent.add(g);
 const trim=[],dark=[],metal=[];
 // Acoustic panel framing, visible seam and rounded desktop edge.
 trim.push([box(1.86,.014,.045),0,1.203,-.47],[box(.014,.365,.043),-.93,1.01,-.47],[box(.014,.365,.043),.93,1.01,-.47]);
 // Under-drawer plinth and recessed finger pulls: all within pedestal footprint.
 dark.push([box(.33,.035,.48),.79,.052,-.035],[box(.31,.008,.007),.79,.24,.267],[box(.31,.008,.007),.79,.42,.267]);
 for(let i=0;i<3;i++)metal.push([box(.08,.009,.009),.79,.177+i*.18,.285]);
 // Subtle ventilation slits and a button on the existing PC case face.
 for(let i=0;i<7;i++)dark.push([box(.008,.14,.006),.685+i*.017,1.021,.014]);
 metal.push([cyl(.010,.005,12),.79,1.126,.018,Math.PI/2]);
 // Slim cable routing cover at the rear, no extra objects in front of keyboard.
 dark.push([box(.23,.012,.085),-.58,.809,-.33]);
 batch(g,trim,mat.frame);batch(g,dark,mat.charcoal);batch(g,metal,mat.chrome);return g;
}
// The seat moves and height-fits with the avatar. Arm supports sit beyond the
// body envelope and below the resting hands; their dimensions are shared by QA.
export const ARMRESTS=Object.freeze([-1,1].flatMap(sign=>[
 Object.freeze({x:sign*.313,y:.080,z:.012,w:.035,h:.16,d:.045}),
 Object.freeze({x:sign*.313,y:.163,z:-.025,w:.065,h:.035,d:.23})
]));
export function finishChairSeat(seat,mat){
 const g=new THREE.Group();g.name='Chair armrests and seat shell';seat.add(g);
 batch(g,[[box(.465,.034,.465),0,-.042,0],...ARMRESTS.filter((_,i)=>i%2===0).map(a=>[box(a.w,a.h,a.d),a.x,a.y,a.z])],mat.frame);
 batch(g,ARMRESTS.filter((_,i)=>i%2===1).map(a=>[box(a.w,a.h,a.d),a.x,a.y,a.z]),mat.black);
 return g;
}
