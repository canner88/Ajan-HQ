import curves from './office-motion-curves.json' with {type:'json'};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const frac=x=>x-Math.floor(x);
const hash=(seed,i)=>frac(Math.sin((seed+1)*127.1+i*311.7)*43758.5453123);
const mix=(a,b,t)=>a+(b-a)*t;
export function motionCurve(kind,phase){
 const rows=curves[kind]?.frames;if(!rows?.length)throw Error('Unknown motion '+kind);
 const n=rows.length,u=frac(phase)*n,i=Math.floor(u),a=rows[i],b=rows[(i+1)%n],x=u-i;
 return Object.fromEntries(Object.keys(a).map(k=>[k,Array.isArray(a[k])?a[k].map((v,j)=>mix(v,b[k][j],x)):mix(a[k],b[k],x)]));
}
// Individually timed holds with ease-in/out instead of synchronized continuous sway.
export function postureMix(seconds,seed=0,working=false){
 const rate=working?1.65:4.4,offset=hash(seed,2)*rate,t=Math.max(0,seconds+offset),i=Math.floor(t/rate),u=(t-i*rate)/rate;
 return mix(.15+.70*hash(seed,i),.15+.70*hash(seed,i+1),smooth((u-.42)/.58));
}
export function facePose(seconds,seed=0,status='queued',speech=0){
 const t=Math.max(0,seconds+hash(seed,7)*4),cycle=4.2+hash(seed,3)*2.1,k=Math.floor(t/cycle),age=t-k*cycle,start=.55+hash(seed,k+27)*(cycle-1.1);
 const pulse=(x,d)=>x>=0&&x<=d?Math.sin(Math.PI*x/d)**.9:0;
 const blink=Math.max(pulse(age-start,.19),hash(seed,k+39)>.76?pulse(age-start-.28,.145):0);
 const g=Math.floor(t/1.72),slide=smooth((t-g*1.72)/.16),eye=mix(hash(seed,g+16)-.5,hash(seed,g+17)-.5,slide);
 const focus=status==='running'||status==='review',happy=status==='done',talk=clamp(Number(speech)||0,0,1);
 return {eyeBlinkLeft:blink,eyeBlinkRight:blink,eyeLookInLeft:Math.max(0,-eye)*.18,eyeLookOutLeft:Math.max(0,eye)*.18,eyeLookOutRight:Math.max(0,-eye)*.18,eyeLookInRight:Math.max(0,eye)*.18,eyeSquintLeft:focus?.055:0,eyeSquintRight:focus?.045:0,browInnerUp:(focus?.035:.018)+talk*.12,browDownLeft:focus?.028:0,browDownRight:focus?.018:0,mouthSmileLeft:(happy?.10:.018)+talk*.045,mouthSmileRight:(happy?.08:.012)+talk*.045,jawOpen:talk*.48,mouthFunnel:talk*.13*(.55+.45*Math.sin(t*8)),mouthPressLeft:focus?.04:0,mouthPressRight:focus?.035:0};
}
export function fingerTap(t,seed,finger,side){
 const i=Math.floor(t*5.4+seed*.5+(side==='Left'?0:.53)),u=frac(t*5.4+seed*.5+(side==='Left'?0:.53));
 return Math.floor(hash(seed+side.length,i)*4)===finger?Math.sin(Math.PI*u)**1.25:0;
}
