import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Batch static opaque meshes only. Keep dynamic transforms, texture billboards,
// multi-materials and interactive roots untouched. Per-room/station groups retain culling.
const signature=g=>Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b)).map(([k,a])=>[k,a.itemSize,a.normalized,a.array?.constructor.name]).join('|')+';'+!!g.index;
function compatible(o){
 const g=o.geometry,m=o.material;
 return o.isMesh&&o.children.length===0&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!o.isBatchedMesh&&o.visible&&g&&m&&!Array.isArray(m)&&!m.transparent&&!Object.keys(o.userData??{}).length&&!o.morphTargetInfluences&&Object.keys(g.morphAttributes??{}).length===0&&Object.values(g.attributes).every(a=>!a.isInterleavedBufferAttribute)&&g.drawRange.start===0&&g.drawRange.count===Infinity;
}
export function batchStatic(root,{exclude=[]}={}){
 const excluded=new Set(exclude),groups=new Map(),inverse=new THREE.Matrix4(),relative=new THREE.Matrix4();
 root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
 function walk(o){if(excluded.has(o)||!o.visible)return;if(compatible(o)&&relative.multiplyMatrices(inverse,o.matrixWorld).determinant()>0){
 const key=[o.material.uuid,signature(o.geometry),o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join(';');
 if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);
 }for(const child of o.children)walk(child);}
 for(const c of root.children)walk(c);
 let original=0,batches=0,saved=0;
 for(const list of groups.values()){
  if(list.length<2)continue;
  const transformed=list.map(o=>o.geometry.clone().applyMatrix4(relative.multiplyMatrices(inverse,o.matrixWorld)));
  const merged=mergeGeometries(transformed,false);for(const g of transformed)g.dispose();if(!merged)continue;
  const first=list[0],mesh=new THREE.Mesh(merged,first.material);mesh.name='HQ_StaticBatch';mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;
  mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();root.add(mesh);
  for(const o of list)o.removeFromParent();original+=list.length;batches++;saved+=list.length-1;
 }
 return {original,batches,saved};
}
