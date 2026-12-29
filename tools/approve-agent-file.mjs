import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateWorkspaceRegistry,listWorkspace} from '../src/agent-workspace.mjs';
const root=resolve(fileURLToPath(new URL('..',import.meta.url))),registry=join(root,'agent-workspaces.json');
const [agentId,workspaceRoot,file,afi]=process.argv.slice(2);
if(process.argv.length!==6){console.error('Usage: node tools/approve-agent-file.mjs <agent-id> <workspace-root> <relative-file> <file-id>');process.exit(1)}
let raw={version:1,agents:[]},prior=null,temp;
try{
 try{prior=await readFile(registry,'utf8');raw=JSON.parse(prior)}catch(e){if(e.code!=='ENOENT')throw e}
 validateWorkspaceRegistry(raw);
 const approvedRoot=resolve(workspaceRoot);
 let a=raw.agents.find(a=>a.agentId===agentId);
 if(!a){a={agentId,root:approvedRoot,files:[]};raw.agents.push(a)}
 if(a.root!==approvedRoot)throw Error('Agent already uses another approved root. Review the registry manually.');
 if(a.files.some(f=>f.id===afi))throw Error('File identifier already exists.');
 a.files.push({id:afi,path:file.replaceAll('\\','/')});
 validateWorkspaceRegistry(raw);
 temp=registry+'.'+randomUUID()+'.tmp';
 await writeFile(temp,JSON.stringify(raw,null,2)+'\n',{flag:'wx',mode:0o600});
 const list=await listWorkspace(temp,agentId,[agentId]);
 if(!list.files.some(f=>f.id===afi&&f.available))throw Error('File not readable within approved root.');
 let latest=null;try{latest=await readFile(registry,'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
 if(latest!==prior)throw Error('Registry changed while approving. Try again.');
 await rename(temp,registry);temp=null;
 console.log('Approved file: '+afi+' (read-only, local)');
}catch(e){console.error('Approval not saved: '+e.message);process.exitCode=1}finally{if(temp)await unlink(temp).catch(()=>{})}