import test from 'node:test';
import assert from 'node:assert/strict';
import {readOfficeMemory} from '../src/office-resource-metrics.mjs';
const now=Date.parse('2026-12-29T12:00:00Z');
test('host and HQ RSS are independently measured; no per-agent or estimated consumption',()=>{
 const v=readOfficeMemory({now,total:()=>1000,free:()=>250,rss:()=>125});
 assert.deepEqual(v,{source:'node-os',scope:'local-host-and-hq-process',status:'measured',observedAt:new Date(now).toISOString(),totalBytes:1000,freeBytes:250,usedBytes:750,processRssBytes:125});
});
test('bad or unavailable system readings remain unknown; actual process reading can survive',()=>{
 const v=readOfficeMemory({now,total:()=>1000,free:()=>1001,rss:()=>125});
 assert.equal(v.totalBytes,null);assert.equal(v.usedBytes,null);assert.equal(v.processRssBytes,125);assert.equal(v.status,'measured');
 const f=()=>{throw Error('fixture')};const unavailable=readOfficeMemory({now,total:f,free:f,rss:f});
 assert.equal(unavailable.status,'unavailable');assert.equal(unavailable.totalBytes,null);assert.equal(unavailable.processRssBytes,null);
});
