// Opt-in unified-mesh stock candidate calibration. Existing human assets do not
// have a stockCalibration model ID and keep their original shoe/arm code.
const candidates=Object.freeze(['agent-model-01','agent-model-03','agent-model-04','agent-model-06','agent-model-08','agent-model-09','agent-model-10','agent-model-14']);
export const isStockCalibrated=root=>candidates.includes(root?.userData?.stockCalibration);
const soleIndexCache=new WeakMap();
export function stockSolePoints(root,Vector3){
 const p=new Vector3();let bottom=Infinity;
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const g=o.geometry,weights=g.attributes.skinWeight,joints=g.attributes.skinIndex;
  let indices=soleIndexCache.get(o);
  if(!indices){
   // The original stock characters have one continuous skinned mesh. Foot,
   // toe and shin influences identify the real sole without renaming/splitting
   // the source mesh. Bone names can be sanitized by GLTFLoader.
   const bones=o.skeleton.bones.map(b=>/(?:Foot|Toe|(?<!Up)Leg)/i.test(b.name));
   indices=[];
   if(weights&&joints){
    for(let i=0;i<g.attributes.position.count;i++){
     const j=[joints.getX(i),joints.getY(i),joints.getZ(i),joints.getW(i)];
     const w=[weights.getX(i),weights.getY(i),weights.getZ(i),weights.getW(i)];
     if(j.some((b,k)=>bones[b]&&w[k]>.025))indices.push(i);
    }
   }
   if(!indices.length)indices=Array.from({length:g.attributes.position.count},(_,i)=>i);
   soleIndexCache.set(o,indices);
  }
  o.skeleton.update();
  for(const i of indices){o.getVertexPosition(i,p);bottom=Math.min(bottom,p.applyMatrix4(o.matrixWorld).y)}
 });
 return Number.isFinite(bottom)?[new Vector3(0,bottom,0)]:[];
}
export function stockRestZ(root,side,key,preferredZ,clamp){
 const id=root?.userData?.stockCalibration;
 if(id==='agent-model-08'||id==='agent-model-09')return clamp(preferredZ-.055,.115,.215);
 if(id==='agent-model-04'&&key==='blockedB'&&side==='Left')return .155;
 return clamp(preferredZ,.17,.27);
}
