import * as THREE from 'three';
import {round} from './interior.js';
import {contactShadows} from './office-depth.js';
import {LIVING_BOUNDS,LIVING_ZONES,LIVING_DOORS,LIVING_FOOTPRINTS,livingFootprint} from './office-living-data.mjs';
// Home-like shared amenities, entirely original low-cost geometry. Surfaces
// are reused so the existing static batcher can combine every opaque room.
const paint=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const TAU=2*Math.PI;
export function buildOfficeLiving(parent,mat,block,summaryCallback=()=>[]){
 const root=new THREE.Group(),ceiling=new THREE.Group(),interactive=[],boards=new Map();
 root.name='Ortak ofis • güney yaşam kanadı';ceiling.name='Yaşam kanadı tavanı';
 const cutaway={west:new THREE.Group(),east:new THREE.Group(),south:new THREE.Group()};
 for(const [side,g] of Object.entries(cutaway)){g.name='Living cutaway '+side;root.add(g);}
 parent.add(root,ceiling);
 const tone=(base,color)=>{const out=base.clone();out.color.set(color);return out;};const fabric=color=>{const out=paint(color,.94);if(mat.acoustic?.normalMap){out.normalMap=mat.acoustic.normalMap;out.normalScale=new THREE.Vector2(.21,.21);out.roughnessMap=mat.acoustic.roughnessMap??null;}return out;};const m={plaster:paint('#c7bdac',.94),walnut:tone(mat.walnut,'#795e48'),wood:tone(mat.veneer,'#baa084'),frame:mat.frame,dark:mat.charcoal,stone:paint('#bdb8aa',.52),white:mat.white,metal:mat.brass??mat.chrome,chrome:mat.chrome,black:mat.black,glass:mat.glass,screen:mat.screen,
  sage:fabric('#738879'),soft:fabric('#b4a58f'),teal:fabric('#5d7578'),terracotta:fabric('#986e5d'),paper:paint('#ddd6c7',.95),rug:paint('#a7a08c',1),trim:paint('#7e7d72',.9),soil:paint('#504132',1),green:paint('#5e7951',.83),
  books:['#596f6c','#805d4e','#8a805f','#a9b1a2','#4d5f6c','#b19580'].map(c=>paint(c,.92)),
  glow:new THREE.MeshBasicMaterial({color:'#f5e4c5'}),leaf:new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.82})};
 const b=(w,h,d,x,y,z,material=m.wood,r=.006,g=root)=>round(g,w,h,d,x,y,z,material,r);
 const cyl=(r1,r2,h,x,y,z,material,g=root,seg=12)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg),material);o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;g.add(o);return o;};
 const f=id=>{const a=livingFootprint(id);if(!a)throw Error('Unknown living footprint '+id);return a;};
 const gFor=id=>{const a=f(id),g=new THREE.Group();g.name='Living furniture '+id;g.position.set(a.x,0,a.z);root.add(g);return [g,a];};
 const fb=(g,w,h,d,x,y,z,material,r=.006)=>b(w,h,d,x,y,z,material,r,g);
 const fc=(g,r1,r2,h,x,y,z,material,seg=12)=>cyl(r1,r2,h,x,y,z,material,g,seg);
 for(const a of LIVING_FOOTPRINTS)block?.(a.x,a.z,a.w,a.d);
 // Floor tiles continue the existing materials; no overlapping floor collider.
 const floor=mat.roomTile.clone();for(const k of ['map','normalMap','roughnessMap'])if(floor[k]){floor[k]=floor[k].clone();floor[k].repeat.set(16/1.8,7/1.8);}
 b(16,.15,7,0,-.075,9,floor);
 b(16,.1,7,0,3.0,9,m.plaster,.006,ceiling);
 // Outer perimeter glazing has a solid collision footprint, rendered with
 // lower walnut/stone sill and high glass band. Walls can cut away independently.
 for(const a of LIVING_FOOTPRINTS.filter(a=>a.kind==='wall')){
  const shell=a.id.endsWith('-shell'),g=shell?cutaway[a.id.replace('-shell','')]:root;
  const aisle=a.id.startsWith('aisle-'),longX=a.w>a.d;
  if(shell){
   b(a.w,.74,a.d,a.x,.37,a.z,m.walnut,.006,g);b(a.w,.19,a.d,a.x,2.735,a.z,m.plaster,.006,g);
   b(a.w,1.91,a.d,a.x,1.695,a.z,m.glass,.003,g);b(a.w,.08,a.d,a.x,.78,a.z,m.frame,.006,g);b(a.w,.08,a.d,a.x,2.61,a.z,m.frame,.006,g);
   const len=longX?a.w:a.d,panels=Math.ceil(len/1.65);
   for(let i=0;i<=panels;i++){const v=-len/2+i*len/panels;b(longX?.075:a.w,1.88,longX?a.d:.075,a.x+(longX?v:0),1.70,a.z+(longX?0:v),m.frame,.003,g);}
  }else if(aisle){
   b(a.w,2.61,a.d,a.x,1.305,a.z,m.glass,.004,g);b(a.w,.10,a.d,a.x,.05,a.z,m.frame,.003,g);b(a.w,.08,a.d,a.x,2.57,a.z,m.frame,.003,g);
   for(const end of [-1,1])b(a.w,2.57,.052,a.x,1.285,a.z+end*(a.d/2-.026),m.frame,.002,g);
  }else{
   b(a.w,2.77,a.d,a.x,1.385,a.z,m.plaster,.006,g);b(a.w,.11,a.d,a.x,.055,a.z,m.walnut,.003,g);
   // Inlaid horizontal walnut band warms the solid divider without protrusions.
   b(a.w,.075,a.d+.007,a.x,.92,a.z,m.walnut,.002,g);
  }
 }
 for(const door of LIVING_DOORS){
  b(.13,.10,door.width+.12,door.x,2.25,door.z,m.frame,.002);
  b(.10,.45,door.width,door.x,2.52,door.z,m.glass,.002);
  for(const sign of [-1,1])b(.10,2.22,.048,door.x,1.11,door.z+sign*(door.width/2+.024),m.frame,.002);
 }
 // Existing scene lights illuminate the wing; warm fixture surfaces only.
 for(const zone of LIVING_ZONES){const x=zone.id==='bistro'||zone.id==='living'?-4.65:4.65,z=zone.waypoint[1];b(2.24,.065,.29,x,2.75,z,m.frame,.01,ceiling);b(2.12,.014,.21,x,2.71,z,m.glow,.003,ceiling);}
 for(const z of [6.2,8.35,10.45,12.05]){b(.38,.04,.85,0,2.83,z,m.frame,.005,ceiling);b(.32,.012,.73,0,2.802,z,m.glow,.003,ceiling);}
 // Washable rugs are floor-level, so they do not register obstructions.
 function rug(x,z,w,d,color){b(w,.008,d,x,.004,z,color,.002);b(w-.13,.003,d-.13,x,.01,z,m.rug,.001);}
 rug(-5.05,11.04,3.5,2.48,m.trim);rug(5.45,7.22,2.4,2.82,m.teal);rug(5.28,11.13,2.72,2.35,m.sage);
 function legs(g,a,h,material=m.frame){for(const x of [-1,1])for(const z of [-1,1])fb(g,.045,h,.045,x*(a.w/2-.075),h/2,z*(a.d/2-.075),material);}
 function table(id,height=.74,surface=m.wood){const [g,a]=gFor(id);fb(g,a.w,.055,a.d,0,height-.0275,0,surface,.016);legs(g,a,height-.055);return [g,a];}
 function chair(id,rotation=0,cloth=m.sage,arm=true){const [g,a]=gFor(id);g.rotation.y=rotation;const w=rotation===Math.PI/2||rotation===-Math.PI/2?a.d:a.w,d=rotation===Math.PI/2||rotation===-Math.PI/2?a.w:a.d;
  // A chair's bounding envelope includes its frame, arms, and back.
  fb(g,w-.065,.14,d-.055,0,.43,.012,cloth,.045);fb(g,w-.085,.43,.14,0,.73,-d/2+.08,cloth,.035);
  for(const x of [-1,1])for(const z of [-1,1])fc(g,.025,.033,.37,x*(w/2-.085),.185,z*(d/2-.085),m.wood,8);
  if(arm)for(const x of [-1,1]){fb(g,.072,.26,.07,x*(w/2-.055),.57,-d/2+.16,m.frame,.008);fb(g,.105,.057,d-.19,x*(w/2-.055),.68,.005,cloth,.024);}
  return g;
 }
 function sofa(id,cloth=m.soft){const [g,a]=gFor(id);fb(g,a.w-.03,.24,a.d-.025,0,.27,0,cloth,.047);
  const count=Math.max(2,Math.round(a.w/.85));for(let n=0;n<count;n++){const w=(a.w-.22)/count,x=-a.w/2+.11+(n+.5)*w;fb(g,w-.028,.13,a.d-.16,x,.43,.04,cloth,.035);fb(g,w-.028,.40,.15,x,.69,a.d/2-.09,cloth,.038);}
  for(const x of [-1,1])fb(g,.14,.31,a.d-.055,x*(a.w/2-.072),.57,0,cloth,.036);
  for(const x of [-1,1])for(const z of [-1,1])fb(g,.06,.16,.075,x*(a.w/2-.17),.08,z*(a.d/2-.14),m.wood,.008);
  // Original linen decorative cushions remain inside sofa width/depth.
  const p1=fb(g,.39,.36,.19,-a.w/2+.32,.65,.20,m.terracotta,.045);p1.rotation.x=-.13;p1.rotation.z=.08;const p2=fb(g,.35,.34,.19,a.w/2-.31,.64,.20,m.sage,.042);p2.rotation.x=-.13;p2.rotation.z=-.09;return g;
 }
 // Bistro: cabinet facades, sink, induction top, compact coffee station.
 const [kg,ka]=gFor('bistro-counter');fb(kg,ka.w-.04,.78,ka.d-.04,0,.39,0,m.walnut,.009);fb(kg,ka.w,.065,ka.d,0,.8125,0,m.stone,.014);
 for(let i=0;i<4;i++){const z=-ka.d/2+(i+.5)*ka.d/4;fb(kg,.025,.675,ka.d/4-.026,ka.w/2-.018,.43,z,m.wood,.004);fb(kg,.035,.024,.135,ka.w/2-.020,.69,z,m.metal,.004);}
 fb(kg,.41,.012,.54,-.05,.85,-.78,m.dark,.016); // inset sink recess
 fb(kg,.34,.008,.47,-.05,.856,-.78,m.chrome,.013);
 fc(kg,.015,.022,.19,-.24,.945,-.68,m.chrome,10);fb(kg,.19,.026,.026,-.155,1.04,-.68,m.chrome,.008);
 fb(kg,.44,.022,.58,-.04,.858,.35,m.black,.012);
 for(const z of [.20,.46])for(const x of [-.15,.08]){const ring=new THREE.Mesh(new THREE.RingGeometry(.081,.086,18),m.chrome);ring.rotation.x=-Math.PI/2;ring.position.set(x,.871,z);kg.add(ring);}
 fb(kg,.31,.32,.32,-.08,1.0,1.03,m.dark,.015);fb(kg,.025,.17,.19,.087,1.02,1.03,m.chrome,.005);fc(kg,.039,.036,.073,.12,.89,1.03,m.white,12);
 fb(kg,.04,.19,ka.d-.04,-ka.w/2+.022,.935,0,m.stone,.004);const [fr,fa]=gFor('bistro-fridge');fb(fr,fa.w,1.86,fa.d,0,.93,0,m.white,.018);fb(fr,fa.w-.06,.023,.014,0,1.42,fa.d/2-.01,m.dark,.002);fb(fr,.025,.31,.028,.23,1.12,fa.d/2-.018,m.chrome,.004);
 const [dt]=table('bistro-table',.75,m.wood);for(const x of [-.43,.43])for(const z of [-.19,.19]){fc(dt,.145,.145,.008,x,.754,z,m.white,18);fc(dt,.035,.031,.07,x+.15,.791,z,m.teal,12)}fc(dt,.047,.035,.20,0,.85,0,m.sage,10);
 chair('bistro-chair-n',0,m.sage,false);chair('bistro-chair-s',Math.PI,m.sage,false);chair('bistro-chair-w',Math.PI/2,m.terracotta,false);chair('bistro-chair-e',-Math.PI/2,m.terracotta,false);
 // Reading retreat: open walnut case, individually colored books, two club chairs.
 const [book,ba]=gFor('library-books'),H=2.18;
 fb(book,.055,H,ba.d,ba.w/2-.028,H/2,0,m.walnut);for(const z of [-1,1])fb(book,ba.w,H,.048,0,H/2,z*(ba.d/2-.024),m.wood);
 for(let row=0;row<5;row++){const y=.14+row*.43;fb(book,ba.w-.06,.037,ba.d-.06,0,y,0,m.wood);
  let z=-ba.d/2+.12;for(let n=0;n<19;n++){const w=.066+((n*5+row)%5)*.021,h=.245+((n+row)%4)*.033;if(z+w/2>ba.d/2-.09)break;fb(book,.38,h,w,-.03,y+.022+h/2,z,m.books[(n+row*2)%m.books.length],.003);fb(book,.004,.018,w*.7,-.222,y+.12,z,m.paper,.001);z+=w+.031;}}
 chair('library-armchair-n',0,m.teal);chair('library-armchair-s',Math.PI,m.soft);
 const [rt]=table('library-table',.48,m.walnut);fb(rt,.30,.035,.22,-.06,.50,0,m.books[2],.005);fb(rt,.275,.019,.193,-.06,.52,0,m.paper,.002);
 const [ld]=table('library-desk',.74,m.wood);fb(ld,.29,.025,.22,-.40,.755,-.04,m.sage,.004);fb(ld,.23,.008,.18,-.40,.771,-.04,m.paper,.001);fc(ld,.07,.065,.016,.52,.75,-.09,m.frame);fc(ld,.015,.018,.25,.52,.88,-.09,m.chrome);fc(ld,.05,.095,.08,.52,1.025,-.09,m.dark);
 chair('library-desk-chair',Math.PI,m.sage,false);
 // Home-like living room: TV wall, family-style sofa, sideboard and lamp.
 sofa('living-sofa');chair('living-armchair',Math.PI/2,m.teal);
 const [ct]=table('living-coffee-table',.44,m.wood);fb(ct,.32,.023,.21,-.21,.45,0,m.books[1],.004);fb(ct,.28,.015,.20,-.21,.463,0,m.paper,.003);fc(ct,.09,.07,.046,.30,.464,.02,m.sage,14);
 const [side,sa]=gFor('living-sideboard');fb(side,sa.w,.80,sa.d,0,.40,0,m.walnut,.012);fb(side,sa.w,.045,sa.d,0,.8225,0,m.wood,.01);
 for(const z of [-.26,.26]){fb(side,.022,.65,.49,sa.w/2-.012,.43,z,m.wood);fb(side,.025,.025,.12,sa.w/2-.015,.62,z,m.metal,.004);}
 const [tv,ta]=gFor('living-media');fb(tv,ta.w,.46,ta.d,0,.25,0,m.walnut,.012);fb(tv,ta.w-.04,2.0,.022,0,1.28,-.232,m.dark,.003);for(let i=0;i<16;i++)fb(tv,.073,2.0,.025,-1.0+i*(2/15),1.28,-.218,m.walnut,.003);fb(tv,ta.w,.045,ta.d,0,.502,0,m.wood,.008);fb(tv,1.46,.79,.065,0,1.08,-.16,m.black,.018);fb(tv,1.39,.72,.009,0,1.08,-.122,m.screen,.004);fb(tv,.09,.14,.08,0,.62,-.15,m.frame,.004);fb(tv,1.30,.035,.10,0,.55,.06,m.dark,.008);
 const [lamp]=gFor('living-floor-lamp');fc(lamp,.18,.19,.05,0,.025,0,m.dark,16);fc(lamp,.017,.02,1.35,0,.71,0,m.metal,12);fc(lamp,.13,.19,.25,0,1.42,0,m.soft,18);fc(lamp,.11,.11,.012,0,1.295,0,m.glow,18);
 // Winter garden: greenery is physically within its registered planters, no
 // broad palm overhang or collision surprise. Ridges and leaves are one mesh.
 function planter(id,style){const [g,a]=gFor(id),radius=Math.min(a.w,a.d)*.45;fc(g,radius,radius*.72,.47,0,.235,0,m.dark,18);fc(g,radius*.88,radius*.88,.025,0,.468,0,m.soil,16);
  const verts=[],colors=[],indices=[];const maxX=a.w*.43,maxZ=a.d*.43;
  for(let n=0;n<29;n++){const t=n*2.399+style*.6,r=(.38+(n%5)*.11),angle=t,baseY=.48+(n%3)*.15,tipY=.77+(n%7)*.12;const px=Math.cos(angle)*maxX*r,pz=Math.sin(angle)*maxZ*r,rr=.035+((n%4)*.009);
   const points=[[0,baseY,0],[px*.5-Math.sin(angle)*rr,tipY+.06,pz*.5+Math.cos(angle)*rr],[px,tipY,pz],[px*.5+Math.sin(angle)*rr,tipY+.04,pz*.5-Math.cos(angle)*rr],[px*.52,tipY+.09,pz*.52]];
   const start=verts.length/3;for(let k=0;k<points.length;k++){verts.push(...points[k]);const c=new THREE.Color(n%2?'#52774b':'#729358').multiplyScalar(k===4?1.08:.9);colors.push(c.r,c.g,c.b);}
   indices.push(start,start+1,start+4,start+1,start+2,start+4,start+2,start+3,start+4,start+3,start,start+4);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();g.add(new THREE.Mesh(geo,m.leaf));
 }
 sofa('garden-bench',m.sage);const [gt]=table('garden-table',.49,m.wood);fc(gt,.07,.07,.09,0,.54,0,m.terracotta);
 planter('garden-plant-east1',0);planter('garden-plant-east2',1);planter('garden-plant-west',2);
 const [gc,ga]=gFor('garden-console');fb(gc,ga.w,.76,ga.d,0,.38,0,m.walnut,.01);fb(gc,ga.w,.05,ga.d,0,.785,0,m.wood,.01);
 for(const x of [-.53,0,.53]){fc(gc,.075,.052,.12,x,.87,0,m.terracotta);for(let i=0;i<3;i++){const a=i*TAU/3;const leaf=new THREE.Mesh(new THREE.SphereGeometry(.055,6,4),m.green);leaf.scale.set(1,.5,1);leaf.position.set(x+Math.cos(a)*.044,.96+i*.02,Math.sin(a)*.044);gc.add(leaf);}}
 // Four room plaques are interactive; clicking them uses the same HQ zone UI.
 function board(zone){const x=zone.waypoint[0]<0?-1.077:1.077,z=zone.waypoint[1]-1.27,rotation=x<0?Math.PI/2:-Math.PI/2,g=new THREE.Group();g.name='Living room plaque '+zone.id;g.position.set(x,1.65,z);g.rotation.y=rotation;root.add(g);
  b(.80,.38,.045,0,0,0,m.frame,.008,g);
  let canvas=null,tx=null;if(typeof document!=='undefined'){canvas=document.createElement('canvas');canvas.width=512;canvas.height=180;tx=new THREE.CanvasTexture(canvas);tx.colorSpace=THREE.SRGBColorSpace;}
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(.74,.32),new THREE.MeshBasicMaterial(tx?{map:tx}:{color:'#253938'}));sign.position.z=.026;sign.userData.zoneId=zone.id;g.add(sign);interactive.push(sign);boards.set(zone.id,{canvas,tx,last:''});
 }
 LIVING_ZONES.forEach(board);if(typeof document!=='undefined'){const sh=contactShadows(root,LIVING_FOOTPRINTS.filter(f=>f.kind==='furniture').map(f=>({x:f.x,z:f.z,w:f.w*1.12,d:f.d*1.12,angle:0})));sh.material.opacity=.25;}
 function draw(state,presence){for(const zone of LIVING_ZONES){const v=boards.get(zone.id);if(!v?.canvas)continue;const rows=summaryCallback(zone.id,state,presence)??[];const key=JSON.stringify(rows);if(key===v.last)continue;v.last=key;const c=v.canvas.getContext('2d');c.fillStyle='#263632';c.fillRect(0,0,512,180);c.fillStyle='#d6c6aa';c.fillRect(15,18,5,144);c.font='bold 29px sans-serif';c.fillStyle='#f0e6d4';c.fillText(zone.title,37,65,460);c.font='18px sans-serif';c.fillStyle='#b8c9bd';if(rows.length){const [label,value]=rows[0];c.fillText(label+': '+(value??'Doğrulanmadı'),37,102,450);}else c.fillText(zone.description,37,102,450);c.font='15px sans-serif';c.fillStyle='#a9afa4';c.fillText('AJAN HQ • ORTAK YAŞAM',37,148,450);v.tx.needsUpdate=true;}}
 draw(null,null);
 return {root,ceiling,interactive,draw,cutaway,zones:LIVING_ZONES};
}





