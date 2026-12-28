import {createHash} from 'node:crypto';
import {readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
const sha=x=>createHash('sha256').update(x).digest('hex');
const require=(x,msg)=>{if(!x)throw Error(msg)};
function bytes(path,max){const f=lstatSync(path);require(f.isFile()&&!f.isSymbolicLink()&&f.nlink===1&&f.size<=max,'Expected bounded regular file');return readFileSync(path)}
export function verifyAsset(dir){
 const root=resolve(dir),report=JSON.parse(bytes(join(root,'report.json'),65536)),expected=report.exports?.[0];
 require(expected?.file==='desk.glb'&&Number.isSafeInteger(expected.bytes)&&/^[a-f0-9]{64}$/.test(expected.sha256),'Missing exact expected asset');
 const b=bytes(join(root,'desk.glb'),50_000_000),digest=sha(b);
 require(b.length===expected.bytes&&digest===expected.sha256,'File size or digest mismatch');
 require(b.length>=20&&b.toString('ascii',0,4)==='glTF'&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length,'Invalid GLB header');
 let n=12,json=null,binaryChunk=false;
 while(n<b.length){require(n+8<=b.length,'Truncated chunk');const length=b.readUInt32LE(n),type=b.readUInt32LE(n+4);n+=8;require(length%4===0&&n+length<=b.length,'Invalid chunk length');if(type===0x4e4f534a){require(json===null&&n===20,'Invalid JSON chunk order');json=JSON.parse(b.subarray(n,n+length).toString('utf8').trim())}else if(type===0x004e4942){require(!binaryChunk,'Duplicate binary chunk');binaryChunk=true}n+=length}
 require(n===b.length&&json?.asset?.version==='2.0'&&Array.isArray(json.meshes)&&json.meshes.length>0,'Invalid glTF structure');
 return {schema:1,method:'local-deterministic',file:'desk.glb',bytes:b.length,sha256:digest,profile:report.profile,frames:report.frames,meshCount:json.meshes.length,glbVersion:2,match:true,externalCalls:0};
}
