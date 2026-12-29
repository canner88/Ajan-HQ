import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sessionBoard} from '../shared-src/myoffice-shell.mjs';
test('reference shell session cards use real names, statuses and assigned HQ tasks only',()=>{
 const p={status:'connected',agents:[{id:'a',name:'boss',phase:'idle',profile:{displayName:'Murat',role:'Yönetim',relatedTask:'t'}},{id:'b',name:'raw',phase:'working',profile:{displayName:'Aslı'}}]};
 const d={tasks:[{id:'t',title:'Ajan HQ kalite',status:'done'}]};
 const m=sessionBoard(d,p);assert.deepEqual(m.counts,{waiting:0,working:1,idle:1,unknown:0});assert.equal(m.rows[0].name,'Murat');assert.equal(m.rows[0].task,'Ajan HQ kalite');assert.equal(m.rows[0].phase,'idle');assert.equal(m.rows[0].taskStatus,'done');assert.equal(m.rows[1].task,null);assert.equal(m.taskCounts.done,1);
 assert.equal(sessionBoard(null,{...p,status:'unavailable'}).rows.length,0);assert.equal(sessionBoard(null,p).available,false);
});
test('new popup, dock, settings and mobile tabs are unique and leave native controls intact',()=>{
 const h=readFileSync(new URL('../shared-src/index.html',import.meta.url),'utf8');
 const ids=[...h.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);assert.equal(ids.length,new Set(ids).size);
 for(const id of ['hqSessionRows','hqQuickPopup','commandCenter','hqQuickSlot','hqRamBar','hqZoomIn','hqZoomOut','hqFullscreen','hqPhoto','hqNight','meeting','sendChat','settingsDialog','opsMode','activityList','hqMobApprove'])assert.ok(ids.includes(id),id);
 for(const k of ['office','people','display','more'])assert.ok(h.includes('data-setting-tab="'+k+'"')&&h.includes('data-setting-pane="'+k+'"'));
 for(const k of ['chat','profile','events'])assert.ok(h.includes('data-meeting-tab="'+k+'"')&&h.includes('data-meeting-pane="'+k+'"'));
});
