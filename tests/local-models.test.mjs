import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {validateLocalModels,localModels,modelAsset,motionAsset,MOTION_IDS} from '../src/local-models.mjs';
const row={id:'agent-model-01',agentId:'0'.repeat(24),assetPath:'agent-model-01.glb',fallbackAvatar:'daniel_formal',height:1.8,geometrySame:true};
test('local private model manifest validates IDs, duplicate records and paths',()=>{
 assert.equal(validateLocalModels({models:[row]}).length,1);assert.equal(validateLocalModels({models:[row,row]}).length,1);
 assert.equal(validateLocalModels({models:[{...row,assetPath:'../secret.glb'}]}).length,0);
 assert.equal(validateLocalModels({models:[{...row,id:'wrong'}]}).length,0);
 assert.equal(validateLocalModels({models:[{...row,agentId:'real-id'}]}).length,0);
 assert.equal(validateLocalModels({models:[{...row,fallbackAvatar:'unknown'}]}).length,0);
});
test('only manifest-owned files are served, validates GLB container and max size',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'hq-localmodels-'));
 try{
 const d=path.join(root,'local-agent-models');await fs.mkdir(d);
 await fs.writeFile(path.join(d,'manifest.json'),JSON.stringify({models:[row]}));
 const bytes=Buffer.alloc(20);bytes.write('glTF');bytes.writeUInt32LE(2,4);bytes.writeUInt32LE(bytes.length,8);
 await fs.writeFile(path.join(d,row.assetPath),bytes);
 assert.equal((await localModels(root)).length,1);assert.deepEqual(await modelAsset(root,row.id),bytes);
 assert.equal(await modelAsset(root,'agent-model-02'),null);assert.equal(await modelAsset(root,'../secret'),null);
 bytes.writeUInt32LE(500,8);await fs.writeFile(path.join(d,row.assetPath),bytes);assert.equal(await modelAsset(root,row.id),null);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('motion allowlist is 11 exact safe source IDs; traversal is rejected',async()=>{assert.equal(MOTION_IDS.length,11);assert.equal(new Set(MOTION_IDS).size,11);assert.equal(await motionAsset('C:/invalid','../secret'),null);});
