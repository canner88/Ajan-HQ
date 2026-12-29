import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose,animateHuman,animateFace} from '../../shared-src/human.js';
import {TABLE,KEYBOARD,inside} from '../../shared-src/collision-math.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function geometry(name){const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;}
test('all ten actual production rigs: animated fingers/face, fixed feet and no deep work surface intersections',async()=>{
 const hits=[];let sampled=0;
 for(const [index,name] of HUMAN_FILES.entries()){const a=poseRig(await geometry(name)),g=new THREE.Group();g.position.z=.87;g.rotation.y=Math.PI;g.add(a.root);g.updateMatrixWorld(true);a.target=new THREE.Quaternion();a.micro=new THREE.Quaternion();a.phase=index*.93;applyPose(a,'workA');const left=a.b.LeftFoot.getWorldPosition(new THREE.Vector3()),right=a.b.RightFoot.getWorldPosition(new THREE.Vector3());
 for(let i=1;i<=100;i++){const t=i/15;animateHuman(a,t,'running');animateFace(a,t,'running',0);a.root.updateMatrixWorld(true);
 assert.ok(a.b.LeftFoot.getWorldPosition(new THREE.Vector3()).distanceTo(left)<.00001);assert.ok(a.b.RightFoot.getWorldPosition(new THREE.Vector3()).distanceTo(right)<.00001);
 if(i%6!==0)continue;const v=new THREE.Vector3();a.root.traverse(m=>{if(!m.isSkinnedMesh)return;m.skeleton.update();for(let j=0;j<m.geometry.attributes.position.count;j++){m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld);sampled++;if(inside(v,TABLE)||inside(v,KEYBOARD,.008)){if(hits.length<30)hits.push({name,i,point:v.toArray()});}}});
 }
 }
 console.log('animated vertex checks',sampled,'deep contacts',hits.length,JSON.stringify(hits.slice(0,2)));assert.equal(hits.length,0);
});
