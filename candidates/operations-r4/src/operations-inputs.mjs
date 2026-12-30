import {readFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {validate} from './core.mjs';
import {receipt} from './operations-evidence.mjs';
export function readTaskInput({hqRoot,taskId,file}){
 if(!/^[a-z][a-z0-9-]{1,79}$/.test(taskId??'')||!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}\.(md|txt|json)$/i.test(file??''))throw Error('Invalid input');
 const queue=join(resolve(hqRoot),'portfolio-state.json'),st=lstatSync(queue);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>5e6)throw Error('Invalid queue');
 const state=JSON.parse(readFileSync(queue,'utf8'));validate(state);
 const task=state.tasks.find(t=>t.id===taskId&&t.project==='agent-office'&&t.operationsContract),expected=task?.inputArtifacts?.find(x=>x.file===file);
 if(!expected||expected.bytes>1e6)throw Error('No authorized input');
 const actual=receipt(queue,taskId,file);if(actual.sha256!==expected.sha256||actual.bytes!==expected.bytes)throw Error('Input changed');
 const path=join(resolve(hqRoot),'operations-evidence',taskId,file),data=readFileSync(path);if(data.length!==expected.bytes||createHash('sha256').update(data).digest('hex')!==expected.sha256)throw Error('Input changed');
 return {file,sha256:expected.sha256,content:data.toString('utf8'),readOnly:true};
}
