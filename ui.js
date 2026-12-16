import { BOOKS, CERTS, DRAMA, PHONE, SKILL_COPY, TREES } from './content.js';

const detail=document.getElementById('detail');
const panel = document.getElementById('panel');
const vscode = document.getElementById('vscode');
const phone = document.getElementById('phone');
const ask = document.getElementById('ask');
let fly = () => {};
let term = { tree: 'experience', file: TREES.experience.files[0], lines: ['Type ls, or cd personal. cd and a folder name opens it.'] };
const history = [];
let hist = -1;
const CHIPS = ['ls', 'cd personal', 'cd experience', 'cd ..', 'help', 'clear'];

export function bindCamera(flyTo) { fly = flyTo; }

function closeAll() {
  panel.hidden = true;
  vscode.hidden = true;
  phone.hidden = true;
  if(ask.open) ask.close();
}

export function openHot(id) {
  closeAll();
  detail.setAttribute('aria-label',id==='phone'?'Contact Atharv':'Portfolio details');
  if(!detail.open) detail.showModal();
  if (id === 'pc') {
    vscode.hidden = false;
    renderCode();
    fly('desk', 1.6);
    requestAnimationFrame(() => vscode.querySelector('input').focus());
    return;
  }
  if (id === 'phone') {
    renderPhone();
    phone.hidden = false;
    fly('bed', 1.6);
    return;
  }
  if (id === 'drama') {
    showPaper(DRAMA.title, DRAMA.lines, 'Theatre');
    fly('masks', 1.5);
    return;
  }
  if (BOOKS[id]) {
    showPaper(BOOKS[id].title, BOOKS[id].lines, 'Education',Object.keys(BOOKS),id);
    fly('certs', 1.5);
    return;
  }
  if (SKILL_COPY[id]) {
    showPaper(SKILL_COPY[id].title, SKILL_COPY[id].lines, 'Skill library',Object.keys(SKILL_COPY),id);
    fly('shelf', 1.5);
    return;
  }
  const cert = CERTS.find((item) => item.id === id);
  if (cert) {
    showPaper(cert.title, [cert.detail], 'Certificate',CERTS.map(c=>c.id),id);
    fly('books', 1.5);
  }
}

function itemPager(items, selected, select) {
  const index=items.indexOf(selected);
  const nav=document.createElement('nav');
  nav.className='item-pager';
  nav.setAttribute('aria-label','Section items');
  function button(label, step){
    const el=document.createElement('button');
    el.type='button';
    el.textContent=label;
    el.onclick=()=>{
      const next=(index+step+items.length)%items.length;
      select(items[next]);
      const buttons=document.querySelector('dialog[open] .item-pager')?.querySelectorAll('button');
      buttons?.[step<0?0:1]?.focus({preventScroll:true});
    };
    return el;
  }
  const count=document.createElement('span');
  count.textContent=(index+1)+' / '+items.length;
  nav.append(button('← Previous',-1),count,button('Next →',1));
  return nav;
}

function showPaper(title, lines, section, items=[],id) {
  panel.hidden = false;
  panel.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'panel-head';
  const h = document.createElement('h2');
  h.textContent = title;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';close.setAttribute('aria-label','Close details');
  close.addEventListener('click', () => detail.close());
  const label=document.createElement('small');label.textContent=section;
  head.append(label,close);
  panel.append(head,h);
  detail.setAttribute('aria-label',title);
  for (const line of lines) {
    const p = document.createElement('p');
    p.textContent = line;
    panel.append(p);
  }
  if(items.length>1)panel.append(itemPager(items,id,openHot));
}

function renderCode() {
  const tree = TREES[term.tree];
  vscode.querySelector('[data-tree]').textContent = tree.prompt;
  const list = vscode.querySelector('[data-files]');
  list.innerHTML = '';
  for (const file of tree.files) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = file.name;
    if (file === term.file) button.classList.add('open');
    button.addEventListener('click', () => { term.file = file; renderCode(); });
    list.append(button);
  }
  vscode.querySelector('[data-doc]').textContent = term.file ? term.file.body : tree.intro;
  vscode.querySelector('[data-tab]').textContent = term.file ? term.file.file : 'welcome';
  const pager=vscode.querySelector('[data-file-pager]');
  pager.replaceChildren();
  if(term.file && tree.files.length>1)pager.append(itemPager(tree.files,term.file,file=>{term.file=file;renderCode();}));
  const log = vscode.querySelector('[data-log]');
  log.textContent = term.lines.join('\n');
  vscode.querySelector('[data-prompt]').textContent = `atharv@room ${tree.prompt} %`;
}

function runCommand(raw) {
  const text = raw.trim();
  const tree = TREES[term.tree];
  term.lines.push(`atharv@room ${tree.prompt} % ${text}`);
  const [cmd, ...rest] = text.split(/\s+/);
  const arg = rest.join(' ').toLowerCase();
  if (!cmd) return;
  if (cmd === 'help') term.lines.push('ls   cd personal   cd experience   cd ..   cd Fulcrum');
  else if (cmd === 'ls') term.lines.push(tree.files.map((file) => file.name).join('   '));
  else if (cmd === 'clear') term.lines = [];
  else if (cmd === 'cd') {
    if (!arg || arg === '~') term.lines.push('cd personal, or cd experience.');
    else if (arg === '..') {
      term.tree = term.tree === 'personal' ? 'experience' : 'experience';
      term.file = TREES[term.tree].files[0];
    } else if (arg === 'personal' || arg === 'projects') {
      term.tree = 'personal';
      term.file = TREES.personal.files[0];
    } else if (arg === 'experience' || arg === 'purplle') {
      term.tree = 'experience';
      term.file = TREES.experience.files[0];
    } else {
      const found = tree.files.find((file) => file.name.toLowerCase() === arg || file.file.startsWith(arg));
      if (found) term.file = found;
      else term.lines.push(`no such folder: ${rest.join(' ')}`);
    }
  } else term.lines.push(`command not found: ${cmd}. Try help, ls, or cd personal.`);
  if (term.lines.length > 8) term.lines = term.lines.slice(-8);
  renderCode();
}

function renderPhone() {
  phone.querySelector('.phone-time').textContent=new Intl.DateTimeFormat('en',{hour:'numeric',minute:'2-digit',hour12:true}).format(new Date()).split(' ')[0];
  const grid = phone.querySelector('[data-apps]');
  grid.innerHTML = '';
  for (const app of PHONE) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'app';
    const img = document.createElement('img');
    img.src = app.icon;
    img.alt = '';
    const name = document.createElement('span');
    name.textContent = app.name;
    button.append(img, name);
    button.addEventListener('click', () => confirmLeave(app));
    grid.append(button);
  }
}

function confirmLeave(app) {
  ask.showModal();
  ask.querySelector('h3').textContent = app.kind === 'mail' ? 'Write to Atharv?' : `Open ${app.name}?`;
  ask.querySelector('p').textContent = app.kind === 'mail'
    ? 'This leaves the room and opens a mail to atharv.mundhe03@gmail.com.'
    : `This leaves the room and opens ${app.name} in a new tab.`;
  const go = ask.querySelector('[data-go]');
  go.textContent = app.kind === 'mail' ? 'Write the mail' : 'Open';
  go.onclick = () => {
    if (app.kind === 'mail') location.href = app.href;
    else window.open(app.href, '_blank', 'noopener');
    if(ask.open) ask.close();
  };
}

function namesForTab() {
  const tree = TREES[term.tree];
  return ['help', 'ls', 'clear', 'cd', 'personal', 'experience', 'projects', 'purplle', '..', ...tree.files.map((file) => file.name)];
}

function complete(value) {
  const bits = value.split(/\s+/);
  const partial = bits[bits.length - 1].toLowerCase();
  const pool = bits[0] === 'cd' ? namesForTab().filter((name) => name !== 'cd' && name !== 'help' && name !== 'ls' && name !== 'clear') : namesForTab();
  const hit = pool.find((name) => name.toLowerCase().startsWith(partial));
  if (!hit) return value;
  bits[bits.length - 1] = hit;
  return bits.join(' ');
}

export function mountUi() {
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => {
      detail.close();
    });
  });
  const input = vscode.querySelector('input');
  const chips = vscode.querySelector('[data-chips]');
  for (const cmd of CHIPS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = cmd;
    button.addEventListener('click', () => { runCommand(cmd); input.focus(); });
    chips.append(button);
  }
  vscode.querySelector('.term').addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) return;
    input.focus();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      const value = input.value;
      if (value.trim()) history.unshift(value);
      hist = -1;
      runCommand(value);
      input.value = '';
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!history.length) return;
      hist = Math.min(history.length - 1, hist + 1);
      input.value = history[hist];
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      hist = Math.max(-1, hist - 1);
      input.value = hist === -1 ? '' : history[hist];
    } else if (event.key === 'Tab') {
      event.preventDefault();
      input.value = complete(input.value);
    }
  });
  ask.querySelector('[data-stay]').onclick=()=>ask.close();
  for(const modal of [ask,detail]){
    modal.addEventListener('click',e=>{
      const r=modal.getBoundingClientRect();
      if(e.target===modal && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close();
    });
  }
  detail.addEventListener('close',()=>{closeAll();fly('room',.7);});
  renderCode();
}
