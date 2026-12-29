import * as THREE from 'three';
import {round} from './interior.js';
import {AMENITIES,createAmenityActions} from './office-amenities-data.mjs';
const pi=Math.PI,TAU=pi*2,mat=(color,roughness=.58,metalness=.0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const planeMat=(color,opacity=1)=>new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});
/** Four premium interactive desk-scale objects. No new solid obstacle, no
 * provider/API/audio calls. Call tick from the existing render loop only. */
export function buildOfficeAmenities(parent,materials,onAction=()=>{}){
 const root=new THREE.Group();root.name='Ortak ofis • yerel alan etkileşimleri';parent.add(root);
 const interactive=[],effects=new Map(),actions=createAmenityActions(onAction);
 const m={brass:materials.brass??mat('#b08c62',.35,.64),dark:materials.frame??mat('#29322f'),stone:materials.white??mat('#e0d6c5'),chrome:materials.chrome??mat('#a9aba1',.28,.6),sage:mat('#6e887c',.43,.05),paper:mat('#e6dbc0',.92),leather:mat('#8e6853',.83),ink:mat('#6e7065',.92),coffee:mat('#533a27',.50),mint:mat('#95b5a4',.55),water:planeMat('#8dd6df',.7)};
 const add=(geo,material,g,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,material);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=true;g.add(o);return o;};
 const box=(g,w,h,d,x,y,z,material,r=.005)=>{const o=round(g,w,h,d,x,y,z,material,r);o.castShadow=false;return o;};
 const cyl=(g,r1,r2,h,x,y,z,material,n=12)=>add(new THREE.CylinderGeometry(r1,r2,h,n),material,g,x,y,z);
 const sphere=(g,r,x,y,z,material)=>add(new THREE.SphereGeometry(r,8,6),material,g,x,y,z);
 const torus=(g,r,t,x,y,z,material)=>add(new THREE.TorusGeometry(r,t,6,16),material,g,x,y,z);
 const anchor=(a)=>{const g=new THREE.Group();g.name='Amenity '+a.id;g.position.set(...a.anchor);root.add(g);return g;};
 function click(o,a){o.userData.amenityId=a.id;o.userData.amenityLabel=a.label;interactive.push(o);return o;}
 function label(g,a,w,h,x,y,z,rotX=0,rotY=0){let material=planeMat('#597368');if(typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;const c=canvas.getContext('2d');c.fillStyle='#304b43';c.fillRect(0,0,256,96);c.fillStyle='#c5a87d';c.fillRect(6,6,244,3);c.fillStyle='#f5e8d4';c.font='bold 25px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(a.label,128,48,238);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;material=new THREE.MeshBasicMaterial({map});}
  const sign=add(new THREE.PlaneGeometry(w,h),material,g,x,y,z);sign.rotation.set(rotX,rotY,0);return click(sign,a);}
 // Bistro: a brass-edged selection panel on the existing coffee machine,
 // reusable cup and an ephemeral coffee steam effect. No actual brewing.
 const coffee=AMENITIES[0],cg=anchor(coffee);
 box(cg,.016,.14,.195,0,.022,0,m.brass,.003);
 label(cg,coffee,.18,.085,.010,.04,0,0,pi/2);
 const ready=cyl(cg,.012,.012,.005,.012,-.023,0,m.mint,10);ready.rotation.z=pi/2;click(ready,coffee);
 const steam=new THREE.Group();steam.name='Coffee steam (visual only)';root.add(steam);steam.position.set(-7.33,.934,8.23);steam.visible=false;
 const steamMaterial=new THREE.MeshBasicMaterial({color:'#eee5d2',transparent:true,opacity:.30,depthWrite:false,side:THREE.DoubleSide});
 const wisps=[];for(let i=0;i<3;i++){const ring=torus(steam,.021+i*.005,.0024,0,.03+i*.024,0,steamMaterial);ring.rotation.x=pi/2;wisps.push(ring);}
 effects.set(coffee.id,{set(p,active){steam.visible=active;steamMaterial.opacity=active?.30*Math.sin(pi*p):0;for(let i=0;i<wisps.length;i++){wisps[i].position.y=.017+i*.035+p*.14;wisps[i].scale.setScalar(.7+p*.65);}}});
 // Reading: tactile leather-bound open book, varied page seams and one turning
 // leaf. The desk lamp and notebook remain untouched.
 const book=AMENITIES[1],bg=anchor(book);
 box(bg,.30,.024,.20,0,.013,0,m.leather,.006);
 const left=box(bg,.142,.017,.183,-.074,.031,0,m.paper,.003),right=box(bg,.142,.017,.183,.074,.031,0,m.paper,.003);click(left,book);click(right,book);
 for(let row=0;row<5;row++)for(const side of [-1,1])box(bg,.092,.0012,.002,side*.075,.041,-.052+row*.021,m.ink,.001);
 const leafPivot=new THREE.Group();leafPivot.position.set(0,.045,0);bg.add(leafPivot);const leaf=box(leafPivot,.142,.002,.182,.071,0,0,m.paper,.001);leafPivot.visible=false;
 label(bg,book,.16,.055,0,.044,.067,-pi/2);
 effects.set(book.id,{set(p,active){leafPivot.visible=active;leafPivot.rotation.z=active?Math.sin(pi*p)*2.65:0;}});
 // Winter garden: powder-coated watering can with a slim spout, on the
 // existing console; droplets are strictly a short-lived visible simulation.
 const water=AMENITIES[2],wg=anchor(water);
 const body=cyl(wg,.064,.077,.10,0,.067,0,m.sage,16);click(body,water);
 cyl(wg,.044,.044,.018,0,.126,0,m.dark,12);const wh=torus(wg,.053,.007,-.068,.103,0,m.brass);wh.rotation.y=pi/2;
 const spout=new THREE.Group();spout.position.set(.072,.07,0);spout.rotation.z=-pi/2.8;wg.add(spout);cyl(spout,.014,.022,.103,0,.05,0,m.sage,10);cyl(spout,.027,.015,.025,0,.11,0,m.chrome,10);
 label(wg,water,.17,.052,0,.014,.102,-pi/2);
 const droplets=new THREE.Group();droplets.name='Garden droplets (visual only)';droplets.position.set(...water.effectAnchor);root.add(droplets);droplets.visible=false;
 const drops=Array.from({length:5},(_,i)=>sphere(droplets,.013,(i%2-.5)*.13,.25+i*.038,(i-2)*.042,m.water));
 effects.set(water.id,{set(p,active){droplets.visible=active;for(let i=0;i<drops.length;i++)drops[i].position.y=.35-((p*2+i*.17)%1)*.95;}});
 // Meeting: physical brass service bell, visually ringed on activation. No
 // sound is generated, no tasks or provider commands are dispatched.
 const bell=AMENITIES[3],mg=anchor(bell);
 cyl(mg,.094,.103,.019,0,.011,0,m.dark,18);cyl(mg,.084,.091,.016,0,.029,0,m.brass,18);
 const dome=new THREE.Mesh(new THREE.SphereGeometry(.078,16,8,0,TAU,0,pi/2),m.brass);dome.position.y=.034;mg.add(dome);click(dome,bell);
 const push=cyl(mg,.016,.020,.027,0,.112,0,m.chrome,14);click(push,bell);
 label(mg,bell,.18,.056,0,.013,-.14,-pi/2);
 const pulse=torus(mg,.112,.0024,0,.014,0,new THREE.MeshBasicMaterial({color:'#b5d3c0',transparent:true,opacity:0,depthWrite:false}));pulse.rotation.x=-pi/2;pulse.visible=false;
 effects.set(bell.id,{set(p,active){dome.rotation.z=active?Math.sin(p*TAU*4)*.075*(1-p):0;push.position.y=active?.112-.009*Math.sin(pi*p):.112;pulse.visible=active;pulse.scale.setScalar(1+p*.65);pulse.material.opacity=active?.68*(1-p):0;}});
 function tick(now){for(const [id,fx] of effects){const f=actions.frame(id,now);fx.set(f.progress,f.active);}}
 function activate(id,now=performance.now()){const result=actions.activate(id,now);tick(now);return result;}
 function reset(){actions.reset();tick(0);}
 return {root,interactive,activate,tick,reset,status:(now=performance.now())=>actions.status(now),data:AMENITIES};
}
