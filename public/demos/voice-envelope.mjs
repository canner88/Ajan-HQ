// Local amplitude-to-jaw proxy. Not transcription, phoneme recognition, or identity inference.
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const valid=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
export function createVoiceEnvelope(options={}){
  const c={noiseGate:.012,fullScale:.14,attackMs:45,releaseMs:105,holdMs:90,...options};
  if(!valid(c.noiseGate,0,.5)||!valid(c.fullScale,c.noiseGate+.001,1)||
    !valid(c.attackMs,1,1000)||!valid(c.releaseMs,1,2000)||!valid(c.holdMs,0,1000))throw new RangeError('voice config');
  let jaw=0,hold=0;
  function reset(){jaw=0;hold=0;return Object.freeze({jawOpen:0,speaking:false,rms:0})}
  function step(samples,dtMs){
    if(!Array.isArray(samples)&&!(samples instanceof Float32Array))throw new TypeError('samples');
    if(samples.length<1||samples.length>8192||!valid(dtMs,0,250))throw new RangeError('frame');
    let square=0;
    for(let i=0;i<samples.length;i++){
      if(!valid(samples[i],-1,1))throw new RangeError('sample');
      square+=samples[i]*samples[i];
    }
    const rms=Math.sqrt(square/samples.length);
    const target=clamp((rms-c.noiseGate)/(c.fullScale-c.noiseGate));
    hold=target>0?c.holdMs:Math.max(0,hold-dtMs);
    const shaped=Math.sqrt(target);
    jaw+= (shaped-jaw)*(1-Math.exp(-dtMs/(shaped>jaw?c.attackMs:c.releaseMs)));
    if(target===0&&jaw<.005)jaw=0;
    return Object.freeze({jawOpen:clamp(jaw),speaking:target>0||hold>0,rms});
  }
  return Object.freeze({step,reset});
}
// Explicit render callback only. It must bind to a verified Humanoit morph,
// not a guessed morph name, remote service or editor-save transaction.
export function createAvatarBridge(applyPreview){
  if(typeof applyPreview!=='function')throw new TypeError('applyPreview');
  let last=null;
  return Object.freeze({
    push(frame){
      if(!valid(frame?.jawOpen,0,1)||typeof frame.speaking!=='boolean')throw new RangeError('voice frame');
      const next={jawOpen:frame.jawOpen,speaking:frame.speaking};
      if(!last||Math.abs(last.jawOpen-next.jawOpen)>.002||last.speaking!==next.speaking){
        applyPreview(Object.freeze(next));last=next;
      }
    },
    reset(){const v=Object.freeze({jawOpen:0,speaking:false});applyPreview(v);last=null}
  });
}
