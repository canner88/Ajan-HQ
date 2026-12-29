export const bounds={xmin:-13.7,xmax:7.7,zmin:-5.2,zmax:12.2};
export const boxRect=(x,z,w,d)=>({xmin:x-w/2,xmax:x+w/2,zmin:z-d/2,zmax:z+d/2});
export function walkable(x,z,obstacles,r=.23,limits=bounds){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<limits.xmin||x>limits.xmax||z<limits.zmin||z>limits.zmax)return false;
 if(limits===bounds&&z>5.2&&x<-7.7)return false;
 return !obstacles.some(o=>{if(Number.isFinite(o.radius)&&Number.isFinite(o.cx)&&Number.isFinite(o.cz))return (x-o.cx)**2+(z-o.cz)**2<(o.radius+r)**2;const dx=x-Math.max(o.xmin,Math.min(x,o.xmax)),dz=z-Math.max(o.zmin,Math.min(z,o.zmax));return dx*dx+dz*dz<r*r});
}
export function walkStep(x,z,dx,dz,obstacles){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09));for(let i=0;i<n;i++){if(walkable(x+dx/n,z,obstacles))x+=dx/n;if(walkable(x,z+dz/n,obstacles))z+=dz/n;}return {x,z};}
