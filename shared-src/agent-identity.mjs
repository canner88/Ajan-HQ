import {displayAgentName,displayAgentGreeting,agentIntroAsset} from './agent-display-name.mjs';
// Agent presentation only: no provider changes, requests, or inferred working states.
export const AGENT_ID=/^[a-f0-9]{24}$/;
const profiles=[
 ['Meraklı ve pratik','Deneyerek ilerlerim; prototipi küçük, çalışır parçalara bölerim.','#5BAEAB',.84,.99],
 ['Titiz ve görsel','Ölçü, yüzey ve baskı kalitesini önemserim.','#C48D73',1.02,.93],
 ['Duyarlı ve teknik','Sesin anlatımını, ritmini ve temizliğini birlikte düşünürüm.','#9EA6C9',1.16,.93],
 ['Enerjik ve yaratıcı','Hareketin akışını ve karakterin doğal duruşunu ararım.','#DCB16D',.91,1.12],
 ['Estetik ve ayrıntıcı','Malzeme, ışık ve kompozisyonu birlikte dengelerim.','#8AAE8B',1.23,.9],
 ['Sıcak ve düzenli','İletişimde netlik ve iyi zamanlamayı önemserim.','#B89ECA',1.04,1.08],
 ['Analitik ve şüpheci','İddiaları kanıtlarla karşılaştırır, belirsizliği açıklarım.','#7795C0',.77,.89],
 ['Kararlı ve sakin','Öncelikleri belirler, bağımlılıkları ve riskleri görünür kılarım.','#D2B473',.73,.83],
 ['Meraklı ve dikkatli','Kaynakları karşılaştırır, bulguları kısa ve anlaşılır sunarım.','#79BEA3',1.13,1.04],
 ['Özenli ve yalın','Cümleleri sadeleştirir, tutarlılığı ve anlamı korurum.','#BBC3A1',.89,.94],
 ['Sistematik ve soğukkanlı','Sistemleri modüler kurar, sınırları ve başarısızlık yollarını düşünürüm.','#8298B5',.97,.85],
 ['Planlı ve destekleyici','İşi net adımlara ve gerçekçi sıralamaya dönüştürürüm.','#9AC6AB',1.2,1.01],
 ['Çevik ve ölçülü','Entegrasyonlarda güvenilirlik ve açık iletişime dikkat ederim.','#82B0C5',.95,1.05],
 ['Öğretici ve çözümcü','Tekrar kullanılabilir, anlaşılır beceriler tasarlamaya çalışırım.','#D6A779',1.08,.92],
 ['Dikkatli ve sorgulayıcı','Hataları, kenar durumlarını ve doğrulanmamış varsayımları ararım.','#B2A3CF',1.1,.85],
 ['Sabırlı ve ısrarcı','Sorunun kök nedenini bulmadan yüzeysel bir düzeltmeyle yetinmem.','#6D9C8E',.8,1.02],
 ['Samimi ve güvenilir','Bağlantılarda açıklığı, gizliliği ve tutarlı akışı gözetirim.','#9DB3A0',1.24,1.09],
 ['Mantıklı ve ölçülü','Kodun güvenliğini, sadeliğini ve kanıtlarını incelerim.','#A2ADC8',.86,.91],
 ['Hazırcevap ve güvenli','Sistemlerin sağlığını gerçek durumdan takip ederim.','#9EB9C3',.83,1.13],
 ['Organize ve üretken','Karmaşık süreçleri küçük, izlenebilir adımlara ayırırım.','#C7A375',1.17,1.12]
];
// Identity remains anchored to the actual existing canonical profile order (or explicit id map).
// Stable fallback ties to actual hashed id, never randomly regenerated.
const fallback=(id)=>Number.parseInt(id.slice(-6),16)%profiles.length;
export function createIdentity(p,index){
 if(!p||!AGENT_ID.test(p.id)||typeof p.name!=='string'||!p.name.trim())throw Error('Invalid agent identity');
 const n=Number.isInteger(index)&&index>=0&&index<profiles.length?index:fallback(p.id);
 const [style,description,color,pitch,rate]=profiles[n];
 const name=p.name.replace(/[\x00-\x1f\x7f]/g,'').slice(0,64);
 return {persona:style+' · '+description,pitch,rate,identity:{version:1,style,description,greeting:'Merhaba, ben '+name+'. '+description,color,memoryPolicy:'explicit-local',voiceStatus:'configured',voiceEngine:null}};
}
export function identityView(a){
 if(!a||!AGENT_ID.test(a.id))return null;const p=a.profile??{},i=p.identity??{};
 return {id:a.id,name:displayAgentName(a),role:String(p.role??'OpenBot ajanı').slice(0,100),avatar:String(p.avatar??'Bilinmiyor').slice(0,64),voice:String(p.voice??a.voice??'Bilinmiyor').slice(0,32),persona:String(p.persona??'Kimlik henüz tanımlanmadı.').slice(0,250),style:String(i.style??'Tanımlanmamış').slice(0,80),greeting:displayAgentGreeting(a),introAvailable:!!agentIntroAsset(a),color:/^#[a-f0-9]{6}$/i.test(i.color)?i.color:'#9dd4c2',voiceStatus:p.displayName&&!agentIntroAsset(a)?'Yeni adla tanıtım hazırlanmadı; önceki kayıt çalınmaz':i.voiceStatus==='local-intro'?'Yerel tanıtım WAV doğrulandı':'Ses profili tanımlı; tanıtım doğrulanmadı',voiceEngine:typeof i.voiceEngine==='string'?i.voiceEngine.slice(0,100):null,rate:Number.isFinite(p.rate)?p.rate:1,pitch:Number.isFinite(p.pitch)?p.pitch:1};
}
export const memoryKey=id=>{if(!AGENT_ID.test(id))throw Error('Invalid agent identity');return 'ajan-hq:agent-memory:v1:'+id;};
export function readAgentMemo(storage,id){try{return String(storage.getItem(memoryKey(id))??'').slice(0,4000)}catch{return ''}}
export function saveAgentMemo(storage,id,text){
 if(typeof text!=='string'||text.length>4000)throw Error('Not en fazla 4000 karakter olabilir.');
 storage.setItem(memoryKey(id),text.replace(/\u0000/g,''));return true;
}

