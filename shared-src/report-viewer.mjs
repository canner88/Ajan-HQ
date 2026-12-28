// View archived evidence only, never simulate a capture or run.
const safe=p=>p&&['image','text'].includes(p.type)&&typeof p.url==='string'&&/^\/(?:proof|studio-proof)\/[A-Za-z0-9_./-]+$/.test(p.url)&&!p.url.split('/').includes('..');
export function reportList(state,taskId){
 const task=state?.tasks?.find(t=>t.id===taskId&&t.project==='agent-office');if(!task)return [];
 const registry=(state.proofRegistry?.proofs??[]).filter(p=>p.taskId===taskId&&safe(p)),legacy=(state.proofs??[]).filter(p=>p.taskId===taskId&&safe(p));
 const source=registry.length?registry:legacy,seen=new Set();return source.filter(p=>!seen.has(p.url)&&seen.add(p.url));
}
export function clipReportText(text,max=14000){if(text.length<=max)return text;const head=Math.floor(max*.65),tail=max-head;return text.slice(0,head)+'\n… Orta bölüm kısaltıldı; son test özeti aşağıda …\n'+text.slice(-tail)}
export const taskCompletion=tasks=>Array.isArray(tasks)?{done:tasks.filter(t=>t.status==='done').length,total:tasks.length}:null;
export function mountReportViewer(doc=document){
 const $=id=>doc.getElementById(id),dialog=$('reportDialog');let rows=[],index=0,task=null,agents=[],epoch=0,controller=null;
 function add(tag,text,cls){const el=doc.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;}
 function render(){
 if(controller)controller.abort();controller=null;const ticket=++epoch,r=rows[index],visual=$('reportVisual');visual.replaceChildren();if(!r)return;
 $('reportTitle').textContent=r.title??'Kayıtlı kanıt';$('reportCount').textContent=(index+1)+' / '+rows.length;$('reportPrev').disabled=index===0;$('reportNext').disabled=index===rows.length-1;
 const meta=$('reportMeta');meta.replaceChildren(add('p','ARŞİV KANITI · '+(r.version??'yerel kayıt'),'reportTag'),add('h3',task.title),add('small','Görev: '+task.id+' · '+task.priority),add('p','Kuyruk durumu: '+({review:'QA bekliyor',running:'Aktif',queued:'Sırada',done:'Tamamlandı',blocked:'Engelli',awaiting_owner:'Onay'}[task.status]??'Doğrulanmadı')),add('p','İlişkili ajan: '+(agents===null?'Bağlantı doğrulanmadı':agents.length?agents.map(a=>a.name).join(', '):'Profil kaydı yok')),add('p','Son görev olayı: '+(task.lastEvent?new Date(task.lastEvent).toLocaleString('tr-TR'):'Kayıt yok')),add('p',r.description??'Yerel kanıt arşivi. Canlı ekran kaydı değildir.'),add('small',r.type==='image'?'Görüntü':'Test / metin'));
 const a=$('reportOpenLink');a.href=r.url;
 if(r.type==='image'){const img=add('img');img.alt=r.title??'Kayıtlı kanıt görüntüsü';img.onload=()=>{if(ticket===epoch&&img.naturalWidth) $('reportImageInfo').textContent=img.naturalWidth+' × '+img.naturalHeight+' · orijinal arşiv';};img.onerror=()=>{if(ticket===epoch){visual.replaceChildren(add('p','Kanıt görüntüsü açılamadı.'));}};visual.append(img);img.src=r.url;$('reportImageInfo').textContent='Görüntü yükleniyor';}
 else{visual.append(add('p','Metin okunuyor…'));$('reportImageInfo').textContent='Yerel test çıktısı';controller=new AbortController();const signal=controller.signal;fetch(r.url,{cache:'no-store',signal}).then(x=>{if(!x.ok)throw Error();return x.text()}).then(text=>{if(ticket!==epoch)return;visual.replaceChildren(add('pre',clipReportText(text)));}).catch(()=>{if(ticket===epoch&&!signal.aborted)visual.replaceChildren(add('p','Kanıt metni açılamadı.'));});}
 }
 function close(){if(controller)controller.abort();++epoch;if(dialog.open)dialog.close();}
 function move(n){const next=index+n;if(next>=0&&next<rows.length){index=next;render();}}
 $('reportPrev').onclick=()=>move(-1);$('reportNext').onclick=()=>move(1);$('reportClose').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('keydown',e=>{if(e.code==='KeyA'||e.code==='ArrowLeft'){e.preventDefault();move(-1);}else if(e.code==='KeyD'||e.code==='ArrowRight'){e.preventDefault();move(1);}else if(e.code==='KeyE'){e.preventDefault();close();}});
 return {open(state,presence,id,url=null){rows=reportList(state,id);if(!rows.length)return false;task=state.tasks.find(t=>t.id===id);agents=presence?.status==='connected'?(presence.agents??[]).filter(a=>a.profile?.relatedTask===id):null;index=Math.max(0,rows.findIndex(r=>r.url===url));if(!dialog.open)dialog.showModal();render();return true;},close,isOpen:()=>dialog.open};
}
