import {SKILL_COPY, SKILL_ROWS} from './content.js';

const logos = {
  Go:'go', Java:'java', 'C++':'cpp', Py:'python', TS:'typescript', Echo:'echo', Gin:'gin',
  Spring:'spring', React:'react', MySQL:'mysql', Postgres:'postgresql', BigQuery:'bigquery',
  Redis:'redis', Kafka:'kafka', 'Pub/Sub':'pubsub', GCP:'gcp', AWS:'aws', Cloudflare:'cloudflare',
  Docker:'docker', K8s:'kubernetes', Git:'git', Jenkins:'jenkins', Jira:'jira', TF:'tensorflow',
  Cursor:'cursor', Claude:'claude', Codex:'openai'
};
const names = {
  Py:'Python', TS:'TypeScript', Spring:'Spring Boot', Postgres:'PostgreSQL', 'Pub/Sub':'Google Cloud Pub/Sub',
  Sockets:'WebSockets', GCP:'Google Cloud Platform', AWS:'Amazon Web Services', K8s:'Kubernetes',
  TF:'TensorFlow', CNNs:'Convolutional neural networks', NLP:'Natural language processing',
  LLMs:'LLM prompting', 'Unstruct.':'Unstructured IO', Agents:'AI agents', Flows:'Automated workflows'
};
const glyphs = {SQL:'▤', Sockets:'↔', CNNs:'▦', NLP:'Aa', LLMs:'✦', 'Unstruct.':'≋', Agents:'◎', Flows:'↳'};
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

export function createSkillDrawers(dialog) {
  const cabinet = dialog.querySelector('.drawer-bank');
  const tray = dialog.querySelector('.drawer-tray');
  const name = dialog.querySelector('#drawer-name');
  const status = dialog.querySelector('.drawer-selection');
  const buttons = [];
  let blocks = [], current, held, frame, previous, radius, width, height;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function confine(block) {
    const x = clamp(block.x,radius,width-radius), y = clamp(block.y,radius,height-radius);
    if(x !== block.x) block.vx *= -.28;
    if(y !== block.y) block.vy *= -.28;
    block.x=x; block.y=y;
  }

  function animate(now) {
    const dt = Math.min((now-previous)/1000,.024);
    previous=now;
    for(const block of blocks){
      if(held?.block===block){
        const smoothing=1-Math.exp(-30*dt);
        block.vx=(held.x-block.x)*17;
        block.vy=(held.y-block.y)*17;
        block.x+=(held.x-block.x)*smoothing;
        block.y+=(held.y-block.y)*smoothing;
      }else{
        const friction=Math.exp(-7*dt);
        block.vx*=friction;block.vy*=friction;
        block.x+=block.vx*dt;block.y+=block.vy*dt;
      }
    }
    for(let pass=0;pass<5;pass++){
      for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
        const a=blocks[i],b=blocks[j],dx=b.x-a.x,dy=b.y-a.y,distance=Math.hypot(dx,dy);
        const overlap=radius*2-distance;
        if(overlap<=0)continue;
        const nx=distance>0?dx/distance:1, ny=distance>0?dy/distance:0;
        const part=held?.block===a ? .24 :held?.block===b ? .76 : .5;
        a.x-=nx*overlap*part;a.y-=ny*overlap*part;
        b.x+=nx*overlap*(1-part);b.y+=ny*overlap*(1-part);
      }
      for(const block of blocks)confine(block);
    }
    for(const block of blocks){
      const tilt=reduced.matches?0:clamp(block.vx*.061,-15,15);
      block.el.style.transform=`translate(${block.x}px,${block.y}px) translate(-50%,-50%) rotate(${block.angle+tilt}deg)`;
    }
    if(held||blocks.some(b=>Math.hypot(b.vx,b.vy)>.55)) frame=requestAnimationFrame(animate);
    else frame=0;
  }
  function wake(){
    if(frame)return;
    previous=performance.now();frame=requestAnimationFrame(animate);
  }

  function measure(){
    if(!blocks.length||!dialog.open)return;
    width=tray.clientWidth;height=tray.clientHeight;
    const size=Math.min(66,Math.floor((width-14)/6));
    radius=size*.72+1;
    tray.style.setProperty('--cube',size+'px');
    const columns=Math.min(4,blocks.length), rows=Math.ceil(blocks.length/columns);
    blocks.forEach((block,i)=>{
      const count=Math.min(columns,blocks.length-Math.floor(i/columns)*columns);
      block.x=(i%columns+.5)*width/count;
      block.y=(Math.floor(i/columns)+.5)*height/rows;
      block.vx=block.vy=0;
    });
    wake();
  }

  function point(e){
    const rect=tray.getBoundingClientRect();
    return [e.clientX-rect.left-tray.clientLeft,e.clientY-rect.top-tray.clientTop];
  }

  function show(id){
    if(current===id&&dialog.open)return;
    held=null;
    current=id;
    const group=SKILL_ROWS.find(group=>group.id===id);
    name.textContent=SKILL_COPY[id].title;
    status.textContent=SKILL_COPY[id].lines[0];
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.id===id));
    const items=id==='skill-ai'?[...group.items,['Claude','#aa674f'],['Codex','#59765f']]:group.items;
    blocks=items.map(([label,color],i)=>{
      const el=document.createElement('button'), face=document.createElement('span');
      el.type='button';el.className='skill-cube';face.className='cube-face';
      el.style.setProperty('--cube-accent',color);
      const full=names[label]||label;
      el.setAttribute('aria-label',full);
      const mark=document.createElement('span');
      mark.className='cube-mark';
      const fallback=()=>mark.replaceChildren(glyphs[label]||label.slice(0,3));
      if(logos[label]){
        const img=new Image();
        img.alt='';img.draggable=false;
        img.addEventListener('error',fallback,{once:true});
        img.src=`./public/skill-logos/${logos[label]}.svg`;
        mark.append(img);
      }else fallback();
      const caption=document.createElement('span');
      caption.className='cube-label';caption.textContent=label;
      face.append(mark,caption);el.append(face);
      const block={el,x:0,y:0,vx:0,vy:0,angle:[-4,2,-2,4][i%4]};
      const select=()=>{status.textContent=full;};
      el.addEventListener('pointerdown',e=>{
        if(held||e.button!==0)return;
        const [x,y]=point(e);
        held={block,id:e.pointerId,dx:block.x-x,dy:block.y-y,x:block.x,y:block.y};
        el.setPointerCapture(e.pointerId);
        el.classList.add('gripped');select();wake();
      });
      el.addEventListener('pointermove',e=>{
        if(held?.id!==e.pointerId||held.block!==block)return;
        const [x,y]=point(e);
        held.x=clamp(x+held.dx,radius,width-radius);
        held.y=clamp(y+held.dy,radius,height-radius);
      });
      el.addEventListener('lostpointercapture',()=>{
        if(held?.block!==block)return;
        if(reduced.matches)block.vx=block.vy=0;
        el.classList.remove('gripped');held=null;
      });
      el.addEventListener('click',select);
      el.addEventListener('keydown',e=>{
        const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        if(!arrows[e.key])return;
        e.preventDefault();
        const [dx,dy]=arrows[e.key];
        block.x+=dx*9;block.y+=dy*9;select();wake();
      });
      return block;
    });
    tray.replaceChildren(...blocks.map(block=>block.el));
    tray.classList.remove('opening');void tray.offsetWidth;tray.classList.add('opening');
    measure();
  }

  for(const {id,label} of SKILL_ROWS){
    const button=document.createElement('button');
    button.type='button';button.dataset.id=id;button.textContent=label;
    button.setAttribute('aria-controls',tray.id);
    button.addEventListener('click',()=>show(id));
    cabinet.append(button);buttons.push(button);
  }
  new ResizeObserver(measure).observe(tray);
  dialog.querySelector('[data-close-drawers]').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);frame=0;held=null;current=null;});
  return id=>{
    if(!dialog.open)dialog.showModal();
    show(id||SKILL_ROWS[0].id);
  };
}
