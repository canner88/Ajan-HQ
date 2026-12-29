// One shared office, south living wing. Metres; no project-specific rooms.
// Every solid furniture footprint is listed once and used to build collision.
export const LIVING_BOUNDS=Object.freeze({xmin:-8,xmax:8,zmin:5.5,zmax:12.5});
export const LIVING_ZONES=Object.freeze([
 {id:'bistro',title:'Bistro ve mutfak',description:'Ortak yemek, kahve ve sohbet alanı',camera:[-1.88,1.72,7.22],target:[-5.9,1.06,7.2],waypoint:[-2.05,7.22]},
 {id:'library',title:'Okuma ve kütüphane',description:'Sessiz okuma, çalışma ve kaynak paylaşımı',camera:[1.88,1.72,7.22],target:[5.9,1.15,7.18],waypoint:[2.05,7.22]},
 {id:'living',title:'Ev salonu',description:'Rahat sohbet, kısa mola ve ortak dinlenme',camera:[-1.88,1.72,10.78],target:[-5.55,.92,11.05],waypoint:[-2.05,10.78]},
 {id:'winter-garden',title:'Kış bahçesi',description:'Bitkiler, doğal ışık ve sakin oturma alanı',camera:[1.88,1.72,10.78],target:[5.80,1.15,11.25],waypoint:[2.05,10.78]}
]);
export const LIVING_DOORS=Object.freeze([-1.15,1.15].flatMap(x=>[7.22,10.78].map(z=>Object.freeze({x,z,width:1.65}))));
const fp=(id,x,z,w,d,kind='furniture')=>Object.freeze({id,x,z,w,d,kind});
const walls=[
 fp('west-shell',-7.95,9,.10,7,'wall'),fp('east-shell',7.95,9,.10,7,'wall'),fp('south-shell',0,12.45,16,.10,'wall'),
 fp('left-divider',-4.55,9.0,6.8,.10,'wall'),fp('right-divider',4.55,9.0,6.8,.10,'wall')
];
for(const x of [-1.15,1.15]){let start=5.5;for(const d of LIVING_DOORS.filter(a=>a.x===x)){const end=d.z-d.width/2;if(end>start)walls.push(fp('aisle-'+x+'-'+start,x,(start+end)/2,.10,end-start,'wall'));start=d.z+d.width/2;}if(start<12.45)walls.push(fp('aisle-'+x+'-end',x,(start+12.45)/2,.10,12.45-start,'wall'));}
const furniture=[
 fp('bistro-counter',-7.45,7.2,.76,2.75),fp('bistro-fridge',-6.53,5.98,.65,.72),
 fp('bistro-table',-4.35,7.22,1.68,.82),fp('bistro-chair-n',-4.35,6.38,.62,.60),
 fp('bistro-chair-s',-4.35,8.06,.62,.60),fp('bistro-chair-w',-5.67,7.22,.60,.62),fp('bistro-chair-e',-3.03,7.22,.60,.62),
 fp('library-books',7.48,7.22,.72,2.86),fp('library-armchair-n',5.45,6.29,.84,.83),fp('library-armchair-s',5.45,8.14,.84,.83),
 fp('library-table',5.45,7.22,.66,.60),fp('library-desk',3.45,6.05,1.65,.56),fp('library-desk-chair',3.45,6.84,.58,.58),
 fp('living-sofa',-5.15,11.91,2.62,.81),fp('living-coffee-table',-5.15,10.73,1.35,.58),fp('living-armchair',-6.97,10.36,.84,.86),
 fp('living-sideboard',-7.47,11.80,.62,1.12),fp('living-media',-5.15,9.35,2.16,.50),fp('living-floor-lamp',-3.55,11.85,.42,.42),
 fp('garden-bench',5.30,11.91,2.10,.73),fp('garden-table',5.30,10.82,.77,.67),fp('garden-plant-east1',7.26,10.03,.93,.88),
 fp('garden-plant-east2',7.26,11.76,.93,.88),fp('garden-plant-west',2.18,12.0,.85,.79),fp('garden-console',3.48,9.35,1.63,.50)
];
export const LIVING_FOOTPRINTS=Object.freeze([...walls,...furniture]);
export const livingFootprint=id=>LIVING_FOOTPRINTS.find(a=>a.id===id);
