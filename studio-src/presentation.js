// Presentation room: archived, allowlisted evidence and real local experimental demos.
// Deliberately no remote resources, innerHTML, microphone, process launch or state mutation.
const E=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const B=(label,fn)=>{const b=E('button','',label);b.type='button';b.addEventListener('click',fn);return b};
const PROJECTS=[['office','Agent Office'],['ebru','Ebru Atlası'],['avatar','Elif Avatar'],['pack-list','Pack List'],['avatar-pipeline','3B Varlık Havuzu'],['personal-ops','Kişisel Sistemler']];
const ROOM_KEYS=Object.freeze({'agent-office':'office','ebru-atlasi':'ebru','elif-avatar':'avatar','pack-list':'pack-list','avatar-pipeline':'avatar-pipeline','personal-ops':'personal-ops'});
let project='office',leftVersion='v2',rightVersion='v6',registryPromise=null;
function selector(values,selected,onChange){
 const s=E('select');for(const [id,label] of values){const o=E('option','',label);o.value=id;s.append(o)}s.value=selected;s.addEventListener('change',()=>onChange(s.value));return s;
}
function proofCard(p,onTask){
 const c=E('article','card');c.append(E('h3','',p.title),E('p','muted',p.description));
 if(p.type==='image'){
  const img=E('img','proof');img.src=p.url;img.alt=p.title+' — '+p.version;img.loading='lazy';img.style.maxWidth='100%';img.style.objectFit='contain';img.addEventListener('error',()=>img.replaceWith(E('p','muted','Arşiv görüntüsü yüklenemedi.')));c.append(img);
 }else if(p.type==='text'){
  const pre=E('pre','','Test çıktısı yükleniyor…');pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';pre.style.maxHeight='285px';pre.style.overflow='auto';c.append(pre);
  fetch(p.url,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.text()}).then(t=>{pre.textContent=t.slice(0,24000)}).catch(()=>{pre.textContent='Arşiv test çıktısı yüklenemedi.'});
 }
 if(p.taskId&&onTask)c.append(B('İlgili göreve git',()=>onTask(p.taskId)));
 return c;
}
function draw(root,registry,onTask){
 root.replaceChildren();
 root.append(E('h2','','Sunum ve doğrulama odası'),E('p','muted','Arşiv kanıtları ile sürümleri yan yana incele. Aşağıdaki prototipler gerçek oyun veya canlı avatar ürünü değildir.'));
 const controls=E('div','filters');controls.append(E('span','','Proje:'),selector(PROJECTS,project,v=>{project=v;draw(root,registry,onTask)}));root.append(controls);
 const proofs=registry.proofs.filter(p=>p.project===project&&typeof p.url==='string'&&p.url.startsWith('/studio-proof/evidence/'));
 if(project==='office'){
  const launch=E('article','card');launch.append(E('h3','','Çalışan yerel ofis'),E('p','muted','Bu bağlantılar mevcut yerel ofis arayüzünü açar. Aşağıdaki sürüm ekranları ise arşivlenmiştir.'));for(const [url,title] of [['/studio/','Güncel 3B stüdyo ↗'],['/office/','Klasik 3B ofis ↗'],['/dashboard','Görev panosu ↗']]){const a=E('a','',title);a.href=url;a.target='_blank';a.rel='noopener';a.style.display='block';a.style.margin='8px 0';launch.append(a)}root.append(launch);
  const versions=[...new Set(proofs.map(p=>p.version))];
  if(!versions.includes(leftVersion))leftVersion=versions[0];if(!versions.includes(rightVersion))rightVersion=versions.at(-1);
  const compare=E('div','meeting-grid');compare.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,320px),1fr))';
  for(const side of ['left','right']){
   const col=E('section');col.style.minWidth='0';const selected=side==='left'?leftVersion:rightVersion;
   const label=E('label','','Sürüm: ');label.append(selector(versions.map(v=>[v,v]),selected,v=>{if(side==='left')leftVersion=v;else rightVersion=v;draw(root,registry,onTask)}));col.append(label);
   for(const p of proofs.filter(p=>p.version===selected))col.append(proofCard(p,onTask));compare.append(col);
  }
  root.append(compare);
 }else{
  const grid=E('div','meeting-grid');for(const p of proofs)grid.append(proofCard(p,onTask));root.append(grid);
 }
 const demos=registry.demos.filter(d=>d.project===project&&typeof d.url==='string'&&d.url.startsWith('/demos/'));
 for(const d of demos){const c=E('article','card');c.append(E('h3','',d.title),E('p','muted',d.description));const a=E('a','','Yerel deneyi aç ↗');a.href=d.url;a.target='_blank';a.rel='noopener';c.append(a);root.append(c)}
 if(!proofs.length&&!demos.length)root.append(E('p','muted','Bu proje için şu anda doğrulanmış yerel demo veya sunum kanıtı bağlı değil.'));
}
export function renderPresentation(root,data,{onTask,projectId}={}){
 if(Object.hasOwn(ROOM_KEYS,projectId))project=ROOM_KEYS[projectId];
 const local=data?.proofRegistry;
 if(local?.schema===1&&Array.isArray(local.proofs)&&Array.isArray(local.demos)){draw(root,local,onTask);return Promise.resolve(local)}
 root.replaceChildren(E('p','muted','Doğrulanabilir arşiv yükleniyor…'));
 registryPromise??=fetch('/studio/proofs',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('catalog');return r.json()}).then(v=>{if(v.schema!==1||!Array.isArray(v.proofs)||!Array.isArray(v.demos))throw Error('schema');return v}).catch(e=>{registryPromise=null;throw e});
 return registryPromise.then(registry=>{draw(root,registry,onTask);return registry}).catch(()=>{root.replaceChildren(E('p','muted','Kanıt arşivi yüklenemedi.'));return null});
}
