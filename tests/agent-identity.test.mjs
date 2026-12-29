import test from 'node:test';import assert from 'node:assert/strict';
import {createIdentity,identityView,memoryKey,readAgentMemo,saveAgentMemo} from '../shared-src/agent-identity.mjs';
const id=n=>n.toString(16).padStart(24,'0');
test('20 distinct bounded identities and pitch/rate pairs',()=>{const list=Array.from({length:20},(_,i)=>createIdentity({id:id(i),name:'Ajan '+i},i));assert.equal(new Set(list.map(p=>p.persona)).size,20);assert.equal(new Set(list.map(p=>p.identity.color)).size,20);assert.equal(new Set(list.map(p=>p.pitch+':'+p.rate)).size,20);assert.ok(list.every(p=>p.identity.voiceStatus==='configured'&&p.identity.voiceEngine===null));});
test('stable presentation fallback and invalid ids rejected',()=>{const p={id:id(24),name:'X'};assert.deepEqual(createIdentity(p),createIdentity(p));assert.throws(()=>createIdentity({id:'../private',name:'Y'}));assert.equal(identityView({id:'bad'}),null);});
test('identity view never claims unverified voice or model and does not expose memory',()=>{const p={id:id(1),name:'Ajan',...createIdentity({id:id(1),name:'Ajan'},1)};p.identity.voiceEngine='Installed voice';p.identity.privateMemo='no';const v=identityView({id:p.id,name:p.name,profile:p,phase:'idle'});assert.match(v.voiceStatus,/doğrulanmadı/);assert.equal(v.privateMemo,undefined);p.identity.voiceStatus='local-intro';assert.match(identityView({id:p.id,name:p.name,profile:p}).voiceStatus,/WAV doğrulandı/);});
test('individual notebooks are isolated, explicit, bounded and fail safely',()=>{const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};assert.equal(readAgentMemo(storage,id(1)),'');saveAgentMemo(storage,id(1),'not 1');saveAgentMemo(storage,id(2),'not 2');assert.equal(readAgentMemo(storage,id(1)),'not 1');assert.equal(readAgentMemo(storage,id(2)),'not 2');assert.throws(()=>memoryKey('../x'));assert.throws(()=>saveAgentMemo(storage,id(1),'x'.repeat(4001)));assert.equal(readAgentMemo({getItem(){throw Error('denied')}},id(1)),'');assert.equal(store.size,2);});

import {appendAgentIdentity,openAgentIdentity} from '../shared-src/agent-identity-ui.js';
test('identity dialog saves only selected agent and voice button is explicit',()=>{
 class Element{constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.style={setProperty(){}};this.textContent='';this.open=false;}
 append(...nodes){this.children.push(...nodes)}setAttribute(k,v){this.attributes[k]=v;}replaceChildren(){this.children=[];}showModal(){this.open=true;}close(){this.open=false;}}
 const body=new Element('body'),map=new Map();
 globalThis.document={body,createElement:tag=>new Element(tag)};
 globalThis.window={localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
 const all=e=>[e,...e.children.flatMap(all)];
 const a={id:id(1),name:'Ajan 1',profile:{role:'Test',...createIdentity({id:id(1),name:'Ajan 1'},1)}};
 const b={id:id(2),name:'Ajan 2',profile:{role:'Test',...createIdentity({id:id(2),name:'Ajan 2'},2)}};
 let played=[];const card=new Element('div'),speak=x=>played.push(x.id);
 appendAgentIdentity(card,a,speak);const button=all(card).find(e=>e.textContent==='Kimlik, ses ve hafıza');assert.ok(button);button.onclick();const d=body.children[0];assert.equal(d.open,true);assert.equal(played.length,0);
 const nodes=()=>all(d);nodes().find(x=>x.tagName==='textarea').value='İlk ajanın notu';nodes().find(x=>x.textContent==='Notu kaydet').onclick();nodes().find(x=>x.textContent==='Tanıtımı dinle').onclick();assert.deepEqual(played,[a.id]);
 openAgentIdentity(b,speak);assert.equal(nodes().find(x=>x.tagName==='textarea').value,'');nodes().find(x=>x.tagName==='textarea').value='İkinci ajanın notu';nodes().find(x=>x.textContent==='Notu kaydet').onclick();
 openAgentIdentity(a,speak);assert.equal(nodes().find(x=>x.tagName==='textarea').value,'İlk ajanın notu');assert.equal(map.size,2);assert.equal(played.length,1);
 delete globalThis.document;delete globalThis.window;
});
