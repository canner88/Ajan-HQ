import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyLocomotion} from '../../shared-src/human.js';
import {TABLE,KEYBOARD,inside} from '../../shared-src/collision-math.mjs';
import {OPEN_WALK_RADIUS} from '../../shared-src/biomechanical-gait.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function geometry(name){
 const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');
 delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
 return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
}
function points(a){
 const out=[],v=new THREE.Vector3();a.root.updateMatrixWorld(true);
 a.root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i++)out.push({mesh:o.name,p:o.getVertexPosition(i,v).clone().applyMatrix4(o.matrixWorld)})});
 return out;
}
function penetration(pts,fit,slide){
 const {seatY,backZ}=fit,seatZ=.96+slide,bz=backZ+slide;
 const backBox={min:[-.265,seatY+.032,bz-.018],max:[.265,seatY+.595,bz+.065]};
 const out={table:[],keyboard:[],chairBack:[],seat:[]};
 for(const {mesh,p} of pts){
  if(inside(p,TABLE))out.table.push({mesh,p});
  if(inside(p,KEYBOARD,.004))out.keyboard.push({mesh,p});
  if(inside(p,backBox,.003)){
   const t=(p.y-(seatY+.032))/.55,u=p.x/(.245*(.87+.13*Math.sin(t*Math.PI)));if(p.z>bz+.037*u*u-.018*Math.sin(t*Math.PI)+.008)out.chairBack.push({mesh,p});
  }
  // The seat top can legitimately touch fabric. This uses actual .49m
  // seat footprint, minus a margin, and checks its deeply embedded core.
  if(Math.abs(p.x)<.233&&Math.abs(p.z-seatZ)<.233&&p.y>seatY-.018&&p.y<seatY+.018)out.seat.push({mesh,p});
 }
 return out;
}
test('all actual GLBs: deep furniture intersections through sit/stand and gait envelope',async()=>{
 const cache=JSON.parse(await readFile(new URL('../../shared-src/fit-cache.json',import.meta.url),'utf8')).entries;
 const collisions=[],envelopes=[];
 for(const name of HUMAN_FILES){
  const a=poseRig(await geometry(name)),g=new THREE.Group();g.position.z=.87;g.rotation.y=Math.PI;g.add(a.root);g.updateMatrixWorld(true);a.name=name;
  for(const reverse of [false,true]){
   for(let i=0;i<=32;i++){
    const progress=(reverse?32-i:i)/32;g.position.z=.87+.13*progress;g.updateMatrixWorld(true);
    applyLocomotion(a,{mode:'transition',progress});const hits=penetration(points(a),cache[name],.94*progress);
    for(const [kind,rows] of Object.entries(hits))if(rows.length)collisions.push({name,reverse,progress,kind,count:rows.length,first:rows[0]});
   }
  }
  g.position.z=.87;g.updateMatrixWorld(true);
  let radius=0,x=0,z=0;
  for(let i=0;i<120;i++){
   applyLocomotion(a,{mode:'walk',phase:i/120,speed:.87});
   for(const {p} of points(a)){radius=Math.max(radius,Math.hypot(p.x,p.z-.87));x=Math.max(x,Math.abs(p.x));z=Math.max(z,Math.abs(p.z-.87));}
  }
  envelopes.push({name,radius,x,z});
 }
 assert.ok(Math.max(...envelopes.map(e=>e.radius))<OPEN_WALK_RADIUS,'walking envelope exceeded verified open-clearance radius: '+JSON.stringify(envelopes));
 console.log('gait envelopes (meters)',JSON.stringify(envelopes));
 console.log('collision samples',collisions.length,JSON.stringify(collisions.slice(0,18)));
 assert.equal(collisions.length,0,'deep vertex collisions: '+JSON.stringify(collisions.slice(0,4)));
});


