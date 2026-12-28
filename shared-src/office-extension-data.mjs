// All units are metres. The west wing is a single extension of the shared office,
// not a separate project world. Corridor and doors remain open for pedestrians.
export const EXTENSION_BOUNDS=Object.freeze({xmin:-14,xmax:-8,zmin:-5.5,zmax:5.5});
export const EXTENSION_DOORS=Object.freeze([-3.65,0,3.65].map(z=>({x:-9.5,z,width:1.44})));
export const EXTENSION_ZONES=Object.freeze([
 {id:'archive',title:'Arşiv ve sessiz çalışma',description:'Kaynak inceleme, kişisel çalışma ve kitaplık',camera:[-8.85,1.65,-3.65],target:[-12.5,1.1,-3.6],waypoint:[-10.65,-3.65]},
 {id:'design',title:'Tasarım stüdyosu',description:'Beyin fırtınası, taslaklar ve yaratıcı toplantılar',camera:[-8.85,1.68,0],target:[-12.4,1.0,-.05],waypoint:[-10.65,0]},
 {id:'tech',title:'Teknik kontrol odası',description:'Sistem inceleme, görev altyapısı ve teknik durum',camera:[-8.85,1.65,3.65],target:[-12.7,1.15,3.6],waypoint:[-10.65,3.65]}
]);
const fp=(id,x,z,w,d,kind='furniture')=>Object.freeze({id,x,z,w,d,kind});
const walls=[
 fp('west-shell',-13.95,0,.10,11,'wall'),
 fp('north-shell',-11,-5.45,6,.10,'wall'),fp('south-shell',-11,5.45,6,.10,'wall'),
 fp('room-divider-north',-11.75,-1.83,4.5,.10,'wall'),fp('room-divider-south',-11.75,1.83,4.5,.10,'wall'),
];
let edge=-5.45;
for(const [i,door] of EXTENSION_DOORS.entries()){
 const end=door.z-door.width/2;
 if(end>edge)walls.push(fp('corridor-wall-'+i,-9.5,(edge+end)/2,.10,end-edge,'wall'));
 edge=door.z+door.width/2;
}
if(edge<5.45)walls.push(fp('corridor-wall-end',-9.5,(edge+5.45)/2,.10,5.45-edge,'wall'));
const furniture=[
 fp('archive-books',-13.50,-3.65,.76,3.30),
 fp('archive-table',-11.75,-2.45,1.70,.78),
 fp('archive-chair',-11.75,-3.22,.60,.64),
 fp('archive-bench',-11.75,-4.90,1.75,.58),
 fp('archive-coffee-table',-11.75,-4.25,.86,.42),
 fp('archive-plant',-10.05,-5.05,.46,.46),
 fp('design-worktable',-12.12,0,1.76,.88),
 fp('design-chair-north',-12.12,-.90,.61,.63),
 fp('design-chair-south',-12.12,.90,.61,.63),
 fp('design-cabinet',-13.60,0,.58,3.25),
 fp('design-materials',-12.02,1.53,1.24,.35),
 fp('tech-rack-1',-13.42,2.48,.88,.75),
 fp('tech-rack-2',-13.42,3.57,.88,.75),
 fp('tech-rack-3',-13.42,4.68,.88,.75),
 fp('tech-console',-11.64,2.12,1.72,.48),
 fp('tech-chair',-11.64,2.80,.61,.62),
 fp('tech-storage',-11.70,5.03,2.05,.57)
];
export const EXTENSION_FOOTPRINTS=Object.freeze([...walls,...furniture]);
export const extensionFootprint=id=>EXTENSION_FOOTPRINTS.find(f=>f.id===id);
