import {openHot, bindCamera, mountUi, confirmLeave} from './ui.js?v=handset';
import {createSkillDrawers} from './skill-drawers.js';
import {BOOKS, CERTS, PHONE} from './content.js';


const $=s=>document.querySelector(s);
const viewer=$('#viewer'), directory=$('#directory'), status=$('#status');
let room;
const openDrawers=createSkillDrawers($('#skill-drawers'));
const mobile=matchMedia('(max-width: 700px)');
const touch=$('#room-touch'), mobileControls=$('.mobile-room-controls'), hint=$('.mobile-gesture');
function setTouch(active){
  viewer.classList.toggle('touch-active',active);
  touch.setAttribute('aria-pressed',String(active));
  touch.textContent=active?'Done exploring':'Explore 3D room';
  hint.hidden=!active;
  mobileControls.querySelectorAll('button:not(#room-touch)').forEach(button=>button.hidden=!active);
}
setTouch(false);
const drawerNote=$('#drawer-note');
function announceDrawer(id,skill){
  drawerNote.hidden=!id;
  if(id)drawerNote.textContent=skill
    ? skill+' · Tap the drawer pull to close'
    : 'Drag the cubes · Tap the drawer pull to close';
}
function showDrawers(id){
  if(!room){openDrawers(id);return;}
  if(id){
    if(!room.openDrawer(id)){openDrawers(id);return;}
  }else room.go('cabinet');
  if(mobile.matches){
    setTouch(true);
    $('.scene').scrollIntoView({block:'nearest',behavior:'instant'});
  }
}
touch.onclick=()=>{
  const active=touch.getAttribute('aria-pressed')!=='true';
  if(!active&&(!drawerNote.hidden||document.body.classList.contains('using-handset')))room?.go('room');
  setTouch(active);
};
$('#mobile-reset').onclick=()=>room?.go('room');
mobileControls.querySelectorAll('[data-zoom]').forEach(button=>{
  button.onclick=()=>room?.zoom(Number(button.dataset.zoom));
});
bindCamera((view,seconds)=>{if(!viewer.hidden)room?.go(view,seconds);},(id,show)=>{
  if(!room||viewer.hidden){show();return;}
  if(mobile.matches)$('.scene').scrollIntoView({block:'start',behavior:'instant'});
  if(id==='phone'&&mobile.matches)setTouch(true);
  room.visit(id,show);
});
mountUi();
for(const app of PHONE){
  const button=document.createElement('button'),icon=new Image();
  button.type='button';button.setAttribute('aria-label',app.name);
  icon.src=app.icon;icon.alt='';
  button.append(icon,document.createTextNode(app.name));
  button.onclick=()=>confirmLeave(app);
  $('#handset-apps').append(button);
}
$('#leave-handset').onclick=()=>room.go('room');

const lists={
  education:['Education',Object.entries(BOOKS).map(([id,row])=>[id,row.title])],
  certs:['Certificates',CERTS.map(row=>[row.id,row.title])]
};
function menu(key){
  if(key==='skills'){showDrawers();return;}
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
function selectObject(id){if(id.startsWith('skill-')){showDrawers(id);return;}if(id==='carrom'){playCarrom();return;}if(id==='speaker')music.click();else openHot(id);}
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>selectObject(b.dataset.open));
directory.addEventListener('click',e=>{if(e.target===directory)directory.close();});
async function explore(view='room'){
  try{
    const {createView}=await import('./studio-view.js?v=16');
    room=await createView($('#gl'),selectObject,roomSound,announceDrawer);
    viewer.hidden=false;
    room.show(view);
    $('.room-preview').hidden=true;
    const showGesture=()=>{
      $('#gesture').textContent=mobile.matches?'Interactive room':'Drag to orbit · Scroll to zoom';
      $('#gl').setAttribute('aria-label',mobile.matches
        ? 'Interactive 3D room. Enable touch controls to orbit and zoom, or use the room index.'
        : 'Interactive 3D room. Drag to orbit, scroll to zoom, press P to pet the cat, or use the room index below.');
    };
    mobile.addEventListener('change',showGesture);
    showGesture();
    mobileControls.hidden=false;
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
