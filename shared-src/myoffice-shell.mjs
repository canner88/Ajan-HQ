import {organizationAssignment,OFFICE_DEPARTMENTS} from './office-organization.mjs';
import {displayAgentName} from './agent-display-name.mjs';
const statusLabels={working:'Çalışıyor',waiting:'Bekliyor',idle:'Boşta',unknown:'Bilinmiyor'};
const taskLabels={running:'Aktif',queued:'Sırada',review:'QA',blocked:'Engelli',awaiting_owner:'Onay',done:'Tamam'};
const order=['waiting','working','idle','unknown'];
export function sessionBoard(data,presence){
 const connected=presence?.status==='connected'&&Array.isArray(presence.agents);
 const tasks=new Map((Array.isArray(data?.tasks)?data.tasks:[]).map(t=>[t.id,t]));
 const rows=connected?presence.agents.filter(a=>typeof a.id==='string').map(a=>{const task=tasks.get(a.profile?.relatedTask),phase=Object.hasOwn(statusLabels,a.phase)?a.phase:'unknown';const org=organizationAssignment(a),department=org?.department??null;return {id:a.id,name:displayAgentName(a),role:a.profile?.role??'OpenBot',department,rank:org?.rank??1000,phase,task:task?.title??null,taskStatus:task?.status??null};}):[];
 return {connected,available:Array.isArray(data?.tasks),rows,counts:Object.fromEntries(order.map(k=>[k,rows.filter(a=>a.phase===k).length])),taskCounts:Object.fromEntries(Object.keys(taskLabels).map(k=>[k,[...tasks.values()].filter(t=>t.status===k).length]))};
}
export function mountMyOffice(doc,{onSession,onTask,onPopup,onTimeline,onZoom}){
 const $=id=>doc.getElementById(id),rail=$('hqSessionRows'),search=$('hqSessionSearch'),summary=$('hqSessionSummary'),stats=$('hqActivityStats'),popup=$('hqQuickPopup'),slot=$('hqQuickSlot'),center=$('commandCenter'),home=$('commandPanel');
 let model=sessionBoard(null,null),filter='all',signature='',lastUnread=null,toastTimer=null,dialogTab='chat';
 const make=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,fn,cls='')=>{const n=make('button',text,cls);n.type='button';n.onclick=fn;return n};
 function render(force=false){
  const q=search.value.trim().toLocaleLowerCase('tr'),groupBy=$('hqSessionGroupBy').value;const key=JSON.stringify([model,filter,q,groupBy]);if(!force&&key===signature)return;signature=key;
  summary.textContent=model.connected?model.rows.length+' ajan · OpenBot bağlı':'OpenBot bağlantısı bekleniyor';
  for(const b of doc.querySelectorAll('[data-session-phase]')){const k=b.dataset.sessionPhase;b.setAttribute('aria-pressed',String(filter===k));b.querySelector('b').textContent=model.connected?String(model.counts[k]):'—';b.setAttribute('aria-label',statusLabels[k]+' '+(model.connected?model.counts[k]:'bilinmiyor'))}
  stats.replaceChildren();
  for(const [id,label] of [['running','Aktif'],['awaiting_owner','Onay'],['blocked','Engel'],['review','QA'],['done','Bitti']]){const card=button('',()=>open('tasks'),'hqActivityStat');card.dataset.status=id;card.append(make('b',model.available?String(model.taskCounts[id]):'—'),make('small',label));stats.append(card)}
  rail.replaceChildren();
  if(!model.connected){rail.append(make('p','Canlı ajan bilgisi yok.','hqEmpty'));return;}
  const rows=model.rows.filter(a=>(filter==='all'||filter===a.phase)&&(!q||[a.name,a.role,a.task??'',OFFICE_DEPARTMENTS.find(d=>d.id===a.department)?.title??''].join(' ').toLocaleLowerCase('tr').includes(q)));
  const groups=groupBy==='department'?[...OFFICE_DEPARTMENTS.map(d=>({key:d.id,label:d.short??d.title})),{key:null,label:'Sınıflandırılmamış'}]:order.map(k=>({key:k,label:statusLabels[k]}));for(const entry of groups){const group=rows.filter(a=>a[groupBy]===entry.key).sort((a,b)=>groupBy==='department'?a.rank-b.rank:0);if(!group.length)continue;const details=make('details','','hqSessionGroup');details.open=true;const head=make('summary',entry.label+' · '+group.length);details.append(head);
   for(const a of group){const row=button('',()=>onSession(a.id),'hqSessionCard');row.dataset.phase=a.phase;row.setAttribute('aria-label',a.name+' · '+statusLabels[a.phase]+' · '+a.role);const avatar=make('span',a.name.slice(0,2).toLocaleUpperCase('tr'),'hqInitialAvatar');avatar.dataset.color=String([...a.name].reduce((s,x)=>s+x.charCodeAt(0),0)%5);const dot=make('i','','hqSessionDot');avatar.append(dot);const text=make('span','','hqSessionText'),name=make('strong',a.name),line=make('small',a.task??a.role);text.append(name,line);if(a.taskStatus)text.append(make('small',taskLabels[a.taskStatus]??'','hqTaskMini'));const state=make('span',statusLabels[a.phase],'hqSessionPhase');row.append(avatar,text,state);details.append(row);}
   rail.append(details);
  }
  if(!rows.length)rail.append(make('p','Eşleşen ajan yok.','hqEmpty'));

 }
 function open(tab){
  const labels={chat:'Mesajlar',notifications:'Bildirimler',tasks:'Görev kartları',agents:'Ajan yönetimi',memory:'Windows · Kaynak kullanımı'};
  if(!Object.hasOwn(labels,tab))return;
  dialogTab=tab;$('hqQuickTitle').textContent=labels[tab];slot.append(center);onPopup(tab);if(!popup.open)popup.showModal();
 }
 function close(){if(center.parentElement===slot)home.append(center);if(popup.open)popup.close();}
 popup.addEventListener('close',()=>{if(center.parentElement===slot)home.append(center);});
 $('hqQuickClose').onclick=close;
 popup.addEventListener('click',e=>{if(e.target===popup){const b=popup.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();}});
 for(const b of doc.querySelectorAll('[data-quick-tab]'))b.onclick=()=>open(b.dataset.quickTab);
 for(const b of doc.querySelectorAll('[data-session-phase]'))b.onclick=()=>{filter=filter===b.dataset.sessionPhase?'all':b.dataset.sessionPhase;render(true);};
 search.addEventListener('input',()=>render(true));$('hqSessionGroupBy').addEventListener('change',()=>render(true));
 $('hqTimeline').onclick=()=>{close();onTimeline()};
 $('hqQuickTimeline').onclick=()=>{close();onTimeline()};
 $('hqZoomOut').onclick=()=>onZoom(-1);$('hqZoomIn').onclick=()=>onZoom(1);
 $('hqFullscreen').onclick=async()=>{try{if(doc.fullscreenElement)await doc.exitFullscreen();else await $('scene').parentElement.requestFullscreen();}catch{}};
 function update(data,presence,unread){model=sessionBoard(data,presence);render();
  $('hqClock').textContent=new Date().toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
  if(lastUnread!==null&&Number.isFinite(unread)&&unread>lastUnread){$('hqNoticeText').textContent=(unread-lastUnread)+' yeni bildirim · doğrulanmış görev veya ajan değişimi';$('hqNotice').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('hqNotice').hidden=true,5500);}
  lastUnread=Number.isFinite(unread)?unread:0;
 }
 $('hqNotice').onclick=()=>{ $('hqNotice').hidden=true;open('notifications');};
 return {update,open,close};
}
