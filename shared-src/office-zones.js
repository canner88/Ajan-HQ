import * as THREE from 'three';
import {round} from './interior.js';
import {ZONES,NEW_FOOTPRINTS,zoneSummary,metricText} from './office-zone-data.mjs';
const material=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
export function createOfficeZones(parent,mat,block){
 const root=new THREE.Group();parent.add(root);const interactive=[],boards=new Map(),foam=material('#777f83'),fabric=material('#a6a6a2'),warm=material('#d5c7a8'),coffee=material('#503b2b'),ceramic=material('#e5e2d9',.35),steel=material('#a0a4aa',.25,.6);
 const b=(w,h,d,x,y,z,m,r=.018)=>round(root,w,h,d,x,y,z,m,r);
 const cyl=(r,h,x,y,z,m,segments=16)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),m);o.position.set(x,y,z);o.castShadow=true;root.add(o);return o};
 NEW_FOOTPRINTS.forEach(f=>block(f.x,f.z,f.w,f.d));
 function board(id,x,y,z,ry=0,w=1.55,h=.84){
  const c=document.createElement('canvas');c.width=512;c.height=288;const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;root.add(g);
  round(g,w+.07,h+.07,.055,0,0,0,mat.black,.02);
  const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx}));p.position.z=.032;g.add(p);p.userData.zoneId=id;interactive.push(p);boards.set(id,{c,tx});return p;
 }
 // QA wall with a real live status display, cabinet and storage.
 b(1.9,.72,.55,.2,.36,-5.02,mat.walnut);
 for(let i=0;i<3;i++){b(.6,.62,.035,-.42+i*.62,.37,-4.725,mat.veneer);b(.12,.025,.025,-.42+i*.62,.53,-4.695,mat.chrome)}
 b(.5,.11,.24,.2,.78,-4.88,mat.black);b(.28,.026,.16,-.42,.75,-4.87,mat.white);
 board('qa',.2,1.6,-5.40,0,1.75,.95);
 // Management board and meeting room conference accessories.
 board('boss',-7.78,1.7,4.0,Math.PI/2,1.3,.73);
 board('meeting',7.64,1.55,4.3,-Math.PI/2,1.35,.75);
 b(.22,.065,.15,4.4,.835,4.4,mat.black);
 for(const x of [3.55,5.15]){b(.19,.014,.25,x,.808,4.22,mat.white);b(.013,.014,.13,x+.12,.814,4.19,mat.frame)}
 // Soft seating plus space to walk around, accent cushions and side table.
 b(2.1,.16,.72,-1.95,.24,4.86,mat.black,.05);
 b(1.94,.2,.58,-1.95,.43,4.76,foam,.08);b(2.03,.48,.16,-1.95,.64,5.12,foam,.05);
 for(const x of [-2.91,-.99]){b(.18,.30,.66,x,.49,4.86,foam,.06);for(const z of [4.57,5.13])b(.062,.12,.062,x,.085,z,mat.frame)}
 for(const x of [-2.6,-1.92,-1.28])b(.49,.36,.13,x,.67,5.015,fabric,.065);
 cyl(.24,.065,1.7,.57,4.82,mat.veneer);cyl(.025,.50,1.7,.28,4.82,mat.chrome);cyl(.17,.035,1.7,.037,4.82,mat.black);
 b(.20,.022,.14,1.7,.62,4.82,warm);
 cyl(.16,.045,-2.75,.033,3.85,mat.black);cyl(.015,1.42,-2.75,.75,3.85,mat.chrome);cyl(.145,.20,-2.75,1.52,3.85,warm);
 // Shared kitchen nook with compact coffee machine, mugs and cups.
 b(1.8,.86,.68,3.15,.43,-4.93,mat.walnut);
 b(1.83,.055,.71,3.15,.887,-4.93,mat.gray);
 for(const x of [2.56,3.15,3.74]){b(.54,.78,.035,x,.44,-4.57,mat.veneer);b(.14,.025,.024,x,.76,-4.535,mat.chrome)}
 b(.32,.36,.32,2.70,1.09,-4.94,mat.black,.025);b(.27,.045,.24,2.70,.93,-4.82,steel);b(.13,.13,.10,2.70,1.08,-4.735,coffee);
 for(let i=0;i<3;i++){cyl(.035,.088,3.18+i*.12,.96,-4.80,ceramic);cyl(.036,.008,3.18+i*.12,1.005,-4.80,coffee);}
 b(.22,.35,.22,3.76,1.09,-5.03,mat.white,.035);
 // Labels mounted on the wall are real interaction targets, not fake status.
 board('coffee',3.15,1.65,-5.40,0,1.25,.42);
 board('lounge',-1.95,1.62,5.37,Math.PI,1.45,.42);
 function draw(state,presence){for(const [id,v] of boards){const ctx=v.c.getContext('2d'),z=ZONES.find(x=>x.id===id);ctx.fillStyle='#18252c';ctx.fillRect(0,0,512,288);ctx.fillStyle='#e9c28d';ctx.font='bold 34px sans-serif';ctx.fillText(z.title,22,50,470);ctx.fillStyle='#d0dee4';ctx.font='23px sans-serif';const rows=zoneSummary(id,state,presence);if(rows.length)rows.forEach(([k,val],i)=>ctx.fillText(k+': '+metricText(val),22,105+i*52,470));else ctx.fillText(z.description,22,132,470);ctx.fillStyle='#99acb5';ctx.font='18px sans-serif';ctx.fillText('Ajan HQ · yerel',22,264);v.tx.needsUpdate=true;}}
 return {root,interactive,draw};
}
export function stationDecor(g,mat,index){
 const mugMat=material(['#c2cac8','#54737f','#d4b79a','#6f8374'][index%4],.45);
 if(index%3!==1){const cup=new THREE.Mesh(new THREE.CylinderGeometry(.039,.032,.075,14),mugMat);cup.position.set(-.77,.837,-.29);g.add(cup);const top=new THREE.Mesh(new THREE.CircleGeometry(.033,14),material('#493321'));top.rotation.x=-Math.PI/2;top.position.set(-.77,.875,-.29);g.add(top)}
 else round(g,.128,.013,.19,-.8,.81,-.28,mat.black,.009);
 round(g,.010,.010,.14,-.54,.815,.18,mat.frame,.003);
}
