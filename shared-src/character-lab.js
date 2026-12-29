import {displayAgentName} from './agent-display-name.mjs';
import {classifyOfficeMotion,motionCategories,OFFICE_MOTION_SITUATION_LABELS} from './office-motion-catalog.mjs';
import {createExtendedMotionLibrary} from './opengame-extended-motion.mjs';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {makeHuman,HUMAN_FILES,applyPose,applyLocomotion,applySocialGesture,animateHuman,animateFace} from './human.js';
import {gaitFoot,gaitTorso} from './biomechanical-gait.mjs';
import fit from './fit-cache.json';
import './character-lab.css';
const $=id=>document.getElementById(id),view=$('view'),scene=new THREE.Scene();scene.background=new THREE.Color('#303c45');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;view.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(40,1,.04,50),controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.95,0);camera.position.set(-2.65,1.75,-3.4);controls.enableDamping=true;controls.minDistance=.45;controls.maxDistance=6;
scene.add(new THREE.HemisphereLight('#f3f7ff','#655b54',1.35));
const key=new THREE.DirectionalLight('#fff4e7',2.2);key.position.set(-2.7,4.2,3.6);key.castShadow=true;key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-2.8,right:2.8,top:2.8,bottom:-2.8,near:.2,far:12});key.shadow.normalBias=.017;scene.add(key,key.target);
const fill=new THREE.DirectionalLight('#c7ddff',1.1);fill.position.set(2,2.2,-2.5);scene.add(fill);const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshStandardMaterial({color:'#596269',roughness:.86}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const seatScene=new THREE.Group();scene.add(seatScene);
const material=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const fabric=material('#353c42',.91),metal=material('#3c4248',.5,.5),wood=material('#a0774d',.62),keyboard=material('#25292c');
function box(g,w,h,d,x,y,z,m){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o}
const chair=new THREE.Group();seatScene.add(chair);let cushion=box(chair,.49,.065,.49,0,.44,.09,fabric),back=box(chair,.49,.54,.065,0,.75,.28,fabric),stem=box(chair,.06,.37,.06,0,.21,.09,metal);
for(let i=0;i<5;i++){const w=box(chair,.07,.065,.25,Math.sin(i*Math.PI*.4)*.13,.06,.09+Math.cos(i*Math.PI*.4)*.13,metal);w.rotation.y=i*Math.PI*.4;}
const desk=new THREE.Group();seatScene.add(desk);box(desk,1.65,.075,.78,0,.76,-.87,wood);for(const x of [-.75,.75])box(desk,.055,.72,.065,x,.36,-.57,metal);
box(desk,.59,.022,.19,0,.81,-.52,keyboard);for(let r=0;r<4;r++)for(let c=0;c<13;c++)box(desk,.036,.006,.036,(c-6)*.043,.825,-.59+r*.04,metal);
box(desk,.56,.34,.035,0,1.19,-1.03,keyboard);box(desk,.04,.24,.04,0,.92,-1.05,metal);
let actor=null,helper=null,t=0,last=0,paused=false,request=0,mode='idle';const pool=new Map();const localModels=new Map();
for(const name of HUMAN_FILES){const o=document.createElement('option');o.value=name;o.textContent=name.replaceAll('_',' ');$('model').append(o)}
$('model').value='daniel_formal';
async function addLocalModels(){try{const [mr,pr]=await Promise.all([fetch('/api/local-agent-models',{cache:'no-store'}),fetch('/api/openbot-presence',{cache:'no-store'})]);if(!mr.ok||!pr.ok)return;const models=(await mr.json()).models??[],agents=(await pr.json()).agents??[],names=new Map(agents.map(a=>[a.id,displayAgentName(a)]));const group=document.createElement('optgroup');group.label='OpenBot ajan tasarımları';for(const m of models){if(!/^agent-model-(?:0[1-9]|1[0-9]|20)$/.test(m.id))continue;localModels.set(m.id,m);const o=document.createElement('option');o.value=m.id;o.textContent=names.get(m.agentId)??m.id;group.append(o)}if(group.children.length)$('model').append(group);const requested=new URLSearchParams(location.search).get('model');if(localModels.has(requested)){document.getElementById('model').value=requested;void swap()}$('model-count').textContent=localModels.size+' özel ajan modeli • '+HUMAN_FILES.length+' temel rig';}catch{$('model-count').textContent='Temel rigler kullanılabilir.'}}
addLocalModels();
let extLib=null,extController=null,extMode='',extSeq=0,extRows=new Map();
const setMotionMeta=(s)=>{const el=$('motion-meta');if(el)el.textContent=s};
function motionExplanation(id,duration){const r=classifyOfficeMotion(id);return [extRows.get(id)?.name??id,duration.toFixed(2)+' sn',r.categoryLabel,r.policyLabel,r.reason,r.situations.map(x=>OFFICE_MOTION_SITUATION_LABELS[x]??x).join(', ')].filter(Boolean).join(' | ')}
async function initCatalog(){
 try{
  const response=await fetch('/api/local-agent-motions',{cache:'no-store'});if(!response.ok)throw Error('catalog unavailable');
  const data=await response.json(),lib=createExtendedMotionLibrary(data,{baseUrl:'/local-agent-motions/',maxCached:8});
  const rows=lib.catalog.map(m=>({m,r:classifyOfficeMotion(m.id)}));
  if(rows.length!==168||rows.some(({m,r})=>!r||r.officialGroup!==m.group)||new Set(rows.map(x=>x.m.id)).size!==168)throw Error('Katalog dogrulamasi basarisiz');
  const entries=motionCategories(),groups=new Map(),fragment=document.createDocumentFragment();
  for(const e of entries){const group=document.createElement('optgroup');group.label=e.label+' ('+e.count+')';group.dataset.category=e.id;groups.set(e.id,group);fragment.append(group);}
  for(const {m,r} of rows){const group=groups.get(r.category);if(!group)throw Error('Kategori eslesmedi');extRows.set(m.id,m);const o=document.createElement('option');o.value='ext:'+m.id;o.textContent=m.name;o.dataset.search=[m.id,m.group,r.categoryLabel,r.policyLabel,r.reason,...r.situations.map(x=>OFFICE_MOTION_SITUATION_LABELS[x]??x)].join(' ');o.dataset.policy=r.policy;group.append(o);}
  const select=$('motion'),previous=select.value;for(const group of select.querySelectorAll('optgroup'))if(group.querySelector('option[value^="og:"]'))group.remove();
  select.append(fragment);extLib=lib;
  if(previous.startsWith('og:')){select.value='ext:'+previous.slice(3);changeMode();}
  $('motion-count').textContent=rows.length+' hareket | '+entries.length+' kategori | '+rows.filter(x=>x.r.automaticCandidate).length+' temas testi gerektiren ofis adayı';
  setMotionMeta('Otomatik ofis davranışı yalnızca bağlam ve iskelet temas testinden geçerse etkin. Bu sahne ayrı önizlemedir.');
 }catch(e){$('motion-count').textContent='11 temel klip hazır; ek katalog yüklenemedi.';setMotionMeta(String(e.message??e));}
}
async function ensureExtended(){const req=++extSeq;extController=null;extMode='';if(!mode.startsWith('ext:')||!actor||!extLib)return;const id=mode.slice(4),target=actor;setMotionMeta('Hareket yükleniyor…');try{const ctrl=await extLib.bind(target.root,id,{bindPose:target.bindPose});if(req!==extSeq||target!==actor||mode!=='ext:'+id)return;if(!ctrl||!ctrl.names.includes(id))throw Error(extLib.status(id).reason??'Bu iskelette hareket eşleşmedi');extController=ctrl;extMode=id;t=0;setMotionMeta(motionExplanation(id,ctrl.duration(id)));}catch(e){if(req===extSeq)setMotionMeta('Hareket kullanılamadı: '+String(e.message??e));}}
$('motion-search').addEventListener('input',()=>{const term=$('motion-search').value.trim().toLocaleLowerCase('tr');for(const option of $('motion').querySelectorAll('option')){const group=option.parentElement?.label??'';option.hidden=!!term&&!((option.textContent+' '+group+' '+(option.dataset.search??'')).toLocaleLowerCase('tr').includes(term))&&option.value!==$('motion').value;}for(const group of $('motion').querySelectorAll('optgroup'))group.hidden=[...group.children].every(o=>o.hidden);});
void initCatalog();

function updateChair(){const m=localModels.get(actor.name);const r=fit.entries[actor.name]??m?.calibratedFit??fit.entries[m?.fallbackAvatar]??fit.entries.daniel_formal;cushion.position.y=r.seatY;back.position.y=r.seatY+.30;back.position.z=r.backZ-.87;stem.position.y=(r.seatY-.035)/2;stem.scale.y=(r.seatY-.035)/.37;}
function changeMode(){extSeq++;extController=null;extMode='';mode=$('motion').value;t=0;last=0;if(actor){applyPose(actor,'idleA');actor.last=0;actor.lastFace=undefined;actor.transition=null;actor.motionStatus=undefined;actor.socialState=null;}seatScene.visible=['idle','working','transition'].includes(mode);desk.visible=mode==='working';chair.position.z=0;$('gait-inspector').hidden=mode!=='walk';if(mode.startsWith('ext:')){void ensureExtended()}else setMotionMeta(mode==='walk'?'Temas ve adim kalibrasyonlu ofis yuruyusu.':'Kalibre edilmis yerel ofis davranisi; katalogda esdeger klip yoksa iskelet mekanigi kullanilir.');}
async function swap(){const req=++request,name=$('model').value;$('status').textContent='Yükleniyor…';try{const meta=localModels.get(name);const a=pool.get(name)??await makeHuman(name,{height:meta?.height,geometrySame:meta?.geometrySame});pool.set(name,a);if(pool.size>4){for(const key of pool.keys()){if(key!==name&&key!==actor?.name){pool.delete(key);break;}}}if(req!==request)return;if(actor)scene.remove(actor.group);if(helper){scene.remove(helper);helper.geometry.dispose();helper.material.dispose();helper=null}actor=a;actor.group.rotation.y=Math.PI;actor.group.position.set(0,0,0);actor.phase=Math.max(0,HUMAN_FILES.indexOf(name))*.93;scene.add(actor.group);updateChair();changeMode();$('skeleton').textContent='İskeleti göster';$('status').textContent=actor.bones+' kemik • '+actor.texturedMaterials+' dokulu malzeme • '+(actor.gameMotion?.names?.length??0)+' OpenGame klibi • görsel önizleme';view.dataset.ready=name;}catch(e){$('status').textContent='Model yüklenemedi: '+String(e.message??e);}}
$('model').onchange=swap;$('motion').onchange=changeMode;$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Sürdür':'Duraklat'};
$('skeleton').onclick=()=>{if(!actor)return;if(helper){scene.remove(helper);helper.geometry.dispose();helper.material.dispose();helper=null;$('skeleton').textContent='İskeleti göster'}else{helper=new THREE.SkeletonHelper(actor.root);scene.add(helper);$('skeleton').textContent='İskeleti gizle'}};
$('face').onclick=()=>{const h=actor?.b.Head.getWorldPosition(new THREE.Vector3())??new THREE.Vector3(0,1.2,0);controls.target.copy(h);camera.position.set(h.x+.28,h.y+.12,h.z-.80);controls.update()};
$('body').onclick=()=>{controls.target.set(0,.90,0);camera.position.set(-2.2,1.65,-2.8);controls.update()};
$('side').onclick=()=>{controls.target.set(0,.9,0);camera.position.set(3.2,1.05,0);controls.update()};
$('front').onclick=()=>{controls.target.set(0,.9,0);camera.position.set(0,1.05,-3.2);controls.update()};
function gaitInfo(p){const l=gaitFoot(p),r=gaitFoot(p+.5),b=gaitTorso(p);$('phase').value=l.phase.toFixed(3);$('gait-status').textContent=`Sol: ${l.stance?'destek':'salınım'} • Sağ: ${r.stance?'destek':'salınım'}\nAğırlık aktarımı: ${(b.shift*100).toFixed(1)} cm`;}
$('phase').oninput=()=>{if(!actor||mode!=='walk')return;paused=true;$('pause').textContent='Sürdür';t=Number($('phase').value)*.98;applyLocomotion(actor,{mode:'walk',phase:t/.98});gaitInfo(t/.98);};
function size(){const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(size).observe(view);size();swap();
renderer.setAnimationLoop(now=>{const dt=last?Math.min(.08,(now-last)/1000):0;last=now;if(actor&&!paused){t+=dt*Number($('speed').value);
 if(mode==='idle'||mode==='working'){animateHuman(actor,t,mode==='working'?'running':'queued');}
 else if(mode==='walk'){actor.group.rotation.y=Math.PI;applyLocomotion(actor,{mode:'walk',phase:t/.98});gaitInfo(t/.98);}
 else if(mode==='transition'){const raw=.5-.5*Math.cos(t*Math.PI/1.6);applyLocomotion(actor,{mode:'transition',progress:raw});chair.position.z=.94*raw;actor.group.position.z=.13*raw;}
 else if(mode.startsWith('ext:')){applyLocomotion(actor,{mode:'stand'});const id=mode.slice(4);if(extController&&extMode===id){const d=extController.duration(id);if(d)extController.sample(id,t/d,{upperBody:false,weight:1,loop:extRows.get(id)?.loops===true});}}
 else if(mode.startsWith('og:')){applyLocomotion(actor,{mode:'stand'});const clip=mode.slice(3);const duration=actor.gameMotion?.duration(clip);if(duration){const once=['jump','hard_landing'].includes(clip);actor.gameMotion.sample(clip,t/duration,{upperBody:false,weight:1,loop:!once});}else $('status').textContent='OpenGame klibi bu iskelette kullanılamıyor; doğal ayakta poz.';}
 else {applyLocomotion(actor,{mode:'stand',idleTime:t});if(mode==='social')applySocialGesture(actor,{phase:t,intensity:.8,lead:Math.floor(t/3)%2===0})}
 if(mode!=='transition')actor.group.position.z=0;animateFace(actor,t,mode==='working'?'running':'queued',0);}
 controls.update();renderer.render(scene,camera);
});
