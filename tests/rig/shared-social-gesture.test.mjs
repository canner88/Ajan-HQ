import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyLocomotion,applySocialGesture} from '../../shared-src/human.js';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function geometry(name){
 const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');
 delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
 return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
}
const pos=b=>b.getWorldPosition(new THREE.Vector3());
function shape(a,c){
 const v=new THREE.Vector3(),inv=c.matrixWorld.clone().invert();let radius=0;
 a.root.updateMatrixWorld(true);a.root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();const m=inv.clone().multiply(o.matrixWorld);for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,v);v.applyMatrix4(m);radius=Math.max(radius,Math.hypot(v.x,v.z))}});
 return radius;
}
test('ten real rigs: conversation gestures retain planted feet, natural limited arms, no accumulated transforms',async()=>{
 const out=[];
 for(const name of HUMAN_FILES){
  const a=poseRig(await geometry(name)),carrier=new THREE.Group();carrier.position.set(3,0,-2);carrier.rotation.y=.65;carrier.add(a.root);carrier.updateMatrixWorld(true);
  applyLocomotion(a,{mode:'stand'});const baseline={head:a.b.Head.quaternion.clone(),right:pos(a.b.RightHand),left:pos(a.b.LeftHand),feet:[pos(a.b.LeftFoot),pos(a.b.RightFoot)]};
  let maxR=0,maxH=0,maxHead=0,maxStep=0,maxL=0;
  for(const lead of [true,false]){
   let last=null;
   for(let i=0;i<=48;i++){
    const phase=i/12;assert.equal(applySocialGesture(a,{phase,intensity:1,lead}),true);
    const right=pos(a.b.RightHand),left=pos(a.b.LeftHand),L=carrier.worldToLocal(left.clone()),R=carrier.worldToLocal(right.clone());
    maxR=Math.max(maxR,shape(a,carrier));maxH=Math.max(maxH,right.distanceTo(baseline.right));maxL=Math.max(maxL,left.distanceTo(baseline.left));maxHead=Math.max(maxHead,a.b.Head.quaternion.angleTo(baseline.head));
    if(last)maxStep=Math.max(maxStep,right.distanceTo(last));last=right;
    assert.ok(L.x-R.x>.22,name+' hands crossed');assert.ok(Math.abs(L.x)>.12&&Math.abs(R.x)>.12,name+' wrist crossed torso midline');
    assert.ok(pos(a.b.LeftFoot).distanceTo(baseline.feet[0])<.000001&&pos(a.b.RightFoot).distanceTo(baseline.feet[1])<.000001,name+' planted feet moved');
   }
  }
  applySocialGesture(a,{phase:1.9,intensity:1,lead:true});const first=pos(a.b.RightHand);
  for(let i=0;i<8;i++)applySocialGesture(a,{phase:1.9,intensity:1,lead:true});
  assert.ok(pos(a.b.RightHand).distanceTo(first)<1e-8,name+' accumulated gesture');
  applySocialGesture(a,{phase:2,intensity:0,lead:true});assert.ok(pos(a.b.RightHand).distanceTo(baseline.right)<1e-8,name+' neutral did not restore');
  out.push({name,maxR,maxH,maxL,maxHead,maxStep});
  assert.ok(maxR<.44,name+' exceeded body radius: '+maxR);assert.ok(maxH>.06&&maxH<.25,name+' too little/excessive hand movement: '+maxH);
  assert.ok(maxHead>.06&&maxHead<.18,name+' head gesture too small/large');assert.ok(maxStep<.035,name+' discontinuous hand');
 }
 console.log('gesture geometry envelope (m)/head radians:',JSON.stringify(out));
});
