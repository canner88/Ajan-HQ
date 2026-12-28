import {readFileSync,writeFileSync,openSync,closeSync,unlinkSync,renameSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {validate} from './core.mjs';
import {appendObservation,validateObservationFile,observationView} from './observation.mjs';
const [statePath,obsPath,command,payload]=process.argv.slice(2);
if(!statePath||!obsPath||!command){console.error('Usage: node src/observer-cli.mjs portfolio-state.json observations.json record JSON|brief');process.exit(2)}
const state=JSON.parse(readFileSync(resolve(statePath),'utf8'));validate(state);const path=resolve(obsPath),lock=path+'.lock';let fd,tmp;
try{
 const read=()=>existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{version:1,events:[]};
 if(command==='brief')console.log(JSON.stringify(observationView(validateObservationFile(read(),state)),null,2));
 else if(command==='record'){fd=openSync(lock,'wx',0o600);const next=appendObservation(read(),JSON.parse(payload),state);tmp=path+'.tmp-'+process.pid;writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx',mode:0o600});renameSync(tmp,path);tmp=undefined;console.log('Observation recorded; no agent command executed.')}
 else throw Error('Unknown operation')
}catch(e){console.error('STOP: '+e.message);process.exitCode=1}finally{if(tmp&&existsSync(tmp))unlinkSync(tmp);if(fd!==undefined){closeSync(fd);unlinkSync(lock)}}
