import {openHot, bindCamera, mountUi} from './ui.js';
import {BOOKS, CERTS, SKILL_COPY} from './content.js';


const $=s=>document.querySelector(s);
const viewer=$('#viewer'), directory=$('#directory'), status=$('#status');
let room;
bindCamera((view,seconds)=>{if(!viewer.hidden)room?.go(view,seconds);});
mountUi();
const lists={
  skills:['Skill library',Object.entries(SKILL_COPY).map(([id,row])=>[id,row.title])],
  education:['Education',Object.entries(BOOKS).map(([id,row])=>[id,row.title])],
  certs:['Certificates',CERTS.map(row=>[row.id,row.title])]
};
function menu(key){
  const [title,rows]=lists[key];
  directory.querySelector('h2').textContent=title;
  $('#entries').replaceChildren(...rows.map(([id,title])=>{
    const btn=document.createElement('button');btn.textContent=title;
    btn.addEventListener('click',()=>{directory.close();if(lists[id])menu(id);else openHot(id);});
    return btn;
  }));
  directory.showModal();
}
document.querySelectorAll('[data-menu]').forEach(b=>b.onclick=()=>menu(b.dataset.menu));
let carrom;
async function playCarrom(){
  const {createCarrom}=await import('./carrom.js');
  carrom??=createCarrom($('#carrom'));
  if(!$('#carrom').open)carrom();
}
function selectObject(id){if(id==='carrom'){playCarrom();return;}if(id==='speaker')music.click();else openHot(id);}
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>selectObject(b.dataset.open));
directory.addEventListener('click',e=>{if(e.target===directory)directory.close();});
async function explore(view='room'){
  try{
    const {createView}=await import('./studio-view.js?v=5');
    room=await createView($('#gl'),selectObject,roomSound);
    viewer.hidden=false;
    room.show(view);
    $('.room-preview').hidden=true;
    $('#gesture').textContent='Drag to orbit · Scroll to zoom';
    $('#reset-view').hidden=false;
  }catch(error){
    console.warn('Room preview active:',error);
    viewer.hidden=true;
  }
  window.__ready=true;
}
$('#reset-view').onclick=()=>room?.go('room');
const audio=new Audio('./public/audio/lofi.mp3');audio.preload='none';audio.loop=true;audio.volume=.32;
const music=$('#music');
let soundContext,sample,voice;
function prepareMeow(){
  try{
    soundContext??=new AudioContext();
    soundContext.resume().catch(()=>{});
    sample??=fetch('./public/audio/cat.mp3').then(r=>{
      if(!r.ok)throw new Error('Cat sound unavailable');
      return r.arrayBuffer();
    }).then(bytes=>soundContext.decodeAudioData(bytes)).catch(()=>{sample=null;return null;});
  }catch{/* Music remains available on devices without Web Audio. */}
}
const roomSound={
  enabled:()=>!audio.paused&&!audio.ended,
  async meow(){
    const clip=await sample;
    if(!clip||audio.paused||document.hidden||document.querySelector('dialog[open]'))return;
    voice=soundContext.createBufferSource();
    const gain=soundContext.createGain();
    gain.gain.value=.23;voice.buffer=clip;voice.connect(gain);gain.connect(soundContext.destination);
    const source=voice;
    source.onended=()=>{source.disconnect();gain.disconnect();if(voice===source)voice=null;};
    source.start();
  }
};
function paintAudio(){if(audio.paused&&voice){voice.stop();voice=null;}music.setAttribute('aria-pressed',String(!audio.paused));music.setAttribute('aria-label',audio.paused?'Play lo-fi and room sounds':'Pause lo-fi and room sounds');}
async function play(){prepareMeow();try{await audio.play();localStorage.setItem('atharv-room-music','on');}catch{status.textContent='The lo-fi track could not play.';status.hidden=false;}}
music.onclick=()=>{if(audio.paused)play();else{audio.pause();localStorage.setItem('atharv-room-music','off');}};
audio.onplay=audio.onpause=paintAudio;
if(localStorage.getItem('atharv-room-music')==='on')addEventListener('click',e=>{if(!music.contains(e.target)&&audio.paused&&localStorage.getItem('atharv-room-music')==='on')play();},{once:true});
const params=new URLSearchParams(location.search);
explore(params.get('view')||'room');
if(params.has('record')){
  document.body.classList.add('recording');
  let stop=0;
  const stops=[[.5,'room'],[5,'desk'],[10,'shelf'],[15,'bed']];
  window.__recordFrame=t=>{while(room&&stop<stops.length&&t>=stops[stop][0])room.go(stops[stop++][1],3.6);};
}
