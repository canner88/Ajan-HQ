const bounds={xmin:-14,xmax:8,zmin:-5.5,zmax:12.5,top:3.05};
// View-only cutaway: only exterior camera facing shell is hidden; physics remains unchanged.
export function cutawaySides(camera,target,walk=false,previous={}){
 const none={north:false,south:false,west:false,east:false,mainWest:false,mainSouth:false,livingWest:false,roof:false};
 if(walk||!camera||!target||![camera.x,camera.y,camera.z,target.x,target.y,target.z].every(Number.isFinite))return none;
 if(target.x<bounds.xmin-.3||target.x>bounds.xmax+.3||target.z<bounds.zmin-.3||target.z>bounds.zmax+.3)return none;
 const margin=key=>previous[key]?.10:.25;
 const north=camera.z<bounds.zmin-margin('north'),south=camera.z>bounds.zmax+margin('south'),west=camera.x<bounds.xmin-margin('west'),east=camera.x>bounds.xmax+margin('east');
 return {north,south,west,east,mainWest:west&&target.x>=-8,mainSouth:south&&target.z<5.5,livingWest:west||(camera.x<-8-margin("livingWest")&&camera.z>5.5+margin("livingWest")),roof:camera.y>bounds.top+margin('roof')};
}