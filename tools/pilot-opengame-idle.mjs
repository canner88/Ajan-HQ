
import fs from 'node:fs/promises';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose} from '../shared-src/human.js';
import {TABLE,KEYBOARD,ACCESSORIES,inside} from '../shared-src/collision-math.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent{};
const cache=JSON.parse(await fs.readFile(new URL('../shared-src/fit-cache.json',import.meta.url),'utf8'));
const allowed={Spine2:.005,Neck:.022,Head:.035},norm=n=>n.replace(/^mixamorig[:_]?/i,'');
async function readGlb(path){const b=await fs.readFile(new URL(path,import.meta.url));const l=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+l));return {j,bin:b.subarray(28+l)}}
function arr({j,bin},i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],components={SCALAR:1,VEC4:4}[a.type];if(a.componentType!==5126||!components||v.byteStride)throw Error('Unexpected animation format');let out=[];const offset=(v.byteOffset??0)+(a.byteOffset??0);for(let k=0;k<a.count*components;k++)out.push(bin.readFloatLE(offset+k*4));return out}
async function clip(name){const g=await readGlb('../evidence/opengame-local-pilot/'+name+'.glb'),a=g.j.animations[0],tracks={};for(const c of a.channels){const n=norm(g.j.nodes[c.target.node].name);if(c.target.path!=='rotation'||!allowed[n])continue;const s=a.samplers[c.sampler],t=arr(g,s.input),v=arr(g,s.output);tracks[n]={t,v,first:new THREE.Quaternion().fromArray(v).normalize()}}return {name,tracks,duration:Math.max(...Object.values(tracks).map(x=>x.t.at(-1)))}}
function limitedDelta(track,t,cap){let i=0;while(i+1<track.t.length&&track.t[i+1]<=t)i++;const next=Math.min(i+1,track.t.length-1),a=new THREE.Quaternion().fromArray(track.v,i*4).normalize(),b=new THREE.Quaternion().fromArray(track.v,next*4).normalize(),dt=track.t[next]-track.t[i];if(dt>0)a.slerp(b,Math.max(0,Math.min(1,(t-track.t[i])/dt)));const d=track.first.clone().invert().multiply(a).normalize();const identity=new THREE.Quaternion(),angle=identity.angleTo(d);return identity.slerp(d,Math.min(.16,cap/Math.max(angle,1e-9)))}
function hits(actor,r){let total=0,lower=0;const p=new THREE.Vector3();actor.root.updateMatrixWorld(true);actor.root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i+=5){o.getVertexPosition(i,p);p.applyMatrix4(o.matrixWorld);const backT=(p.y-(r.seatY+.032))/.55,backU=p.x/(.245*(.87+.13*Math.sin(backT*Math.PI))),backZ=r.backZ+.037*backU*backU-.018*Math.sin(backT*Math.PI);if(inside(p,TABLE)||inside(p,KEYBOARD,.004)||ACCESSORIES.some(b=>inside(p,b,.012))||(Math.abs(p.x)<.262&&backT>0&&backT<1&&p.z>backZ+.008&&p.z<r.backZ+.062)||(Math.abs(p.x)<.233&&Math.abs(p.z-.96)<.233&&p.y>r.seatY-.018&&p.y<r.seatY+.018))total++;if(/shoe/i.test(o.name))lower=Math.min(lower,p.y);}});return {total,lower}}
const clips=await Promise.all(['breathing_idle','standing_idle'].map(clip)),results=[];
for(const name of HUMAN_FILES){
 const {j,bin}=await readGlb('../humans/'+name+'.glb');j.buffers[0].uri='data:application/octet-stream;base64,'+bin.toString('base64');delete j.extensionsUsed;delete j.extensionsRequired;delete j.images;delete j.textures;j.materials=j.materials.map(m=>({name:m.name}));
 const root=(await new GLTFLoader().parseAsync(JSON.stringify(j),'')).scene,a=poseRig(root),g=new THREE.Group();g.position.z=.87;g.rotation.y=Math.PI;g.add(root);let comparisons=0,additional=0,maxFootDelta=0,maxDelta=0;
 for(const pose of ['idleA','idleB']){applyPose(a,pose);const base=hits(a,cache.entries[name]);const foot=a.b.LeftFoot.getWorldPosition(new THREE.Vector3());
 for(const c of clips)for(let s=0;s<=8;s++){applyPose(a,pose);for(const [n,t] of Object.entries(c.tracks)){const d=limitedDelta(t,c.duration*s/8,allowed[n]);maxDelta=Math.max(maxDelta,new THREE.Quaternion().angleTo(d));a.b[n].quaternion.multiply(d)}a.root.updateMatrixWorld(true);const h=hits(a,cache.entries[name]);additional+=Math.max(0,h.total-base.total);maxFootDelta=Math.max(maxFootDelta,foot.distanceTo(a.b.LeftFoot.getWorldPosition(new THREE.Vector3())));comparisons++}}
 results.push({name,comparisons,additional,maxFootDelta,maxDelta});
}
const report={clips:clips.map(c=>({name:c.name,duration:c.duration,tracks:Object.keys(c.tracks)})),models:results,total:results.reduce((n,v)=>n+v.comparisons,0),additional:results.reduce((n,v)=>n+v.additional,0),maxFootDelta:Math.max(...results.map(v=>v.maxFootDelta)),method:'bounded rotation deltas; no source translation, no lower-body tracks; sampled mesh geometry only; not production or visual QA'};
console.log(JSON.stringify(report,null,2));if(report.additional||report.maxFootDelta>1e-6)process.exitCode=1;
