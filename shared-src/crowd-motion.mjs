import {bounds,boxRect,walkable} from './walk.mjs';
export const BODY_RADIUS=.44, MIN_AGENT_DISTANCE=.92;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function segmentClear(a,b,obstacles,r=BODY_RADIUS,limits=bounds){
 const n=Math.max(1,Math.ceil(dist(a,b)/.075));for(let i=0;i<=n;i++){const u=i/n;if(!walkable(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,obstacles,r,limits))return false;}return true;
}
function cells(step,limits){const nx=Math.floor((limits.xmax-limits.xmin)/step)+1,nz=Math.floor((limits.zmax-limits.zmin)/step)+1;return {nx,nz,point:i=>({x:limits.xmin+(i%nx)*step,z:limits.zmin+Math.floor(i/nx)*step}),index:(x,z)=>z*nx+x};}
function routeGrid(start,goal,obstacles,{r=BODY_RADIUS,step=.23,limits=bounds}={}){
 if(!walkable(start.x,start.z,obstacles,r,limits)||!walkable(goal.x,goal.z,obstacles,r,limits))return null;
 if(segmentClear(start,goal,obstacles,r,limits))return [start,goal];
 const {nx,nz,point,index}=cells(step,limits),n=nx*nz,good=new Int8Array(n);
 function valid(i){if(!good[i]){const p=point(i);good[i]=walkable(p.x,p.z,obstacles,r,limits)?1:-1;}return good[i]>0;}
 function snap(p){const x=Math.round((p.x-limits.xmin)/step),z=Math.round((p.z-limits.zmin)/step);let best=-1,score=Infinity;for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
  const xx=x+dx,zz=z+dz;if(xx<0||xx>=nx||zz<0||zz>=nz)continue;const i=index(xx,zz),q=point(i),d=dist(p,q);
  if(d<score&&valid(i)&&segmentClear(p,q,obstacles,r,limits)){best=i;score=d;}
 }return best;}
 const si=snap(start),gi=snap(goal);if(si<0||gi<0)return null;
 const g=new Float32Array(n);g.fill(Infinity);g[si]=0;const parents=new Int32Array(n);parents.fill(-1);const closed=new Uint8Array(n),open=[si],inOpen=new Uint8Array(n);inOpen[si]=1;
 const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 while(open.length){let k=0,f=Infinity;for(let j=0;j<open.length;j++){const i=open[j],v=g[i]+dist(point(i),goal);if(v<f){f=v;k=j;}}const i=open[k];open[k]=open.at(-1);open.pop();inOpen[i]=0;if(closed[i])continue;closed[i]=1;if(i===gi)break;
 const x=i%nx,z=Math.floor(i/nx),p=point(i);
 for(const [dx,dz] of dirs){const xx=x+dx,zz=z+dz;if(xx<0||xx>=nx||zz<0||zz>=nz)continue;const j=index(xx,zz);if(closed[j]||!valid(j))continue;if(dx&&dz&&(!valid(index(x+dx,z))||!valid(index(x,z+dz))))continue;
 const q=point(j);if(!segmentClear(p,q,obstacles,r,limits))continue;const ng=g[i]+dist(p,q);if(ng>=g[j])continue;g[j]=ng;parents[j]=i;if(!inOpen[j]){open.push(j);inOpen[j]=1;}}
 }
 if(!closed[gi])return null;
 const raw=[goal];let i=gi;while(i>=0){raw.push(point(i));if(i===si)break;i=parents[i];}raw.push(start);raw.reverse();
 const out=[start];let at=0;while(at<raw.length-1){let k=raw.length-1;while(k>at+1&&!segmentClear(raw[at],raw[k],obstacles,r,limits))k--;out.push(raw[k]);at=k;}return out.filter((v,i)=>!i||dist(v,out[i-1])>.001);
}
export function findRoute(start,goal,obstacles,options={}){
 if(options.step)return routeGrid(start,goal,obstacles,options);
 // Narrow chair aisles can miss a sampled lattice even with valid geometry;
 // retry progressively different resolutions and always validate each segment.
 for(const step of [.23,.15,.07]){const path=routeGrid(start,goal,obstacles,{...options,step});if(path)return path;}return null;
}
export function safeMove(a,target,dt,speed,obstacles,others=[],{r=BODY_RADIUS,limits=bounds,minDistance=MIN_AGENT_DISTANCE}={}){
 const d=dist(a,target);if(d<.0001)return {...a,moved:0,arrived:true,blocked:false};
 const length=Math.min(d,Math.max(0,Math.min(dt,.15))*speed),n=Math.max(1,Math.ceil(length/.055));let p={x:a.x,z:a.z},moved=0;
 for(let i=0;i<n;i++){const q={x:p.x+(target.x-a.x)/d*length/n,z:p.z+(target.z-a.z)/d*length/n};if(!segmentClear(p,q,obstacles,r,limits)||others.some(o=>dist(q,o)<(o.distance??minDistance)-1e-6))break;moved+=dist(p,q);p=q;}
 return {...p,moved,arrived:dist(p,target)<.035,blocked:moved+1e-6<length};
}
export const circleObstacle=(p,r=.34)=>({...boxRect(p.x,p.z,r*2,r*2),cx:p.x,cz:p.z,radius:r});
export const rectOverlap=(a,b,margin=.02)=>a.xmin<b.xmax+margin&&a.xmax>b.xmin-margin&&a.zmin<b.zmax+margin&&a.zmax>b.zmin-margin;
export function pairSpots(waypoint,obstacles,occupied=[],r=BODY_RADIUS){
 const center={x:waypoint[0],z:waypoint[1]};for(const dx of [0,.25,-.25,.5,-.5])for(const dz of [0,.25,-.25,.5,-.5])for(const angle of [0,Math.PI/2,Math.PI/4,-Math.PI/4]){
 const a={x:center.x+dx+Math.cos(angle)*.52,z:center.z+dz+Math.sin(angle)*.52},b={x:center.x+dx-Math.cos(angle)*.52,z:center.z+dz-Math.sin(angle)*.52};
 if([a,b].every(p=>walkable(p.x,p.z,obstacles,r)&&occupied.every(o=>dist(p,o)>=MIN_AGENT_DISTANCE)))return [a,b];}return null;
}
export function approachAngle(current,target,delta){let d=((target-current+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return current+Math.sign(d)*Math.min(Math.abs(d),Math.max(0,delta));}
export const distance=dist;
