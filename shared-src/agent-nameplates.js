import * as THREE from 'three';
// Minimal local nameplates: only the selected agent or agents visually away
// from the desk. Real OpenBot phase is separate from the visual visit.
export function createNameplate(scene){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=104;
 const ctx=canvas.getContext('2d'),texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false}));sprite.scale.set(.92,.19,1);sprite.visible=false;sprite.name='HQ agent nameplate';scene.add(sprite);
 let signature='',p=new THREE.Vector3();
 return {sprite,update(actor,name,phase,label,visible){
  sprite.visible=!!(actor?.b?.Head&&visible);if(!sprite.visible)return;
  const key=JSON.stringify([name,phase,label]);if(key!==signature){signature=key;ctx.clearRect(0,0,512,104);ctx.fillStyle='rgba(15,29,39,.93)';ctx.fillRect(3,3,506,98);ctx.strokeStyle='#88cbbb';ctx.lineWidth=3;ctx.strokeRect(3,3,506,98);ctx.fillStyle='#e8f4f0';ctx.font='bold 29px sans-serif';ctx.textAlign='center';ctx.fillText(name,256,39,478);ctx.fillStyle='#a9dccc';ctx.font='19px sans-serif';ctx.fillText(phase+(label?' · '+label:''),256,76,478);texture.needsUpdate=true;}
  actor.b.Head.getWorldPosition(p);sprite.position.set(p.x,p.y+.27,p.z);
 }};
}
