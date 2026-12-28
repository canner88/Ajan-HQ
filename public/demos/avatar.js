import {createVoiceEnvelope} from './voice-envelope.mjs';
const $=id=>document.getElementById(id), g=$('chart').getContext('2d'),s=$('amp'); 
function plot(){
 const env=createVoiceEnvelope(),a=Number(s.value),frames=[]; $('ampValue').value=a.toFixed(2);
 for(let i=0;i<180;i++){const strength=(i>16&&i<66)||(i>86&&i<135)?a:0;const synthetic=Float32Array.from({length:128},(_,j)=>Math.sin(j*.55)*strength);frames.push(env.step(synthetic,20))}
 g.clearRect(0,0,860,420);g.font='14px system-ui';g.fillStyle='#bfd2e5';g.fillText('Genlik (turuncu), çene açıklığı (yeşil)',30,25);
 g.strokeStyle='#50627c';g.beginPath();g.moveTo(40,65);g.lineTo(40,330);g.lineTo(820,330);g.stroke();
 const stroke=(key,scale,color)=>{g.strokeStyle=color;g.lineWidth=3;g.beginPath();frames.forEach((f,i)=>{const x=40+i/179*780,y=330-f[key]*265*scale;i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()};
 stroke('rms',3,'#ffb66f');stroke('jawOpen',1,'#73dbbb');g.fillStyle='#bfd2e5';g.fillText('0 s',40,355);g.fillText('3,58 s',770,355);g.fillText('0–1 çene açıklığı; genlik ×3 görselleştirilir',40,390);
 $('result').textContent='Hesaplanan çene zirvesi: '+Math.max(...frames.map(f=>f.jawOpen)).toFixed(3)+' • son değer: '+frames.at(-1).jawOpen.toFixed(3)+' • '+frames.length+' sentetik kare.';
}
$('repeat').addEventListener('click',plot);s.addEventListener('input',plot);plot();
