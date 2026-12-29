
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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

 // Slim cable routing cover at the rear, no extra objects in front of keyboard.
 dark.push([box(.23,.012,.085),-.58,.809,-.33]);
 batch(g,trim,mat.frame);batch(g,dark,mat.charcoal);batch(g,metal,mat.brass??mat.chrome);return g;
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

// V14 workstation detail kit. The coarse desk and chair footprints stay
// unchanged; every piece is positioned in the existing furniture envelope.
const detailSoft=(w,h,d,r=.01)=>new RoundedBoxGeometry(w,h,d,3,Math.min(r,w*.23,h*.23,d*.23));
const rod=(a,b,r,mat,parent)=>{
 const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),delta=B.clone().sub(A);
 const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),10),mat);o.position.copy(A).add(B).multiplyScalar(.5);
 o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());o.castShadow=o.receiveShadow=true;parent.add(o);return o;
};
const detailMaterialCache=new WeakMap();
function detailMaterials(mat){
 if(!detailMaterialCache.has(mat))detailMaterialCache.set(mat,{
  powder:new THREE.MeshStandardMaterial({color:'#24282c',roughness:.65,metalness:.18}),
  panel:new THREE.MeshStandardMaterial({color:'#3e4347',roughness:.48,metalness:.45}),
  rubber:new THREE.MeshStandardMaterial({color:'#23282a',roughness:.94}),
  paper:new THREE.MeshStandardMaterial({color:'#e4dfd4',roughness:.92}),
  notebooks:['#64786f','#686378','#927c5c','#63788c','#705b50'].map(color=>new THREE.MeshStandardMaterial({color,roughness:.84})),
  ceramics:['#b1c1ad','#d7c5a8','#ad8170','#d9ded9','#596d70'].map(color=>new THREE.MeshStandardMaterial({color,roughness:.39,metalness:.02})),
  led:new THREE.MeshStandardMaterial({color:'#86c6b7',emissive:'#317d69',emissiveIntensity:.9}),
  diffuser:new THREE.MeshStandardMaterial({color:'#fff0d6',emissive:'#ead6b5',emissiveIntensity:1.1})
 });
 return detailMaterialCache.get(mat);
}
export function addDetailedWorkstation(parent,mat,index){
 const m=detailMaterials(mat),root=new THREE.Group();root.name='V14 detailed workstation';parent.add(root);
 // Realistic PC: inset perforated face, power switch, distinct ports, removable
 // side panel, rear vent and feet. Retains the old calibrated tower dimensions.
 const tower=new THREE.Group();tower.name='Powder-coated workstation tower';tower.position.set(.74,.985,-.18);root.add(tower);
 const caseMesh=new THREE.Mesh(detailSoft(.18,.37,.38,.009),m.powder);caseMesh.castShadow=caseMesh.receiveShadow=true;tower.add(caseMesh);
 batch(tower,[[box(.148,.328,.008),0,0,.194],[box(.005,.325,.326),.092,0,-.008],[box(.148,.012,.32),0,.158,0]],m.panel);
 const vent=[],screws=[];
 for(let row=0;row<10;row++)for(let col=0;col<8;col++)vent.push([box(.009,.009,.003),-.052+col*.015,-.125+row*.014,.199]);
 for(const x of [-.059,.059])for(const y of [-.146,.146])screws.push([cyl(.003,.004,8),x,y,.201,Math.PI/2]);
 for(let i=0;i<2;i++)vent.push([box(.028,.010,.004),-.045+i*.041,.105,.200]);
 vent.push([box(.022,.006,.004),.044,.105,.200],[box(.121,.008,.004),0,.143,.200]);
 batch(tower,vent,m.rubber);batch(tower,screws,mat.chrome);
 batch(tower,[[cyl(.008,.004,16),.045,.13,.202,Math.PI/2],[box(.004,.013,.003),.045,.086,.202]],m.led);

 // Mat and paper goods remain peripheral; mouse and keyboard retain their
 // calibrated position and are placed by the existing NVIDIA asset path.
 batch(root,[[box(.23,.004,.24),.56,.802,.32]],m.rubber);
 const sheetX=-.72;
 batch(root,[[detailSoft(.22,.022,.29,.004),sheetX,.811,.175]],m.notebooks[(index*3)%m.notebooks.length]);
 batch(root,[[box(.206,.012,.273),sheetX,.816,.175],[box(.186,.002,.251),sheetX,.823,.175]],m.paper);
 const lines=[];for(let i=0;i<9;i++)lines.push([box(.157,.0006,.0016),sheetX,.825,.071+i*.025]);batch(root,lines,mat.gray);
 const spiral=[];for(let i=0;i<9;i++)spiral.push([new THREE.TorusGeometry(.007,.0016,5,10),sheetX-.105,.825,.055+i*.028,0,Math.PI/2]);
 batch(root,spiral,mat.chrome);
 rod([-.51,.813,.02],[-.50,.813,.155],.0045,m.panel,root);
 rod([-.50,.813,.155],[-.50,.813,.173],.0023,mat.chrome,root);
 // A few illuminated desks and a few mugs, not identical clutter at every seat.
 if(index%4===0||index===12){
  const lamp=new THREE.Group();lamp.name='Adjustable task lamp';lamp.position.set(-.79,.803,-.29);root.add(lamp);
  batch(lamp,[[cyl(.057,.015,24),0,.008,0],[cyl(.029,.018,16),0,.025,0]],m.powder);
  const joints=[[0,.03,0],[0,.27,-.018],[.027,.38,.025],[.074,.35,.087]];
  for(let j=1;j<joints.length;j++){rod(joints[j-1],joints[j],.010,mat.frame,lamp);const hinge=new THREE.Mesh(new THREE.SphereGeometry(.018,12,8),m.panel);hinge.position.set(...joints[j]);lamp.add(hinge)}
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.034,.061,.048,24,1,false),m.powder);cap.position.set(.074,.326,.087);cap.castShadow=true;lamp.add(cap);
  const disk=new THREE.Mesh(new THREE.CircleGeometry(.053,24),m.diffuser);disk.rotation.x=Math.PI/2;disk.position.set(.074,.301,.087);lamp.add(disk);
 }else{
  const cupMaterial=m.ceramics[(index*2)%m.ceramics.length],cup=new THREE.Mesh(new THREE.CylinderGeometry(.038,.031,.075,20,1,true),cupMaterial);cup.position.set(-.79,.844,-.29);cup.castShadow=cup.receiveShadow=true;root.add(cup);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.022,.005,8,16,Math.PI*1.5),cupMaterial);handle.position.set(-.747,.847,-.29);root.add(handle);
  const coffee=new THREE.Mesh(new THREE.CircleGeometry(.034,18),new THREE.MeshBasicMaterial({color:'#443024'}));coffee.rotation.x=-Math.PI/2;coffee.position.set(-.79,.871,-.29);root.add(coffee);
 }
 return root;
}
export function makeIslandLight(parent,mat,island){
 const m=detailMaterials(mat),g=new THREE.Group();g.name='Suspended LED '+island.label;g.position.set(island.x,0,island.z);parent.add(g);
 batch(g,[[detailSoft(3.38,.067,.13,.008),0,2.57,0]],m.powder);
 batch(g,[[box(3.27,.009,.097),0,2.534,0]],m.diffuser);
 for(const x of [-1.35,1.35])rod([x,2.615,0],[x,2.93,0],.004,mat.chrome,g);
 return g;
}
export const CABINET_FIT=Object.freeze({width:.98,height:1.62,depth:.43});
export function placeCabinetWithin(parent,source,x,z){
 const model=source.clone(true),holder=new THREE.Group();holder.name='Poly Haven drawer cabinet';parent.add(holder);holder.add(model);
 model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 if(![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>.01))throw Error('Invalid cabinet geometry');
 model.scale.set(CABINET_FIT.width/size.x,CABINET_FIT.height/size.y,CABINET_FIT.depth/size.z);
 model.position.set(-center.x*model.scale.x,-bounds.min.y*model.scale.y,-center.z*model.scale.z);holder.position.set(x,0,z);
 holder.updateMatrixWorld(true);return holder;
}

