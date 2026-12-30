import http from 'node:http';
import {readFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readDashboard} from './operations-dashboard.mjs'; import {readTaskInput} from './operations-inputs.mjs';
import {readT3Bridge} from './t3-bridge.mjs'; import {readSystemReadiness} from './system-readiness.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const staticFiles={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8']};
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const send=(res,status,body,type='application/json; charset=utf-8')=>{res.writeHead(status,{...security,'Content-Type':type,'Content-Length':Buffer.byteLength(body)});res.end(body);};
const json=(res,status,body)=>send(res,status,JSON.stringify(body));
export function createOperationsServer({hqRoot,port=5932,read=()=>readDashboard({hqRoot}),readT3=()=>readT3Bridge({hqRoot}),readSystem=readSystemReadiness}={}){
 if(typeof hqRoot!=='string'||!hqRoot)throw Error('Explicit HQ installation path required');
 const app=http.createServer((req,res)=>{
  const addr=app.address(),actualPort=addr?.port,host=req.headers.host,allowed=['127.0.0.1:'+actualPort,'localhost:'+actualPort];
  if(!allowed.includes(host)||req.headers.origin&&!allowed.map(h=>'http://'+h).includes(req.headers.origin)||req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Local same-origin access only'});
  if(req.method!=='GET')return json(res,405,{error:'Read-only dashboard'});
  if(req.url==='/api/operations'){try{const view=read();if(view?.schema!==1||view.observationOnly!==true||view.dispatch!==false)throw Error('Invalid view');return json(res,200,view);}catch{return json(res,503,{error:'Geçerli yerel kayıt okunamadı.',dispatch:false});}}
  const input=/^\/api\/task-input\/([a-z][a-z0-9-]{1,79})\/([a-zA-Z0-9_.-]{1,120})$/.exec(req.url??'');
  if(input){try{return json(res,200,readTaskInput({hqRoot,taskId:input[1],file:input[2]}));}catch{return json(res,404,{error:'Verified task input unavailable'});}}
  if(req.url==='/api/system'){Promise.resolve().then(()=>readSystem()).then(v=>{if(v?.schema!==1||v.dispatch!==false||v.observationOnly!==true)throw Error('Invalid system view');json(res,200,v)}).catch(()=>json(res,503,{reason:'System readiness unavailable',dispatch:false}));return;}
  if(req.url==='/api/t3'){try{const v=readT3();if(v?.schema!==1||v.dispatch!==false||v.observationOnly!==true)return json(res,503,{reason:'Invalid T3 view',dispatch:false});return json(res,v.available?200:503,v)}catch{return json(res,503,{reason:'T3 bridge unavailable',dispatch:false})}}
  if(req.url==='/health')return json(res,200,{service:'ajan-hq-operations-r4',readOnly:true,dispatch:false});
  const file=staticFiles[req.url];if(!file||!Object.hasOwn(staticFiles,req.url))return json(res,404,{error:'Not found'});
  try{return send(res,200,readFileSync(join(root,'web',file[0])),file[1]);}catch{return json(res,503,{error:'Static asset unavailable'});}
 });
 app.requestTimeout=5000;app.headersTimeout=5000;app.maxConnections=16;
 return {start:()=>new Promise((ok,fail)=>{app.once('error',fail);app.listen(port,'127.0.0.1',()=>{app.removeListener('error',fail);ok(app.address().port);});}),close:()=>new Promise((ok,fail)=>app.close(err=>err?fail(err):ok()))};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2);if(args.length!==2||!/^\d+$/.test(args[1]??''))throw Error('Usage: node src/operations-server.mjs <hq-root> <port>');
 const port=Number(args[1]);if(port<1024||port>65535)throw Error('Invalid port');
 const app=createOperationsServer({hqRoot:args[0],port});await app.start();console.log('Ajan HQ Operations R4: http://127.0.0.1:'+port);for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await app.close();process.exit(0);});
}
