// Hover scale, pointer, and a crisp HTML name. Raycasts only the clickable meshes.
import { BOOKS, CERTS, DRAMA, PHONE, SKILL_COPY } from './content.js';

const NAMES = {
  pet: 'Pet the cat',
  carrom: 'Play carrom',
  pc: 'Work and Projects',
  phone: 'Phone',
  drama: DRAMA.title,
  speaker: 'Play / pause lo-fi and room sounds',
  ...Object.fromEntries(Object.entries(BOOKS).map(([id, book]) => [id, book.title])),
  ...Object.fromEntries(Object.entries(SKILL_COPY).map(([id, row]) => [id, row.title])),
  ...Object.fromEntries(CERTS.map((cert) => [cert.id, cert.title])),
  ...Object.fromEntries(PHONE.map((app) => [app.name, app.name])),
};

export function bindInteraction({ canvas, camera, root, openHot, raycaster, reduced, petDistance=()=>Infinity, drawerTarget=()=>undefined }) {
  const tip = document.getElementById('tip');
  const hits = [];
  root.traverse((obj) => { if (obj.isMesh && obj.userData.hot) hits.push(obj); });
  const groups = [];
  root.traverse((obj) => { if (obj.userData.interactive) groups.push(obj); });
  let current = null;
  let press = null;
  const ndc = { x: 0, y: 0 };

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc,camera);
    const drawerHit=drawerTarget(raycaster);
    if(drawerHit!==undefined)return drawerHit;
    const visible=hits.filter(o=>o.visible);
    const exact=raycaster.intersectObjects(visible,false)[0];
    if(petDistance(raycaster.ray)<(exact?.distance??Infinity))return {id:'pet'};
    if(exact)return {id:exact.object.userData.hot};
    const smallTargets=visible.filter(o=>/^(cert-|book-|skill-)/.test(o.userData.hot));
    const radius=event.pointerType==='touch'?8:4;
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      raycaster.setFromCamera({x:ndc.x+2*radius*dx/rect.width,y:ndc.y+2*radius*dy/rect.height},camera);
      const nearby=raycaster.intersectObjects(smallTargets,false)[0];
      if(nearby)return {id:nearby.object.userData.hot};
    }
    return null;
  }

  function placeTip(event, title) {
    tip.textContent=title;
    tip.hidden=false;
    const pad = 14;
    const x = Math.min(event.clientX + pad, innerWidth - tip.offsetWidth - 8);
    const y = Math.min(event.clientY + pad, innerHeight - tip.offsetHeight - 8);
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
  }

  canvas.addEventListener('pointermove', (event) => {
    const target=pick(event);
    canvas.style.cursor=target?.id?'pointer':target?.title?'grab':'';
    let title=target?.title;
    if(title===undefined&&target?.id){
      const name=NAMES[target.id]||target.id;
      title=target.id.startsWith('skill-')?'Open '+name+' drawer':name;
    }
    if(title)placeTip(event,title);
    else tip.hidden=true;
    current=target?.id??null;
  });
  canvas.addEventListener('pointerleave', () => { current = null; tip.hidden = true; canvas.style.cursor = ''; });
  canvas.addEventListener('pointerdown', (event) => { press = event.isPrimary ? [event.clientX, event.clientY, pick(event)?.id] : null; });
  canvas.addEventListener('pointerup', (event) => {
    const id = press && Math.hypot(event.clientX - press[0], event.clientY - press[1]) <= 10 ? pick(event)?.id : null;
    press = null;
    if (event.pointerType === 'touch') current = null;
    if (id) {
      current = null;
      tip.hidden = true;
      openHot(id);
    }
  });

  return {
    update(dt) {
      const k = reduced ? 1 : 1 - Math.exp(-dt * 10);
      for (const group of groups) {
        const goal = group.userData.hot === current || group.userData.hot === press?.[2] ? 1.07 : 1;
        const s = group.scale.x + (goal - group.scale.x) * k;
        group.scale.setScalar(s);
      }
      if (press && current === null) press[2] = null;
    },
  };
}
