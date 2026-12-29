import * as THREE from 'three';
import {round} from './interior.js';
import {EXTENSION_ZONES,EXTENSION_FOOTPRINTS,EXTENSION_DOORS,extensionFootprint} from './office-extension-data.mjs';
const makeMat=(color,roughness=.7,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const fmt=v=>v===null||v===undefined?'Doğrulanmadı':String(v);
export function buildOfficeExtension(parent,mat,block,summaryCallback=()=>[]){
 const root=new THREE.Group(),ceiling=new THREE.Group(),interactive=[],boards=new Map();
 const cutaway={west:new THREE.Group(),north:new THREE.Group(),south:new THREE.Group()};root.add(...Object.values(cutaway));
 root.name='Shared office · west wing';ceiling.name='West wing roof and lighting';parent.add(root,ceiling);
 const paint={
  plaster:makeMat('#939c9b',.87),frame:mat.frame,walnut:mat.walnut,wood:mat.veneer,
  archive:makeMat('#536d67',.85),blue:makeMat('#526977',.82),cloth:mat.textile,
  carpet:makeMat('#596967',.96),light:makeMat('#e8e4d6',.56),paper:makeMat('#e0e1d6',.95),
  book: ['#a79b7a','#536a71','#856b56','#668378','#b1b5a4','#4c4e5c','#8d6a60'].map(c=>makeMat(c,.91)),
  metal:mat.chrome,dark:mat.charcoal,black:mat.black,screen:mat.screen,
  server:makeMat('#29333a',.42,.24),rack:makeMat('#3f4d52',.37,.42),vents:makeMat('#11181b',.65,.08),
  amber:makeMat('#d5a45c',.42),wire:makeMat('#5f8580',.54),glass:mat.glass,
  glow:new THREE.MeshBasicMaterial({color:'#fff1d9'}),coolGlow:new THREE.MeshBasicMaterial({color:'#d9f2fb'}),green:makeMat('#647c53',.90)
 };
 const b=(w,h,d,x,y,z,m,r=.006,g=root)=>round(g,w,h,d,x,y,z,m,r);
 const cy=(r1,r2,h,x,y,z,m,seg=12)=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh;};
 const f=id=>{const a=extensionFootprint(id);if(!a)throw Error('unknown footprint '+id);return a;};
 for(const a of EXTENSION_FOOTPRINTS)block?.(a.x,a.z,a.w,a.d);
 const wingFloor=mat.roomTile.clone();for(const k of ['map','normalMap','roughnessMap']){if(wingFloor[k]){wingFloor[k]=wingFloor[k].clone();wingFloor[k].repeat.x=6/1.8;}}
 b(6,.15,11,-11,-.075,0,wingFloor);
 b(6,.10,11,-11,2.91,0,paint.plaster,.006,ceiling);
 for(const a of EXTENSION_FOOTPRINTS.filter(a=>a.kind==='wall')){
  const corridor=a.id.startsWith('corridor-wall');
  if(corridor){b(a.w,2.65,a.d,a.x,1.32,a.z,paint.glass,.004);b(.11,.09,a.d,a.x,.045,a.z,paint.frame);b(.11,.09,a.d,a.x,2.65,a.z,paint.frame);
   for(const ez of [a.z-a.d/2+.032,a.z+a.d/2-.032])b(.11,2.61,.064,a.x,1.31,ez,paint.frame);}
  else{const shell=cutaway[a.id.replace('-shell','')]??root;b(a.w,2.79,a.d,a.x,1.395,a.z,paint.plaster,.006,shell);b(a.w+.015,.10,a.d+.015,a.x,.07,a.z,paint.frame,.006,shell);}
 }
 // Glazed transoms and door frames articulate three open entrances without blocking them.
 for(const door of EXTENSION_DOORS){
  b(.14,.07,door.width+.15,door.x,2.25,door.z,paint.frame);
  for(const edge of [-1,1])b(.12,2.26,.045,door.x+.008,1.13,door.z+edge*(door.width/2+.024),paint.frame);
  b(.09,.38,door.width,door.x,2.48,door.z,paint.glass);
 }
 // Ceiling lights, no extra dynamic lights; the existing office lighting is retained.
 for(let i=0;i<3;i++){
  const z=EXTENSION_DOORS[i].z;
  b(2.55,.060,.36,-11.78,2.80,z,paint.frame,.012,ceiling);b(2.44,.012,.27,-11.78,2.763,z,paint.glow,.006,ceiling);
  b(.38,.045,2.22,-8.75,2.81,z,paint.frame,.008,ceiling);b(.28,.010,2.12,-8.75,2.782,z,paint.coolGlow,.006,ceiling);
 }
 // Rug zones have no collision. Visually distinct, but only a millimetre above floor.
 for(const [z,m] of [[-3.64,paint.carpet],[0,paint.blue],[3.64,paint.dark]])
  b(3.45,.008,3.18,-11.77,.004,z,m,.001);
 function plaque(text,x,z){
  const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#26383b';ctx.fillRect(0,0,512,96);ctx.fillStyle='#e0eee6';ctx.font='bold 28px sans-serif';ctx.fillText(text,16,59,480);
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;const q=new THREE.Mesh(new THREE.PlaneGeometry(1.35,.24),new THREE.MeshBasicMaterial({map:tx}));q.position.set(x,2.37,z);q.rotation.y=Math.PI/2;root.add(q);
 }
 function board(id,x,y,z,ry,w=1.40,h=.75){
  const c=document.createElement('canvas');c.width=512;c.height=288;const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;root.add(g);round(g,w+.07,h+.07,.055,0,0,0,paint.frame,.015);
  const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx}));q.position.z=.031;g.add(q);q.userData.zoneId=id;interactive.push(q);boards.set(id,{c,tx});
 }
 EXTENSION_ZONES.forEach((z,i)=>plaque(['ARŞİV','TASARIM STÜDYOSU','TEKNİK KONTROL'][i],-9.425,EXTENSION_DOORS[i].z));
 const legs=(a,y=.32,l=.64)=>{for(const dx of [-1,1])for(const dz of [-1,1])b(.045,l,.045,a.x+dx*(a.w/2-.11),y,a.z+dz*(a.d/2-.11),paint.frame);};
 function table(id,height=.75){
  const a=f(id); b(a.w,.055,a.d,a.x,height-.0275,a.z,paint.wood,.018);
  legs(a,(height-.055)/2,height-.055);
  b(a.w-.2,.045,.045,a.x,height-.11,a.z+a.d/2-.10,paint.frame);
  return a;
 }
 function seat(id,face=1,m=paint.blue){
  const a=f(id);const s=a.z+face*(a.d/2-.055);
  b(.48,.10,.47,a.x,.455,a.z,m,.035);b(.47,.47,.095,a.x,.745,s,m,.037);
  for(const x of [-.19,.19])for(const z of [-.17,.17])b(.035,.40,.035,a.x+x,.20,a.z+z,paint.frame);
  for(const x of [-.24,.24]){b(.038,.25,.042,a.x+x,.58,a.z+face*.105,paint.frame);b(.065,.040,.33,a.x+x,.70,a.z,m,.012);}
 }
 function bookcase(){
  const a=f('archive-books'),h=2.16;const front=a.x+a.w/2;
  b(a.w,h,.045,a.x,h/2,a.z-a.d/2+.022,paint.wood);b(a.w,h,.045,a.x,h/2,a.z+a.d/2-.022,paint.wood);
  b(.05,h,a.d-.09,a.x-a.w/2+.026,h/2,a.z,paint.walnut);
  for(let n=0;n<6;n++) b(a.w-.06,.036,a.d-.09,a.x,.15+n*.39,a.z,paint.wood);
  for(let row=0;row<4;row++){
   let z=a.z-a.d/2+.16;
   for(let n=0;n<13;n++){
    const w=.055+((n*7+row)%5)*.018,hh=.24+((n+row*3)%4)*.017;
    b(.32,hh,w,a.x+.03,.15+row*.39+.018+hh/2,z,paint.book[(n+row*2)%paint.book.length],.003);
    b(.005,.022,w*.82,front-.16,.15+row*.39+.11,z,paint.paper,.001);
    z+=w+.027;
   }
  }
  // Warm and useful: resting albums, brass bookends and file boxes fill the open bays.
  for(let row=0;row<4;row++){
   const y=.15+row*.39+.023,z=a.z+.36;
   b(.30,.18,.035,a.x+.04,y+.09,z,paint.metal,.004);
   b(.31,.018,.20,a.x+.04,y+.009,z-.074,paint.metal,.002);
   for(let n=0;n<3;n++){
    b(.30,.032,.30- n*.025,a.x+.025,y+.018+n*.035,a.z+.76,paint.book[(row+n+2)%7],.003);
    b(.004,.013,.24-n*.025,a.x+.178,y+.018+n*.035,a.z+.76,paint.paper,.001);
   }
   b(.30,.23,.33,a.x+.03,y+.115,a.z+1.22,paint.book[(row+4)%7],.005);
   b(.007,.073,.15,a.x+.184,y+.14,a.z+1.22,paint.paper,.002);
  }
  b(a.w-.06,.11,a.d-.10,a.x,.055,a.z,paint.frame);
 }
 bookcase();const read=table('archive-table');seat('archive-chair',-1,paint.archive);
 // Open laptop, reading pad and brass task lamp, all fitted to the table.
 b(.35,.024,.25,read.x-.40,.762,read.z,paint.frame);const laptop=b(.35,.23,.018,read.x-.40,.876,read.z-.12,paint.screen,.009);laptop.rotation.x=-.16;
 b(.26,.024,.31,read.x+.34,.763,read.z,paint.paper,.003);b(.02,.022,.18,read.x+.48,.785,read.z,paint.amber,.004);
 cy(.073,.082,.019,read.x+.65,.76,read.z+.23,paint.metal);cy(.012,.012,.38,read.x+.65,.96,read.z+.23,paint.metal);
 const shade=cy(.075,.13,.12,read.x+.65,1.10,read.z+.23,paint.light,16);
 const sofa=f('archive-bench');b(sofa.w,.12,.52,sofa.x,.26,sofa.z,paint.frame,.025);b(sofa.w-.16,.18,.45,sofa.x,.40,sofa.z,paint.archive,.052);
 b(sofa.w-.08,.33,.11,sofa.x,.61,sofa.z+.22,paint.archive,.035);for(const dx of [-.75,.75]){b(.10,.27,.53,sofa.x+dx,.49,sofa.z,paint.archive,.023);b(.05,.15,.05,sofa.x+dx,.105,sofa.z-.18,paint.frame);}
 const low=f('archive-coffee-table');b(low.w,.045,low.d,low.x,.45,low.z,paint.wood,.018);legs(low,.21,.42);b(.25,.03,.15,low.x,.487,low.z,paint.paper,.003);
 const plant=f('archive-plant');cy(.19,.15,.39,plant.x,.20,plant.z,paint.dark,16);cy(.16,.16,.015,plant.x,.395,plant.z,paint.walnut);
 for(let i=0;i<7;i++){const a=i*2.399,m=new THREE.Mesh(new THREE.SphereGeometry(.095,8,5),paint.green);m.position.set(plant.x+.14*Math.cos(a),.57+(i%3)*.07,plant.z+.14*Math.sin(a));m.scale.set(.65,1.8,.32);m.rotation.z=Math.sin(a)*.6;m.rotation.y=a;root.add(m);}
 board('archive',-12.32,1.67,-1.897,Math.PI,1.50,.74);
 // Design studio: communal work surface, reachable aisles, equipment and swatch storage.
 const work=table('design-worktable',.79);seat('design-chair-north',-1,paint.blue);seat('design-chair-south',1,paint.blue);
 for(const [x,z,m] of [[work.x-.45,work.z,paint.paper],[work.x+.45,work.z,paint.light]]){
  b(.40,.020,.29,x,.800,z,m,.004);for(let n=0;n<3;n++)b(.17,.012,.017,x-.058+n*.04,.817,z+.11,paint.book[n],.002);
 }
 b(.34,.08,.22,work.x+.02,.83,work.z,paint.dark,.011);b(.27,.12,.035,work.x+.02,.91,work.z-.075,paint.screen,.012);
 const cab=f('design-cabinet');b(cab.w,.88,cab.d,cab.x,.44,cab.z,paint.walnut,.009);
 for(let i=0;i<4;i++){const z=cab.z-cab.d/2+(i+.5)*cab.d/4;b(.045,.67,cab.d/4-.055,cab.x+cab.w/2+.017,.45,z,paint.wood,.003);b(.04,.04,.22,cab.x+cab.w/2+.046,.59,z,paint.metal);}
 b(cab.w+.03,.045,cab.d+.03,cab.x,.90,cab.z,paint.light,.014);
 // An original material library and acoustic wood-slat wall, within the
 // cabinet footprint. Actual swatches, pinned paper and color cards are decor,
 // never presented as live work or fabricated status.
 const felt=makeMat('#384b47',.96), cork=makeMat('#7b604a',.95), paleWood=makeMat('#b18b66',.78);
 const palette=['#b6ac93','#cf9b69','#748479','#526574','#9e7263','#e4dfca'].map(c=>makeMat(c,.93));
 b(.040,1.66,3.18,-13.878,1.79,0,felt,.006);
 for(let j=0;j<26;j++){
  const z=-1.49+j*.119;
  b(.034,1.58,.043,-13.836,1.79,z,j%3===0?paint.walnut:paleWood,.003);
 }
 // Two mounted sample boards interrupt the slats: tactile cork and cloth.
 for(const [z,base] of [[-.76,cork],[.76,felt]]){
  b(.051,1.14,1.27,-13.776,1.81,z,paint.walnut,.009);
  b(.016,1.07,1.20,-13.738,1.81,z,base,.005);
  for(let n=0;n<6;n++){
   const col=n%3,row=Math.floor(n/3),zz=z-.36+col*.35,yy=2.08-row*.45;
   b(.014,.300,.27,-13.716,yy,zz,palette[(n+(z>0?2:0))%6],.004);
   b(.004,.028,.24,-13.707,yy-.123,zz,paint.paper,.001);
   cy(.011,.011,.012,-13.70,yy+.125,zz,paint.metal,8).rotation.z=Math.PI/2;
  }
 }
 // Recessed wall wash, limited to the back cabinet and distinct warm studio tone.
 b(.09,.045,3.11,-13.77,2.655,0,paint.frame,.008);
 b(.035,.013,3.04,-13.735,2.624,0,paint.glow,.003);
 // Sample folders and real material chips on the cabinet top.
 for(let n=0;n<4;n++){
  b(.21,.029,.19,-13.58,.947+n*.030,-1.24,paint.book[n+1],.003);
  b(.004,.012,.16,-13.473,.947+n*.030,-1.24,paint.paper,.001);
 }
 for(let n=0;n<5;n++)b(.19,.014,.18,-13.61,.94,.6+n*.20,palette[n],.002);
 const samples=f('design-materials');b(samples.w,.65,samples.d,samples.x,.35,samples.z,paint.walnut,.009);
 for(let i=0;i<5;i++){b(.19,.08,.20,samples.x-.44+i*.22,.715,samples.z,paint.book[i],.008);}
 // Functional whiteboard, removable dry-erase marker tray and status display.
 b(1.55,.83,.07,-12.15,1.63,-1.775,paint.frame,.009);b(1.46,.74,.016,-12.15,1.63,-1.733,paint.paper,.004);
 b(1.39,.035,.09,-12.15,1.20,-1.68,paint.metal,.004);
 for(let i=0;i<3;i++){b(.19,.011,.013,-12.55+i*.40,1.75-i*.14,-1.719,paint.book[i],.001);}
 board('design',-10.38,1.67,-1.766,0,1.17,.64);
 // Technical room: vented equipment racks, patch panels, service desk and lockable cabinets.
 for(let i=1;i<=3;i++){
  const a=f('tech-rack-'+i),front=a.x+a.w/2;
  b(a.w,1.97,a.d,a.x,1.01,a.z,paint.server,.012);b(a.w+.03,.08,a.d+.03,a.x,2.01,a.z,paint.frame,.009);b(a.w+.03,.10,a.d+.03,a.x,.05,a.z,paint.frame,.009);
  for(const s of [-1,1]) b(.05,1.78,.05,front+.014,1.03,a.z+s*(a.d/2-.035),paint.metal,.003);
  for(let unit=0;unit<8;unit++){
   const y=.23+unit*.21;
   b(.045,.17,a.d-.10,front+.014,y,a.z,unit%3===0?paint.rack:paint.dark,.003);
   for(let n=0;n<4;n++)b(.010,.012,.32,front+.04,y-.052+n*.028,a.z+.10,paint.vents,.001);
   b(.012,.023,.037,front+.045,y+.046,a.z-.26,paint.wire,.001);
  }
  b(.055,.13,.024,front+.048,1.07,a.z+a.d/2-.08,paint.metal,.004);
  // Rack cable conduits, passive jack/port plates and a brushed header;
  // these are physical equipment details, not a simulation of live activity.
  b(.012,.055,a.d-.13,front+.037,1.935,a.z,paint.frame,.003);
  for(let n=0;n<6;n++){
   const oz=a.z-.24+n*.085;
   b(.015,.027,.036,front+.048,1.935,oz,paint.vents,.001);
   b(.006,.008,.022,front+.057,1.96,oz,paint.metal,.001);
  }
  const conduit=new THREE.CatmullRomCurve3([[front+.032,.92,a.z-.30],[front+.038,.88,a.z-.27],[front+.032,.81,a.z-.23]].map(p=>new THREE.Vector3(...p)));
  const cable=new THREE.Mesh(new THREE.TubeGeometry(conduit,8,.007,5,false),paint.wire);root.add(cable);
 }
 const console=table('tech-console',.78);seat('tech-chair',1,paint.dark);
 for(const dx of [-.45,.45]){
  b(.32,.035,.18,console.x+dx,.79,console.z,paint.frame,.006);
  b(.032,.21,.032,console.x+dx,.91,console.z-.08,paint.frame);
  b(.46,.29,.047,console.x+dx,1.065,console.z-.08,paint.black,.013);
  b(.425,.25,.006,console.x+dx,1.065,console.z-.052,paint.screen,.002);
 }
 b(.35,.020,.12,console.x,.794,console.z+.12,paint.dark,.004);
 const storage=f('tech-storage');b(storage.w,.90,storage.d,storage.x,.45,storage.z,paint.walnut,.009);b(storage.w+.03,.045,storage.d+.03,storage.x,.92,storage.z,paint.light,.012);
 for(let i=0;i<3;i++){const x=storage.x-storage.w/2+(i+.5)*storage.w/3;b(storage.w/3-.043,.72,.032,x,.44,storage.z-storage.d/2-.017,paint.wood,.005);b(.11,.030,.025,x,.63,storage.z-storage.d/2-.041,paint.metal,.003);}
 board('tech',-11.70,1.67,5.375,Math.PI,1.55,.75);
 function draw(state,presence){for(const [id,v] of boards){const ctx=v.c.getContext('2d'),zone=EXTENSION_ZONES.find(z=>z.id===id);ctx.fillStyle='#19282b';ctx.fillRect(0,0,512,288);ctx.fillStyle='#a9dac8';ctx.font='bold 29px sans-serif';ctx.fillText(zone.title,20,47,475);
  ctx.font='21px sans-serif';ctx.fillStyle='#d4dfdb';const rows=summaryCallback(id,state,presence)??[];
  if(rows.length)rows.slice(0,3).forEach(([label,value],i)=>ctx.fillText(label+': '+fmt(value),20,98+i*47,475));
  else ctx.fillText(zone.description,20,113,475);
  ctx.fillStyle='#98b4ac';ctx.font='17px sans-serif';ctx.fillText('Ajan HQ · ortak çalışma',20,262);v.tx.needsUpdate=true;
 }}
 draw(null,null);
 return {root,ceiling,interactive,draw,cutaway};
}

