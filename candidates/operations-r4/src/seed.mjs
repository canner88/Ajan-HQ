import {init,addTask} from './core.mjs';
// Synthetic public example: no private portfolio, no provider dispatch.
export function createPortfolio(){
 let s=init(['demo-art','demo-avatar','agent-office','demo-ops'],{maxActive:2});
 const tasks=[
 {id:'demo-water-p0',project:'demo-art',title:'Demo fluid test',role:'engineering',kind:'code',priority:'P0',resources:['windows','demo-art-checkout'],blocked:'Fixture: missing test evidence'},
 {id:'demo-art-install',project:'demo-art',title:'Demo package test',role:'engineering',kind:'integration',priority:'P1',depends:['demo-water-p0'],resources:['windows','demo-art-checkout']},
 {id:'demo-art-scene',project:'demo-art',title:'Demo scene validation',role:'creative',kind:'design',priority:'P1',depends:['demo-water-p0','demo-art-install'],resources:['windows','demo-art-checkout'],reviewRequired:true},
 {id:'demo-avatar-model',project:'demo-avatar',title:'Demo rig preview',role:'creative',kind:'design',priority:'P2',resources:['windows','demo-avatar-checkout'],blocked:'Fixture: no approved model',reviewRequired:true},
 {id:'demo-avatar-audio',project:'demo-avatar',title:'Demo audio timing',role:'engineering',kind:'integration',priority:'P2',depends:['demo-avatar-model'],resources:['windows','demo-avatar-checkout']},
 {id:'demo-avatar-final',project:'demo-avatar',title:'Demo appearance decision',role:'creative',kind:'design',priority:'P3',depends:['demo-avatar-audio'],resources:['demo-profile'],risk:'decision'},
 {id:'office-adapter',project:'agent-office',title:'Demo local event adapter validation',role:'operations',kind:'operations',priority:'P2',resources:['windows','agent-office-checkout'],blocked:'Fixture: offline'},
 {id:'ops-review',project:'demo-ops',title:'Demo role and task plan',role:'product',kind:'plan',priority:'P1',resources:['ops-queue']}
 ];
 for(const t of tasks)s=addTask(s,t);return s;
}