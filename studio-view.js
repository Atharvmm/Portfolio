import {readingSurface} from './surfaces.js';
import { createRoomDrawers } from './room-drawers.js?v=6';
import { addCat } from './cat.js?v=6';
import * as T from './studio/engine.js';
import { vantages } from './layout.js';
import { bindInteraction } from './interact.js?v=10';


export async function createView(canvas, openHot, sound, announceDrawer) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  const params = new URLSearchParams(location.search);
  const quality = params.get('quality');
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'fast' ? 1 : matchMedia('(max-width: 700px)').matches ? 1.25 : 1.75));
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
  try { model=(await new T.GLTFLoader().loadAsync('./studio/atelier.glb?v=wide')).scene; }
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
  const drawers=createRoomDrawers({model,camera,canvas,controls,reduced,announce:announceDrawer,
    invalidate:()=>{needsRender=true;},
    hideTip:()=>{document.getElementById('tip').hidden=true;},
    focus:(pos,tgt,extraWidth=0)=>{
      const aim=new T.Vector3(...tgt),direction=new T.Vector3(...pos).sub(aim).normalize();
      const distance=Math.max(1.18,(.55+extraWidth/2)/(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
      views.drawer={pos:aim.clone().addScaledVector(direction,distance).toArray(),tgt};
      go('drawer',.85);
    }
  });
  const hover=bindInteraction({canvas,camera,root:model,raycaster:new T.Raycaster(),reduced,
    petDistance:ray=>resident?.hitDistance(ray)??Infinity,
    drawerTarget:drawers.pickOpen,
    openHot:id=>{
      if(id==='pet')resident?.pet();
      else if(drawers.isActive(id))go('cabinet',.6);
      else openHot(id);
    }
  });
  canvas.addEventListener('keydown',e=>{
    if(current==='handset'&&e.key==='Escape'){go('room');return;}
    if(surface&&e.key==='Escape'){go('room');return;}
    if(drawers.isOpen && e.key==='Escape'){e.preventDefault();go('cabinet',.6);return;}
    if(drawers.keyboard(e.key)){e.preventDefault();return;}
    if(e.key.toLowerCase()==='p'&&!e.repeat)resident?.pet();
  });
  const views=vantages();
  views.handset={pos:[4.03,1.58,2.37],tgt:[3.72,.69,1.49]};
  views.desk={pos:[2,1.65,1.77],tgt:[.35,1.18,1.39]};
  views.masks={pos:[1.5,1.65,3.13],tgt:[.06,1.64,2.67]};
  views.books={pos:[1.18,1.23,.97],tgt:[.55,.94,.80]};
  views.certs={pos:[1.50,2.01,1.21],tgt:[.04,1.88,1.40]};
  views.shelf={pos:[1.85,1.99,2.02],tgt:[1.39,1.8,.13]};
  views.cabinet={pos:[1.74,2.28,3.02],tgt:[1.44,1.73,.43]};
  let active=false, frameId=0, flight=null, last=0, current='room';
  let baseX=0,baseY=0;
  const detail=document.querySelector('#detail');
  const bookParts=[];
  model.traverse(mesh=>{
    if(mesh.userData.hot?.startsWith('cert-'))bookParts.push({mesh,x:mesh.position.x});
  });
  let surface=null,arrival=null;
  function surfaceView(){
    const {width,height,center,axis}=surface;
    const tan=Math.tan(camera.fov*Math.PI/360);
    const distance=Math.max(height/(1.68*tan),width/(1.82*tan*camera.aspect));
    const pos=new T.Vector3(...center);
    pos[axis]+=distance;
    if(axis==='y')pos.z+=.0001;
    views.read={pos:pos.toArray(),tgt:center};
  }
  const apps=document.querySelector('#handset-apps'),leave=document.querySelector('#leave-handset');
  const screenCorners=[[3.665,.690,1.376],[3.775,.690,1.376],[3.665,.690,1.604]].map(p=>new T.Vector3(...p));
  function alignHandset(){
    // Homogeneous screen coordinates keep the app grid flush with the glass at any angle.
    const points=screenCorners.map(point=>{
      const depth=-point.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const ndc=point.clone().project(camera);
      return [(1+ndc.x)*canvas.clientWidth*.5*depth,(1-ndc.y)*canvas.clientHeight*.5*depth,depth];
    });
    const [a,b,c]=points;
    const column=(point,size)=>point.map((v,i)=>(v-a[i])/size/a[2]);
    const [xx,xy,xw]=column(b,220),[yx,yy,yw]=column(c,456);
    apps.style.transform='matrix3d('+[xx,xy,0,xw,yx,yy,0,yw,0,0,1,0,a[0]/a[2],a[1]/a[2],0,1].join(',')+')';
  }
  apps.addEventListener('keydown',e=>{if(e.key==='Escape')go('room');});
  function visit(id,show){
    if(id==='phone'){
      go('handset',1.15,()=>{
        alignHandset();apps.hidden=false;leave.hidden=false;
        apps.querySelector('button')?.focus({preventScroll:true});
      });
      return;
    }
    const face=readingSurface(id);
    if(!face){show();return;}
    controls.enabled=false;
    surface=face;
    arrival=show;
    document.body.classList.add('reading-object');
    detail.classList.add('approaching');
    surfaceView();
    go('read',.92);
  }
  function mountSurface(){
    const rect=canvas.getBoundingClientRect();
    const {center,width,height,axis}=surface;
    const a=new T.Vector3(...center),b=a.clone();
    const horizontal=axis==='x'?'z':'x',vertical=axis==='y'?'z':'y';
    a[horizontal]-=width/2;b[horizontal]+=width/2;
    a[vertical]-=height/2;b[vertical]+=height/2;
    a.project(camera);b.project(camera);
    detail.style.left=rect.left+(1+Math.min(a.x,b.x))*rect.width/2+'px';
    detail.style.top=rect.top+(1-Math.max(a.y,b.y))*rect.height/2+'px';
    detail.style.width=Math.abs(b.x-a.x)*rect.width/2+'px';
    detail.style.height=Math.abs(b.y-a.y)*rect.height/2+'px';
  }
  const cabinetView=name=>name==='drawer'||name==='cabinet';
  const ray=new T.Raycaster();
  const surfaces=[];
  model.traverse(o=>{if(o.isMesh)surfaces.push(o);});
  const clamp=(value,lo,hi)=>Math.max(lo,Math.min(value,hi));
  function zoomAt(clientX,clientY,factor,requireSurface=true){
    if(!active || surface || !camera.view || !(factor>0) || !Number.isFinite(factor))return;
    const cabinet=current==='cabinet';
    if(flight){
      if(!cabinet)return;
      flight=null;
    }
    const r=canvas.getBoundingClientRect();
    const x=clientX-r.left, y=clientY-r.top;
    const old=camera.zoom;
    let requested=old*factor;
    if(cabinet){
      // A closed drawer leaves the camera at the cabinet, already at lens zoom 1.
      // Spend outward gestures on camera distance once the lens reaches that limit.
      const outward=camera.position.clone().sub(controls.target);
      const distance=outward.length();
      const cabinetDistance=new T.Vector3(...views.cabinet.pos).distanceTo(new T.Vector3(...views.cabinet.tgt));
      if(distance>0 && (requested<1 || (factor>1 && distance>cabinetDistance))){
        const next=requested<1
          ? Math.min(controls.maxDistance,distance/requested)
          : Math.max(cabinetDistance,distance/requested);
        camera.position.copy(controls.target).addScaledVector(outward,next/distance);
        camera.updateMatrixWorld();
        requested=requested<1?1:requested*next/distance;
        needsRender=true;
      }
    }
    const zoom=clamp(requested,1,current==='drawer'?1.32:3.2);
    if(zoom===old)return;
    if(zoom>old && requireSurface && !cabinet){
      ray.setFromCamera({x:2*x/r.width-1,y:1-2*y/r.height},camera);
      if(!ray.intersectObjects(surfaces.filter(o=>o.visible),false).length)return;
    }
    // Scale the frustum around the cursor. The pointed-at surface stays at the same pixel.
    function offset(cursor,size,previous,base){
      const value=previous+(zoom/old-1)*(cursor-size/2+previous);
      return clamp(value,base*zoom-(zoom-1)*size/2,base*zoom+(zoom-1)*size/2);
    }
    const ox=offset(x,r.width,camera.view.offsetX,(cabinetView(current)||current==='handset')?0:baseX);
    const oy=offset(y,r.height,camera.view.offsetY,(cabinetView(current)||current==='handset')?0:baseY);
    camera.zoom=zoom;
    camera.setViewOffset(r.width,r.height,ox,oy,r.width,r.height);
    needsRender=true;
  }
  for(const target of [canvas,document.querySelector('#handset-apps')])target.addEventListener('wheel',e=>{
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    zoomAt(e.clientX,e.clientY,Math.exp(-clamp(pixels,-180,180)*.0025));
  },{passive:false});
  let pinch=0;
  function span(a,b){return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);}
  for(const target of [canvas,apps])target.addEventListener('touchstart',e=>{
    pinch=e.touches.length===2?span(...e.touches):0;
  },{passive:true});
  for(const target of [canvas,apps])target.addEventListener('touchmove',e=>{
    if(e.touches.length!==2 || !pinch)return;
    e.preventDefault();
    const [a,b]=e.touches, next=span(a,b);
    zoomAt((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,next/pinch);
    pinch=next;
  },{passive:false});
  for(const target of [canvas,apps])target.addEventListener('touchend',()=>{pinch=0;});
  for(const target of [canvas,apps])target.addEventListener('touchcancel',()=>{pinch=0;});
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
    controls.maxDistance=far*1.35;
    views.room={pos:target.clone().addScaledVector(direction,far).toArray(),tgt:target.toArray()};
    if(surface){
      surfaceView();
      if(!flight)go('read',0);
      else flight.end.fromArray(views.read.pos);
    }else if(active && (current==='room'||cabinetView(current))){
      if(flight)flight.end.fromArray(views[current].pos);
      else go(current,0);
    }
  }
  function go(name,secs=1,onArrival=null){
    if(!views[name])return;
    if(name!=='read'&&surface){
      controls.enabled=true;surface=null;arrival=null;
      detail.classList.remove('approaching');
      detail.removeAttribute('style');
      document.body.classList.remove('reading-object');
    }
    if(name!=='drawer'&&drawers.isOpen)drawers.close();
    document.body.classList.toggle('viewing-cabinet',name==='cabinet'&&current!=='drawer');
    current=name;
    document.body.classList.toggle('using-handset',name==='handset');
    apps.hidden=true;leave.hidden=true;
    const v=views[name],end=new T.Vector3(...v.pos),aim=new T.Vector3(...v.tgt);
    const view=camera.view;
    flight={onArrival,start:performance.now(),duration:reduced?0:secs*1000,from:camera.position.clone(),target:controls.target.clone(),end,aim,
      zoom:camera.zoom,ox:view?.offsetX||0,oy:view?.offsetY||0};
    needsRender=true;
  }
  function draw(now){
    if(!active)return;
    const travelling=!!flight;
    let landed=false,afterRender=null;
    if(flight){
      const u=flight.duration?clamp((now-flight.start)/flight.duration,0,1):1,t=u*u*(3-2*u);
      const centered=cabinetView(current)||current==='read'||current==='handset';
      camera.zoom=flight.zoom+(1-flight.zoom)*t;
      const ox=flight.ox*(1-t)+(centered?0:baseX)*t,oy=flight.oy*(1-t)+(centered?0:baseY)*t;
      camera.setViewOffset(canvas.clientWidth,canvas.clientHeight,ox,oy,canvas.clientWidth,canvas.clientHeight);
      camera.position.lerpVectors(flight.from,flight.end,t);
      controls.target.lerpVectors(flight.target,flight.aim,t);
      camera.lookAt(controls.target);camera.updateMatrixWorld();
      if(u===1){afterRender=flight.onArrival;flight=null;landed=true;}
      needsRender=true;
    }
    for(const {mesh,x} of bookParts){
      const end=x+(surface?.book===mesh.userData.hot? .24 : 0);
      if(mesh.position.x!==end){mesh.position.x=landed||Math.abs(end-mesh.position.x)<.0003?end:mesh.position.x+(end-mesh.position.x)*.16;needsRender=true;}
    }
    if(drawers.update(Math.min((now-last)/1000,.035),current!=='drawer'||!flight))needsRender=true;
    controls.target.clamp(new T.Vector3(0,.1,0),new T.Vector3(4.4,2.65,3.5));if(!travelling&&!surface&&current!=='handset')controls.update();hover.update(Math.min((now-last)/1000,.05));last=now;
    if(resident && now-catFrame>=1000/24){
      const dt=Math.min((now-catFrame)/1000,.08);catFrame=now;
      if(resident.update(dt,camera,canvas))needsRender=true;
    }
    const needsHandsetLayout=needsRender||!!flight;
    if(needsRender||flight){for(const o of walls)o.visible=o.userData.wall==='left'?camera.position.x>-.02:camera.position.z>-.02;
      renderer.render(scene,camera);needsRender=false;}
    if(afterRender)afterRender();
    else if(!apps.hidden&&needsHandsetLayout)alignHandset();
    if(surface&&!flight){
      mountSurface();
      if(arrival){
        const show=arrival;arrival=null;
        detail.classList.remove('approaching');
        show();
      }
    }
    frameId=requestAnimationFrame(draw);
  }
  controls.addEventListener('start',()=>{if(surface||current==='handset')return;flight=null;if(!cabinetView(current))current='manual';});
  new ResizeObserver(()=>{if(active)resize();}).observe(canvas);
  addEventListener('keydown',e=>{if(active && !document.querySelector('dialog[open]') && !e.target.matches('input,textarea') && /^[1-7]$/.test(e.key))go(Object.keys(views)[Number(e.key)-1]);});
  return {go,visit,openDrawer:drawers.open,zoom(factor){
    const r=canvas.getBoundingClientRect();
    zoomAt(r.left+r.width/2,r.top+r.height/2,factor,false);
  },show(name='room'){active=true;resize();go(name in views?name:'room',0);cancelAnimationFrame(frameId);draw(performance.now());},hide(){active=false;flight=null;cancelAnimationFrame(frameId);document.querySelector('#tip').hidden=true;}};
}
