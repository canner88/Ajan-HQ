import {LAB_POINTS,calibratedDropRadius,baselineRadius,labGrowthError} from './ebru-reference.mjs';
const $=id=>document.getElementById(id),c=$('chart'),g=c.getContext('2d'),s=$('time');
const x=t=>56+t/33*500,y=r=>332-r/56*270;
function line(fn,color){
 g.beginPath();for(let i=0;i<=330;i++){let t=i/10;let px=x(t),py=y(fn(52,t,33));i?g.lineTo(px,py):g.moveTo(px,py)}g.strokeStyle=color;g.lineWidth=3;g.stroke();
}
function paint(){
 let t=Number(s.value),r=calibratedDropRadius(52,t),a=baselineRadius(52,t,33);$('timeValue').value=t.toFixed(1)+' s';
 g.clearRect(0,0,c.width,c.height);g.fillStyle='#bfcfe2';g.font='15px system-ui';
 g.strokeStyle='#597089';g.beginPath();g.moveTo(56,62);g.lineTo(56,332);g.lineTo(556,332);g.stroke();
 for(let v=0;v<=50;v+=10){g.fillText(v+' mm',6,y(v)+4);g.strokeStyle='#2e425b';g.beginPath();g.moveTo(56,y(v));g.lineTo(556,y(v));g.stroke()}
 for(let v=0;v<=30;v+=5)g.fillText(v+' s',x(v)-8,355);
 line(calibratedDropRadius,'#73dbbb');line(baselineRadius,'#ffb66f');
 g.fillStyle='#fff';for(const [t,r] of LAB_POINTS){g.beginPath();g.arc(x(t),y(r),4,0,2*Math.PI);g.fill()}
 g.strokeStyle='#fff';g.beginPath();g.moveTo(x(t),62);g.lineTo(x(t),332);g.stroke();
 g.font='14px system-ui';g.fillStyle='#73dbbb';g.fillText('Kalibre model',65,29);g.fillStyle='#ffb66f';g.fillText('Önceki model',220,29);g.fillStyle='#fff';g.fillText('Yaklaşık referans noktaları',357,29);
 g.fillStyle='#d9e6f5';g.fillText('Radyal önizleme (şematik)',610,65);
 g.fillStyle='#ffb66f';g.globalAlpha=.3;g.beginPath();g.arc(710,190,a*2.1,0,Math.PI*2);g.fill();g.globalAlpha=1;
 g.strokeStyle='#73dbbb';g.lineWidth=3;g.beginPath();g.arc(710,190,r*2.1,0,Math.PI*2);g.stroke();
 $('result').textContent='Bugünkü hesap: '+r.toFixed(2)+' mm kalibre • '+a.toFixed(2)+' mm önceki model. Referans noktalarında normalleştirilmiş RMS sapması: '+(100*labGrowthError(calibratedDropRadius)).toFixed(2)+'% / '+(100*labGrowthError(baselineRadius)).toFixed(2)+'%. Kalibre eğri aynı noktalardan türetilmiştir, bağımsız doğrulama değildir.';
}
s.addEventListener('input',paint);paint();
