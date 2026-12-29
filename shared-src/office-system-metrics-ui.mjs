// Pure read-only visualizer; no process or filesystem actions.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const valid=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const age=(v,now)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=now+1000&&now-Date.parse(v)<=90000;
const fresh=(v,now)=>v?.status==='measured'&&age(v.observedAt,now);
const fmt=n=>integer(n)?(n/1024**3).toLocaleString('tr-TR',{maximumFractionDigits:1})+' GiB':'Bilinmiyor';
const pct=n=>valid(n,0,100)?'%'+Math.round(n):'Bilinmiyor';
export function normalizeSystemDisplay(system,memory,now=Date.now()){
 const rows=[],alerts=[];
 const add=(name,value,percent=null,detail='')=>rows.push({name,value,percent:valid(percent,0,100)?percent:null,detail});
 const s=system?.source==='local-system'&&age(system.observedAt,now)?system:{};
 const c=s.cpu;
 add('CPU',fresh(c,now)?pct(c.percent):'Bilinmiyor',fresh(c,now)?c.percent:null,integer(c?.logicalCores)&&age(c?.observedAt,now)?c.logicalCores+' mantıksal çekirdek':'Ölçüm bekleniyor');
 const mt=memory?.totalBytes,mf=memory?.freeBytes,mu=memory?.usedBytes;
 const ram=memory?.source==='node-os'&&memory.scope==='local-host-and-hq-process'&&fresh(memory,now)&&integer(mt)&&mt>0&&integer(mf)&&integer(mu)&&mt-mf===mu;
 add('RAM',ram?fmt(mu)+' / '+fmt(mt):'Bilinmiyor',ram?100*mu/mt:null,ram&&integer(memory.processRssBytes)?'HQ süreci: '+fmt(memory.processRssBytes):'');
 if(ram&&mu/mt>=.95)alerts.push('RAM: ölçülen kullanım %95 veya üzeri.');
 const gs=fresh(s.gpu,now)&&Array.isArray(s.gpu.devices)?s.gpu.devices.slice(0,16):[];
 if(!gs.length)add('GPU','Bilinmiyor');
 for(const g of gs){
  const name=typeof g.name==='string'&&/^(?:NVIDIA|GeForce|Quadro|Tesla|RTX|TITAN)[a-zA-Z0-9 ._()\-+]{0,100}$/i.test(g.name)?g.name:'GPU';
  const vr=integer(g.memoryTotalBytes)&&g.memoryTotalBytes>0&&integer(g.memoryUsedBytes)&&g.memoryUsedBytes<=g.memoryTotalBytes;
  add(name,pct(g.percent),g.percent,valid(g.temperatureC,0,150)?g.temperatureC.toLocaleString('tr-TR')+' °C':'Sıcaklık bilinmiyor');
  add('VRAM',vr?fmt(g.memoryUsedBytes)+' / '+fmt(g.memoryTotalBytes):'Bilinmiyor',vr?100*g.memoryUsedBytes/g.memoryTotalBytes:null);
 }
 const ds=fresh(s.disks,now)&&Array.isArray(s.disks.volumes)?s.disks.volumes:[];
 for(const label of ['C:','D:']){
  const d=ds.find(x=>x.label===label),ok=d&&integer(d.totalBytes)&&d.totalBytes>0&&integer(d.freeBytes)&&integer(d.usedBytes)&&d.totalBytes-d.freeBytes===d.usedBytes;
  add('Disk '+label,ok?fmt(d.freeBytes)+' boş':'Bilinmiyor',ok?100*d.usedBytes/d.totalBytes:null,ok?fmt(d.totalBytes)+' toplam':'');
 }
 if(Array.isArray(s.alerts))for(const a of s.alerts.slice(0,32))if(a?.severity==='warning'&&typeof a.label==='string'&&typeof a.detail==='string'&&/^(cpu-high|gpu-(temp|vram)-\d{1,2}|disk-low-[CD])$/.test(a.id??''))alerts.push(a.label.slice(0,40)+': '+a.detail.slice(0,120));
 return {rows,alerts};
}
export function mountOfficeSystemMetrics(doc,root){
 root.classList.add('hq-system-metrics');
 let last='';
 function add(parent,tag,cls,txt){const el=doc.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;parent.appendChild(el);return el}
 return {update(system,memory){
  const model=normalizeSystemDisplay(system,memory),key=JSON.stringify(model);if(key===last)return;last=key;
  root.replaceChildren();add(root,'h3','hq-sys-title','Sistem kaynakları');add(root,'p','hq-sys-sub','Yerel cihaz · yalnızca ölçülen değerler');
  if(model.alerts.length){const list=add(root,'div','hq-sys-alert');for(const alert of model.alerts)add(list,'p','',alert)}
  const grid=add(root,'div','hq-sys-grid');
  for(const r of model.rows){const card=add(grid,'section','hq-sys-card');add(card,'div','hq-sys-name',r.name);add(card,'strong','hq-sys-value',r.value);
   if(r.percent!==null){const meter=add(card,'progress','hq-sys-meter');meter.max=100;meter.value=r.percent;meter.setAttribute('aria-label',r.name+' kullanım oranı')}
   if(r.detail)add(card,'small','hq-sys-detail',r.detail)}
 }};
}
