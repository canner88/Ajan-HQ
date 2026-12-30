// HQ local host only. No process scanning or mutations.
import {cpus,platform} from 'node:os';
import {statfs} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile), iso=t=>new Date(t).toISOString();
const finite=(n,min=0,max=Infinity)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const empty=(t,status='unavailable',extra={})=>({status,observedAt:iso(t),...extra});
function cpuCounters(read){
 const list=read();if(!Array.isArray(list)||!list.length)return null;
 let total=0,idle=0;
 for(const c of list){const v=c?.times;if(!v||!['user','nice','sys','idle','irq'].every(k=>finite(v[k])))return null;
 total+=v.user+v.nice+v.sys+v.idle+v.irq;idle+=v.idle}
 return {total,idle,cores:list.length};
}
export function parseNvidiaMetrics(stdout){
 const rows=[];
 if(typeof stdout!=='string'||stdout.length>32768)return rows;
 for(const line of stdout.trim().split(/\r?\n/).slice(0,16)){
  const fields=line.split(',').map(x=>x.trim());if(fields.length!==5)continue;
  const [name,p,u,t,temp]=fields;
  if(!/^(?:NVIDIA|GeForce|Quadro|Tesla|RTX|TITAN)[a-zA-Z0-9 ._()\-+]{0,100}$/i.test(name))continue;
  const num=s=>/^\d+(?:\.\d+)?$/.test(s)?Number(s):null;
  const used=num(u),total=num(t),percent=num(p),temperature=num(temp);
  const valid=finite(used,0,1000000)&&finite(total,1,1000000)&&used<=total;
  rows.push({name,percent:finite(percent,0,100)?percent:null,memoryUsedBytes:valid?Math.round(used*1048576):null,memoryTotalBytes:valid?Math.round(total*1048576):null,temperatureC:finite(temperature,0,150)?temperature:null});
 }
 return rows;
}
async function readNvidia(){const {stdout}=await run('nvidia-smi.exe',['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu','--format=csv,noheader,nounits'],{windowsHide:true,timeout:1200,maxBuffer:32768,encoding:'utf8'});return stdout}
function diskRow(label,s){
 const size=Number(s?.bsize),blocks=Number(s?.blocks),available=Number(s?.bavail);
 if(![size,blocks,available].every(n=>Number.isSafeInteger(n)&&n>=0)||!size||!blocks||available>blocks)return null;
 const totalBytes=size*blocks,freeBytes=size*available;
 if(!Number.isSafeInteger(totalBytes)||!Number.isSafeInteger(freeBytes))return null;
 return {label,totalBytes,freeBytes,usedBytes:totalBytes-freeBytes};
}
export function makeSystemSampler({now=Date.now,readCpu=cpus,readGpu=readNvidia,readDisk=statfs,isWindows=()=>platform()==='win32',cpuIntervalMs=1500,slowIntervalMs=30000}={}){
 let prior=null,cpu=null,gpu=null,disks=null,gpuPending=null,diskPending=null;
 return async function sample(){
 const t=now();
 if(!cpu||t-Date.parse(cpu.observedAt)>=cpuIntervalMs){
  try{const c=cpuCounters(readCpu),dp=c&&prior&&c.cores===prior.cores?c.total-prior.total:0,di=c&&prior?c.idle-prior.idle:0;
    cpu=empty(t,c&&dp>0&&di>=0&&di<=dp?'measured':'warming-up',{percent:dp>0&&di>=0&&di<=dp?Math.round((dp-di)/dp*1000)/10:null,logicalCores:c?.cores??null});if(!c)cpu.status='unavailable';prior=c;
  }catch{cpu=empty(t,'unavailable',{percent:null,logicalCores:null});prior=null}
 }
 const win=isWindows();
 if(!gpuPending&&(!gpu||t-Date.parse(gpu.observedAt)>=slowIntervalMs)){
  gpuPending=(async()=>{let devices=[];try{if(win)devices=parseNvidiaMetrics(await readGpu())}catch{}
   gpu=empty(now(),devices.some(x=>x.percent!==null||x.memoryTotalBytes!==null||x.temperatureC!==null)?'measured':'unavailable',{devices})})().finally(()=>{gpuPending=null});
 }
 if(!diskPending&&(!disks||t-Date.parse(disks.observedAt)>=slowIntervalMs)){
  diskPending=(async()=>{const volumes=win?(await Promise.all(['C:','D:'].map(async label=>{try{return diskRow(label,await readDisk(label+'\\'))}catch{return null}}))).filter(Boolean):[];
   disks=empty(now(),volumes.length?'measured':'unavailable',{volumes})})().finally(()=>{diskPending=null});
 }
 // Return even if a storage driver stalls; one pending probe stays in flight.
 let timer;await Promise.race([Promise.all([gpuPending,diskPending]),new Promise(resolve=>{timer=setTimeout(resolve,1500);timer.unref?.()})]);clearTimeout(timer);
 const gpuView=gpu??empty(t,'unavailable',{devices:[]}), diskView=disks??empty(t,'unavailable',{volumes:[]});
 const alerts=[];
 const add=(id,severity,label,detail)=>alerts.push({id,severity,label,detail});
 if(cpu.status==='measured'&&cpu.percent>=95)add('cpu-high','warning','CPU','Anlık işlemci kullanımı %95 veya üzeri.');
 for(const [i,g] of gpuView.devices.entries()){
  if(g.temperatureC!==null&&g.temperatureC>=85)add('gpu-temp-'+i,'warning','GPU','Ölçülen sıcaklık 85 °C veya üzeri.');
  if(g.memoryTotalBytes&&g.memoryUsedBytes/g.memoryTotalBytes>=.95)add('gpu-vram-'+i,'warning','GPU belleği','Ölçülen VRAM kullanımı %95 veya üzeri.');
 }
 for(const d of diskView.volumes)if(d.freeBytes/d.totalBytes<=.05||d.freeBytes<=5*1024**3)add('disk-low-'+d.label[0],'warning',d.label,'Boş disk alanı %5 veya 5 GiB altında/eşit.');
 return {source:'local-system',observedAt:iso(now()),cpu,gpu:gpuView,disks:diskView,alerts};
 };
}
export const readOfficeSystemMetrics=makeSystemSampler();
