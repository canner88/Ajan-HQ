import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSystemSampler,parseNvidiaMetrics} from '../src/office-system-metrics.mjs';
import {normalizeSystemDisplay} from '../shared-src/office-system-metrics-ui.mjs';
test('strict NVIDIA parsing, unavailable fields stay null',()=>{
 assert.deepEqual(parseNvidiaMetrics('NVIDIA GeForce RTX 4060 Laptop GPU,30,2191,8188,46.79')[0],{name:'NVIDIA GeForce RTX 4060 Laptop GPU',percent:30,memoryUsedBytes:2191*1048576,memoryTotalBytes:8188*1048576,temperatureC:46.79});
 assert.equal(parseNvidiaMetrics('NVIDIA RTX 4060, [N/A], 999, 100, N/A')[0].percent,null);
 assert.equal(parseNvidiaMetrics('private/path,20,1,2,40').length,0);
});
test('CPU delta and slow probe caching, disk storage and conservative alerts',async()=>{
 let t=1700000000000, idle=80, user=20,gpuCalls=0,diskCalls=0;
 const sample=makeSystemSampler({now:()=>t,readCpu:()=>[{times:{user,nice:0,sys:0,idle,irq:0}}],readGpu:async()=>{gpuCalls++;return 'NVIDIA RTX 4060, 98, 99, 100, 85'},readDisk:async(label)=>{diskCalls++;if(label==='D:\\')throw Error();return {bsize:1024**3,blocks:100,bavail:4}},isWindows:()=>true});
 let s=await sample();assert.equal(s.cpu.percent,null);assert.equal(s.disks.volumes[0].freeBytes,4*1024**3);assert.equal(s.alerts.length,3);
 t+=2000;idle+=2;user+=98;s=await sample();assert.equal(s.cpu.percent,98);assert.equal(s.alerts.length,4);assert.equal(gpuCalls,1);assert.equal(diskCalls,2);
 t+=31000;await Promise.all([sample(),sample()]);assert.equal(gpuCalls,2);assert.equal(diskCalls,4);
});
test('unsupported data and expired cache display unknown rather than zero',async()=>{
 const s=await makeSystemSampler({readCpu:()=>[],isWindows:()=>false})();
 const model=normalizeSystemDisplay(s,null);assert.equal(model.rows.filter(r=>r.value==='Bilinmiyor').length,5);
 const stale=normalizeSystemDisplay(s,null,Date.now()+120000);assert.equal(stale.rows.every(r=>r.percent===null),true);
});
