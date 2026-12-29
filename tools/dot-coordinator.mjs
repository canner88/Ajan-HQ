import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {writeDotCoordinator,readDotCoordinator} from '../src/dot-coordinator.mjs';
const file=fileURLToPath(new URL('../dot-coordinator.local.json',import.meta.url));
if(process.argv[2]==='read'){console.log(JSON.stringify(await readDotCoordinator(file)));process.exit(0)}
if(process.argv[2]!=='publish'){console.error('Usage: node tools/dot-coordinator.mjs publish < input.json');process.exit(1)}
let text='';for await(const c of process.stdin){text+=c;if(text.length>16384)throw new Error('snapshot too large')}
const state=await writeDotCoordinator(file,JSON.parse(text));console.log(JSON.stringify({status:state.status,observedAt:state.observedAt,working:state.agents.filter(a=>a.phase==='working').length}));