import { Raycaster, Vector3 } from './studio/engine.js';

const travel=.433;
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const cubeClearance=.063;
const interior={left:-.368,right:.368,back:-.406,front:-.029};

export function createRoomDrawers({model,camera,canvas,controls,reduced,focus,announce,invalidate,hideTip}) {
  const drawers=new Map(),roomMeshes=[];
  model.traverse(node=>{
    if(node.isMesh)roomMeshes.push(node);
    if(!node.userData.drawer)return;
    const pieces=[];
    node.traverse(mesh=>{
      if(mesh.userData.skillCube)pieces.push({cube:mesh,vx:0,vz:0});
    });
    drawers.set(node.userData.drawer,{node,pieces,closed:node.position.z});
  });
  const ray=new Raycaster(), point=new Vector3();
  let active=null, grip=null, selected=null;

  function visibleMesh(raycaster){
    return raycaster.intersectObjects(roomMeshes,false).find(hit=>hit.object.visible)?.object;
  }
  function pickOpen(raycaster){
    if(!active)return undefined;
    const mesh=visibleMesh(raycaster);
    if(!mesh)return null;
    const title=mesh.userData.skillCube||mesh.parent?.userData.skillCube;
    if(title&&active.pieces.some(({cube})=>cube===mesh||cube===mesh.parent))return {title};
    const id=mesh.userData.hot;
    return drawers.has(id)?{id,title:null}:null;
  }

  function setupRay(event){
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({
      x:(event.clientX-rect.left)/rect.width*2-1,
      y:1-(event.clientY-rect.top)/rect.height*2
    },camera);
  }
  function project(piece){
    const y=piece.cube.getWorldPosition(point).y;
    const {origin,direction}=ray.ray;
    if(Math.abs(direction.y)<.0001)return null;
    const t=(y-origin.y)/direction.y;
    if(t<0)return null;
    return active.node.worldToLocal(ray.ray.at(t,point));
  }
  function release(){
    if(!grip)return;
    const {id,piece}=grip;
    grip=null;
    if(reduced)piece.vx=piece.vz=0;
    controls.enabled=true;
    canvas.classList.remove('cube-gripped');
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  function close(){
    release();
    active=null;
    selected=null;
    hideTip();
    announce(null);
    invalidate();
  }
  function open(id){
    const drawer=drawers.get(id);
    if(!drawer)return false;
    if(active===drawer)return true;
    release();
    active=drawer;
    selected=null;
    hideTip();
    const {x,y}=drawer.node.position;
    focus([x+.13,y+1.00,1.60],[x,y,.68],drawer.node.userData.extraWidth||0);
    announce(id);
    invalidate();
    return true;
  }

  canvas.addEventListener('pointerdown',event=>{
    if(grip){event.stopImmediatePropagation();return;}
    if(!active||event.button!==0||!event.isPrimary||Math.abs(active.node.position.z-active.closed-travel)>.022)return;
    setupRay(event);
    const hit=visibleMesh(ray);
    if(!hit)return;
    const piece=active.pieces.find(piece=>piece.cube===hit||piece.cube===hit.parent);
    if(!piece)return;
    const anchor=project(piece);
    if(!anchor)return;
    const {x,z}=piece.cube.position;
    selected=piece;
    grip={id:event.pointerId,piece,offsetX:x-anchor.x,offsetZ:z-anchor.z,x,z};
    event.stopImmediatePropagation();
    event.preventDefault();
    controls.enabled=false;
    canvas.setPointerCapture(event.pointerId);
    hideTip();
    canvas.classList.add('cube-gripped');
    if(event.pointerType!=='mouse')announce(active.node.userData.drawer,piece.cube.userData.skillCube);
    invalidate();
  },true);
  canvas.addEventListener('pointermove',event=>{
    if(grip?.id!==event.pointerId)return;
    event.stopImmediatePropagation();
    setupRay(event);
    const target=project(grip.piece);
    if(!target)return;
    grip.x=target.x+grip.offsetX;
    grip.z=target.z+grip.offsetZ;
  },true);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(type,event=>{
      if(grip?.id!==event.pointerId)return;
      event.stopImmediatePropagation();
      release();
    },true);
  }
  function keyboard(key){
    if(!active)return false;
    if(key==='Tab')return false;
    if(key==='['||key===']'){
      const i=active.pieces.indexOf(selected);
      const next=i<0?0:(i+(key===']'?1:-1)+active.pieces.length)%active.pieces.length;
      selected=active.pieces[next];
      announce(active.node.userData.drawer,selected.cube.userData.skillCube);
      return true;
    }
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[key];
    if(!direction)return false;
    const piece=selected??active.pieces[0];
    if(!piece)return false;
    selected=piece;
    piece.cube.position.x+=direction[0]*.025;
    piece.cube.position.z+=direction[1]*.025;
    constrain(piece);
    announce(active.node.userData.drawer,piece.cube.userData.skillCube);
    invalidate();
    return true;
  }

  function constrain(piece) {
    const p=piece.cube.position;
    const x=limit(p.x,interior.left+cubeClearance-(active.node.userData.extraWidth||0)/2,interior.right-cubeClearance+(active.node.userData.extraWidth||0)/2);
    const z=limit(p.z,interior.back+cubeClearance,interior.front-cubeClearance);
    if(x!==p.x)piece.vx*=.2;
    if(z!==p.z)piece.vz*=.2;
    p.x=x;p.z=z;
  }
  function update(dt,ready=true){
    let moving=false;
    for(const drawer of drawers.values()){
      const goal=drawer.closed+(drawer===active&&ready?travel:0);
      const delta=goal-drawer.node.position.z;
      if(delta!==0){
        drawer.node.position.z=Math.abs(delta)<.0008||reduced?goal:
          drawer.node.position.z+delta*(1-Math.exp(-10*dt));
        moving=true;
      }
    }
    if(!active)return moving;
    const {pieces}=active;
    for(const piece of pieces){
      const p=piece.cube.position;
      if(grip?.piece===piece){
        const x=limit(grip.x,interior.left+cubeClearance-(active.node.userData.extraWidth||0)/2,interior.right-cubeClearance+(active.node.userData.extraWidth||0)/2);
        const z=limit(grip.z,interior.back+cubeClearance,interior.front-cubeClearance);
        piece.vx=(x-p.x)*18;
        piece.vz=(z-p.z)*18;
      }else{
        const friction=Math.exp(-8*dt);
        piece.vx*=friction;piece.vz*=friction;
      }
      if(Math.hypot(piece.vx,piece.vz)>.001){
        p.x+=piece.vx*dt;p.z+=piece.vz*dt;
        moving=true;
      }else piece.vx=piece.vz=0;
      constrain(piece);
    }
    for(let pass=0;pass<5;pass++){
      for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
        const a=pieces[i],b=pieces[j],pa=a.cube.position,pb=b.cube.position;
        const dx=pb.x-pa.x,dz=pb.z-pa.z,distance=Math.hypot(dx,dz);
        const overlap=cubeClearance*2-distance;
        if(overlap<.0001)continue;
        const nx=distance?dx/distance:1,nz=distance?dz/distance:0;
        const split=grip?.piece===a ? .25 : grip?.piece===b ? .75 : .5;
        pa.x-=nx*overlap*split;pa.z-=nz*overlap*split;
        pb.x+=nx*overlap*(1-split);pb.z+=nz*overlap*(1-split);
        moving=true;
      }
      for(const piece of pieces)constrain(piece);
    }
    return moving;
  }
  return {open,close,update,keyboard,pickOpen,isActive:id=>active!==null&&drawers.get(id)===active,get isOpen(){return active!==null;}};
}
