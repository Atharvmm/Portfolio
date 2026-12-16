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
    const {createView}=await import('./studio-view.js?v=6');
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
let soundContext,samplePromise,meowClip,voice;
function prepareMeow(){
  try{
    soundContext??=new AudioContext();
    soundContext.resume().catch(()=>{});
    samplePromise??=fetch('./public/audio/cat.mp3').then(r=>{
      if(!r.ok)throw new Error('Cat sound unavailable');
      return r.arrayBuffer();
    }).then(bytes=>soundContext.decodeAudioData(bytes)).then(clip=>{meowClip=clip;return clip;}).catch(()=>{samplePromise=null;return null;});
  }catch{/* Music remains available on devices without Web Audio. */}
}
function startMeow(clip){
  if(!clip||!soundContext||document.hidden||document.querySelector('dialog[open]'))return;
  if(voice){try{voice.stop();}catch{/* The previous meow already ended. */}voice=null;}
  const source=soundContext.createBufferSource();
  const gain=soundContext.createGain();
  gain.gain.value=.23;source.buffer=clip;source.connect(gain);gain.connect(soundContext.destination);
  source.onended=()=>{source.disconnect();gain.disconnect();if(voice===source)voice=null;};
  source.start();
  voice=source;
}
const roomSound={
  meow(){
    prepareMeow();
    if(meowClip)startMeow(meowClip);
    else samplePromise?.then(startMeow);
  }
};
function paintAudio(){music.setAttribute('aria-pressed',String(!audio.paused));music.setAttribute('aria-label',audio.paused?'Play lo-fi and room sounds':'Pause lo-fi and room sounds');}
async function play(){prepareMeow();try{await audio.play();localStorage.setItem('atharv-room-music','on');}catch{status.textContent='The lo-fi track could not play.';status.hidden=false;}}
music.onclick=()=>{if(audio.paused)play();else{audio.pause();localStorage.setItem('atharv-room-music','off');}};
audio.onplay=audio.onpause=paintAudio;
if(localStorage.getItem('atharv-room-music')==='on')addEventListener('click',e=>{if(!music.contains(e.target)&&audio.paused&&localStorage.getItem('atharv-room-music')==='on')play();},{once:true});
prepareMeow();
const params=new URLSearchParams(location.search);
explore(params.get('view')||'room');
if(params.has('record')){
  document.body.classList.add('recording');
  let stop=0;
  const stops=[[.5,'room'],[5,'desk'],[10,'shelf'],[15,'bed']];
  window.__recordFrame=t=>{while(room&&stop<stops.length&&t>=stops[stop][0])room.go(stops[stop++][1],3.6);};
}
