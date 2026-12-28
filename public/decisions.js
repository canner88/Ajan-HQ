const $=id=>document.getElementById(id);
const element=(tag,text='',className='')=>{const x=document.createElement(tag);if(text)x.textContent=text;if(className)x.className=className;return x};
const fmt=x=>Number.isSafeInteger(x)?Intl.NumberFormat('tr-TR').format(x):'Ölçülmedi';
let data=null,filter='',generation=0;
// Active HQ only. Keep the raw portfolio and provider records unchanged.
function scopeDecisions(d){const cards=d.cards.filter(c=>c.project==='agent-office');return {...d,cards,ready:d.ready.filter(t=>t.project==='agent-office'),waiting:d.waiting.filter(t=>t.project==='agent-office'),counts:Object.fromEntries(['provider','blocked','review','approval'].map(k=>[k,cards.filter(c=>c.kind===k).length])),usage:d.usage,usageScope:'portfolio'};}

const labels={provider:'Sonuç doğrulanmadı',blocked:'Engelli',review:'QA bekliyor',approval:'Onay bekliyor'};
function metric(k,value){const x=element('div','','metric '+k);x.append(element('strong',fmt(value)),element('span',labels[k]));return x}
function empty(parent,text){parent.append(element('div',text,'empty'))}
function item(parent,t,detail){const x=element('div','','list-item');x.append(element('strong',t.title),element('small',detail));parent.append(x)}
function render(){
 if(!data)return;
 $('metrics').replaceChildren(...Object.keys(labels).map(k=>metric(k,data.counts[k])));
 const budget=$('budget');budget.replaceChildren(element('h3','HQ karar kartlarındaki son token ölçümleri'));
 const measured=data.cards.map(c=>c.provider).filter(p=>p&&Number.isSafeInteger(p.inputTokens)&&Number.isSafeInteger(p.outputTokens));
 if(measured.length){const sum=k=>measured.every(p=>Number.isSafeInteger(p[k]))?fmt(measured.reduce((n,p)=>n+p[k],0)):'Ölçülmedi';budget.append(element('p','Giriş: '+sum('inputTokens')+' · Önbellek: '+sum('cachedInputTokens')+' · Çıkış: '+sum('outputTokens')),element('p',measured.length+' kartın son kayıtları; toplam proje maliyeti değildir.'))}
 else budget.append(element('p','HQ kartlarına bağlanmış token ölçümü yok. Maliyet ölçülmedi.'));
 const parent=$('cards');parent.replaceChildren();
 const selected=data.cards.filter(c=>!filter||c.kind===filter);
 if(!selected.length)empty(parent,'Bu filtrede karar bekleyen kayıt yok.');
 for(const c of selected){const card=element('article','','card');card.dataset.kind=c.kind;
  const top=element('div','','top');top.append(element('span',c.priority,'tag '+c.priority.toLowerCase()),element('span',c.label,'tag'),element('span',c.project,'tag'));
  card.append(top,element('h3',c.title),element('p',c.reason));
  if(c.blocker&&c.blocker!==c.reason)card.append(element('p',c.blocker));
  if(c.depends.length)card.append(element('p','Bekleyen önkoşul: '+c.depends.join(', '),'sub'));
  if(c.provider)card.append(element('p',c.provider.source+' · Tur: '+c.provider.phase+' · '+(c.provider.stale?'geçmiş kayıt':'son kayıt')+' · Giriş '+fmt(c.provider.inputTokens),'sub'));
  const row=element('div','','row');row.append(element('span',c.evidenceCount+' kanıt · '+c.role,'sub'));const btn=element('button','İnceleme notunu kopyala');
  btn.addEventListener('click',async()=>{const draft=JSON.stringify({taskId:c.taskId,project:c.project,revision:data.revision,kind:c.kind,reason:c.reason,applied:false},null,2);try{await navigator.clipboard.writeText(draft);$('feedback').textContent='Taslak kopyalandı; hiçbir işlem yapılmadı.'}catch{$('feedback').textContent='Pano erişimi yok; kayıt: '+c.taskId}});row.append(btn);card.append(row);parent.append(card)
 }
 for(const [id,rows,label]of [['ready',data.ready,'Hazır görev yok.'],['waiting',data.waiting,'Bekleyen karar yok.']]){const box=$(id);box.replaceChildren();const current=rows;if(!current.length)empty(box,label);for(const t of current)item(box,t,t.project+(t.depends?' · '+t.depends.join(', '):' · '+t.priority))}
 $('revision').textContent='Revizyon '+data.revision+' · '+(data.updated?new Date(data.updated).toLocaleString('tr-TR'):'—');$('health').textContent='Bağlı · salt okunur';$('health').dataset.connected='true';
}
async function load(){const g=++generation;try{const r=await fetch('/api/decisions',{cache:'no-store'});if(!r.ok)throw Error('unavailable');const d=await r.json();if(g!==generation)return;data=scopeDecisions(d);render()}catch{if(g!==generation)return;data=null;$('health').textContent='Bağlantı yok';$('health').dataset.connected='false';for(const id of ['metrics','budget','cards','ready','waiting'])$(id).replaceChildren();empty($('cards'),'Geçerli kayıt yok. Eski veriler gösterilmiyor.');$('revision').textContent='—'}}
$('refresh').addEventListener('click',load);$('filters').addEventListener('click',e=>{const b=e.target.closest('button[data-filter]');if(!b)return;filter=b.dataset.filter;for(const x of $('filters').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));render()});load();setInterval(()=>{if(!document.hidden)load()},15000);

/* Local only: an opened lightweight HQ view asks any 3D preview to yield resources. */
(()=>{if(typeof BroadcastChannel!=='function')return;const c=new BroadcastChannel('ajan-hq-light-mode-v1');const send=()=>{if(document.visibilityState==='visible')c.postMessage({type:'prefer-2d'})};send();window.addEventListener('focus',send);document.addEventListener('visibilitychange',send);window.addEventListener('pagehide',()=>c.close(),{once:true})})();
