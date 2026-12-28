import {workstationState} from './v8-live.mjs';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {makeHuman,animateHuman,applyPose,humanFor,HUMAN_FILES,MOTION_STATES} from './human.js';
import {interiorMaterials,round,pipe,palm,ergonomicBack} from './interior.js';
import {fitContacts,playerClear} from './contacts.js';
import {PROJECTS,STATUS,officeSlots,roomData,ownerName} from './model.js';
const V=THREE.Vector3;
export function makeStudio(host,onSelect){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#32383b');scene.fog=new THREE.FogExp2('#7c858b',.003);
 const camera=new THREE.PerspectiveCamera(43,1,.12,180);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.setClearColor('#102032');renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;host.append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.minDistance=1.2;controls.maxDistance=100;controls.maxPolarAngle=Math.PI/2-.1;controls.target.set(0,0,0);
 const hemi=new THREE.HemisphereLight('#fff7ec','#7b7772',1.5);scene.add(hemi);const sun=new THREE.DirectionalLight('#fff6e3',1.8);sun.position.set(-14,35,18);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-11,right:11,top:9,bottom:-9,near:.3,far:48});sun.shadow.bias=-.00022;sun.shadow.normalBias=.025;scene.add(sun,sun.target);renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.enabled=false;const fill=new THREE.DirectionalLight('#dbeaf3',.85);fill.position.set(12,8,-14);scene.add(fill);
 const base=new THREE.Group();scene.add(base);const desks=new THREE.Group();scene.add(desks);const envelope=new THREE.Group();scene.add(envelope);envelope.visible=false;const mat=interiorMaterials(renderer,scene,n=>host.dataset.materials=String(n));
 const targets=[],deskTargets=[],walls=[],furniture=[],roomSigns=new Map(),deskObjects=new Map();
 const materials=new Map(), geos=new Map();
 const m=(color,opts={})=>{const k=JSON.stringify([color,opts]);if(!materials.has(k))materials.set(k,new THREE.MeshStandardMaterial({color,roughness:.66,metalness:.08,...opts}));return materials.get(k)};
 function box(parent,w,h,d,x,y,z,color,opts={}){const k=[w,h,d].map(n=>n.toFixed(3)).join(',');if(!geos.has(k))geos.set(k,new THREE.BoxGeometry(w,h,d));const mesh=new THREE.Mesh(geos.get(k),typeof color==='object'?color:m(color,opts));mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh);return mesh}
 function cyl(parent,rt,rb,h,x,y,z,color,seg=12){const key='c'+[rt,rb,h,seg].join(',');if(!geos.has(key))geos.set(key,new THREE.CylinderGeometry(rt,rb,h,seg));const mesh=new THREE.Mesh(geos.get(key),m(color));mesh.position.set(x,y,z);parent.add(mesh);return mesh}
 function textTexture(lines,{w=512,h=256,accent='#81d3eb',bg='#102238',titleSize=35}={}){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=accent;c.fillRect(0,0,8,h);c.fillRect(8,0,w-8,5);c.textBaseline='top';
  lines.forEach((l,i)=>{c.fillStyle=i===0?'#f2fbff':i===1?accent:'#bed2e4';c.font=(i===0?'bold ':'')+(i===0?titleSize:22)+'px system-ui,sans-serif';let str=String(l);while(c.measureText(str).width>w-42&&str.length>1)str=str.slice(0,-2)+'…';c.fillText(str,25,24+i*53,w-35);});
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;return tex;
 }
 function sign(parent,w,h,x,y,z,lines,accent,rotation=0,meta=null){
  const tex=textTexture(lines,{w:512,h:256,accent,titleSize:39});const mat=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});const plate=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);plate.position.set(x,y,z);plate.rotation.y=rotation;parent.add(plate);if(meta){plate.userData=meta;if(!meta.task)targets.push(plate)}return plate;
 }
 function updateSign(plate,lines,accent){const previous=plate.material.map;plate.material.map=textTexture(lines,{accent,titleSize:37});plate.material.needsUpdate=true;previous.dispose()}
 function wall(x,z,w,d,roomColor){
  box(base,w,1.32,d,x,.66,z,mat.glass);box(base,w,.055,d+.018,x,1.32,z,mat.frame);box(base,w,.075,d+.025,x,.04,z,mat.frame);
  const longX=w>d,span=longX?w:d;
  box(envelope,w,1.66,d,x,2.13,z,mat.glass);box(envelope,w,.075,d+.018,x,2.97,z,mat.frame);
  for(let i=0;i<=Math.ceil(span/1.65);i++){const q=-span/2+span*i/Math.ceil(span/1.65);box(envelope,.055,2.96,.055,longX?x+q:x,1.48,longX?z:z+q,mat.frame)}
  walls.push({x,z,w:w+.22,d:d+.22});
 }
 const palms=[];const plant=(x,z)=>{const g=palm(base,x,z,mat);palms.push(g);furniture.push({x,z,w:.72,d:.72});g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g};
 // Photo-inspired rectified porcelain floor with relief normal maps; flush room floors.
 box(base,42.8,.22,26,3.9,-.145,0,'#4a4a47');box(base,42.1,.035,25.3,3.9,-.018,0,mat.tile);
 for(const z of [-2.3,2.3])box(base,40.8,.006,.022,3.7,.007,z,'#73716e');
 // Full-height glazed envelope and black open-cell ceiling in eye-level / inspection mode.
 const ceilingPaint=new THREE.MeshStandardMaterial({color:'#222222',roughness:.83});
 const ceiling=new THREE.Group();envelope.add(ceiling);box(ceiling,42.1,.07,25.3,3.9,3.04,0,ceilingPaint);
 // Instanced black lattice beams. The ceiling is omitted from the cutaway.
 const g1=new THREE.BoxGeometry(.018,.06,25.2),g2=new THREE.BoxGeometry(42,.06,.018),im1=new THREE.InstancedMesh(g1,mat.charcoal,211),im2=new THREE.InstancedMesh(g2,mat.charcoal,127),mx=new THREE.Matrix4();
 for(let i=0;i<211;i++){mx.makeTranslation(-17.05+i*42/210,2.975,0);im1.setMatrixAt(i,mx)}for(let i=0;i<127;i++){mx.makeTranslation(3.9,2.975,-12.6+i*25.2/126);im2.setMatrixAt(i,mx)}ceiling.add(im1,im2);
 // Recessed warm-white ceiling lights and industrial window bands.
 for(const p of PROJECTS){for(const dx of [-2.5,2.5])for(const dz of [-2.6,2.6]){const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.078,.078,.018,16),new THREE.MeshBasicMaterial({color:'#fff4de'}));lamp.position.set(p.x+dx,2.92,p.z+dz);ceiling.add(lamp)}}
 for(const z of [-12.18,12.18]){box(envelope,33.5,.74,.11,0,.37,z,mat.wallTile);box(envelope,33.5,.08,.13,0,.77,z,mat.frame);box(envelope,33.5,.08,.13,0,2.97,z,mat.frame);box(envelope,33.5,.06,.13,0,2.30,z,mat.frame);box(envelope,33.5,2.15,.08,0,1.86,z,mat.glass);for(let x=-16.5;x<=16.6;x+=1.5)box(envelope,.075,2.95,.12,x,1.48,z,mat.frame)}
 for(const x of [-16.95,24.05]){box(envelope,.15,3,25.3,x,1.5,0,mat.wallTile);}for(const x of [-16.4,-5.5,5.5,16.4])for(const z of [-12.1,12.1])box(envelope,.43,3.0,.21,x,1.5,z,mat.walnut);
 // Architectural factory view through the large windows, constructed from the supplied references without copying the photographs.
 const exteriorFloor=new THREE.Mesh(new THREE.BoxGeometry(63,.10,48),new THREE.MeshStandardMaterial({color:'#bfc8c9',roughness:.48}));exteriorFloor.position.set(3.5,-.12,0);envelope.add(exteriorFloor);
 for(const z of [-15.7,15.7,-21.4,21.4])for(const x of [-14,-7,0,7,14,21]){box(envelope,.44,6,.44,x,2.92,z,'#d5d9d8');box(envelope,.46,.36,.46,x,1.18,z,'#d5ac39');box(envelope,.47,.8,.47,x,.38,z,'#788389');box(envelope,6.95,.30,.3,x+3.5,5.55,z,'#a5b1b6')}
 for(const z of [-23,23]){box(envelope,65,5.8,.2,3.5,2.85,z,'#c5d0d2');for(let x=-25;x<=33;x+=6)box(envelope,4.3,.10,.35,x,5.3,z+(z<0?1:-1),'#fbfbf0',{emissive:'#fcf6e4',emissiveIntensity:1.35})}
 // Six glass-fronted project suites with open entrance at the corridor.
 for(const p of PROJECTS){
  const x=p.x,z=p.z,dir=z<0?1:-1;
  const room=box(base,10.5,.012,9.6,x,.006,z,mat.roomTile);room.userData={project:p.id};targets.push(room);
  box(base,10.48,.012,.055,x,.013,z-dir*4.75,'#55534e');
  wall(x,z-dir*4.85,10.5,.1,p.color);wall(x-5.26,z,.1,9.7,p.color);wall(x+5.26,z,.1,9.7,p.color);
  wall(x-3.65,z+dir*4.85,3.2,.1,p.color);wall(x+3.65,z+dir*4.85,3.2,.1,p.color);
  for(const dx of [-5.2,5.2])for(const dz of [-4.8,4.8])box(base,.11,1.33,.11,x+dx,.665,z+dz,mat.frame);
  const label=sign(base,3.5,.85,x,1.95,z-dir*4.69,[p.code+' / '+p.name,'KONTROL ODASI','Görev durumu bekleniyor'],p.color,z<0?0:Math.PI,{project:p.id});
  roomSigns.set(p.id,label);for(const dx of [-1.25,1.25])box(envelope,.025,.64,.025,x+dx,2.68,z-dir*4.69,mat.frame);
  
  // Backlit corridor placards, quiet reading bench and storage cabinets.
  furniture.push({x:x-2.6,z:z+dir*2.2,w:2.8,d:.85},{x:x+3.75,z:z+dir*2.7,w:1.7,d:.55},{x:x+1.7,z:z+dir*2.1,w:1.3,d:.74});round(base,2.8,.36,.75,x-2.6,.26,z+dir*2.2,mat.textile,.08);round(base,2.8,.54,.16,x-2.6,.65,z+dir*2.56,mat.textile,.045);
  box(base,.18,.14,.87,x-4.01,.46,z+dir*2.2,'#303030');box(base,.18,.14,.87,x-1.19,.46,z+dir*2.2,'#303030');
  round(base,1.7,.73,.55,x+3.75,.4,z+dir*2.7,mat.walnut,.02);for(let i=0;i<3;i++){round(base,.52,.58,.05,x+3.20+i*.54,.41,z+dir*2.39,mat.veneer,.007);box(base,.17,.023,.035,x+3.20+i*.54,.64,z+dir*2.34,mat.chrome)}
  round(base,1.3,.06,.74,x+1.7,.43,z+dir*2.1,mat.veneer,.025);for(const dx of [-.5,.5])box(base,.06,.4,.06,x+1.7+dx,.2,z+dir*2.1,'#263d50');
  
  
  plant(x-4.55,z-dir*4.13);plant(x+4.55,z-dir*4.13);
  // Wall-side warm wood storage with panel joints, handles and a recessed toe kick.
  const lx=x-4.79,lz=z+dir*.9;furniture.push({x:lx,z:lz,w:.63,d:2.65});round(base,.55,1.7,2.64,lx,.87,lz,mat.walnut,.01);box(base,.53,.08,2.6,lx,.047,lz,mat.black);
  for(let n=0;n<4;n++){round(base,.035,1.55,.626,lx+.29,.9,lz-1.0+n*.65,mat.veneer,.008);box(base,.038,.19,.022,lx+.325,1.02,lz-.78+n*.65,mat.chrome);}
  // Fine black mullions, dark ceiling, tall plants and warm natural wood from the photo references.

 }
 // Reception and meeting desk in the wide central corridor.
 const lobby=box(base,3.2,.12,3.6,-15.6,.11,0,'#99958d');lobby.userData={meeting:true};targets.push(lobby);
 furniture.push({x:-15.6,z:0,w:2.5,d:1.4},{x:15.5,z:0,w:3.1,d:1.15},{x:20.5,z:0,w:3.5,d:3.1});const table=box(base,2.5,.16,1.35,-15.6,.86,0,'#b18d69');table.userData={meeting:true};targets.push(table);
 for(const x of [-16.5,-14.7])for(const z of [-.65,.65])box(base,.08,.8,.08,x,.43,z,'#182c40');
 for(const z of [-1.2,1.2])for(const x of [-16.3,-14.9]){box(base,.58,.09,.58,x,.49,z,'#20475f');box(base,.58,.65,.1,x,.84,z+(z<0?-.26:.26),'#35657d');}
 const ms=sign(base,3.6,1.25,-15.8,1.75,0,['TOPLANTI','İlerleme · Engeller','Kalite / karar masası'],'#f2c788',Math.PI/2,{meeting:true});
 const reception=round(base,3.1,.13,1.15,15.5,.97,0,mat.veneer,.025);reception.userData={meeting:true};targets.push(reception);box(base,2.9,.8,1.1,15.5,.48,0,'#665348');
 const elevatorScreen=sign(base,3.5,1.2,15.5,1.8,-.62,['PROJE ASANSÖRÜ','6 PROJE · SEÇİM PANELİ','Tıkla: proje kontrol merkezi'],'#89dfed',0,{projects:true});plant(-13.3,0);plant(13.3,0);
 round(base,.46,.22,.38,15.94,1.15,.06,mat.charcoal,.018);round(base,.47,.07,.39,15.94,1.295,.06,mat.black,.014);round(base,.27,.017,.16,15.94,1.12,.28,mat.black,.005);box(base,.18,.004,.11,15.94,1.14,.30,mat.white);box(base,.08,.017,.05,15.79,1.323,.17,mat.screen);box(base,.035,.008,.023,15.72,1.328,.17,'#6f9977');
 // Dedicated glass-board meeting suite; no fictional conversation.
 const meetingFloor=box(base,7.05,.08,9.5,20.5,.055,0,'#a9a49b');meetingFloor.userData={meeting:true};targets.push(meetingFloor);
 wall(24.05,0,.1,9.6,'#80c9e9');wall(20.5,-4.79,7.1,.1,'#80c9e9');wall(20.5,4.79,7.1,.1,'#80c9e9');wall(16.95,-3.3,.1,2.9,'#80c9e9');wall(16.95,3.3,.1,2.9,'#80c9e9');
 const conf=box(base,3.4,.16,2.2,20.5,.89,0,'#a98566');conf.userData={meeting:true};targets.push(conf);box(base,2.9,.78,.7,20.5,.42,0,'#253b50');
 for(const dx of [-1.05,0,1.05])for(const dz of [-1.48,1.48]){box(base,.65,.09,.65,20.5+dx,.5,dz,'#333335');box(base,.65,.65,.11,20.5+dx,.82,dz+(dz<0?-.29:.29),'#38383b');cyl(base,.07,.07,.46,20.5+dx,.25,dz,'#14283b');}
 const confScreen=sign(base,4.7,2.3,20.5,2.09,-4.62,['TOPLANTI ODASI','İLERLEME / ENGELLER','QA · Kanıt · Karar'],'#f1c082',0,{meeting:true});
 // Two purpose-built rooms: management and presentation. Task capacity overflow has real desks in management.
 const managerRoom={id:'manager',name:'Müdür Odası',x:20.5,z:-8.65,color:'#f1c386'};
 const presentationRoom={id:'presentation',name:'Test / Sunum',x:20.5,z:8.65,color:'#a5d7f1'};
 for(const r of [managerRoom,presentationRoom]){
  const floor=box(base,7.05,.012,7.10,r.x,.006,r.z,mat.roomTile);floor.userData={[r.id]:true};targets.push(floor);
  wall(24.05,r.z,.1,7.14,r.color);wall(r.x,r.z-3.57,7.1,.1,r.color);wall(r.x,r.z+3.57,7.1,.1,r.color);wall(16.95,r.z-2.43,.1,2.25,r.color);wall(16.95,r.z+2.43,.1,2.25,r.color);
  round(base,1.85,.67,.54,23.45,.36,r.z+1.95,mat.walnut,.018);for(let i=0;i<3;i++){round(base,.55,.59,.025,23.45-.59+i*.59,.37,r.z+2.24,mat.veneer,.007);box(base,.11,.018,.024,23.45-.59+i*.59,.58,r.z+2.27,mat.chrome)}plant(23.35,r.z-2.80);
 }
 const managerScreen=sign(base,3.8,1.4,20.5,2.15,-11.98,['MÜDÜR ODASI','GERÇEK GÖREV KUYRUĞU','Öncelik · QA · kullanımı ölç'],managerRoom.color,0,{manager:true});
 box(base,3.92,1.52,.07,20.5,2.15,-12.03,mat.screen);
 const presentationScreen=sign(base,4.75,2.0,20.5,1.83,11.96,['TEST / SUNUM','DOĞRULANMIŞ KANITLAR','Sürümler · çalışan demo'],presentationRoom.color,Math.PI,{presentation:true});box(base,4.87,2.12,.08,20.5,1.83,12.015,mat.screen);
 // Theater / briefing benches do not imply that agents are currently meeting.
 for(const row of [0,1])for(const dx of [-1.36,0,1.36]){const x=20.5+dx,z=7.05+row*1.18;round(base,.64,.09,.58,x,.48,z,mat.textile,.025);round(base,.64,.55,.095,x,.80,z-.27,mat.textile,.04);for(const xx of [-.24,.24])for(const zz of [-.23,.23])box(base,.045,.43,.045,x+xx,.23,z+zz,mat.frame);furniture.push({x,z,w:.72,d:.66})}
 // The plinth sits on a subtle studio grid rather than floating city blocks.
 const grid=new THREE.GridHelper(180,90,'#454a4c','#3b4144');grid.position.y=-.6;scene.add(grid);
 // Reusable detailed keyboard, desk veneer and contact shadows.
 const keyCanvas=document.createElement('canvas');keyCanvas.width=768;keyCanvas.height=300;const kctx=keyCanvas.getContext('2d');kctx.fillStyle='#1a2329';kctx.fillRect(0,0,768,300);const rows=['ESC 1 2 3 4 5 6 7 8 9 0 - +','TAB Q W E R T Y U I O P [ ]','CAPS A S D F G H J K L ; ENTER','SHIFT Z X C V B N M , . / SHIFT','CTRL FN ALT SPACE ALT CTRL'];rows.forEach((r,i)=>{let words=r.split(' '),width=(736-(words.length-1)*5)/words.length;words.forEach((word,k)=>{const x=16+k*(width+5),y=13+i*56;kctx.fillStyle='#3b474d';kctx.fillRect(x,y,width,47);kctx.fillStyle='#68777c';kctx.fillRect(x+2,y+2,width-4,3);kctx.fillStyle='#d1dadd';kctx.font='bold 14px system-ui';kctx.textAlign='center';kctx.fillText(word,x+width/2,y+28)})});const keyTex=new THREE.CanvasTexture(keyCanvas);keyTex.colorSpace=THREE.SRGBColorSpace;
 const veneerCanvas=document.createElement('canvas');veneerCanvas.width=512;veneerCanvas.height=256;let wc=veneerCanvas.getContext('2d');wc.fillStyle='#ad9576';wc.fillRect(0,0,512,256);for(let i=0;i<180;i++){wc.strokeStyle=i%3?'rgba(68,45,27,.045)':'rgba(255,243,218,.08)';wc.beginPath();let yy=(i*17.73)%256;wc.moveTo(0,yy);for(let x=0;x<=512;x+=16)wc.lineTo(x,yy+Math.sin(x*.015+i*2.3)*1.4+Math.sin(x*.061+i)*.4);wc.stroke()}const veneer=new THREE.CanvasTexture(veneerCanvas);veneer.colorSpace=THREE.SRGBColorSpace;veneer.anisotropy=4;const wood=new THREE.MeshStandardMaterial({map:veneer,roughness:.67});
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=128;shadeCanvas.height=128;const sc=shadeCanvas.getContext('2d'),grad=sc.createRadialGradient(64,64,8,64,64,64);grad.addColorStop(0,'rgba(4,10,18,.34)');grad.addColorStop(.7,'rgba(4,10,18,.15)');grad.addColorStop(1,'rgba(4,10,18,0)');sc.fillStyle=grad;sc.fillRect(0,0,128,128);const shadeTex=new THREE.CanvasTexture(shadeCanvas);const shadeMat=new THREE.MeshBasicMaterial({map:shadeTex,transparent:true,depthWrite:false});
 function createDesk(slot,p,avatarName=humanFor(slot.task.role)){
  const {task:t,room,x,z}=slot,dir=room.z<0?1:-1,group=new THREE.Group();group.position.set(x,0,z);if(dir<0)group.rotation.y=Math.PI;desks.add(group);
  const st=STATUS[t.status];const table=round(group,2.1,.08,.98,0,.76,0,mat.veneer,.015);table.userData={task:t.id};deskTargets.push(table);
  for(const dx of [-.91,.91])for(const dz of [-.36,.36])round(group,.055,.72,.055,dx,.36,dz,mat.frame,.006);for(const dx of [-.91,.91])box(group,.06,.06,.78,dx,.1,0,mat.frame);

  round(group,.66,.39,.046,0,1.18,-.21,mat.screen,.013);round(group,.045,.28,.055,0,.925,-.25,mat.frame,.006);round(group,.28,.025,.19,0,.817,-.27,mat.frame,.018);round(group,.61,.335,.012,0,1.18,-.182,mat.black,.005);box(group,.027,.009,.026,.275,1.0,-.177,'#72a9b7',{emissive:'#488e7a',emissiveIntensity:.5});
  const screen=sign(group,.60,.331,0,1.18,-.174,[ownerName(p,t.role).toUpperCase(),st.name,'P'+t.priority.slice(-1)+' · '+t.evidenceCount+' kanıt'],st.color,0,{task:t.id,station:true});
  deskTargets.push(screen);round(group,.60,.025,.23,0,.812,.35,mat.black,.006);const keysMesh=new THREE.Mesh(new THREE.PlaneGeometry(.58,.21),new THREE.MeshBasicMaterial({map:keyTex}));keysMesh.rotation.x=-Math.PI/2;keysMesh.position.set(0,.829,.35);group.add(keysMesh);const mouseMesh=new THREE.Mesh(new THREE.SphereGeometry(.073,16,12),m('#354147',{roughness:.45}));mouseMesh.scale.set(.72,.44,1);mouseMesh.position.set(.57,.824,.32);group.add(mouseMesh);box(group,.025,.026,.06,.57,.858,.30,'#a3b2ba');
  // Compact tower, ventilation, USB slots, cables, grey fabric partition and drawer pedestal.
  round(group,.18,.37,.38,.72,.985,-.17,mat.black,.012);round(group,.17,.35,.012,.72,.985,.026,mat.charcoal,.005);for(let i=0;i<9;i++)box(group,.125,.007,.007,.72,.867+i*.014,.035,mat.frame);
  cyl(group,.012,.012,.01,.72,1.135,.03,st.color,12).rotation.x=Math.PI/2;box(group,.033,.013,.004,.686,1.09,.036,mat.chrome);box(group,.025,.012,.004,.753,1.09,.036,mat.frame);
  pipe(group,[[0,.86,-.31],[.22,.823,-.40],[.52,.82,-.4],[.68,.83,-.34]],.008,mat.black);
  round(group,1.86,.38,.038,0,1.01,-.47,mat.gray,.012);box(group,.035,.32,.065,-.83,.996,-.45,mat.frame);box(group,.035,.32,.065,.83,.996,-.45,mat.frame);
  round(group,.35,.57,.54,.79,.32,-.035,mat.charcoal,.01);for(let i=0;i<3;i++){round(group,.323,.171,.027,.79,.152+i*.18,.249,mat.veneer,.006);round(group,.105,.014,.025,.79,.205+i*.18,.272,mat.chrome,.004)}
  // Desk paper and small personal accessories: no personal information.
  round(group,.21,.003,.29,-.73,.803,.18,mat.white,.001);box(group,.014,.012,.145,-.60,.813,.16,mat.black);
  const led=box(group,.035,.014,.029,.72,1.176,-.04,st.color,{emissive:st.color,emissiveIntensity:.6});led.material=led.material.clone();
  // Office chair, actual textured human rig loaded asynchronously; no blocky placeholder.
  const chairSeat=round(group,.49,.065,.49,0,.45,.96,mat.textile,.04);const chairStem=cyl(group,.038,.053,.43,0,.22,.96,'#90979a',20);
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const leg=round(group,.045,.045,.35,Math.sin(a)*.15,.07,.96+Math.cos(a)*.15,mat.black,.015);leg.rotation.y=a;for(const dx of [-.018,.018]){const wheel=cyl(group,.037,.037,.022,Math.sin(a)*.31+dx,.038,.96+Math.cos(a)*.31,'#222326',16);wheel.rotation.z=Math.PI/2;}}
  const chairBack=ergonomicBack(group,mat);chairBack.position.set(0,.77,1.28);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.7,2.6),shadeMat);shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.017,.35);group.add(shadow);const person={group,screen,led,status:t.status,fresh:false,actor:null,room:room.id,dir,chairSeat,chairBack,chairStem,report:null};deskObjects.set(t.id,person);
  makeHuman(avatarName).then(actor=>{if(deskObjects.get(t.id)!==person)return;
    actor.phase=[...t.id].reduce((n,c)=>n+c.charCodeAt(0),0)%137/13;actor.group.position.set(0,0,.87);group.add(actor.group);person.actor=actor;
    const r=fitContacts(actor,group);person.report=r;chairSeat.position.y=r.seatY;chairStem.scale.y=Math.max(.45,(r.seatY-.03)/.43);chairStem.position.y=(r.seatY-.03)/2;chairBack.position.y=r.seatY+.307;chairBack.position.z=r.backZ;
    applyPose(actor,(MOTION_STATES[person.status]??MOTION_STATES.queued)[0]);host.dataset.humans=String([...deskObjects.values()].filter(x=>x.actor).length);host.dataset.texturedHumans=String([...deskObjects.values()].filter(x=>x.actor?.texturedMaterials>=3).length);const reports=[...deskObjects.values()].map(x=>x.report).filter(Boolean);host.dataset.contactDetails=JSON.stringify(reports.map(r=>({byPose:r.byPose,backZ:r.backZ,seatY:r.seatY})));host.dataset.contacts=JSON.stringify(reports.reduce((a,r)=>({poses:a.poses+r.poses,sampled:a.sampled+r.sampled,table:a.table+r.table,keyboard:a.keyboard+r.keyboard,chairBack:a.chairBack+r.chairBack,seat:a.seat+r.seat,accessories:a.accessories+r.accessories}),{poses:0,sampled:0,table:0,keyboard:0,chairBack:0,seat:0,accessories:0}));
  }).catch(e=>{if(deskObjects.get(t.id)!==person)return;person.error=true;host.dataset.failedHumans=String([...deskObjects.values()].filter(x=>x.error).length);console.warn('Human model unavailable:',t.role,e.message)});
  const hit=box(group,1.8,1.8,1.7,0,.9,.33,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.userData={task:t.id};deskTargets.push(hit);
  
 }
 let lowQuality=false;function detailLights(on,target=new THREE.Vector3(3,0,0)){renderer.shadowMap.enabled=!!on&&!lowQuality;sun.target.position.copy(target);sun.position.copy(target).add(new THREE.Vector3(-9,14,8));sun.target.updateMatrixWorld(true);sun.shadow.needsUpdate=true;for(const g of palms)g.visible=true;}
 let p=null,structure='',mode='overview',yaw=0,pitch=0,keys=new Set(),drag=null,selected=null,appPaused=false,available=true;const overlay=document.getElementById('room-labels');const tagMap=new Map();
 for(const room of [...PROJECTS,managerRoom,presentationRoom]){const b=document.createElement('button');b.className='room-tag';b.style.setProperty('--room-accent',room.color);b.textContent=(room.code?room.code+' ':'')+room.name;b.onclick=()=>{if(room.id==='manager'){focusManager();onSelect({manager:true})}else if(room.id==='presentation'){focusPresentation();onSelect({presentation:true})}else{focus(room.id);onSelect({project:room.id})}};overlay.append(b);tagMap.set(room.id,b);}
 function setData(data){p=data;available=true;desks.visible=true;const slots=officeSlots(data);const signature=slots.map(s=>s.task.id+':'+s.room.id).join('|');if(signature!==structure){if(skeleton){scene.remove(skeleton);skeleton.dispose();skeleton=null;host.dataset.skeleton='off';}for(const o of deskObjects.values()){o.screen.material.map.dispose();o.screen.material.dispose();o.screen.geometry.dispose();o.led.material.dispose();}for(const child of [...desks.children])desks.remove(child);deskObjects.clear();deskTargets.length=0;host.dataset.humans='0';host.dataset.texturedHumans='0';host.dataset.failedHumans='0';structure=signature;const used=new Set();for(const s of slots){const preferred=humanFor(s.task.role),name=!used.has(preferred)?preferred:HUMAN_FILES.find(x=>!used.has(x))??preferred;used.add(name);createDesk(s,data,name)}}
  for(const slot of slots){const t=slot.task,o=deskObjects.get(t.id),v=workstationState(data,t),st=STATUS[v.visual]??STATUS[t.status];if(!o)continue;const obs=v.observed,tag=[t.status,t.evidenceCount,v.visual,obs?.observedAt,obs?.stale,obs?.test].join('|');if(o.tag!==tag){updateSign(o.screen,[ownerName(data,t.role).toUpperCase(),obs?v.label:'KUYRUK · '+STATUS[t.status].name,obs?obs.source+' · '+STATUS[t.status].name:t.priority+' · '+t.evidenceCount+' kanıt'],st.color);o.led.material.dispose();o.led.material=m(st.color,{emissive:st.color,emissiveIntensity:1.1}).clone();o.tag=tag;o.status=v.visual;o.fresh=v.fresh;}}
  host.dataset.liveDesks=String([...deskObjects.values()].filter(o=>o.fresh).length);
  const liftTag=[data.projects.length,data.counts.blocked,data.counts.awaiting_owner].join('|');if(elevatorScreen.userData.tag!==liftTag){updateSign(elevatorScreen,['PROJE ASANSÖRÜ',data.projects.length+' PROJE · '+data.counts.blocked+' ENGEL','Tıkla: proje kontrol merkezi'],'#89dfed');elevatorScreen.userData.tag=liftTag;}
  const meetTag=[data.counts.running,data.counts.blocked,data.counts.review].join('|');if(confScreen.userData.tag!==meetTag){updateSign(confScreen,['TOPLANTI ODASI',data.counts.blocked+' ENGEL · '+data.counts.review+' QA',data.counts.running+' aktif görev'],'#f1c082');confScreen.userData.tag=meetTag;}
  const mt=[data.counts.running,data.counts.review,data.counts.awaiting_owner,data.telemetry?.measuredRuns??0].join('|');if(managerScreen.userData.tag!==mt){updateSign(managerScreen,['MÜDÜR ODASI',data.counts.running+' aktif · '+data.counts.review+' QA',data.telemetry?.measuredRuns?data.telemetry.measuredRuns+' ölçülen koşu':'Token / maliyet ölçülmedi'],managerRoom.color);managerScreen.userData.tag=mt;}
 const pt=(data.proofs??[]).length;if(presentationScreen.userData.tag!==String(pt)){updateSign(presentationScreen,['TEST / SUNUM',pt+' kanıt kaydı','Sürümler / yerel demo'],presentationRoom.color);presentationScreen.userData.tag=String(pt);}
 for(const room of PROJECTS){const r=roomData(data,room.id);const label=roomSigns.get(room.id);const tagButton=tagMap.get(room.id);tagButton.textContent=room.code+' · '+room.name+'  '+r.done+'/'+r.total;tagButton.dataset.blocked=r.blocked?'yes':'no';const tag=[r.total,r.done,r.blocked,r.review,r.running].join('|');if(label.userData.tag!==tag){updateSign(label,[room.code+' / '+room.name,r.done+'/'+r.total+' tamamlandı',r.blocked+' engel · '+r.review+' QA'],room.color);label.userData.tag=tag;}}
 }
 function overview(){envelope.visible=false;detailLights(false);mode='overview';overlay.hidden=false;controls.enabled=true;controls.target.set(3.5,0,0);camera.position.set(25,39,39);camera.lookAt(3.5,0,0);controls.update();}
 function walk(){envelope.visible=true;detailLights(true);mode='walk';overlay.hidden=true;controls.enabled=false;camera.position.set(0,1.68,0);yaw=0;pitch=0;look()}
 function look(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}
 function focus(id){if(mode==='overview'){envelope.visible=false;detailLights(false)}const room=PROJECTS.find(x=>x.id===id);if(!room)return;selected=id;if(mode==='walk'){camera.position.set(room.x,1.68,room.z>0?2.7:-2.7);yaw=room.z>0?Math.PI:0;pitch=0;look()}else{controls.target.set(room.x,0,room.z);camera.position.set(room.x+6,13,room.z+(room.z>0?-12:12));controls.update()}}
 function focusSpecial(r){if(mode==='walk'){camera.position.set(16.2,1.68,r.z);yaw=-Math.PI/2;pitch=0;look()}else{envelope.visible=false;detailLights(false);controls.target.set(r.x,0,r.z);camera.position.set(r.x+5,11,r.z+9);controls.update()}}
 function focusManager(){focusSpecial(managerRoom)}
 function focusPresentation(){focusSpecial(presentationRoom)}
 function focusMeeting(){if(mode==='overview'){envelope.visible=false;detailLights(false)}if(mode==='walk'){camera.position.set(18.1,1.68,0);yaw=-Math.PI/2;pitch=0;look()}else{controls.target.set(20.5,0,0);camera.position.set(24,10,11);controls.update()}}
 let skeleton=null;function toggleSkeleton(id){if(skeleton){scene.remove(skeleton);skeleton.dispose();skeleton=null;host.dataset.skeleton='off';return false}const o=deskObjects.get(id);if(!o?.actor)return false;skeleton=new THREE.SkeletonHelper(o.actor.root);skeleton.material.depthTest=false;skeleton.renderOrder=5;scene.add(skeleton);host.dataset.skeleton='on';host.dataset.skeletonBones=String(o.actor.bones);return true}
 function inspectHuman(id){const o=deskObjects.get(id);if(!o)return;envelope.visible=true;mode='overview';overlay.hidden=true;controls.enabled=true;const pos=o.group.getWorldPosition(new THREE.Vector3()),d=o.dir,room=PROJECTS.find(r=>r.id===o.room),side=room&&pos.x>room.x+.2?-1:1;detailLights(true,pos);controls.target.set(pos.x,pos.y+1.04,pos.z+d*.66);camera.position.set(pos.x+side*1.74,pos.y+1.60,pos.z+d*.03);for(const g of palms)if(g.position.distanceTo(new THREE.Vector3(camera.position.x,0,camera.position.z))<1.55)g.visible=false;controls.update()}
 function focusTask(id){const o=deskObjects.get(id);if(!o)return;if(o.group.position.x>17){focusManager();return}const room=PROJECTS.find(x=>x.id===p.tasks.find(t=>t.id===id)?.project);if(room)focus(room.id)}
 const resize=()=>{let w=host.clientWidth||1,h=host.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe(host);resize();overview();
 const ray=new THREE.Raycaster();const mouse=new THREE.Vector2();const cvs=renderer.domElement;let start=null;
 cvs.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY};if(mode==='walk'){drag={x:e.clientX,y:e.clientY};cvs.setPointerCapture(e.pointerId);}});
 cvs.addEventListener('pointermove',e=>{if(mode==='walk'&&drag){yaw-=(e.clientX-drag.x)*.005;pitch=Math.max(-1.15,Math.min(1.15,pitch-(e.clientY-drag.y)*.004));drag={x:e.clientX,y:e.clientY};look();}});
 cvs.addEventListener('pointerup',e=>{drag=null;if(!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)>6)return;const r=cvs.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,camera);const hits=ray.intersectObjects([...deskTargets,...targets.filter(t=>!t.userData.task)],false);const monitor=hits.find(h=>h.object.userData.station);const hit=monitor&&hits[0]&&monitor.distance-hits[0].distance<.85?monitor:hits[0];if(hit)onSelect(hit.object.userData)});
 window.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){if(mode==='walk')e.preventDefault();keys.add(e.key.toLowerCase())}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
 function canMove(x,z){const deskFurniture=[...deskObjects.values()].map(o=>({x:o.group.position.x,z:o.group.position.z+o.dir*.38,w:2.16,d:1.9}));return playerClear(x,z,walls,[...furniture,...deskFurniture])}
 let prev=performance.now();let paused=false;const point=new THREE.Vector3();function animate(now){requestAnimationFrame(animate);if(paused||appPaused)return;const dt=Math.min(.04,(now-prev)/1000);prev=now;if(mode==='walk'){let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0);let s=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);if(f||s){const v=3.8*dt/Math.max(1,Math.hypot(f,s));let dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*v,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*v;if(canMove(camera.position.x+dx,camera.position.z))camera.position.x+=dx;if(canMove(camera.position.x,camera.position.z+dz))camera.position.z+=dz;}}else controls.update();for(const o of deskObjects.values()){if(o.actor)animateHuman(o.actor,now/1000,o.status);if(o.led.material)o.led.material.emissiveIntensity=o.fresh&&o.status==='running'?1.1+.5*Math.sin(now*.005):.72;}renderer.render(scene,camera);if(mode==='overview'){const w=host.clientWidth,h=host.clientHeight;for(const room of [...PROJECTS,managerRoom,presentationRoom]){point.set(room.x,2.75,room.z);point.project(camera);const x=(point.x*.5+.5)*w,y=(-point.y*.5+.5)*h;const tag=tagMap.get(room.id);tag.style.left=x+'px';tag.style.top=y+'px';tag.style.visibility=point.z>1||x<20||x>w-20||y<65||y>h-35?'hidden':'visible';}}}requestAnimationFrame(animate);
 document.addEventListener('visibilitychange',()=>{paused=document.hidden;prev=performance.now()});
 function setUnavailable(){available=false;desks.visible=false;for(const room of PROJECTS){const label=roomSigns.get(room.id);updateSign(label,[room.code+' / '+room.name,'BAĞLANTI YOK','Durum bilinmiyor'],room.color);delete label.userData.tag;tagMap.get(room.id).textContent=room.name+' · —'}updateSign(confScreen,['TOPLANTI','BAĞLANTI YOK','Durum bilinmiyor'],'#f1c082');delete confScreen.userData.tag;}
 return {setData,setUnavailable,overview,walk,focus,focusTask,focusMeeting,focusManager,focusPresentation,inspectHuman,toggleSkeleton,mode:()=>mode,pause(v){appPaused=v;prev=performance.now()},key(k,v){if(v)keys.add(k);else keys.delete(k)},quality(low){lowQuality=low;renderer.shadowMap.enabled=!low&&envelope.visible;renderer.setPixelRatio(low?0.8:Math.min(devicePixelRatio,1.35));resize()}};
}
