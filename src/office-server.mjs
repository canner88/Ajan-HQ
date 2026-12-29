import http from 'node:http';
import {readOfficeMemory} from './office-resource-metrics.mjs';
import {listAgentWorkbenchReceipts} from './office-agent-workbench.mjs';
import {readOfficeSystemMetrics} from './office-system-metrics.mjs';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,resolve,dirname} from 'node:path';
import {chatGateway,localCredentials} from './openbot-chat.mjs';
import {localTTS} from './local-tts.mjs';
import {projectState,snapshot} from './office-projection.mjs';
import {validateObservationFile,observationView} from './observation.mjs';
import {buildDiagnostics,loadArchivedTestReports} from './v8-diagnostics.mjs';
import {validateProviderEventFile,providerEventView} from './v8-events.mjs';
import {readOpenBotPresence} from './openbot-presence.mjs';
import {decisionCenter} from './decision-center.mjs';
import {proofRegistry,proofFile} from './evidence-registry.mjs';
import {listWorkspace,readWorkspacePreview} from './agent-workspace.mjs';
import {localModels,modelAsset,motionAsset,motionCatalog} from './local-models.mjs';
import {readDotCoordinator} from './dot-coordinator.mjs';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const security={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'geolocation=(), camera=(), microphone=()','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Cache-Control':'no-store'};
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json; charset=utf-8',webp:'image/webp',glb:'model/gltf-binary',txt:'text/plain; charset=utf-8',wav:'audio/wav',wasm:'application/wasm',gz:'application/gzip',png:'image/png',woff2:'font/woff2',svg:'image/svg+xml'};
export function createOfficeServer({stateFile=join(root,'portfolio-state.json'),observationFile=join(root,'observations.json'),providerEventFile=join(root,'v8-events.json'),workspaceRegistryFile=join(root,'agent-workspaces.json'),openbotDb=null,port=4786,interval=800,uiDir=join(root,'office-ui')}={}){
 let current=null, fingerprint=null, busy=null, timer,observations=[],observerStatus='not-connected',providerEvents=[],providerStatus='not-connected',diagnosticsState=null,archivedTests=[]; const clients=new Set();
 const gateway=chatGateway({credentials:()=>localCredentials(openbotDb?join(dirname(openbotDb),'automation'):null),receiptDir:join(root,'conversation-receipts')});
 const visible=()=>readOpenBotPresence(openbotDb).agents.map(a=>a.id);
 function sendSSE(res,msg){if(res.destroyed||!res.write('data: '+JSON.stringify(msg)+'\n\n')){clients.delete(res);res.destroy()}}
 async function refresh(){
  if(busy)return busy;
  busy=refreshBody();
  try{return await busy}finally{busy=null}
 }
 async function refreshBody(){
  try{
   const s=await stat(stateFile);if(s.size>5_000_000)throw Error('State too large');
   const raw=await readFile(stateFile,'utf8');
   let observedRaw='';let observedStatus='not-connected';
   try{const os=await stat(observationFile);if(os.size>2_000_000)throw Error('Observation too large');observedRaw=await readFile(observationFile,'utf8');observedStatus='local-file';}catch(e){if(e.code!=='ENOENT')observedStatus='invalid-observation';}
   let providerRaw='',providerReadStatus='not-connected';
   try{const ps=await stat(providerEventFile);if(ps.size>4_000_000)throw Error('Provider events too large');providerRaw=await readFile(providerEventFile,'utf8');providerReadStatus='local-file';}catch(e){if(e.code!=='ENOENT')providerReadStatus='invalid-events';}
   const combined=raw+'\u0000'+observedRaw+'\u0000'+observedStatus+'\u0000'+providerRaw+'\u0000'+providerReadStatus;
   if(combined===fingerprint&&current)return;
   const state=JSON.parse(raw),next=projectState(state);
   try{observations=observedRaw?validateObservationFile(JSON.parse(observedRaw),state):[];observerStatus=observations.length?'local-records':observedStatus==='invalid-observation'?observedStatus:'not-connected';}catch{observations=[];observerStatus='invalid-observation'}
   try{providerEvents=providerRaw?validateProviderEventFile(JSON.parse(providerRaw),state):[];providerStatus=providerEvents.length?'local-records':providerReadStatus==='invalid-events'?providerReadStatus:'not-connected';}catch{providerEvents=[];providerStatus='invalid-events';}
   fingerprint=combined;current=next;diagnosticsState=state;
   for(const res of clients)sendSSE(res,snapshot(next));
  }catch{current=null;fingerprint=null;for(const res of clients){res.end();clients.delete(res)}}
 }
 function json(res,status,data){res.writeHead(status,{'Content-Type':mime.json});res.end(JSON.stringify(data))}
 async function file(res,path){
  try{const bytes=await readFile(path);res.writeHead(200,{'Content-Type':mime[path.split('.').pop()]??'application/octet-stream'});res.end(bytes)}
  catch{json(res,404,{error:'Dosya bulunamadı'})}
 }
 const server=http.createServer(async(req,res)=>{
  for(const [key,val] of Object.entries(security))res.setHeader(key,val);
  const actual=server.address()?.port;const hosts=['localhost:'+actual,'127.0.0.1:'+actual];
  if(!hosts.includes(req.headers.host)||req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&!hosts.some(h=>req.headers.origin==='http://'+h)))return json(res,403,{error:'Yalnız yerel aynı kaynak'});
  const path=req.url?.split('?')[0];
  if(path==='/api/openbot-chat'&&req.method==='POST'){
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['sec-fetch-site']!=='same-origin'||req.headers['x-hq-chat']!==gateway.csrf||!String(req.headers['content-type']).startsWith('application/json'))return json(res,403,{error:'Yerel görüşme onayı gerekli'});
   try{let body='';for await(const chunk of req){body+=chunk.toString('utf8');if(body.length>5000)return json(res,413,{error:'Mesaj fazla uzun'})}return json(res,200,await gateway.send(JSON.parse(body),visible()))}catch{return json(res,409,{error:'Ajan meşgul, izin yok, limit dolu veya önceki konuşma sonuçlanmadı.'})}
  }
  if(req.method!=='GET'){res.setHeader('Allow','GET');return json(res,405,{error:'Salt okunur'})}
  if(path==='/api/agent-workspace'||path==='/api/agent-workspace/preview'){
   const q=new URL(req.url,'http://localhost').searchParams,agent=q.get('agent'),allowed=visible();
   if(path.endsWith('/preview')){
    const preview=await readWorkspacePreview(workspaceRegistryFile,agent,q.get('file'),allowed);
    return preview?json(res,200,preview):json(res,404,{error:'İzinli önizleme bulunamadı'});
   }
   return json(res,200,await listWorkspace(workspaceRegistryFile,agent,allowed));
  }
  if(path==='/api/agent-workbench'){const q=new URL(req.url,'http://localhost').searchParams;return json(res,200,await listAgentWorkbenchReceipts(join(root,'conversation-receipts'),q.get('agent'),visible()));}
  if(path==='/api/system-metrics')return json(res,200,{system:await readOfficeSystemMetrics(),memory:readOfficeMemory()});
  if(path==='/api/openbot-chat-capabilities')return json(res,200,await gateway.capabilities(visible()));
  if(/^\/api\/openbot-chat\/[a-f0-9-]{36}\/voice$/.test(path)){try{const key=path.split('/').at(-2),v=await gateway.status(key,visible());if(v.phase!=='completed'||!v.answer)return json(res,409,{error:'Tamamlanmış gerçek yanıt yok'});const profiles=JSON.parse(await readFile(join(root,'agent-assignments.json'),'utf8')).profiles;const p=profiles.find(x=>x.id===v.agent);const wav=await localTTS(root,{text:v.answer.slice(0,2000),rate:Math.round((p?.rate??1)*100),pitch:Math.round(((p?.pitch??1)-1)*100)});res.writeHead(200,{'Content-Type':'audio/wav'});return res.end(wav)}catch{return json(res,503,{error:'Yerel ses oluşturulamadı'})}}
  if(/^\/api\/openbot-chat\/[a-f0-9-]{36}$/.test(path)){try{return json(res,200,await gateway.status(path.split('/').pop(),visible()))}catch(e){if(e?.code==='NO_RECEIPT')return json(res,404,{error:'Bu istek için yerel teslim kaydı bulunamadı.'});return json(res,503,{error:'Gerçek yanıt doğrulanamadı; yeniden gönderilmedi.'})}}
  if(path==='/shared-office/'||path==='/shared-office')res.setHeader('Permissions-Policy','geolocation=(), camera=(), microphone=(self)');
  if(/^\/agent-voices\/[a-f0-9]{24}(?:-alias)?\.wav$/.test(path)){return file(res,join(root,'agent-voices',path.split('/').pop()))}
  if(path==='/api/local-agent-motions'){return json(res,200,{version:1,motions:await motionCatalog(root)});} if(path==='/api/local-agent-models'){return json(res,200,{version:1,models:await localModels(root)});}
  const localModelMatch=/^\/local-agent-models\/(agent-model-(?:0[1-9]|1[0-9]|20))\.glb$/.exec(path??'');
  const localMotionMatch=/^\/local-agent-motions\/([a-z0-9_-]{1,90})\.glb$/.exec(path??'');
  if(localModelMatch||localMotionMatch){
   const bytes=localModelMatch?await modelAsset(root,localModelMatch[1]):await motionAsset(root,localMotionMatch[1]);
   if(!bytes)return json(res,404,{error:'Yerel 3B varlık bulunamadı'});
   res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':bytes.length});return res.end(bytes);
  }
  if(path==='/api/dot-coordinator')return json(res,200,await readDotCoordinator(join(root,'dot-coordinator.local.json')));
  if(path==='/api/openbot-presence'){
   const presence=readOpenBotPresence(openbotDb);
   let profiles=[];try{const f=join(root,'agent-assignments.json');if((await stat(f)).size<150000){const p=JSON.parse(await readFile(f,'utf8'));if(p.version===1&&Array.isArray(p.profiles))profiles=p.profiles;}}catch{}
   const map=new Map(profiles.map(p=>[p.id,p]));const local=new Map((await localModels(root)).map(m=>[m.agentId,m]));
   return json(res,200,{...presence,agents:presence.agents.map(a=>{const profile=map.get(a.id),model=local.get(a.id);return {...a,profile:profile?{...profile,...(model?{modelId:model.id,modelFallback:model.fallbackAvatar,modelHeight:model.height,modelGeometrySame:model.geometrySame,modelCalibratedFit:model.calibratedFit}: {})}:null};})});
  }
  // Do not let the presentation use a cached valid state after the underlying queue changes.
  if(['/health','/api/portfolio','/api/decisions','/team','/events'].includes(path)||path?.startsWith('/proof/')){if(busy)await busy;await refresh();}
  if(path==='/studio/proofs')return json(res,200,proofRegistry());
  if(path?.startsWith('/studio-proof/')||path?.startsWith('/demos/')){const rel=proofFile(path);if(!rel)return json(res,404,{error:'Kanıt/demo bulunamadı'});return file(res,join(root,rel));}
  if(/^\/humans\/(aisha_formal|andre_casual|arjun_smart|daniel_formal|emma_casual|kenji_formal|leo_smart|mei_casual|olivia_smart|sophia_formal)\.glb$/.test(path)){return file(res,join(root,'humans',path.split('/').pop()))}
  if(/^\/materials\/(stone-color|stone-normal|wood-color|wood-normal|fabric|v14-(?:oak|stone|cloth)-(?:diff|normal|rough))\.webp$/.test(path))return file(res,join(root,'materials',path.split('/').pop()));
  if(path==='/lite'||path==='/lite/')return file(res,join(root,'public','lite.html'));
  if(path==='/lite.js'||path==='/lite.css')return file(res,join(root,'public',path.slice(1)));
  if(path==='/dashboard')return file(res,join(root,'public','index.html'));
  if(path==='/shared-office'||path==='/shared-office/')return file(res,join(root,'shared-ui','index.html'));
  if(path==='/shared-office/character-lab.html')return file(res,join(root,'shared-ui','character-lab.html'));
  if(/^\/shared-office\/assets\/[a-zA-Z0-9_-]+\.(js|css)$/.test(path))return file(res,join(root,'shared-ui','assets',path.split('/').pop()));
  if(/^\/shared-assets\/(chair_office_amf_black_a01|computer_monitor_office_a01|computer_keyboard_a01|computer_mouse_office_b01|computer_printer_office_a01|drawer_cabinet_polyhaven)\.glb$/.test(path))return file(res,join(root,'shared-assets',path.split('/').pop()));
  if(path==='/tinyasr-assets/worker.js'){res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'");return file(res,join(root,'integrations','tinyasr-local','worker.js'))}
  if(/^\/tinyasr-assets\/(tinyasr\.wasm|silero_vad\.onnx\.gz|tr-az\.tzf\.gz|LICENSE|manifest\.json)$/.test(path)){return file(res,join(root,'integrations','tinyasr-local',path.split('/').pop()))}
  if(/^\/shared-assets\/(computer_monitor_office_a01|computer_keyboard_a01|computer_mouse_office_b01)-light\.glb$/.test(path))return file(res,join(root,'shared-assets',path.split('/').pop()));
  if(path==='/shared-asset-attribution')return file(res,join(root,'shared-assets','ATTRIBUTION.txt'));

  if(path==='/decisions'||path==='/decisions/')return file(res,join(root,'public','decisions.html'));
  if(path==='/decisions.js'||path==='/decisions.css')return file(res,join(root,'public',path.slice(1)));
  if(path==='/'||path==='/studio'||path==='/studio/')return file(res,join(root,'studio-ui','index.html'));
  if(/^\/studio\/assets\/[a-zA-Z0-9_-]+\.(js|css)$/.test(path))return file(res,join(root,'studio-ui','assets',path.split('/').pop()));
  if(path==='/dashboard.js'||path==='/dashboard.css')return file(res,join(root,'public',path.slice(1)));
  if(path==='/office'){res.writeHead(302,{Location:'/office/'});return res.end()}
  if(path==='/office/')return file(res,join(uiDir,'index.html'));
  if(/^\/office\/assets\/[a-zA-Z0-9_.-]+$/.test(path)&&!path.endsWith('/..'))return file(res,join(uiDir,'assets',path.split('/').pop()));
  const proofs={'/proof/v2-office':'v2/Elif-Ops-3B-Ofis.png','/proof/v2-dashboard':'v2/Elif-Ops-Pano.png','/proof/v2-tests':'v2/unit-tests.txt','/proof/v3-studio':'loop3-studio.png','/proof/v3-kanban':'loop3-kanban.png','/proof/v3-tests':'loop3-unit.txt'};
  if(Object.hasOwn(proofs,path)){if(!current||!current.proofs?.some(p=>p.url===path))return json(res,404,{error:'Kanıt yok'});return file(res,join(root,'evidence',proofs[path]))}
  if(!['/health','/api/portfolio','/api/decisions','/team','/events'].includes(path))return json(res,404,{error:'Bulunamadı'});
  if(!current)return json(res,503,{error:'Geçerli kuyruk kaydı yok'});
  if(path==='/health')return json(res,200,{status:'ok',source:'elif-ops',readonly:true,revision:current.revision});
  if(path==='/team')return json(res,200,{team:current.team,project:'Elif Ops · Görev kuyruğu',severity:snapshot(current).severity});
  if(path==='/api/decisions')return json(res,200,decisionCenter(current,{...providerEventView(providerEvents),status:providerStatus}));
  if(path==='/api/portfolio')return json(res,200,{...current,memory:readOfficeMemory(),system:await readOfficeSystemMetrics(),telemetry:{status:observerStatus,...observationView(observations)},providerEvents:{...providerEventView(providerEvents),status:providerStatus},diagnostics:buildDiagnostics({state:diagnosticsState,observations,events:providerEvents,archivedTests}),proofRegistry:proofRegistry()});
  if(clients.size>=12)return json(res,429,{error:'Bağlantı sınırı'});
  res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive','X-Accel-Buffering':'no'});clients.add(res);sendSSE(res,snapshot(current));res.on('close',()=>clients.delete(res));
 });
 return {server,start:async()=>{archivedTests=await loadArchivedTestReports(root,proofRegistry());await refresh();await new Promise((ok,no)=>{server.once('error',no);server.listen(port,'127.0.0.1',ok)});timer=setInterval(refresh,interval);return server.address().port},close:async()=>{clearInterval(timer);for(const r of clients)r.end();clients.clear();server.closeAllConnections();await new Promise(ok=>server.close(ok))}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
 const app=createOfficeServer({stateFile:resolve(get('--state',join(root,'portfolio-state.json'))),observationFile:resolve(get('--observations',join(root,'observations.json'))),providerEventFile:resolve(get('--provider-events',join(root,'v8-events.json'))),openbotDb:get('--openbot-db',null),port:Number(get('--port','4786'))});
 try{const port=await app.start();console.log('Elif Ops: http://127.0.0.1:'+port+' (salt okunur, yerel)')}catch(e){console.error(e.message);process.exitCode=1}
}
