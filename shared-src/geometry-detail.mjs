// In the lightweight office, tiny 6 mm and smaller bevels on structural
// rectangles are below useful visual detail. Preserve meaningful furniture curves.
export function bevelPolicy(w,h,d,r,full=false){
 const radius=Math.min(r,w*.25,h*.25,d*.25);
 if(!full&&radius<=.0065)return {kind:'box',radius:0,segments:1};
 return {kind:'round',radius,segments:2};
}
