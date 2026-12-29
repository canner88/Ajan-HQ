import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {bevelPolicy} from './geometry-detail.mjs';
const fullBevels=typeof location!=='undefined'&&new URLSearchParams(location.search).get('detail')==='full';
const T=new THREE.TextureLoader();
let loadedCount=0;
function tex(url,color=true,rx=1,ry=1,onProgress=()=>{}){
 const base=document.createElement('canvas');base.width=base.height=1024;const ctx=base.getContext('2d');ctx.fillStyle=url.includes('rough')?'#bdbdbd':!color?'#8080ff':url.includes('oak')?'#b7a387':url.startsWith('wood')?'#ad9478':url.includes('cloth')?'#858582':url.startsWith('fabric')?'#353638':'#a19e96';ctx.fillRect(0,0,1024,1024);
 const t=new THREE.CanvasTexture(base);if(color)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=6;
 T.load('/materials/'+url,src=>{t.image=src.image;t.needsUpdate=true;loadedCount++;onProgress(loadedCount);src.dispose()},undefined,()=>onProgress(-1));return t;
}
export function interiorMaterials(renderer,scene,onProgress=()=>{}){
 loadedCount=0;
 const stone=tex('stone-color.webp',true,35,21,onProgress),stoneN=tex('stone-normal.webp',false,35,21,onProgress),fabric=tex('fabric.webp',true,2,2,onProgress);
 const wood=tex('v14-oak-diff.webp',true,1,1,onProgress),woodN=tex('v14-oak-normal.webp',false,1,1,onProgress),woodR=tex('v14-oak-rough.webp',false,1,1,onProgress);
 for(const t of [wood,woodN,woodR]){t.center.set(.5,.5);t.rotation=Math.PI/2;}
 const floor=tex('v14-stone-diff.webp',true,16/1.8,11/1.8,onProgress),floorN=tex('v14-stone-normal.webp',false,16/1.8,11/1.8,onProgress),floorR=tex('v14-stone-rough.webp',false,16/1.8,11/1.8,onProgress);
 const cloth=tex('v14-cloth-diff.webp',true,3,1,onProgress),clothN=tex('v14-cloth-normal.webp',false,3,1,onProgress),clothR=tex('v14-cloth-rough.webp',false,3,1,onProgress);
 const mat=(color,roughness=.65,metalness=.05)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const tile=new THREE.MeshStandardMaterial({map:stone,normalMap:stoneN,normalScale:new THREE.Vector2(.21,.21),roughness:.64,metalness:.01,color:'#b1b1ae'});
 const wallTile=tile.clone();wallTile.map=stone.clone();wallTile.map.repeat.set(2,.7);wallTile.normalMap=stoneN.clone();wallTile.normalMap.repeat.set(2,.7);wallTile.color.set('#c2bdb4');
 const roomTile=new THREE.MeshStandardMaterial({map:floor,normalMap:floorN,normalScale:new THREE.Vector2(.24,.24),roughnessMap:floorR,roughness:.86,metalness:0,color:'#d6d8d8'});
 const veneer=new THREE.MeshStandardMaterial({map:wood,normalMap:woodN,normalScale:new THREE.Vector2(.32,.32),roughnessMap:woodR,roughness:.8,metalness:0,color:'#f0ece6'});
 const walnut=veneer.clone();walnut.color.set('#a89b8c');
 const textile=new THREE.MeshStandardMaterial({map:fabric,roughness:.93,metalness:0,color:'#a9a9a9',side:THREE.DoubleSide});
 const glass=new THREE.MeshPhysicalMaterial({color:'#d0dfdf',transparent:true,opacity:.105,roughness:.08,metalness:.03,depthWrite:false,side:THREE.DoubleSide});
 // Self-contained environment reflections; no cloud HDRI requests.
 try{const pmrem=new THREE.PMREMGenerator(renderer);const env=new RoomEnvironment();scene.environment=pmrem.fromScene(env,.02).texture;scene.environmentIntensity=.48;env.dispose();pmrem.dispose()}catch{}
 const acoustic=new THREE.MeshStandardMaterial({map:cloth,normalMap:clothN,normalScale:new THREE.Vector2(.35,.35),roughnessMap:clothR,roughness:1,color:'#e7e7e3',metalness:0});
 const mc=document.createElement('canvas');mc.width=mc.height=128;const cx=mc.getContext('2d');cx.clearRect(0,0,128,128);cx.fillStyle='#25282b';cx.fillRect(0,0,128,128);cx.globalCompositeOperation='destination-out';for(let y=4;y<128;y+=8)for(let x=4;x<128;x+=8){cx.beginPath();cx.arc(x,y,2.4,0,Math.PI*2);cx.fill()}const meshMap=new THREE.CanvasTexture(mc);meshMap.colorSpace=THREE.SRGBColorSpace;meshMap.wrapS=meshMap.wrapT=THREE.RepeatWrapping;meshMap.repeat.set(3,4);meshMap.anisotropy=4;const meshBack=new THREE.MeshStandardMaterial({map:meshMap,alphaTest:.45,roughness:.85,side:THREE.DoubleSide,color:'#929699'});
 return {tile,roomTile,wallTile,veneer,walnut,textile,acoustic,meshBack,glass,black:mat('#252627',.47,.20),frame:mat('#292a2a',.32,.48),chrome:mat('#919b9e',.19,.78),charcoal:mat('#222527',.64,.08),gray:mat('#a5a5a1',.75,.02),white:mat('#d6d2ca',.7,.02),screen:mat('#111619',.24,.3)};
}
const rCache=new Map();
export function round(parent,w,h,d,x,y,z,material,r=.018){const key=[w,h,d,r].join(',');let geo=rCache.get(key);if(!geo){const policy=bevelPolicy(w,h,d,r,fullBevels);geo=policy.kind==='box'?new THREE.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,policy.segments,policy.radius);rCache.set(key,geo)}const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
export function pipe(parent,points,r,mat){const curve=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(8,points.length*3),r,7,false),mat);parent.add(mesh);return mesh}
// One procedural palm mesh per plant, thin tapered fronds and separate ceramic container.
export function palm(parent,x,z,materials){const group=new THREE.Group();group.position.set(x,0,z);parent.add(group);const pot=new THREE.Mesh(new THREE.CylinderGeometry(.26,.18,.49,24),materials.charcoal);pot.position.y=.245;group.add(pot);const soil=new THREE.Mesh(new THREE.CylinderGeometry(.238,.24,.035,20),new THREE.MeshStandardMaterial({color:'#493b2f',roughness:1}));soil.position.y=.49;group.add(soil);const verts=[],colors=[],indices=[];
 for(let f=0;f<10;f++){const angle=f*2.399,az=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle)),lat=new THREE.Vector3(-az.z,0,az.x);const root=new THREE.Vector3(0,.49,0);const L=.78+(f%3)*.13,H=.91+(f%4)*.13;
  const center=t=>root.clone().addScaledVector(az,L*t).add(new THREE.Vector3(0,H*Math.sin(t*Math.PI*.69)+.37*t,0));
  pipe(group,[center(0).toArray(),center(.3).toArray(),center(.68).toArray(),center(1).toArray()],.008,new THREE.MeshStandardMaterial({color:'#6d8648',roughness:.83}));
  for(let n=2;n<17;n++)for(const side of [-1,1]){const t=n/18,c=center(t),len=.24*Math.sin(Math.PI*t)+.04,w=.019*(1-t)+.009,end=c.clone().addScaledVector(lat,side*len).addScaledVector(az,.15).add(new THREE.Vector3(0,-.11,0)),mid=c.clone().lerp(end,.46).add(new THREE.Vector3(0,.045,0));const start=verts.length/3;for(const p of [c,mid.clone().addScaledVector(az,w),end,mid.clone().addScaledVector(az,-w)]){verts.push(p.x,p.y,p.z);const col=new THREE.Color(f%2?'#45692c':'#648a37').multiplyScalar(.85+(n%4)*.075);colors.push(col.r,col.g,col.b)}indices.push(start,start+1,start+2,start,start+2,start+3)}
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();const leaves=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.77}));group.add(leaves);return group;
}
export function ergonomicBack(parent,mat){
 const group=new THREE.Group();parent.add(group);
 // Slight curved mesh back, framed in dark composite plastic. Body contact plane is bounded by ±5cm.
 const vert=[],uv=[],idx=[];const N=14,M=12;
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const u=i/N*2-1,v=j/M;const width=.245*(.87+.13*Math.sin(v*Math.PI));vert.push(u*width,(v-.5)*.55,.037*(u*u)-.018*Math.sin(v*Math.PI));uv.push(i/N,j/M)}
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i;idx.push(a,a+1,a+N+2,a,a+N+2,a+N+1)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vert,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();group.add(new THREE.Mesh(geo,mat.meshBack??mat.textile));
 for(const sign of [-1,1])pipe(group,[[sign*.214,-.275,.04],[sign*.245,-.12,.04],[sign*.245,.1,.03],[sign*.213,.275,.04]],.022,mat.black);
 pipe(group,[[-.215,.275,.04],[0,.29,0],[.215,.275,.04]],.022,mat.black);pipe(group,[[-.215,-.275,.04],[0,-.285,0],[.215,-.275,.04]],.022,mat.black);pipe(group,[[-.23,-.095,.036],[0,-.105,.01],[.23,-.095,.036]],.014,mat.black);
 return group
}
