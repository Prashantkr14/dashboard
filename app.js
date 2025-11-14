// ---- Utilities ----
const $ = (sel, ctx=document)=>ctx.querySelector(sel);
const $$ = (sel, ctx=document)=>Array.from(ctx.querySelectorAll(sel));
const toastRoot = $('#toastRoot');
function showToast(msg, timeout=3000){
  const el = document.createElement('div'); el.className='toast'; el.textContent=msg; toastRoot.appendChild(el);
  setTimeout(()=>{ el.style.opacity=0; el.addEventListener('transitionend',()=>el.remove());}, timeout);
}

// Modal: reusable simple modal builder
function showModal({title='', content='', buttons=[{text:'Close'}], onClose=null}){
  const root = document.createElement('div'); root.className='modal-backdrop';
  const modal = document.createElement('div'); modal.className='modal';
  const h = document.createElement('div'); h.style.display='flex'; h.style.justifyContent='space-between';
  h.innerHTML=`<strong>${title}</strong>`;
  const closeX = document.createElement('button'); closeX.className='btn secondary'; closeX.textContent='✕'; closeX.onclick=()=>close();
  h.appendChild(closeX);
  modal.appendChild(h);
  const body = document.createElement('div'); body.style.marginTop='8px'; if(typeof content==='string') body.innerHTML=content; else body.appendChild(content);
  modal.appendChild(body);
  const foot = document.createElement('div'); foot.style.display='flex'; foot.style.justifyContent='flex-end'; foot.style.gap='8px'; foot.style.marginTop='12px';
  buttons.forEach(b=>{ const btn=document.createElement('button'); btn.className='btn'; btn.textContent=b.text; btn.onclick=()=>{ if(b.onClick) b.onClick(); if(b.closeOnClick!==false) close(); }; if(b.className) btn.className=b.className; foot.appendChild(btn); });
  modal.appendChild(foot);
  root.appendChild(modal);
  document.body.appendChild(root);
  function close(){ document.body.removeChild(root); if(onClose) onClose(); }
  return {close};
}

// ---- Theme ----
const app = $('#app');
function setTheme(t){ app.setAttribute('data-theme', t); localStorage.setItem('theme', t); }
$('#themeToggle').addEventListener('click', ()=>{ setTheme(app.getAttribute('data-theme')==='light' ? 'dark':'light'); showToast('Theme toggled'); });
$('#setLight').addEventListener('click', ()=>setTheme('light'));
$('#setDark').addEventListener('click', ()=>setTheme('dark'));
const savedTheme = localStorage.getItem('theme')||'light'; setTheme(savedTheme);

// ---- Sidebar collapse & navigation ----
const sidebar = $('#sidebar');
$('#collapse').addEventListener('click', ()=>{ sidebar.classList.toggle('collapsed'); });
$$('.nav a').forEach(a=>a.addEventListener('click',(e)=>{ e.preventDefault(); $$('.nav a').forEach(x=>x.classList.remove('active')); a.classList.add('active'); const page=a.dataset.page; showPage(page); }));
function showPage(p){ if(p==='dashboard'){$('#mainArea').style.display='block'} if(p==='users'){$('#mainArea').style.display='block'} }

// ---- Users API integration & table ----
let usersData = [];
let usersState = {page:1, perPage:5, filter:'', sort:'az'};
async function fetchUsers(){ try{ const res=await fetch('https://jsonplaceholder.typicode.com/users'); const data=await res.json(); usersData=data; renderUsers(); renderChart(); showToast('Users loaded'); } catch(e){ showToast('Failed to load users'); console.error(e); }}
$('#refreshBtn').addEventListener('click', ()=>fetchUsers());

function renderChart(){ const container = $('#chart'); container.innerHTML=''; if(!usersData.length) return; // group by company
  const groups = {};
  usersData.forEach(u=>{ const k=u.company.name.split(' ')[0]; groups[k]=(groups[k]||0)+1; });
  const max = Math.max(...Object.values(groups));
  Object.keys(groups).slice(0,6).forEach(k=>{ const v=groups[k]; const bar = document.createElement('div'); bar.className='bar'; bar.style.height = (v/max*100) + '%'; const lbl = document.createElement('span'); lbl.textContent=v; bar.appendChild(lbl); container.appendChild(bar); });
}

function renderUsers(){ const tbody = $('#usersTbody'); tbody.innerHTML='';
  // filter
  let list = usersData.filter(u=>{
    const q = (usersState.filter||'').toLowerCase(); if(!q) return true;
    return `${u.name} ${u.username} ${u.email}`.toLowerCase().includes(q);
  });
  // sort
  list.sort((a,b)=>{ if(usersState.sort==='az') return a.name.localeCompare(b.name); else return b.name.localeCompare(a.name); });
  const total = list.length; const per = usersState.perPage; const pages = Math.max(1, Math.ceil(total/per)); usersState.page = Math.min(usersState.page, pages);
  const start = (usersState.page-1)*per; const end = start+per; const pageItems = list.slice(start,end);
  pageItems.forEach(u=>{ const tr = document.createElement('tr'); tr.innerHTML=`<td>${u.name}</td><td>${u.username}</td><td>${u.email}</td><td>${u.address.city}</td><td>${u.company.name}</td>`; tbody.appendChild(tr); });
  $('#showingRange').textContent=`${start+1}-${start+pageItems.length} of ${total}`;
  renderPager(pages);
  $('#totalUsers').textContent = usersData.length;
}
function renderPager(pages){ const pager = $('#pager'); pager.innerHTML='';
  const makeBtn=(i)=>{ const b=document.createElement('button'); b.className='btn secondary'; b.textContent=i; b.onclick=()=>{ usersState.page=i; renderUsers(); }; return b; };
  if(pages<=6){ for(let i=1;i<=pages;i++) pager.appendChild(makeBtn(i)); }
  else{ pager.appendChild(makeBtn(1)); if(usersState.page>3) pager.appendChild(document.createTextNode('...')); const start=Math.max(2, usersState.page-1); const end=Math.min(pages-1, usersState.page+1); for(let i=start;i<=end;i++) pager.appendChild(makeBtn(i)); if(usersState.page<pages-2) pager.appendChild(document.createTextNode('...')); pager.appendChild(makeBtn(pages)); }
}

$('#tableSearch').addEventListener('input', (e)=>{ usersState.filter=e.target.value; usersState.page=1; renderUsers(); });
$('#sortSelect').addEventListener('change', (e)=>{ usersState.sort=e.target.value; renderUsers(); });

// initial fetch
fetchUsers();

// ---- Task Automation (localStorage) ----
const TASK_KEY='dashboard_tasks_v1';
let tasks = JSON.parse(localStorage.getItem(TASK_KEY) || '[]');
function saveTasks(){ localStorage.setItem(TASK_KEY, JSON.stringify(tasks)); renderTaskList(); updateStats(); }

function updateStats(){ $('#totalTasks').textContent = tasks.length; const done = tasks.filter(t=>t.status==='done').length; $('#completedPct').textContent = tasks.length? Math.round(done/tasks.length*100)+'%':'0%'; }

function renderTaskList(filterOpts={}){
  const container = $('#taskListContainer'); container.innerHTML='';
  let list = tasks.slice(); // apply filters
  const fp = $('#filterPriority').value; const fs = $('#filterStatus').value; const upcoming = filterOpts.upcoming;
  if(fp!=='all') list = list.filter(t=>t.priority===fp);
  if(fs!=='all') list = list.filter(t=>t.status===fs);
  if(filterOpts.upcoming){ const now=Date.now(); const week=7*24*3600*1000; list = list.filter(t=> (new Date(t.deadline)).getTime() - now <= week && (new Date(t.deadline)).getTime()>=now ); }
  if(!list.length) container.innerHTML='<div class="small">No tasks</div>';
  list.forEach(t=>{ const el=document.createElement('div'); el.className='task'; el.innerHTML=`<div style="flex:1"><strong>${t.title}</strong><div class="small">${t.description||''}</div><div style="margin-top:6px" class="tags"><div class="tag ${t.priority}">${t.priority}</div><div class="tag">${t.deadline}</div></div></div><div style="display:flex;flex-direction:column;gap:6px"><div class="small">${t.status}</div><div style="display:flex;flex-direction:column;gap:6px"><button class="btn" data-id="${t.id}" data-action="edit">Edit</button><button class="btn secondary" data-id="${t.id}" data-action="del">Delete</button></div></div>`; container.appendChild(el); });
}

function openTaskForm(task){
  const isEdit = !!task;
  const form = document.createElement('form');
  form.innerHTML = `<div class="form-row"><div style="flex:1"><label>Title *</label><input name="title" required></div></div><div style="margin-top:8px"><label>Description</label><textarea name="description" rows="3"></textarea></div><div class="form-row" style="margin-top:8px"><div style="flex:1"><label>Priority</label><select name="priority"><option value="low">Low</option><option value="med">Medium</option><option value="high">High</option></select></div><div style="flex:1"><label>Deadline *</label><input type="date" name="deadline" required></div></div><div style="margin-top:8px"><label>Status</label><select name="status"><option value="todo">To Do</option><option value="inprogress">In Progress</option><option value="done">Done</option></select></div>`;
  if(isEdit){ form.title.value = task.title; form.description.value=task.description; form.priority.value=task.priority; form.deadline.value=task.deadline; form.status.value=task.status; }
  const modal = showModal({title: isEdit? 'Edit Task':'New Task', content: form, buttons:[{text:isEdit?'Save':'Create', onClick:()=>{ if(!form.reportValidity()) return; const data={ title:form.title.value.trim(), description:form.description.value.trim(), priority:form.priority.value, deadline:form.deadline.value, status:form.status.value };
      // validate deadline not in past
      if(new Date(data.deadline).setHours(0,0,0,0) < new Date().setHours(0,0,0,0)){ showToast('Deadline cannot be in the past'); return; }
      if(isEdit){ const idx = tasks.findIndex(x=>x.id===task.id); tasks[idx]=Object.assign({}, tasks[idx], data); showToast('Task updated'); }
      else{ data.id = Date.now().toString(36); tasks.unshift(data); showToast('Task created'); }
      saveTasks(); } }, {text:'Cancel', className:'btn secondary'}]});
}

$('#addTaskBtn').addEventListener('click', ()=>openTaskForm());

// Delegation for task edit/delete
$('#taskListContainer').addEventListener('click', (e)=>{ const btn = e.target.closest('button'); if(!btn) return; const id=btn.dataset.id; const action=btn.dataset.action; if(action==='edit'){ const t = tasks.find(x=>x.id===id); openTaskForm(t); } else if(action==='del'){ showModal({title:'Confirm delete', content:`Delete this task?`, buttons:[{text:'Delete', onClick:()=>{ tasks = tasks.filter(x=>x.id!==id); saveTasks(); showToast('Deleted'); }},{text:'Cancel', className:'btn secondary'}]}); } });

// Filters
$('#filterPriority').addEventListener('change', ()=>renderTaskList());
$('#filterStatus').addEventListener('change', ()=>renderTaskList());
let upcomingOn=false; $('#filterUpcoming').addEventListener('click', ()=>{ upcomingOn = !upcomingOn; renderTaskList({upcoming:upcomingOn}); $('#filterUpcoming').classList.toggle('btn', upcomingOn); });

// load tasks
renderTaskList(); updateStats();

// Global search connects to usersState filter and tasks filter (switches view)
$('#globalSearch').addEventListener('input', (e)=>{ const q=e.target.value.trim(); if(q.length===0){ usersState.filter=''; renderUsers(); } else{ // search both users and tasks - prioritize table search
    usersState.filter=q; renderUsers(); }
});

// Download README
$('#downloadReadme').addEventListener('click', ()=>{ const tpl = document.getElementById('readmeTemplate').innerText; const blob = new Blob([tpl], {type:'text/markdown'}); const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='README.md'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); showToast('README downloaded'); });

// Notifications demo
$('#notifBtn').addEventListener('click', ()=>showToast('No new notifications'));

// Simple seed tasks if none
if(!tasks.length){ tasks = [ {id:'t1', title:'Setup project', description:'Initialize files', priority:'high', deadline:new Date(Date.now()+2*24*3600*1000).toISOString().slice(0,10), status:'inprogress'}, {id:'t2', title:'Plan features', description:'List features for assignment', priority:'med', deadline:new Date(Date.now()+5*24*3600*1000).toISOString().slice(0,10), status:'todo'} ]; saveTasks(); }

// small helper: ensure users search box also updates table search
$('#tableSearch').addEventListener('input', (e)=>{ $('#globalSearch').value = e.target.value; usersState.filter=e.target.value; renderUsers(); });

// keyboard accessibility: Esc to close modals (basic)
window.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ const modalBackdrop = document.querySelector('.modal-backdrop'); if(modalBackdrop) modalBackdrop.remove(); } });
