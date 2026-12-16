import { addCat } from './cat.js?v=6';
import * as T from './studio/engine.js';
import { vantages } from './layout.js';
import { bindInteraction } from './interact.js?v=5';


export async function createView(canvas, openHot, sound) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  const params = new URLSearchParams(location.search);
  const quality = params.get('quality');
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'fast' ? 1 : 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(37, 1, .03, 80);
  const controls = new T.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = true;
  controls.enableZoom=false;
  controls.touches.TWO=null;
  controls.minDistance=1.15;
  controls.minAzimuthAngle=.045;
  controls.maxAzimuthAngle=Math.PI/2-.045;
  controls.maxPolarAngle = 1.35;
  controls.minPolarAngle = .16;
  const ambient = new T.HemisphereLight(0xfff4dd,0xb3b8a7,2.1);
  const sun = new T.DirectionalLight(0xffe4c4,2.5);
  sun.position.set(3.9,6,4.7);
  sun.target.position.set(2,0,1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality === 'fast' ? 1024 : 2048);
  Object.assign(sun.shadow.camera,{left:-3.8,right:3.8,top:3.8,bottom:-3.8,near:.1,far:14});
  sun.shadow.normalBias=.006;
  scene.add(ambient,sun,sun.target);
  let model;
  try { model=(await new T.GLTFLoader().loadAsync('./studio/atelier.glb')).scene; }
  catch(error) { controls.dispose(); renderer.dispose(); throw error; }
  model.traverse(object=>{
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  scene.add(model);
  const walls=[];
  model.traverse(o=>{if(o.userData.wall)walls.push(o);});
  let needsRender=true;
  controls.addEventListener('change',()=>{needsRender=true;});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let resident=null,catFrame=0;
  addCat(scene,reduced,sound).then(cat=>{resident=cat;needsRender=true;}).catch(e=>console.warn('Cat model unavailable',e));
  const hover=bindInteraction({canvas,camera,root:model,raycaster:new T.Raycaster(),reduced,
    petDistance:ray=>resident?.hitDistance(ray)??Infinity,
    openHot:id=>id==='pet'?resident?.pet():openHot(id)});
  canvas.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='p'&&!e.repeat)resident?.pet();
  });
  const views=vantages();
  views.desk={pos:[2,1.65,1.77],tgt:[.35,1.18,1.39]};
  views.masks={pos:[1.5,1.65,3.13],tgt:[.06,1.64,2.67]};
  views.books={pos:[1.18,1.23,.97],tgt:[.55,.94,.80]};
  views.certs={pos:[1.50,2.01,1.21],tgt:[.04,1.88,1.40]};
  views.shelf={pos:[1.85,1.99,2.02],tgt:[1.39,1.8,.13]};
  let active=false, frameId=0, flight=null, last=0, current='room';
  let baseX=0,baseY=0;
  const ray=new T.Raycaster();
  const surfaces=[];
  model.traverse(o=>{if(o.isMesh)surfaces.push(o);});
  const clamp=(value,lo,hi)=>Math.max(lo,Math.min(value,hi));
  function zoomAt(clientX,clientY,factor){
    if(!active || flight || !camera.view)return;
    const r=canvas.getBoundingClientRect();
    const x=clientX-r.left, y=clientY-r.top;
    const old=camera.zoom, zoom=clamp(old*factor,1,3.2);
    if(zoom===old)return;
    if(zoom>old){
      ray.setFromCamera({x:2*x/r.width-1,y:1-2*y/r.height},camera);
      if(!ray.intersectObjects(surfaces.filter(o=>o.visible),false).length)return;
    }
    // Scale the frustum around the cursor. The pointed-at surface stays at the same pixel.
    function offset(cursor,size,previous,base){
      const value=previous+(zoom/old-1)*(cursor-size/2+previous);
      return clamp(value,base*zoom-(zoom-1)*size/2,base*zoom+(zoom-1)*size/2);
    }
    const ox=offset(x,r.width,camera.view.offsetX,baseX);
    const oy=offset(y,r.height,camera.view.offsetY,baseY);
    camera.zoom=zoom;
    camera.setViewOffset(r.width,r.height,ox,oy,r.width,r.height);
    needsRender=true;
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    zoomAt(e.clientX,e.clientY,Math.exp(-clamp(pixels,-180,180)*.0025));
  },{passive:false});
  let pinch=0;
  function span(a,b){return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);}
  canvas.addEventListener('touchstart',e=>{
    pinch=e.touches.length===2?span(...e.touches):0;
  },{passive:true});
  canvas.addEventListener('touchmove',e=>{
    if(e.touches.length!==2 || !pinch)return;
    e.preventDefault();
    const [a,b]=e.touches, next=span(a,b);
    zoomAt((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,next/pinch);
    pinch=next;
  },{passive:false});
  canvas.addEventListener('touchend',()=>{pinch=0;});
  canvas.addEventListener('touchcancel',()=>{pinch=0;});
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    needsRender=true;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    const target=new T.Vector3(2.14,1.00,1.67);
    const vertical=camera.fov*Math.PI/360;
    const desktop=matchMedia('(min-width: 701px)').matches;
    // Fit the visible shell to the hero, leaving room for the bio and orbit controls.
    const direction=new T.Vector3(.69,.59,.88).normalize();
    const right=new T.Vector3(direction.z,0,-direction.x).normalize();
    const up=new T.Vector3().crossVectors(direction,right);
    const corners=[];
    for(const x of [-.12,4.5])for(const z of [-.12,3.60]){
      corners.push(new T.Vector3(x,-.19,z).sub(target));
      if(x<0||z<0)corners.push(new T.Vector3(x,2.65,z).sub(target));
    }
    const focal=h/(2*Math.tan(vertical));
    const availableWidth=w*(desktop?.69:.97),availableHeight=h-(desktop?58:22);
    function bounds(distance){
      const points=corners.map(v=>{
        const scale=focal/(distance-v.dot(direction));
        return [v.dot(right)*scale,-v.dot(up)*scale];
      });
      const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
      return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
    }
    let near=3.9,far=40;
    for(let i=0;i<16;i++){
      const d=(near+far)/2,[left,right,top,bottom]=bounds(d);
      if(right-left>availableWidth || bottom-top>availableHeight)near=d;
      else far=d;
    }
    const [left,rightEdge,top,bottom]=bounds(far);
    baseX=(left+rightEdge)/2-(desktop?w*.145:0);
    baseY=(top+bottom)/2;
    camera.zoom=1;
    camera.setViewOffset(w,h,baseX,baseY,w,h);
    controls.maxDistance=far*1.35;
    views.room={pos:target.clone().addScaledVector(direction,far).toArray(),tgt:target.toArray()};
    if(active && current==='room') go('room',0);
  }
  function go(name,secs=1){
    if(!views[name])return;
    current=name;
    camera.zoom=1;
    camera.setViewOffset(canvas.clientWidth,canvas.clientHeight,baseX,baseY,canvas.clientWidth,canvas.clientHeight);
    needsRender=true;
    const v=views[name], end=new T.Vector3(...v.pos), aim=new T.Vector3(...v.tgt);
    if(reduced||!secs){flight=null;camera.position.copy(end);controls.target.copy(aim);controls.update();return;}
    flight={start:performance.now(),duration:secs*1000,from:camera.position.clone(),target:controls.target.clone(),end,aim};
  }
  function draw(now){
    if(!active)return;
    if(flight){
      const u=Math.min((now-flight.start)/flight.duration,1),t=u*u*(3-2*u);
      camera.position.lerpVectors(flight.from,flight.end,t);controls.target.lerpVectors(flight.target,flight.aim,t);
      if(u===1)flight=null;
    }
    controls.target.clamp(new T.Vector3(0,.1,0),new T.Vector3(4.4,2.65,3.5));controls.update();hover.update(Math.min((now-last)/1000,.05));last=now;
    if(resident && now-catFrame>=1000/24){
      const dt=Math.min((now-catFrame)/1000,.08);catFrame=now;
      if(resident.update(dt,camera,canvas))needsRender=true;
    }
    if(needsRender||flight){for(const o of walls)o.visible=o.userData.wall==='left'?camera.position.x>-.02:camera.position.z>-.02;
      renderer.render(scene,camera);needsRender=false;}
    frameId=requestAnimationFrame(draw);
  }
  controls.addEventListener('start',()=>{flight=null;current='manual';});
  new ResizeObserver(()=>{if(active)resize();}).observe(canvas);
  addEventListener('keydown',e=>{if(active && !document.querySelector('dialog[open]') && !e.target.matches('input,textarea') && /^[1-7]$/.test(e.key))go(Object.keys(views)[Number(e.key)-1]);});
  return {go,show(name='room'){active=true;resize();go(name in views?name:'room',0);cancelAnimationFrame(frameId);draw(performance.now());},hide(){active=false;flight=null;cancelAnimationFrame(frameId);document.querySelector('#tip').hidden=true;}};
}
