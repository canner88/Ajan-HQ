import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
for(const file of ['shared-src/index.html','shared-src/character-lab.html','shared-ui/index.html','shared-ui/character-lab.html']){
 test(file+' exposes isolated helper links',()=>{
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  for(const href of ['http://127.0.0.1:5848/editor','https://humanoit.dev/']){
   const match=[...html.matchAll(/<a\s[^>]+>/g)].find(([a])=>a.includes('href="'+href+'"'));
   assert.ok(match,href);assert.match(match[0],/target="_blank"/);assert.match(match[0],/rel="noopener noreferrer"/);
  }
  assert.doesNotMatch(html,/<iframe[^>]+humanoit/i);
 });
}