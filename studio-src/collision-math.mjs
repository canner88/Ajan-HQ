export const TABLE={min:[-1.05,.72,-.49],max:[1.05,.80,.49]};
export const KEYBOARD={min:[-.30,.799,.235],max:[.30,.8275,.465]};
export const ACCESSORIES=[{min:[.615,.034,-.32],max:[.965,.604,.25]},{min:[.63,.8,-.36],max:[.81,1.17,.02]},{min:[-.33,.985,-.25],max:[.33,1.375,-.18]},{min:[-.93,.82,-.49],max:[.93,1.20,-.45]}];
export const inside=(p,box,margin=.012)=>p.x>box.min[0]+margin&&p.x<box.max[0]-margin&&p.y>box.min[1]+margin&&p.y<box.max[1]-margin&&p.z>box.min[2]+margin&&p.z<box.max[2]-margin;
export function playerClear(x,z,walls,furniture,limits={xmin:-16.3,xmax:23.7,zmax:11.8}){
 return x>limits.xmin&&x<limits.xmax&&Math.abs(z)<limits.zmax&&![...walls,...furniture].some(w=>Math.abs(x-w.x)<w.w/2+.19&&Math.abs(z-w.z)<w.d/2+.19)
}
