// Clean checkout: no real agent, credentials, records, or fabricated progress.
import fs from 'node:fs';
import {init,addTask} from '../src/core.mjs';
const write=(name,obj)=>{if(fs.existsSync(name)){console.log(name+' preserved');return}fs.writeFileSync(name,JSON.stringify(obj,null,2)+'\n',{flag:'wx'});console.log(name+' initialized (template)')};
let state=init(['agent-office']);
for(const t of [
 {id:'office-source-review',title:'Kaynak ve güvenlik incelemesi',role:'research',kind:'research',priority:'P0'},
 {id:'office-queue-bridge',title:'Yerel kuyruk ve kanıt akışı',role:'engineering',kind:'integration',priority:'P0',depends:['office-source-review']},
 {id:'office-connect-windows',title:'Windows ve GPU kabulü',role:'operations',kind:'operations',priority:'P0',depends:['office-queue-bridge']},
 {id:'office-v5-natural-motion',title:'İnsan rig ve temas QA',role:'engineering',kind:'integration',priority:'P1',depends:['office-source-review']},
 {id:'office-v6-real-interior',title:'Ofis iç mekânı QA',role:'creative',kind:'design',priority:'P1',depends:['office-source-review']},
 {id:'office-v7-command-center',title:'Kurumsal arayüz kabulü',role:'engineering',kind:'integration',priority:'P1',depends:['office-source-review']},
 {id:'office-v9-live-coordination',title:'Canlı OpenBot bağlantı kabulü',role:'engineering',kind:'integration',priority:'P1',depends:['office-queue-bridge']}
])state=addTask(state,{...t,project:'agent-office',reviewRequired:true});
write('portfolio-state.json',state);write('agent-assignments.json',{version:1,profiles:[]});write('v8-events.json',{version:1,events:[]});write('observations.json',{version:1,events:[]});
for(const d of ['conversation-receipts','delegation-receipts','provider-attempts','agent-voices'])fs.mkdirSync(d,{recursive:true});
