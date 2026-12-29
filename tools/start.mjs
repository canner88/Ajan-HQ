import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const usage='Kullanım: node tools/start.mjs [--port 4796] [--openbot-db /path/openbot.db | --live]';
const args=process.argv.slice(2);
if(args.includes('--help')){console.log(usage);process.exit(0)}
if(Number(process.versions.node.split('.')[0])<22){console.error('Node.js 22+ gerekli.');process.exit(1)}
let port=4796, db=null, live=false;
for(let i=0;i<args.length;i++){
 const a=args[i];
 if(a==='--port' || a==='--openbot-db'){
  const value=args[++i];
  if(!value || value.startsWith('--')){console.error(usage);process.exit(1)}
  if(a==='--port')port=Number(value);else db=resolve(value);
 }else if(a==='--live')live=true;else{console.error(usage);process.exit(1)}
}
if(!Number.isInteger(port)||port<1||port>65535){console.error('Geçersiz port.');process.exit(1)}
if(live && db){console.error('--live ve --openbot-db birlikte kullanılmaz.');process.exit(1)}
if(live){
 if(!process.env.APPDATA){console.error('OpenBot veritabanı yolunu --openbot-db ile belirt.');process.exit(1)}
 db=join(process.env.APPDATA,'OpenBot','openbot.db');
}
if(db&&!existsSync(db)){console.error('OpenBot veritabanı bulunamadı; kendi kurulum yolunu belirt.');process.exit(1)}
if(!existsSync(join(root,'shared-ui','index.html'))){console.error('Web derlemesi eksik: npm ci --prefix shared-src && npm run build --prefix shared-src');process.exit(1)}
process.chdir(root);
const setup=spawnSync(process.execPath,[join(root,'tools','setup-local.mjs')],{stdio:'inherit'});
if(setup.error||setup.status!==0){console.error('Yerel kurulum tamamlanamadı.');process.exit(1)}
const {createOfficeServer}=await import('../src/office-server.mjs');
const app=createOfficeServer({port,openbotDb:db});
try{
 await app.start();
 console.log('Ajan HQ: http://127.0.0.1:'+port+'/shared-office/');
 console.log(db?'OpenBot yerel bağlantısı seçildi. Gerçek görevler yalnız açık kullanıcı eylemiyle başlatılır.':'Bağımsız yerel çalışma alanı. OpenBot bağlanmadı.');
}catch(e){console.error(e.message);process.exit(1)}
let closing=false;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{if(closing)return;closing=true;await app.close();process.exit(0)});
