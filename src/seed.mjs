import {init,addTask} from './core.mjs';
// Seed follows verified current state, not an invented work log or execution state.
export function createPortfolio(){
 let s=init(['ebru-atlasi','elif-avatar','agent-office','personal-ops'],{maxActive:2});
 const tasks=[
 {id:'ebru-water-p0',project:'ebru-atlasi',title:'Gerçek v0.21 su fiziği ve damlama QA',role:'engineering',kind:'code',priority:'P0',resources:['windows','ebru-checkout'],blocked:'Windows çevrimdışı; mevcut local v0.21 korunacak'},
 {id:'ebru-sogut-install',project:'ebru-atlasi',title:'Söğüt blueprint ve kurulum paketi uyumlandırma',role:'engineering',kind:'integration',priority:'P1',depends:['ebru-water-p0'],resources:['windows','ebru-checkout']},
 {id:'ebru-real-scene',project:'ebru-atlasi',title:'İlk gerçek Söğüt odası ve ebru dikey kesiti',role:'creative',kind:'design',priority:'P1',depends:['ebru-water-p0','ebru-sogut-install'],resources:['windows','ebru-checkout'],reviewRequired:true},
 {id:'elif-avatar-model',project:'elif-avatar',title:'Humanoit onaylı Elif model ve yüz rig önizlemesi',role:'creative',kind:'design',priority:'P2',resources:['windows','humanoit-checkout'],blocked:'Windows çevrimdışı; gerçek model yok',reviewRequired:true},
 {id:'elif-avatar-audio',project:'elif-avatar',title:'Mevcut Elif görüşmesiyle izinli ses animasyonu',role:'engineering',kind:'integration',priority:'P2',depends:['elif-avatar-model'],resources:['windows','humanoit-checkout']},
 {id:'elif-dot-final',project:'elif-avatar',title:'Son aşama Dot animasyonlu görünüm uyarlaması',role:'creative',kind:'design',priority:'P3',depends:['elif-avatar-audio'],resources:['elif-profile'],risk:'decision'},
 {id:'office-adapter',project:'agent-office',title:'Mevcut Agent Office ve Obsidian yerel olay bağlayıcı doğrulaması',role:'operations',kind:'operations',priority:'P2',resources:['windows','agent-office-checkout'],blocked:'Windows çevrimdışı; mevcut hook ve kaynak izinleri korunur'},
 {id:'ops-review',project:'personal-ops',title:'Elif Ops rol kapsamı ve görev planını inceleme',role:'product',kind:'plan',priority:'P1',resources:['ops-queue']}
 ];
 for(const t of tasks)s=addTask(s,t);return s;
}
