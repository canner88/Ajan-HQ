import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {OFFICE_MOTION_CATALOG,OFFICE_MOTION_CATEGORY_LABELS,OFFICE_MOTION_POLICY_LABELS,OFFICE_PROCEDURAL_GAPS,OFFICE_ROOM_MOTION,motionCategories,classifyOfficeMotion,auditOfficeMotionCatalog,eligibleOfficeMotion,resolveOfficeMotion} from '../shared-src/office-motion-catalog.mjs';
const allIds=new Set(OFFICE_MOTION_CATALOG.map(r=>r.id));
const context={connected:true,phase:'idle',posture:'standing',validatedClipIds:allIds,clearanceValidated:true};
function fixture(){return {schemaVersion:1,entries:OFFICE_MOTION_CATALOG.map(r=>({id:r.id,group:r.officialGroup,status:'verified',path:'group/'+r.id+'.glb',bytes:1000,sha256:'a'.repeat(64),validation:{motionOnly:true,meshCount:0,animations:1}}))};}
test('exactly 168 unique authored IDs, all 11 core IDs included once, categories have Turkish policy and reason',()=>{
 assert.equal(OFFICE_MOTION_CATALOG.length,168);assert.equal(allIds.size,168);assert.equal(motionCategories().length,20);assert.equal(motionCategories().reduce((n,r)=>n+r.count,0),168);
 for(const id of ['breathing_idle','look_around_idle','bored_idle','happy_idle','standard_walk','happy_walk','clapping','cheering','jump','falling_idle','hard_landing'])assert.equal(OFFICE_MOTION_CATALOG.filter(r=>r.id===id).length,1);
 for(const r of OFFICE_MOTION_CATALOG){assert.equal(r.categoryLabel,OFFICE_MOTION_CATEGORY_LABELS[r.category]);assert.equal(r.policyLabel,OFFICE_MOTION_POLICY_LABELS[r.policy]);assert.ok(r.reason&&r.officialGroup);}
 assert.equal(OFFICE_MOTION_CATALOG.filter(r=>r.automaticCandidate).length,22);assert.equal(OFFICE_MOTION_CATALOG.filter(r=>!r.automaticCandidate).length,146);
 assert.equal(classifyOfficeMotion('missing'),null);assert.ok(Object.values(OFFICE_PROCEDURAL_GAPS).every(g=>g.clip===null));assert.equal(Object.keys(OFFICE_ROOM_MOTION).length,13);
});
test('verified local inventory audit rejects unknown, missing, duplicate, mismatched/unverified metadata and malformed paths',()=>{
 const c=fixture();assert.ok(auditOfficeMotionCatalog(c).ok);
 c.entries[0].status='pending';c.entries[1].group='wrong';c.entries[2].path='../invalid.glb';c.entries[3].validation.motionOnly=false;c.entries.push(c.entries[4],{id:'invented'});c.entries.pop();c.entries.push({id:'invented'});
 let a=auditOfficeMotionCatalog(c);assert.ok(!a.ok);assert.equal(a.unverified.length,2);assert.equal(a.groupMismatch.length,1);assert.equal(a.invalid.length,1);assert.equal(a.duplicates.length,1);assert.equal(a.unknown.length,1);
 c.entries.splice(5,1);assert.equal(auditOfficeMotionCatalog(c).missing.length,1);
 assert.ok(!auditOfficeMotionCatalog(null).ok);
});
test('all preview-only clips are never eligible on any automatic/manual office context',()=>{
 for(const r of OFFICE_MOTION_CATALOG.filter(r=>r.policy==='preview-only')){
  for(const situation of ['idle','manual','route','visitor-greeting','verified-completion','social-positive'])assert.equal(eligibleOfficeMotion(r.id,{...context,situation,travel:true,routeSafe:true,gaitValidated:true,leisureRoute:true,seatedUpperBodyValidated:true}),false,r.id);
  assert.deepEqual(resolveOfficeMotion({...context,manualClipId:r.id}),{source:'isolated-preview',priority:80,clipId:null,procedural:null,previewId:r.id});
 }
});
test('autoplay fails closed for missing actor-fit, route, clearance or seated upper-body proof',()=>{
 assert.equal(eligibleOfficeMotion('standard_walk',{...context,travel:true,routeSafe:true}),false);
 assert.equal(eligibleOfficeMotion('standard_walk',{...context,travel:true,routeSafe:true,gaitValidated:true}),true);
 assert.equal(eligibleOfficeMotion('happy_walk',{...context,travel:true,routeSafe:true,gaitValidated:true}),false);
 assert.equal(eligibleOfficeMotion('happy_walk',{...context,travel:true,routeSafe:true,gaitValidated:true,leisureRoute:true}),true);
 assert.equal(eligibleOfficeMotion('head_nod_yes',{...context,validatedClipIds:[],situation:'manual'}),false);
 assert.equal(eligibleOfficeMotion('head_nod_yes',{...context,clearanceValidated:false,situation:'manual'}),false);
 assert.equal(eligibleOfficeMotion('head_nod_yes',{...context,posture:'seated',situation:'manual'}),false);
 assert.equal(eligibleOfficeMotion('head_nod_yes',{...context,posture:'seated',seatedUpperBodyValidated:true,situation:'manual'}),true);
 assert.equal(eligibleOfficeMotion('waving',{...context,posture:'seated',seatedUpperBodyValidated:true,situation:'manual'}),false);
 assert.equal(eligibleOfficeMotion('clapping',{...context,situation:'idle'}),false);
});
test('priority protects safe travel, actual working and actual speech before manual, routine or idle, no fabricated terminal event',()=>{
 assert.equal(resolveOfficeMotion({...context,connected:false,manualClipId:'waving'}).procedural,'hold-pose');
 assert.equal(resolveOfficeMotion({...context,phase:'working',travel:true,routeSafe:true,gaitValidated:true,manualClipId:'waving'}).clipId,'standard_walk');
 const busy=resolveOfficeMotion({...context,phase:'working',manualClipId:'clapping',terminalEventVerified:true,terminalEventFresh:true,terminalEvent:{kind:'completed'}});assert.equal(busy.source,'actual-work');assert.equal(busy.clipId,null);assert.equal(busy.procedural,'work-typing');
 assert.equal(resolveOfficeMotion({...context,speaking:true,manualClipId:'waving'}).procedural,'speech-listening');
 assert.equal(resolveOfficeMotion({...context,terminalEvent:{kind:'completed'}}).source,'idle');
 assert.equal(resolveOfficeMotion({...context,terminalEventVerified:true,terminalEvent:{kind:'completed'}}).source,'idle');
 assert.equal(resolveOfficeMotion({...context,terminalEventVerified:true,terminalEventFresh:true,terminalEvent:{kind:'completed'}}).clipId,'clapping');
 assert.equal(resolveOfficeMotion({...context,manualClipId:'waving',socialRoutine:true,situation:'social-conversation',zone:'meeting'}).clipId,'waving');
 assert.equal(resolveOfficeMotion({...context,socialRoutine:true,situation:'social-conversation',zone:'meeting'}).clipId,'head_nod_yes');
 assert.equal(resolveOfficeMotion({...context,posture:'seated'}).procedural,'seated-idle');
});
test('actual local verified official inventory if supplied', {skip:!process.env.HQ_MOTION_INVENTORY}, async()=>{
 const inv=JSON.parse((await readFile(process.env.HQ_MOTION_INVENTORY,'utf8')).replace(/^\uFEFF/,''));const a=auditOfficeMotionCatalog(inv);assert.ok(a.ok,JSON.stringify(a));assert.equal(a.matched,168);assert.equal(a.automaticCandidates,22);assert.equal(a.previewOnly,146);console.log('Verified actual motion inventory '+JSON.stringify(a));
});
