import {buildSafetyReplay,replayAt} from './office-safety-replay.mjs';
const phases={idle:'Boşta',working:'Çalışıyor',thinking:'Düşünüyor',waiting:'Bekliyor',done:'Tamamlandı',error:'Hata',offline:'Çevrimdışı',running:'Aktif görev',queued:'Sırada',blocked:'Engelli',review:'QA',awaiting_owner:'Onay bekliyor',unknown:'Bilinmiyor'};
const date=t=>Number.isFinite(typeof t==='number'?t:Date.parse(t))?new Date(t).toLocaleString('tr-TR'):'Zaman bilinmiyor';
const el=(doc,tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const label=p=>phases[p]??p??'Bilinmiyor';
export function mountSafetyReplay(doc,root,portfolio,mode,onTask){
 const model=buildSafetyReplay(portfolio),alerts=model.alerts??[],events=model.events??[];let timer=null,playing=false;
 const cleanup=()=>{playing=false;if(timer!==null)clearTimeout(timer);timer=null;};
 if(mode==='safety'){
  root.append(el(doc,'h3','Güvenlik kontrolü'),el(doc,'small','Yalnız doğrulanmış olaylar ve bildirilen kaynaklar. Otomatik durdurma ya da yeniden çalıştırma yok.'));
  if(!alerts.length)root.append(el(doc,'p',portfolio?'Mevcut kayıtlar içinde yeni güvenlik uyarısı yok. Eksik canlı veri, güvenli olduğu anlamına gelmez.':'Kayıt alınamadı.'));
  for(const a of alerts){const row=el(doc,'article','','opsSession');row.append(el(doc,'strong',a.title),el(doc,'small',(a.severity==='warning'?'Uyarı':'Bilgi')+' · '+(a.kind??'uyarı')+(a.fresh===false?' · eski kayıt':'')+(a.fixture?' · TEST':'')+' · öneri'),el(doc,'p',a.count?String(a.count)+' doğrulanmış olay':a.resource?'Bildirilen kaynak: '+a.resource:'Olay kayıtlarını incele.'));if(a.notice)row.append(el(doc,'small',a.notice));if(a.at)row.append(el(doc,'small',date(a.at)));for(const id of (a.taskIds??[]).slice(0,3)){const btn=el(doc,'button','Görevi incele','taskRow');btn.onclick=()=>onTask(id);row.append(btn)}root.append(row);}
  return cleanup;
 }
 root.append(el(doc,'h3','Olay zaman çizelgesi'),el(doc,'small','Geçmişi tekrar oynatır; canlı ajanların görevlerini, konumunu veya durumunu değiştirmez.'));
 if(!events.length){root.append(el(doc,'p','Kayıtlı olay yok. Sahte işlem gösterilmez.'));return cleanup;}
 if(model.coverage?.notice)root.append(el(doc,'small',model.coverage.notice));const playable=events.slice().sort((a,b)=>new Date(a.at)-new Date(b.at));let index=0;
 const row=el(doc,'div','','opsSession'),caption=el(doc,'strong',''),controls=el(doc,'div'),slider=el(doc,'input');slider.type='range';slider.min='0';slider.max=String(playable.length-1);slider.step='1';slider.value='0';slider.setAttribute('aria-label','Geçmiş olay konumu');slider.style.width='100%';
 const prev=el(doc,'button','◀ Önceki','taskRow'),next=el(doc,'button','Sonraki ▶','taskRow'),play=el(doc,'button','▶ Oynat','taskRow');
 controls.append(prev,play,next);row.append(caption,slider,controls,el(doc,'small',playable.length+' kayıt · '+date(model.start)+' — '+date(model.end)));root.append(row);
 const lanes=el(doc,'div');root.append(lanes);
 function draw(){
  index=Math.max(0,Math.min(playable.length-1,index));slider.value=String(index);prev.disabled=index===0;next.disabled=index===playable.length-1;
  const event=playable[index],cursor=typeof event.at==='number'?event.at:Date.parse(event.at),snap=replayAt(model,cursor);
  caption.textContent=(index+1)+' / '+playable.length+' · '+date(cursor);lanes.replaceChildren();
  lanes.append(el(doc,'p','Olay: '+(event.type??'kayıt')+(event.fixture?' · TEST KAYDI':'')+(event.category?' · '+event.category:'')+(event.errorCode?' · '+event.errorCode:'')));
  for(const lane of (snap.lanes??[]).slice(0,24)){const card=el(doc,'article','','opsSession');card.append(el(doc,'strong',lane.label??'Oturum'),el(doc,'small',label(lane.phase)+(lane.fixture?' · TEST KAYDI':'')+(lane.source?' · '+lane.source:'')));if(lane.lastEvent?.at)card.append(el(doc,'small',date(lane.lastEvent.at)));if(lane.taskId){const b=el(doc,'button','Görevi incele','taskRow');b.onclick=()=>onTask(lane.taskId);card.append(b)}lanes.append(card);}
 }
 function stop(){cleanup();play.textContent='▶ Oynat';}
 function step(){if(!playing)return;if(doc.visibilityState==="hidden"||root.closest("[data-panel]")?.hidden){stop();return}if(index>=playable.length-1){stop();return}index++;draw();timer=setTimeout(step,1000);}
 slider.oninput=()=>{stop();index=Number(slider.value);draw();};prev.onclick=()=>{stop();index--;draw();};next.onclick=()=>{stop();index++;draw();};play.onclick=()=>{if(playing){stop();return}if(index===playable.length-1)index=0;playing=true;play.textContent='Ⅱ Duraklat';draw();timer=setTimeout(step,1000);};draw();return cleanup;
}