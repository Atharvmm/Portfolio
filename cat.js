import { GLTFLoader, Vector3 } from './studio/engine.js';

const TAU=2*Math.PI, clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const random=(lo,hi)=>lo+Math.random()*(hi-lo);
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const wrapped=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Distances are in room metres. The takeoff mark clears the chair and the quilt edge.
const floorY=.062, bedY=.645;
const route=[[1.68,2.54],[2.08,2.33],[2.19,1.81],[2.16,1.45],[2.55,1.34],
  [2.46,1.77],[2.48,2.23],[2.25,2.72],[1.88,2.98],[1.47,2.85]];
const landing=[3.46,1.28], pillow=[3.67,1.15];
function sampleRoute(segment,t){
  const at=k=>route[(segment+k+route.length)%route.length];
  return [0,1].map(i=>{
    const a=at(-1)[i],b=at(0)[i],c=at(1)[i],d=at(2)[i];
    return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
  });
}

export async function addCat(scene,reduced,sound){
  const cat=(await new GLTFLoader().loadAsync('./studio/tabby.glb?v=bed')).scene;
  const curled=[];
  cat.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    const index=o.morphTargetDictionary?.BedCurl;
    if(index!==undefined)curled.push([o,index]);
  });
  scene.add(cat);
  const joint=name=>cat.getObjectByName(name);
  const head=joint('CatHead'),tail=joint('CatTail');
  const eyes=['EyeL','EyeR'].map(joint),legs=['ForeL','ForeR','HindL','HindR'].map(joint);
  cat.position.set(route[0][0],floorY,route[0][1]);
  let yaw=.34,speed=0,stride=0,clock=0,dt=0,curl=0,petTime=0,look=0;
  let state=reduced?'nap':'pause',age=0,duration=random(1.8,3.5),segment=0,u=0,skipTrips=0;
  let down=false,level=floorY,blink=1,blinkIn=random(3,6),meowIn=random(65,115);
  if(reduced){cat.position.set(pillow[0],bedY,pillow[1]);curl=1;level=bedY;}
  const heart=document.createElement('span');
  heart.className='cat-affection';heart.textContent='♥';heart.hidden=true;
  heart.setAttribute('aria-hidden','true');document.body.append(heart);
  function enter(next,seconds=0){state=next;age=0;duration=seconds;}
  function face(x,z,rate=4){
    const delta=wrapped(-Math.atan2(z,x)-yaw);
    yaw+=clamp(delta,-rate*dt,rate*dt);
  }
  function move(x,z){
    const dx=x-cat.position.x,dz=z-cat.position.z;
    stride+=Math.hypot(dx,dz)/.235;
    cat.position.x=x;cat.position.z=z;
    if(Math.hypot(dx,dz)>.00001)face(dx,dz);
  }
  function approach(point,pace){
    const dx=point[0]-cat.position.x,dz=point[1]-cat.position.z,d=Math.hypot(dx,dz);
    face(dx,dz,4);
    const alignment=Math.max(0,Math.cos(wrapped(-Math.atan2(dz,dx)-yaw)));
    speed=mix(speed,Math.min(pace,d*2)*alignment,1-Math.exp(-6*dt));
    const k=d?Math.min(1,speed*dt/d):0;
    move(cat.position.x+dx*k,cat.position.z+dz*k);
    return d<.014;
  }
  function walk(){
    const slowing=segment===3&&skipTrips===0;
    const pace=(.196+.028*Math.sin(clock*.76))*(slowing?1-.62*smooth((u-.67)/.33):1);
    speed=mix(speed,pace,1-Math.exp(-4*dt));
    const p=sampleRoute(segment,u),q=sampleRoute(segment,u+.001);
    u=Math.min(1,u+dt*speed/Math.max(.035,Math.hypot(q[0]-p[0],q[1]-p[1])*1000));
    move(...sampleRoute(segment,u));
    if(u>=1){
      segment=(segment+1)%route.length;u=0;
      if(segment===4){
        if(!skipTrips){down=false;enter('gather',.78);}
        else skipTrips--;
      }else if(segment===8||segment===1)enter('pause',random(1.4,4.2));
    }
  }
  function pet(){
    if(document.hidden||document.querySelector('dialog[open]'))return;
    petTime=1.85;blink=0;
  }
  const back=new Vector3(),front=new Vector3(),closest=new Vector3();
  function hitDistance(ray){
    // Pick the body as a capsule so the whiskers and individual hairs need no ray tests.
    cat.updateMatrixWorld(true);
    cat.localToWorld(back.set(-.17,.18-.08*curl,-.055*curl));
    cat.localToWorld(front.set(.22-.10*curl,.24-.12*curl,-.07*curl));
    const radius=.105+.025*curl;
    if(ray.distanceSqToSegment(back,front,closest)>radius*radius)return Infinity;
    return ray.origin.distanceTo(closest);
  }
  const projected=new Vector3();
  function update(delta,camera,canvas){
    if(document.hidden||document.querySelector('dialog[open]')){heart.hidden=true;return false;}
    dt=Math.min(delta,.08);clock+=dt;age+=dt;petTime=Math.max(0,petTime-dt);
    const affection=petTime>0?Math.sin(Math.PI*(1-petTime/1.85)):0;
    let gather=0,air=0,pitch=0;
    if(state==='walk' && petTime===0)walk();
    else if(state==='pause'){
      if(age>=duration && petTime===0)enter('walk');
    }else if(state==='gather'){
      const goal=down?route[4]:landing;
      face(goal[0]-cat.position.x,goal[1]-cat.position.z,5);
      const phase=age/duration;
      gather=smooth(phase/.75)*(1-smooth((phase-.75)/.25));
      if(age>=duration)enter('jump',down?.69:.80);
    }else if(state==='jump'){
      const t=clamp(age/duration,0,1);
      const a=down?landing:route[4],b=down?route[4]:landing;
      const k=smooth(t);
      cat.position.x=mix(a[0],b[0],k);cat.position.z=mix(a[1],b[1],k);
      level=mix(down?bedY:floorY,down?floorY:bedY,t)+4*(down?.35:.56)*t*(1-t);
      air=Math.sin(Math.PI*t);pitch=(down?-.30:.33)*air-.17*Math.sin(Math.PI*t*2);
      if(t===1){level=down?floorY:bedY;enter('land',.38);}
    }else if(state==='land'){
      gather=.83*Math.sin(Math.PI*clamp(age/duration,0,1));
      if(age>=duration){if(down){skipTrips=Math.random()<.55?1:0;enter('pause',1.2);}else enter('nest');}
    }else if(state==='nest'){
      if(approach(pillow,.14))enter('turn',1.65);
    }else if(state==='turn'){
      yaw+=dt*1.65;stride+=dt*.48;
      if(age>=duration)enter('nap',random(22,44));
    }else if(state==='nap'){
      if(!reduced&&age>=duration&&petTime===0)enter('rise',1.6);
    }else if(state==='rise'){
      if(age>=duration)enter('edge');
    }else if(state==='edge'){
      if(approach(landing,.16)){down=true;cat.position.x=landing[0];cat.position.z=landing[1];enter('gather',1.05);}
    }
    if(!['walk','nest','edge'].includes(state)||petTime>0)speed*=Math.exp(-dt*9);
    const gait=state==='turn'?.33:clamp(speed/.19,0,1);
    curl=mix(curl,Number(state==='nap'),1-Math.exp(-dt*2));
    if(reduced)curl=1;
    for(const [mesh,index] of curled)mesh.morphTargetInfluences[index]=smooth(curl);
    const upright=1-smooth(curl);
    cat.rotation.y=yaw;
    cat.rotation.z=pitch+.013*gait*Math.cos(TAU*stride*2);
    cat.rotation.x=.021*gait*Math.sin(TAU*stride)+affection*.065;
    cat.position.y=level-.047*gather+.0035*gait*Math.cos(TAU*stride*2)+.0016*Math.sin(clock*(curl>.5?2.1:2.7));
    legs.forEach((leg,i)=>{
      const p=(stride+[.21,.71,0,.5][i])%1,stance=.61;
      const sweep=p<stance?1-2*p/stance:-Math.cos(Math.PI*(p-stance)/(1-stance));
      const lift=p<stance?0:Math.sin(Math.PI*(p-stance)/(1-stance));
      leg.rotation.z=upright*(sweep*.30*gait+(i<2?-.70:.91)*gather+(i<2?.61:-.72)*air);
      leg.position.y=.219+upright*(.031*lift*gait+.048*gather+.019*air);
    });
    look=mix(look,Math.sin(clock*.87)*.15,1-Math.exp(-2*dt));
    head.rotation.y=upright*(look+affection*.32);
    head.rotation.z=upright*(.025*gait*Math.cos(TAU*stride*2)+affection*.20-gather*.13)-pitch*.4;
    tail.rotation.y=upright*(.16*Math.sin(clock*1.4)+.13*gait*Math.sin(TAU*stride)+affection*.24);
    tail.rotation.z=upright*(.05*Math.cos(clock*1.7)+air*.44-affection*.16);
    blinkIn-=dt;blink+=dt;if(blinkIn<0){blink=0;blinkIn=random(3.2,7.5);}
    const shut=Math.max(1-Math.min(1,Math.abs(blink-.105)/.105),affection*.92);
    // The curled shape already includes closed lids.
    eyes.forEach(eye=>eye.scale.y=1-.90*shut*upright);
    heart.hidden=petTime<=0;
    if(petTime>0){
      projected.copy(cat.position);projected.y+=mix(.45,.24,curl)+(1-petTime/1.85)*.09;
      projected.project(camera);const rect=canvas.getBoundingClientRect();
      heart.style.left=rect.left+(projected.x+1)*rect.width/2+'px';
      heart.style.top=rect.top+(1-projected.y)*rect.height/2+'px';
      heart.style.opacity=String(Math.min(1,petTime*2.5));
    }
    if(sound.enabled()&&state!=='nap'){
      meowIn-=dt;if(meowIn<=0){sound.meow();meowIn=random(85,155);}
    }
    return true;
  }
  return {update,pet,hitDistance};
}
