const priorities=['P0','P1','P2','P3'];
export function portfolioPriority(p){
 return p.projects.map(proj=>{
  const tasks=p.tasks.filter(t=>t.project===proj.id),open=tasks.filter(t=>t.status!=='done'),priority=open.reduce((best,t)=>priorities.indexOf(t.priority)<priorities.indexOf(best)?t.priority:best,'P3');
  return {id:proj.id,priority:open.length?priority:null,open:open.length,blocked:open.filter(t=>t.status==='blocked').length,review:open.filter(t=>t.status==='review').length,done:tasks.length-open.length,total:tasks.length};
 }).sort((a,b)=>(a.priority===null?9:priorities.indexOf(a.priority))-(b.priority===null?9:priorities.indexOf(b.priority))||b.blocked-a.blocked||a.id.localeCompare(b.id))
}
export function usageLabel(n){return n===null||n===undefined?'Ölçülmedi':Number(n).toLocaleString('tr-TR')}
export function costLabels(costs){return Object.entries(costs??{}).map(([currency,micros])=>new Intl.NumberFormat('tr-TR',{style:'currency',currency,maximumFractionDigits:6,minimumFractionDigits:2}).format(micros/1e6))}
export function latestForTask(telemetry,id){return (telemetry?.runs??[]).filter(t=>t.taskId===id).sort((a,b)=>b.observedAt.localeCompare(a.observedAt))[0]??null}
export function localPriorityDraft(project,priority,reason,projects){
 if(!projects.some(p=>p.id===project)||!priorities.includes(priority)||typeof reason!=='string'||reason.trim().length<4||reason.length>180)throw Error('Geçerli proje, öncelik ve kısa gerekçe gerekli.');
 return {type:'project-priority-proposal',project,priority,reason:reason.trim(),applied:false}
}
