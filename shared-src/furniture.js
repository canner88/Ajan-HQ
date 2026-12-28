
import * as THREE from 'three';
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
