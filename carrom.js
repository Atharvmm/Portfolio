const SIZE=1000, RAIL=25, STEP=1/180;
const pockets=[[63,63],[937,63],[63,937],[937,937]];
const surface=new Image();
surface.src='./studio/carrom.jpg';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function createCarrom(dialog){
  const canvas=dialog.querySelector('canvas'),g=canvas.getContext('2d');
  const slider=dialog.querySelector('input');
  const score=dialog.querySelector('[data-score]'),message=dialog.querySelector('[data-message]');
  const bestLabel=dialog.querySelector('[data-best]');
  let coins=[],striker,aim=null,moving=false,shots=0,potted=0,foul=false;
  let angle=0,power=.55,frame=0,last=0,lag=0,hasShot=false;
  let best=Number(localStorage.getItem('studio-carrom-best'))||0;
  function puck(x,y,r,tone){
    return {x,y,r,tone,vx:0,vy:0,out:false,mass:r*r};
  }
  function stats(){
    score.textContent=potted+' / 7  ·  '+shots+(shots===1?' shot':' shots');
    bestLabel.textContent=best?'Best · '+best+' shots':'';
  }
  function placeStriker(){
    const preferred=Number(slider.value);
    for(let n=0;n<90;n++){
      const x=clamp(preferred+(n%2?1:-1)*Math.ceil(n/2)*9,245,755);
      if(coins.every(c=>c.out || Math.hypot(c.x-x,c.y-811)>c.r+25)){
        striker=puck(x,811,23,'striker');slider.value=String(x);return;
      }
    }
    // A crowded baseline can still offer a clear spot one radius closer to centre.
    striker=puck(500,760,23,'striker');
  }
  function reset(){
    coins=[puck(500,500,17,'rose')];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+.16;
      coins.push(puck(500+Math.cos(a)*35,500+Math.sin(a)*35,17,i%2?'ivory':'ebony'));
    }
    shots=potted=0;moving=foul=hasShot=false;aim=null;slider.disabled=false;slider.value=500;
    angle=0;power=.55;placeStriker();stats();
    message.textContent='Slide to position. Pull back on the striker and release.';
    paint();
  }
  function fire(){
    if(moving||potted===7||power<.035)return;
    striker.vx=Math.sin(angle)*power*2100;
    striker.vy=-Math.cos(angle)*power*2100;
    shots++;moving=hasShot=true;foul=false;slider.disabled=true;stats();
    message.textContent='';start();
  }
  function collide(a,b){
    let dx=b.x-a.x,dy=b.y-a.y;
    const d=Math.hypot(dx,dy),overlap=a.r+b.r-d;
    if(overlap<=0)return;
    const nx=d?dx/d:1,ny=d?dy/d:0;
    const sum=a.mass+b.mass;
    a.x-=nx*overlap*b.mass/sum;a.y-=ny*overlap*b.mass/sum;
    b.x+=nx*overlap*a.mass/sum;b.y+=ny*overlap*a.mass/sum;
    const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(closing<=0)return;
    const impulse=1.88*closing/sum;
    a.vx-=nx*impulse*b.mass;a.vy-=ny*impulse*b.mass;
    b.vx+=nx*impulse*a.mass;b.vy+=ny*impulse*a.mass;
  }
  function step(){
    const pieces=[striker,...coins].filter(p=>!p.out);
    for(const p of pieces){
      p.x+=p.vx*STEP;p.y+=p.vy*STEP;
      if(pockets.some(([x,y])=>Math.hypot(p.x-x,p.y-y)<34)){
        p.out=true;p.vx=p.vy=0;
        if(p===striker){foul=true;shots++;}else potted++;
        stats();continue;
      }
      const lo=RAIL+p.r,hi=SIZE-lo;
      if(p.x<lo||p.x>hi){p.vx=(p.x<lo?1:-1)*Math.abs(p.vx)*.76;p.x=clamp(p.x,lo,hi);}
      if(p.y<lo||p.y>hi){p.vy=(p.y<lo?1:-1)*Math.abs(p.vy)*.76;p.y=clamp(p.y,lo,hi);}
      const speed=Math.hypot(p.vx,p.vy);
      if(speed){const k=Math.max(0,speed-STEP*(345+speed*.14))/speed;p.vx*=k;p.vy*=k;}
    }
    for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
      if(!pieces[i].out&&!pieces[j].out)collide(pieces[i],pieces[j]);
    }
    if(pieces.every(p=>p.vx===0&&p.vy===0)){
      moving=false;
      if(potted===7){
        message.textContent='Board cleared in '+shots+' shots.';
        if(!best||shots<best){best=shots;localStorage.setItem('studio-carrom-best',String(best));}stats();
      }else{
        slider.disabled=false;placeStriker();
        message.textContent=foul?'Striker pocketed · one penalty shot.':'Your shot.';
      }
    }
  }
  function disc(p){
    if(p.out)return;
    const colours={rose:['#c67561','#9a4337'],ivory:['#fcf0d2','#c9a66f'],ebony:['#5c5248','#312c29'],striker:['#f8ead2','#d6b37d']};
    const [light,dark]=colours[p.tone],fill=g.createRadialGradient(p.x-6,p.y-8,1,p.x,p.y,p.r);
    fill.addColorStop(0,light);fill.addColorStop(1,dark);
    g.save();g.shadowColor='#37231387';g.shadowBlur=4;g.shadowOffsetY=3;
    g.fillStyle=fill;g.beginPath();g.arc(p.x,p.y,p.r,0,Math.PI*2);g.fill();g.restore();
    for(const f of [.73,.51]){
      g.strokeStyle=p.tone==='ebony'?'#a7947766':'#74503a88';g.lineWidth=1.5;g.beginPath();g.arc(p.x,p.y,p.r*f,0,Math.PI*2);g.stroke();
    }
    if(p===striker){g.fillStyle='#8b4336';g.beginPath();g.arc(p.x,p.y,4.5,0,Math.PI*2);g.fill();}
  }
  function paint(){
    if(!dialog.open)return;
    const side=Math.max(1,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)));
    if(canvas.width!==side||canvas.height!==side)canvas.width=canvas.height=side;
    g.setTransform(side/SIZE,0,0,side/SIZE,0,0);
    g.fillStyle='#e3c997';g.fillRect(0,0,SIZE,SIZE);
    if(surface.complete&&surface.naturalWidth)g.drawImage(surface,0,0,SIZE,SIZE);
    coins.forEach(disc);
    if(!moving&&potted<7){
      const length=aim?85+power*150:hasShot?80:105;
      g.save();g.translate(striker.x,striker.y);g.rotate(angle);g.strokeStyle='#33564dd9';g.lineWidth=4;
      g.setLineDash([6,9]);g.beginPath();g.moveTo(0,-30);g.lineTo(0,-length);g.stroke();g.restore();
    }
    disc(striker);
  }
  function loop(now){
    frame=0;if(!dialog.open)return;
    lag+=Math.min((now-last)/1000,.065);last=now;
    while(moving&&lag>=STEP){step();lag-=STEP;}
    paint();
    if(moving)frame=requestAnimationFrame(loop);
  }
  function start(){if(!frame){last=performance.now();lag=0;frame=requestAnimationFrame(loop);}}
  function point(e){
    const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*SIZE/b.width,(e.clientY-b.top)*SIZE/b.height];
  }
  function pull(e){
    const [x,y]=point(e),dx=aim[0]-x,dy=aim[1]-y;
    power=clamp(Math.hypot(dx,dy)/175,0,1);if(power>.01)angle=Math.atan2(dx,-dy);paint();
  }
  canvas.onpointerdown=e=>{
    if(moving||potted===7||aim)return;
    const [x,y]=point(e);if(Math.hypot(x-striker.x,y-striker.y)>72)return;
    aim=[x,y,e.pointerId];power=0;canvas.setPointerCapture(e.pointerId);canvas.focus();paint();
  };
  canvas.onpointermove=e=>{if(aim?.[2]===e.pointerId)pull(e);};
  canvas.onpointerup=e=>{if(aim?.[2]!==e.pointerId)return;pull(e);aim=null;fire();paint();};
  canvas.onpointercancel=()=>{aim=null;paint();};
  canvas.onkeydown=e=>{
    if(moving||potted===7)return;
    if(e.key==='ArrowLeft')angle-=.045;else if(e.key==='ArrowRight')angle+=.045;
    else if(e.key==='ArrowUp')power=clamp(power+.08,.08,1);
    else if(e.key==='ArrowDown')power=clamp(power-.08,.08,1);
    else if(e.code==='Space'||e.key==='Enter')fire();else return;
    e.preventDefault();paint();
    if(!moving)message.textContent='Power '+Math.round(power*100)+'% · Space to shoot';
  };
  slider.oninput=()=>{if(!moving&&potted<7){placeStriker();paint();}};
  dialog.querySelector('[data-restart]').onclick=reset;
  dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  });
  dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);frame=0;aim=null;});
  new ResizeObserver(paint).observe(canvas);
  surface.addEventListener('load',paint);
  return ()=>{dialog.showModal();if(!striker)reset();else if(moving)start();paint();canvas.focus();};
}
