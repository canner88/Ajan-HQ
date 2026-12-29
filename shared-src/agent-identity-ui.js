
import {identityView,readAgentMemo,saveAgentMemo} from './agent-identity.mjs';
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
let dialog=null;
function storage(){try{return window.localStorage}catch{return {getItem(){throw Error('Local storage unavailable')},setItem(){throw Error('Local storage unavailable')}}}}
function makeDialog(){
 if(dialog)return dialog;
 const d=make('dialog',undefined,'reportDialog agentIdentityDialog');d.setAttribute('aria-label','Ajan kimlik kartı');document.body.append(d);dialog=d;return d;
}
export function openAgentIdentity(agent,speak){
 const v=identityView(agent);if(!v)return;
 const d=makeDialog();d.replaceChildren();d.style.setProperty('--identity-accent',v.color);
 const header=make('header');const heading=make('div');heading.append(make('small','AJAN HQ · KİMLİK'),make('strong',v.name),make('p',v.role));const close=make('button','Kapat','iconBtn');close.setAttribute('aria-label','Kimlik kartını kapat');close.onclick=()=>d.close();header.append(heading,close);
 const body=make('section',undefined,'identityDialogContent');
 const identity=make('div',undefined,'identityPanel');
 const label=make('span',v.style,'identityBadge');identity.append(label,make('h3','Karakter ve üslup'),make('p',v.persona),make('p',v.greeting||'Tanıtım metni kaydedilmedi.'),make('small','HQ görünümü: '+v.avatar.replaceAll('_',' ')));
 const voice=make('div',undefined,'identityPanel');
 voice.append(make('h3','Kişisel ses profili'),make('p',v.voiceStatus),make('small','Ses kodu: '+v.voice+' · Ton '+v.pitch.toFixed(2)+' · Hız '+v.rate.toFixed(2)));
 if(v.voiceEngine)voice.append(make('p',v.voiceEngine+' — tek yerel temel ses, kişiye göre ton ve hız değişir.'));
 const s=make('button','Tanıtımı dinle');s.disabled=!v.introAvailable;s.onclick=()=>{if(v.introAvailable)speak(agent)};voice.append(s);
 const memory=make('div',undefined,'identityPanel identityMemory');
 const textarea=make('textarea');textarea.id='agentIdentityMemo';textarea.rows=5;textarea.maxLength=4000;textarea.value=readAgentMemo(storage(),v.id);
 const memoryLabel=make('label','Ajan için özel notlar');memoryLabel.htmlFor=textarea.id;
 const save=make('button','Notu kaydet','primary');const state=make('small','Bu tarayıcıya özel · yalnız açıkça kaydedilen notlar');state.setAttribute('role','status');
 save.onclick=()=>{try{saveAgentMemo(storage(),v.id,textarea.value);state.textContent='Not bu ajana ait yerel alanda kaydedildi.'}catch{state.textContent='Not kaydedilemedi. Tarayıcı depolama iznini kontrol et.'}};
 memory.append(make('h3','Kişisel hafıza'),make('p','Her ajan için ayrı yerel not defteri. Bu notlar OpenBot veya Elif Pet ile senkron değildir ve modelin talimatlarına eklenmez.'),memoryLabel,textarea,save,state);
 body.append(identity,voice,memory);d.append(header,body);if(!d.open)d.showModal();
}
export function appendAgentIdentity(card,agent,speak){
 const v=identityView(agent);if(!v)return;
 const b=make('div',undefined,'identityMini');b.style.setProperty('--identity-accent',v.color);
 b.append(make('strong',v.style),make('p',v.persona));
 const open=make('button','Kimlik, ses ve hafıza','taskRow');open.onclick=()=>openAgentIdentity(agent,speak);
 b.append(open);card.append(b)
}

