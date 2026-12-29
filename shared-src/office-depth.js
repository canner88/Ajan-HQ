import * as THREE from 'three';
// Original low-polygon surroundings derived from the user's factory-office
// reference, not a copy of the photo. Outside glass, never in player navigation.
export function factoryLayout(includeSouth=true){
 const rows=[];
 const add=(kind,x,y,z,w,h,d)=>rows.push({kind,x,y,z,w,h,d});
 add('floor',11.6,-.07,0,7.0,.14,11.2);add('floor',0,-.07,8.5,16, .14,5.9);
 add('wall',15.1,2.6,0,.16,5.2,11.2);add('wall',0,2.6,11.42,16,5.2,.16);
 add('ceiling',11.6,4.65,0,7,.16,11.2);add('ceiling',0,4.65,8.5,16,.16,5.9);
 for(const z of [-4.7,-1.8,1.2,4.3]){
  add('column',13.45,2.25,z,.44,4.5,.44);add('blue',13.45,.56,z,.47,1.12,.47);add('yellow',13.45,1.12,z,.48,.15,.48);
  add('girder',11.55,4.26,z,6.8,.26,.25);add('lamp',11.1,4.1,z,2.25,.055,.12);
 }
 for(const x of [-6.6,-3.3,0,3.3,6.6]){
  add('column',x,2.25,9.75,.44,4.5,.44);add('blue',x,.56,9.75,.47,1.12,.47);add('yellow',x,1.12,9.75,.48,.15,.48);
  add('girder',x,4.28,8.5,.26,.26,5.8);add('lamp',x,4.1,8.5,.12,.055,2.1);
 }
 add('lane',9.25,.012,0,.08,.018,10.8);add('lane',0,.012,6.7,15.8,.018,.08);
 // Distant storage racks and small industrial containers, outside work area.
 for(const z of [-3.7,.5,3.7]){add('steel',14.55,.63,z,.64,1.26,1.7);add('crate',14.53,.98,z,.59,.45,1.23)}
 return includeSouth?rows:rows.filter(r=>r.x-r.w/2>=7.99);
}
export function buildFactoryHall(parent,{includeSouth=true}={}){
 const group=new THREE.Group();group.name='FactoryBeyondGlass';parent.add(group);
 const mk=(color,roughness=.8,metalness=.02)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const mats={floor:mk('#b5bfc0',.60),wall:mk('#c8d2d3'),ceiling:mk('#9ca9aa'),column:mk('#bfc9c9'),blue:mk('#557487'),yellow:mk('#c3a24c'),girder:mk('#727e83',.56,.26),lane:mk('#c8aa48',.67),steel:mk('#586366',.56,.30),crate:mk('#9a8667')};
 mats.lamp=new THREE.MeshBasicMaterial({color:'#eff5f3'});
 for(const r of factoryLayout(includeSouth)){const m=new THREE.Mesh(new THREE.BoxGeometry(r.w,r.h,r.d),mats[r.kind]);m.position.set(r.x,r.y,r.z);m.receiveShadow=false;m.castShadow=false;group.add(m);}
 return group;
}
export function shadowFootprints(stations){
 const rows=[];for(const s of stations){const angle=s.rotation??0;const x=s.x,z=s.z;rows.push({x,z,w:(s.width??2.1)+.23,d:1.02,angle});rows.push({x:x+Math.sin(angle)*.96,z:z+Math.cos(angle)*.96,w:1.06,d:1.03,angle});}
 rows.push({x:4.4,z:4.4,w:3,d:1.15,angle:0},{x:-1.95,z:4.86,w:2.25,d:.9,angle:0},{x:3.15,z:-4.93,w:2,d:.85,angle:0},{x:5.9,z:-4.65,w:1.6,d:.9,angle:0});return rows;
}
export function contactShadows(parent,footprints){
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,3,32,32,32);
 gradient.addColorStop(0,'rgba(12,16,20,.85)');gradient.addColorStop(.45,'rgba(12,16,20,.52)');gradient.addColorStop(1,'rgba(12,16,20,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshBasicMaterial({map,transparent:true,opacity:.34,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const plane=new THREE.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
 const mesh=new THREE.InstancedMesh(plane,material,footprints.length),dummy=new THREE.Object3D();mesh.name='HQ_ContactShadowInstances';mesh.renderOrder=1;
 for(const [i,r] of footprints.entries()){dummy.position.set(r.x,.012,r.z);dummy.rotation.set(0,r.angle??0,0);dummy.scale.set(r.w,1,r.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
 mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);return mesh;
}

