import {cloud} from './cloud-storage.js';
import {scoreMode,validateState} from './workspace.js';
import {generateMatches,standings,resolveMatches,nextSwissRound,createPlayoffs,FORMATS,TIEBREAKS} from './engine.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => crypto.randomUUID();
const icons = {
 trophy:'<path d="M8 3h8v6a4 4 0 0 1-8 0V3Z"/><path d="M8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-4 3h8m-6-3h4v3"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 bracket:'<path d="M4 3v6h5V6h6v12H9v-3H4v6m11-9h5M4 6h5M4 18h5"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M15 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-12 4h2m4 0h2m-8 3h2"/>',
 book:'<path d="M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2v15"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',arrow:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
 edit:'<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6Z"/>',check:'<path d="m5 12 4 4L19 6"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',
 ball:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c8 1 11.8 4.8 12.8 12.8M18.4 5.6c-8 1-11.8 4.8-12.8 12.8"/>',
 volley:'<circle cx="12" cy="12" r="9"/><path d="m12 12 8-4m-8 4-1-9m1 9-7 6m7-6 4 8M7 4l5 8m0 0L3 9"/>',
 racket:'<ellipse cx="14" cy="9" rx="6" ry="7" transform="rotate(35 14 9)"/><path d="m10 14-7 8m8-15 7 5m-6-8 7 5M10 10l6-6m-4 10 7-7"/>',
 chess:'<path d="m8 3 3 3-5 5 4 2-2 6h10l-2-7 2-3-3-5-7-1ZM6 22h14M8 19h10"/><path d="M13 8h.01"/>',
 game:'<path d="M7 7h10c3 0 5 9 4 12-1 2-4-2-5-3H8c-1 1-4 5-5 3-1-3 1-12 4-12Z"/><path d="M8 10v5m-2.5-2.5h5m6-1.5h.01m2 3h.01"/>',
 swords:'<path d="m4 3 16 18m0-18L4 21M2 16l6 5m8 0 6-5M4 3l1 6 4-4m11-2-1 6-4-4"/>',
 spark:'<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
 settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
 print:'<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6Z"/>',upload:'<path d="M12 16V3m-4 4 4-4 4 4M4 16v5h16v-5"/>',
 shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
};
const icon = (name,cls='') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.trophy}</svg>`;
const sportIcon = name => /basket/i.test(name)?'ball':/volley/i.test(name)?'volley':/badminton|tennis/i.test(name)?'racket':/chess/i.test(name)?'chess':/arnis/i.test(name)?'swords':/dance/i.test(name)?'spark':/legends|dota|valorant|esport/i.test(name)?'game':'ball';
const sportColor = name => ({ball:'orange',volley:'blue',racket:'purple',chess:'rose',swords:'orange',spark:'purple',game:'blue'}[sportIcon(name)]);
let state, workspace, role, confirmedState;
let saving = false, refreshing = false, refreshPending = false;
let connected = true;
const isAdmin = () => role === 'admin';
const canEdit = () => isAdmin() && workspace.revision > 0;
const year = () => workspace.year;
const adminActions = new Set(['import', 'publish', 'export', 'csv']);
const editActions = new Set([
 'new-team', 'edit-team', 'new-event', 'edit-event', 'generate', 'playoffs', 'esports-playoffs',
 'swiss', 'score', 'add-match', 'delete-match', 'judge-result', 'clear-score', 'delete-team',
 'delete-event', 'workspace-settings',
]);
let page='overview', eventId=null, tab='bracket', filter='All sports', search='', scheduleFilter='all';
let modalReturnFocus=null;
function allowed(action) {
 if (adminActions.has(action)) return isAdmin();
 return !editActions.has(action) || canEdit();
}
const team = id => state.teams.find(t=>t.id===id);
const teamName = id => team(id)?.code || 'To be decided';
const eventMatches = id => state.matches.filter(m=>m.eventId===id);
const formatName = key => FORMATS[key] || key;
const isJudged = e => ['points','skating'].includes(e.format);
const complete = m => m.status==='complete' && !m.autoBye;
const log = text => { state.activity.unshift({id:uid(),text,time:new Date().toISOString()});state.activity=state.activity.slice(0,40); };
async function save({publish = false} = {}) {
 if (saving || !isAdmin() || (!canEdit() && !publish)) return false;
 saving = true;
 updateCloudStatus();
 try {
   const result = await cloud.save(workspace.slug, workspace.revision, state, publish);
   workspace.revision = result.revision;
   connected = true;
   confirmedState = structuredClone(state);

   return true;
 } catch (error) {
   state = structuredClone(confirmedState);
   closeModal();
   render();
   toast(error.message, true);
   refreshPending = true;
   return false;
 } finally {
   saving = false;
   updateCloudStatus();
   drainRefresh();
 }
}

function statusText() {
 if (saving) return 'Saving…';
 return (connected ? 'Connected' : 'Reconnecting') + ' · ' + (isAdmin() ? 'Admin' : 'Viewer');
}

function publicationNotice() {
 if (workspace.revision > 0) return '';
 if (!isAdmin()) {
   return '<div class="notice publication">2026 template · The admin has yet to publish the official brackets.</div>';
 }
 return `<section class="notice publication">
   <div><strong>Set up the tournament</strong>
    <p>Publish the 2026 template or import a backup with your existing scores. Everyone can view the published brackets.</p>
   </div>
   <div class="heading-actions">
    ${button('publish','Use 2026 template','check','btn btn-primary')}
    ${button('import','Restore backup','upload','btn')}
   </div>
 </section>`;
}

function updateCloudStatus() {
 const status = $('.save-status');
 if (status) status.lastChild.textContent = ' ' + statusText();
 const formButton = $('#modal-root button[type="submit"]');
 if (formButton) formButton.disabled = saving;
}

function requestRefresh() {
 refreshPending = true;
 void drainRefresh();
}

async function drainRefresh() {
 if (!refreshPending || !workspace || refreshing || saving || $('#modal-root .modal')) return;
 refreshPending = false;
 refreshing = true;
 const current = workspace;
 const revision = current.revision;
 try {
   const result = await cloud.load(current.slug);
   if (current !== workspace) return;
   if (saving || $('#modal-root .modal')) { refreshPending = true; return; }
   if (result.workspace.revision < workspace.revision) return;
   const changed = result.workspace.revision > revision;
   const roleChanged = role !== result.role;
   connected = true;
   if (changed || roleChanged) {
     applyCloudState(result);
     render();
   }
 } catch {
   connected = false;
 } finally {
   refreshing = false;
   updateCloudStatus();
   if (refreshPending) void drainRefresh();
 }
}

function applyCloudState(result) {
 ({workspace, state, role} = result);
 confirmedState = structuredClone(state);
}

function signInModal() {
 openModal('Admin sign in', `<form id="sign-in-form"><div class="modal-body">
  ${input('Email','email','','email','required autocomplete="username"')}
  ${input('Site password','password','','password','required autocomplete="current-password"')}
  <div id="form-error" class="form-error" role="alert"></div></div>
  <div class="modal-footer">${button('close-modal','Cancel','','btn','type="button"')}
  <button class="btn btn-primary" type="submit">Sign in</button></div></form>`);
 $('#sign-in-form').onsubmit = async ev => {
   ev.preventDefault();
   const form = ev.target;
   const values = new FormData(form);
   const submit = form.querySelector('button[type="submit"]');
   submit.disabled = true;
   try {
     await cloud.signIn(values.get('email'), values.get('password'));
     location.reload();
   } catch (error) {
     if (form.isConnected) formError(error.message);
   } finally {
     submit.disabled = false;
   }
 };
}

function toast(text,error=false){ const el=$('#toast');el.textContent=text;el.className=`show ${error?'error':''}`;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='',4500); }
function teamBadge(id,small=false){const t=team(id);return `<span class="team-mark ${small?'small':''}" style="--team:${esc(t?.color||'#9aa59f')}">${esc(t?.code?.slice(0,2)||'—')}</span>`;}
function empty(title,text,action=''){return `<div class="empty">${icon('bracket')}<h3>${title}</h3><p>${text}</p>${action}</div>`;}
function button(action,text,ico='',cls='btn',extra=''){if(!allowed(action))return '';return `<button class="${cls}" data-action="${action}" ${extra}>${ico?icon(ico):''}${text}</button>`;}
function render(){
 document.title = state.settings.title + ' · Tournament Desk';
 const currentEvent=state.events.find(e=>e.id===eventId);
 if(page==='event'&&!currentEvent)page='overview';
 $('#app').innerHTML=`<aside class="sidebar"><a class="brand" href="#" data-action="nav" data-page="overview"><span class="brand-icon">${icon('trophy')}</span><span>palakasan<span class="brand-year">TOURNAMENT DESK</span></span></a><div class="workspace-label">WORKSPACE <span>${year()}</span></div><nav aria-label="Main navigation">${[['overview','grid','Overview',''],['events','bracket','Tournaments',state.events.length],['teams','users','Colleges & teams',state.teams.length],['schedule','calendar','Match schedule',''],['rules','book','Guidelines & rules','']].map(([p,i,n,c])=>`<button data-action="nav" data-page="${p}" class="nav-item ${(page===p||(page==='event'&&p==='events'))?'active':''}">${icon(i)}<span>${n}</span>${c?`<em>${c}</em>`:''}</button>`).join('')}</nav><div class="sidebar-bottom"><div class="guideline-note">${icon('shield')}<strong>Built for fair play.</strong><p>Your competition.<br>Your rules. Every champion.</p><span>SPODA GUIDELINES 2026</span></div><button class="organizer" data-action="nav" data-page="rules"><span class="avatar">KS</span><span><strong>${esc(state.settings.organizer)}</strong><small>Tournament organizer</small></span>${icon('down')}</button></div></aside><div class="main-shell"><header class="topbar"><div class="breadcrumb">${button('mobile-menu','','menu','icon-btn mobile-only')}<span>${esc(state.settings.title)}</span>${icon('arrow')}<strong>${page==='event'?esc(currentEvent?.name):({overview:'Overview',events:'Tournaments',teams:'Colleges & teams',schedule:'Match schedule',rules:'Guidelines & rules'}[page])}</strong></div><div class="topbar-right"><span class="save-status ${connected?'':'unsaved'}"><i></i> ${statusText()}</span>${button('export','Backup','download','btn btn-small')}${button(isAdmin()?'sign-out':'sign-in',isAdmin()?'Sign out':'Admin sign in','','btn btn-small')}</div></header><main>${publicationNotice()}${page==='overview'?overview():page==='events'?eventsPage():page==='teams'?teamsPage():page==='schedule'?schedulePage():page==='rules'?rulesPage():eventPage(currentEvent)}</main><footer><span>PALAKASAN ${year()} <b>·</b> MSU–Iligan Institute of Technology</span><span>Made for the spirit of competition ${icon('spark')}</span></footer></div>`;
 updateCloudStatus();

}
function heading(eyebrow,title,desc,actions=''){return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${desc}</p></div><div class="heading-actions">${actions}</div></div>`;}
function overview(){
 const done=state.matches.filter(complete).length,active=state.events.filter(e=>eventMatches(e.id).some(complete)||(e.results||[]).length).length;
 return `${heading('THE CAMPUS. THE COMPETITION.','Tournament overview','A home for every team. A clear path to every championship.',button('new-event','Create tournament','plus','btn btn-primary'))}
 <section class="hero"><div class="hero-copy"><span class="hero-tag"><i></i> PALAKASAN ${year()}</span><h2>One campus.<br>Every champion.</h2><p>Bring the games together. Manage your sports,<br>build the brackets, and let the competition unfold.</p>${button('nav','Explore tournaments','arrow','btn btn-lime','data-page="events"')}</div><div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><span class="art-star star-one">✦</span><span class="art-star star-two">✧</span><div class="podium p2"><span>2</span></div><div class="podium p1"><div class="trophy-art">${icon('trophy')}</div><span>1</span></div><div class="podium p3"><span>3</span></div><div class="art-caption">THE SPIRIT OF EXCELLENCE</div></div><span class="hero-edition">MSU–IIT / ${year()} EDITION</span></section>
 <div class="stats-grid">${[[state.teams.length,'Participating colleges','users','green'],[state.events.length,'Sport tournaments','trophy','orange'],[state.matches.filter(m=>!m.autoBye&&!m.pendingReset).length,'Scheduled matchups','bracket','blue'],[done,'Matches completed','check','purple']].map(([v,l,i,c])=>`<div class="stat-card"><span class="stat-icon ${c}">${icon(i)}</span><div><strong>${v.toString().padStart(2,'0')}</strong><span>${l}</span></div>${icon('arrow','stat-arrow')}</div>`).join('')}</div>
 <div class="section-title"><div><h2>The competition starts here<span class="count-pill">${state.events.length} events</span></h2><p>From the first whistle to the final point.</p></div>${button('nav','View all tournaments','arrow','text-btn','data-page="events"')}</div>
 ${eventFilters()}<div class="event-grid">${filteredEvents().slice(0,6).map(eventCard).join('')||empty('No tournaments found','Try a different sport or search term.')}</div>
 <div class="bottom-grid"><section class="panel college-panel"><div class="section-title compact"><h2>Our colleges. One community.</h2>${button('nav',canEdit()?'Manage':'View teams','arrow','text-btn','data-page="teams"')}</div><div class="college-lineup">${state.teams.map(t=>`<button data-action="edit-team" data-id="${esc(t.id)}" class="college-item" ${!canEdit()?'disabled':''}>${teamBadge(t.id)}<strong>${esc(t.code)}</strong></button>`).join('')}</div></section><section class="panel activity-panel"><div class="section-title compact"><h2>Latest activity</h2><span class="tiny-label">WORKSPACE</span></div>${state.activity.length?`<div class="activity-line"><span class="activity-dot"></span><div><strong>${esc(state.activity[0].text)}</strong><small>${new Date(state.activity[0].time).toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} PHT</small></div></div>`:`<div class="activity-line"><span class="activity-dot"></span><div><strong>No recent updates</strong><small>Published tournament changes will appear here.</small></div></div>`}</section></div><div class="local-note">${icon('info')} Scores and fixtures refresh automatically. ${button('import','Import backup','','text-btn')}</div>`;
}
function filteredEvents(){return state.events.filter(e=>(filter==='All sports'||e.name===filter)&&`${e.name} ${e.category}`.toLowerCase().includes(search.toLowerCase()));}
function eventFilters(){let sports=[...new Set(state.events.map(e=>e.name))];return `<div class="filter-bar"><div class="sport-filters" role="group" aria-label="Filter by sport">${['All sports',...sports].map(n=>`<button class="filter-chip ${filter===n?'selected':''}" data-action="filter" data-value="${esc(n)}">${n==='All sports'?icon('grid'):''}${esc(n)}</button>`).join('')}</div><label class="search-field">${icon('search')}<input id="event-search" placeholder="Find an event…" value="${esc(search)}" aria-label="Search tournaments"></label></div>`;}
function eventCard(e){const ms=eventMatches(e.id).filter(m=>!m.autoBye&&!m.pendingReset),done=ms.filter(complete).length,results=(e.results||[]).length,status=done||results?'In progress':ms.length?'Ready to play':'Not started';return `<article class="event-card"><div class="event-card-top"><span class="sport-icon ${sportColor(e.name)}">${icon(sportIcon(e.name))}</span><span class="status-pill ${done||results?'progress':''}"><i></i>${status}</span></div><button class="event-card-title" data-action="open-event" data-id="${esc(e.id)}"><h3>${esc(e.name)}</h3><span>${esc(e.category)}</span></button><div class="format-line">${icon('bracket')}${esc(formatName(e.format))}</div><div class="event-card-meta"><span>${icon('users')}${e.teamIds.length} colleges</span><span>${icon('calendar')}${ms.length} matches</span></div><div class="card-progress"><span style="width:${ms.length?done/ms.length*100:results?100:0}%"></span></div><div class="event-card-bottom"><div class="mini-teams">${e.teamIds.slice(0,4).map(id=>teamBadge(id,true)).join('')}<span>+${Math.max(0,e.teamIds.length-4)}</span></div>${button('open-event','Open tournament','arrow','text-btn',`data-id="${esc(e.id)}"`)}</div></article>`;}
function eventsPage(){return `${heading('TOURNAMENT CENTER','Every sport. Every division.','Browse the tournaments and follow the results.',button('new-event','Create tournament','plus','btn btn-primary'))}${eventFilters()}<div class="event-grid">${filteredEvents().map(eventCard).join('')||empty('No tournaments found','Try another sport or search term.')}</div>`;}
function teamsPage(){return `${heading('THE PARTICIPATING COLLEGES','Stronger, together.','Colleges and teams competing for the championship.',button('new-team','Add college / team','plus','btn btn-primary'))}<div class="notice">${icon('info')} ${year()===2026?'College names come from the 2026 SPODA guidelines. Colors and starting pool assignments are editable workspace defaults.':'Colleges and teams for this tournament year.'}</div><div class="team-grid">${state.teams.map(t=>`<article class="team-card"><div class="team-card-cover" style="--team:${esc(t.color)}">${teamBadge(t.id)}<span>${esc(t.code)}</span></div><div class="team-card-content"><h2>${esc(t.code)}</h2><p>${esc(t.name)}</p><div class="team-card-bottom"><span>${state.events.filter(e=>e.teamIds.includes(t.id)).length} tournaments</span>${button('edit-team','Edit team','edit','btn btn-small',`data-id="${esc(t.id)}"`)}</div></div></article>`).join('')}</div>`;}
function eventPage(e){const ms=eventMatches(e.id),done=ms.filter(complete).length;return `<button class="back-link" data-action="nav" data-page="events">← All tournaments</button><div class="event-heading"><span class="sport-icon large ${sportColor(e.name)}">${icon(sportIcon(e.name))}</span><div><div class="eyebrow">${esc(e.category)} · PALAKASAN ${year()}</div><h1>${esc(e.name)}</h1><div class="event-info"><span>${esc(formatName(e.format))}</span><span>${e.teamIds.length} colleges</span><span>${done} results recorded</span></div></div><div class="heading-actions">${button('print','Print','print','btn')}${button('edit-event','Tournament settings','settings','btn btn-primary',`data-id="${esc(e.id)}"`)}</div></div><div class="event-tabs" role="tablist">${[['bracket','bracket','Bracket & fixtures'],['standings','trophy','Standings'],['participants','users','Participants'],['rules','book','Competition rules']].map(([v,i,t])=>`<button role="tab" aria-selected="${tab===v}" data-action="event-tab" data-tab="${v}" class="${tab===v?'active':''}">${icon(i)}${t}</button>`).join('')}</div>${tab==='bracket'?bracketView(e,ms):tab==='standings'?standingsView(e,ms):tab==='participants'?participantsView(e):eventRules(e)}`;}
function bracketView(e,ms){
 if(isJudged(e))return judgedView(e);
 const pending=ms.filter(m=>!m.pendingReset),canSwiss=e.format==='swiss'&&pending.length&&pending.every(m=>m.autoBye||complete(m));
 return `<div class="section-title"><div><h2>${e.format==='pools'?'Pool stage & playoffs':e.format.includes('elimination')?'The road to the championship':'Tournament fixtures'}</h2><p>${e.format==='pools'?'Provisional pools · review the official draw before play.':canEdit()?'Click a match to set the schedule or record a result.':'Follow scheduled matches and results.'}</p></div><div class="heading-actions">${e.format==='custom'?button('add-match','Add match','plus','btn btn-primary'):button('generate',ms.length?'Regenerate fixtures':'Generate fixtures','bracket','btn',`data-id="${esc(e.id)}"`)}${e.format==='pools'&&ms.some(complete)&&!ms.some(m=>m.stage==='Playoffs')?button('playoffs','Create playoffs','trophy','btn btn-primary'):''}${/Mobile Legends|DOTA|Valorant/.test(e.name+' '+e.category)&&e.format==='round-robin'&&ms.length?button('esports-playoffs','Seed top 4 playoffs','trophy','btn btn-primary'):''}${canSwiss?button('swiss','Next Swiss round','plus','btn btn-primary'):''}</div></div>
 ${ms.length?`<div class="notice subtle">${icon('info')}${e.format==='double-elimination'?`Winners and losers advance automatically. ${e.grandFinalReset!==false?'The grand final reset appears if the undefeated finalist loses.':'The first grand final is decisive; reset is disabled.'}`:e.format==='pools'?'Top teams advance after every pool result is recorded. Edit pool assignments and tiebreaks in tournament settings.':'Scores update standings and dependent fixtures automatically. Editing an earlier result clears affected downstream results.'}</div><div class="bracket-board ${e.format.includes('elimination')?'knockout':''}">${[...new Set(pending.map(m=>m.stage))].map(stage=>`<section class="bracket-stage"><div class="stage-heading"><span>${stage.includes('Pool')?icon('users'):icon('bracket')}${esc(stage)}</span><span>${pending.filter(m=>m.stage===stage).length} matches</span></div><div class="round-columns">${[...new Set(pending.filter(m=>m.stage===stage).map(m=>m.round))].map(r=>`<div class="round-column"><div class="round-label">${stage.includes('Pool')||stage==='Round robin'||stage==='Swiss'?`ROUND ${r}`:r===Math.max(...pending.filter(m=>m.stage===stage).map(m=>m.round))&&stage==='Winners bracket'?'FINAL ROUND':`ROUND ${r}`}</div>${pending.filter(m=>m.stage===stage&&m.round===r).map(matchCard).join('')}</div>`).join('')}</div></section>`).join('')}</div>`:empty('A new competition awaits',!canEdit()?'Published fixtures will appear here.':e.format==='custom'?'Build your own schedule by adding matches.':'Choose the teams and format, then generate your tournament fixtures.',button(e.format==='custom'?'add-match':'generate',e.format==='custom'?'Add first match':'Generate fixtures','plus','btn btn-primary'))}`;
}
function matchCard(m){const winner=complete(m)?(m.scoreA>m.scoreB?m.a:m.scoreB>m.scoreA?m.b:m.winnerId||null):null;return `<button class="match-card ${complete(m)?'finished':''} ${m.autoBye?'bye':''}" data-action="score" data-id="${esc(m.id)}" ${m.autoBye||!canEdit()?'disabled':''}><div class="match-top"><span>${esc(m.label||'Match')}</span><span class="match-status ${complete(m)?'done':''}">${m.autoBye?'BYE':complete(m)?'FINAL':m.date?'SCHEDULED':'UPCOMING'}</span></div>${[['a','scoreA','sourceA'],['b','scoreB','sourceB']].map(([side,score,source])=>`<div class="match-team ${winner&&winner===m[side]?'winner':''}">${m[side]?teamBadge(m[side],true):`<span class="tbd-dot">?</span>`}<span>${m[side]?esc(teamName(m[side])):m[source]?esc(`${m[source].outcome==='winner'?'Winner':'Loser'} · ${eventMatches(m.eventId).find(x=>x.id===m[source].matchId)?.label||'prior match'}`):'BYE'}</span>${winner&&winner===m[side]?icon('check'):''}<strong>${m[score]??'–'}</strong></div>`).join('')}<div class="match-bottom">${icon(m.date?'calendar':'clock')}<span>${m.date?formatDate(m.date):'Date to be announced'}</span>${m.venue?`<span class="match-venue">${esc(m.venue)}</span>`:''}</div></button>`;}
function formatDate(date){const d=new Date(date);return isNaN(+d)?'Unscheduled':d.toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' PHT';}
function standingsView(e,ms){if(isJudged(e))return judgedView(e);const groups=e.format==='pools'?[...new Set(e.teamIds.map(id=>e.pools?.[id]||'A'))].sort():['Overall'];return `<div class="section-title"><div><h2>Standings</h2><p>League statistics follow your tiebreak order; medal places are decided by the finals. Unresolved ties share a rank.</p></div>${button('csv','Export CSV','download','btn')}</div>${groups.map(g=>{const ids=g==='Overall'?e.teamIds:e.teamIds.filter(id=>(e.pools?.[id]||'A')===g);return `<section class="panel table-panel"><div class="table-title">${g==='Overall'?'League table':`Pool ${esc(g)}`}<span class="tiny-label">${ids.length} COLLEGES</span></div>${standingsTable(e,ms,ids)}</section>`;}).join('')}<div class="notice subtle">${icon('settings')} Tiebreak order: ${(e.tiebreaks||[]).map(k=>esc(TIEBREAKS[k]||k)).join(' → ')}. ${button('edit-event','Edit rules','','text-btn',`data-id="${esc(e.id)}"`)}</div>`;}
function standingsTable(e,ms,ids){const rows=standings(e,ms.filter(m=>!['Playoffs','Bronze','Esports playoffs'].includes(m.stage)&&!m.stage?.startsWith('Esports ')),ids);return `<div class="table-scroll"><table><thead><tr><th>Rank</th><th>College / team</th><th>Played</th><th>W</th><th>D</th><th>L</th><th>For</th><th>Against</th><th>Diff.</th><th>Points</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><span class="rank ${i<2?'top-rank':''}">${r.rank||i+1}</span></td><td class="team-cell">${teamBadge(r.teamId,true)}<strong>${esc(teamName(r.teamId))}</strong>${r.tied?'<span class="tiny-label">TIED</span>':''}</td><td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td><td>${r.for}</td><td>${r.against}</td><td>${r.differential>0?'+':''}${r.differential}</td><td><strong>${r.points}</strong></td></tr>`).join('')}</tbody></table></div>`;}
function participantsView(e){return `<div class="section-title"><div><h2>In the running</h2><p>${e.teamIds.length} participating colleges · order is used for seeding</p></div>${button('edit-event','Edit participants & pools','users','btn',`data-id="${esc(e.id)}"`)}</div><div class="participant-list">${e.teamIds.map((id,i)=>`<div class="participant-row"><span class="seed-number">${i+1}</span>${teamBadge(id)}<div><strong>${esc(teamName(id))}</strong><p>${esc(team(id)?.name)}</p></div>${e.format==='pools'?`<span class="format-badge">Pool ${esc(e.pools?.[id]||'A')}</span>`:''}</div>`).join('')}</div>`;}
function eventRules(e){return `<div class="rules-grid"><section class="panel prose"><div class="eyebrow">EVENT PLAYBOOK</div><h2>${esc(e.name)} · ${esc(e.category)}</h2><p class="preline">${esc(e.notes||'Add your competition rules in tournament settings.')}</p><div class="rule-source">${icon('book')}<div><strong>Source & implementation notes</strong><p>${esc(e.sourceNote||'Custom tournament. Rules set by the organizer.')}</p></div></div></section><section class="panel"><div class="section-title compact"><h2>Configured rules</h2>${button('edit-event','Edit','edit','text-btn',`data-id="${esc(e.id)}"`)}</div><dl class="rule-list"><dt>Format</dt><dd>${esc(formatName(e.format))}</dd><dt>Win / draw / loss</dt><dd>${e.winPoints} / ${e.drawPoints} / ${e.lossPoints}</dd><dt>Regular / final series</dt><dd>BO${e.bestOf} / BO${e.finalBestOf}</dd><dt>Draws</dt><dd>${e.allowDraw?'Allowed in league play':'Not allowed'}</dd></dl><h3 class="small-heading">Tiebreak priority</h3><ol class="tiebreak-list">${(e.tiebreaks||[]).map(k=>`<li>${esc(TIEBREAKS[k]||k)}</li>`).join('')}</ol><p class="help">Rules not explicitly automated remain an official’s decision. Review the full source guidelines before competition.</p></section></div>`;}
function judgedView(e){const results=(e.results||[]).slice().sort((a,b)=>e.format==='skating'?a.place-b.place:b.score-a.score||(b.rawAverage||0)-(a.rawAverage||0));return `<div class="section-title"><div><h2>${e.format==='skating'?'Adjudicated placements':'Performance results'}</h2><p>${e.format==='skating'?'Record the official skating-system placements for each round.':'Five judges · discard highest and lowest · average three · deduct penalties.'}</p></div>${button('judge-result','Record result','plus','btn btn-primary')}</div><div class="notice">${icon('info')}${e.format==='skating'?'Placements are entered by officials after skating adjudication. This app does not calculate the WDSF skating system.':'Equal trimmed scores are ordered by the original five-score average. Persistent ties require repeat performance.'}</div><section class="panel table-panel">${results.length?`<div class="table-scroll"><table><thead><tr><th>Rank</th><th>College</th><th>${e.format==='skating'?'Official place':'Final score'}</th><th>Round / notes</th><th></th></tr></thead><tbody>${results.map((r,i)=>`<tr><td>${i+1}</td><td class="team-cell">${teamBadge(r.teamId,true)}<strong>${esc(teamName(r.teamId))}</strong></td><td><strong>${e.format==='skating'?r.place:Number(r.score).toFixed(3)}</strong></td><td>${esc(r.notes||'—')}</td><td>${button('judge-result','Edit','edit','text-btn',`data-team="${esc(r.teamId)}"`)}</td></tr>`).join('')}</tbody></table></div>`:empty('The floor is yours','Record official results as performances are completed.')}</section>`;}
function schedulePage(){let ms=state.matches.filter(m=>!m.autoBye&&!m.pendingReset&&(scheduleFilter==='all'||(scheduleFilter==='complete'?complete(m):!complete(m)))).sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'));return `${heading('MATCH DAY, MADE SIMPLE','Match schedule','All your fixtures, dates, and venues in one place.',button('print','Print schedule','print','btn'))}<div class="filter-bar"><div class="sport-filters">${[['all','All matches'],['upcoming','Upcoming'],['complete','Completed']].map(([v,t])=>`<button class="filter-chip ${scheduleFilter===v?'selected':''}" data-action="schedule-filter" data-value="${v}">${t}</button>`).join('')}</div><span class="help">Times shown in Philippine time (PHT)</span></div><section class="panel table-panel">${ms.length?`<div class="table-scroll"><table><thead><tr><th>Date & time</th><th>Tournament</th><th>Matchup</th><th>Venue</th><th>Status</th><th></th></tr></thead><tbody>${ms.map(m=>{let e=state.events.find(e=>e.id===m.eventId);return `<tr><td>${m.date?formatDate(m.date):'<span class="muted">To be announced</span>'}</td><td><strong>${esc(e?.name)}</strong><small class="block">${esc(e?.category)} · ${esc(m.stage)}</small></td><td><strong>${m.a?esc(teamName(m.a)):'TBD'}</strong> <span class="versus">${complete(m)?`${m.scoreA} – ${m.scoreB}`:'vs'}</span> <strong>${m.b?esc(teamName(m.b)):'TBD'}</strong></td><td>${esc(m.venue||'Not assigned')}</td><td><span class="status-pill ${complete(m)?'progress':''}">${complete(m)?'Completed':'Upcoming'}</span></td><td>${button('score','Manage','edit','text-btn',`data-id="${esc(m.id)}"`)}</td></tr>`;}).join('')}</tbody></table></div>`:empty('No matches here yet','Published matches will appear on this schedule.',button('nav','Browse tournaments','arrow','btn btn-primary','data-page="events"'))}</section>`;}
function rulesPage(){return `${heading('THE FOUNDATION OF FAIR PLAY','Guidelines & workspace','Based on the PALAKASAN 2026 SPODA Sports Events Guidelines.')}
<div class="rules-grid"><section class="panel prose"><span class="sport-icon green">${icon('book')}</span><h2>Your rules, clearly defined.</h2><p>The workspace starts with the seven colleges and sport categories in your uploaded guidelines. Each event keeps its own format, participants, scoring, and ordered tiebreak rules.</p><h3>Before the first match</h3><ol><li>Review participants and set the official pool draw. Default colors and pools are provisional.</li><li>Review scoring, tiebreaks, and series lengths in each tournament’s settings.</li><li>Generate fixtures, set dates and venues, then record results as play finishes.</li><li>After pool play, create playoffs. Knockout winners and losers advance automatically.</li></ol><h3>Where officials make the call</h3><p>Full skating adjudication, chess Extended Direct Encounter and cross-category weighting, esports duration tiebreaks, and individual racket-sport rubbers require official calculations. Record the decided results and keep the explanation in event or result notes.</p><p>Volleyball ranking-point allocation and futsal advancement are not fully specified in the document. The starting values are editable organizer defaults.</p></section><section class="panel"><div class="eyebrow">WORKSPACE TOOLS</div><h2>Keep your competition safe</h2><p class="help">Everyone can view brackets. Only the admin can change scores or restore a backup.</p><div class="tool-stack">${button('export','Download full backup','download','btn')}${button('import','Restore from backup','upload','btn')}${button('workspace-settings','Edit workspace details','settings','btn')}</div><div class="rule-source"><div><strong>Formats you can configure</strong><p>${Object.values(FORMATS).map(esc).join(' · ')}</p></div></div><p class="help">Import replaces the current workspace after confirmation. Export first if you need to keep your current data.</p><h3 class="small-heading">Workspace name</h3><p>${esc(state.settings.title)}<br><small>${esc(state.settings.organizer)}</small></p></section></div>`;}
function openModal(title,body,footer='',wide=false){modalReturnFocus=document.activeElement;$('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-header"><div><span class="eyebrow">PALAKASAN TOURNAMENT DESK</span><h2 id="modal-title">${title}</h2></div>${button('close-modal','','x','icon-btn','aria-label="Close dialog"')}</div>${body}${footer}</section></div>`;setTimeout(()=>$('#modal-root input:not([type=hidden]),#modal-root select,#modal-root button')?.focus(),0);}
function closeModal(){$('#modal-root').innerHTML='';modalReturnFocus?.focus();setTimeout(drainRefresh,0);}
function confirmDialog(title,text,callback,label='Continue'){openModal(title,`<div class="modal-body"><p>${esc(text)}</p></div>`,`<div class="modal-footer">${button('close-modal','Cancel','','btn')}<button class="btn btn-primary" id="confirm-button">${label}</button></div>`);$('#confirm-button').onclick=()=>{closeModal();callback();};}
const input=(label,name,value='',type='text',attrs='')=>`<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const select=(label,name,options,value)=>`<label class="field"><span>${label}</span><select name="${name}">${Object.entries(options).map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
function teamModal(id){let t=team(id)||{code:'',name:'',color:'#347558'};openModal(id?'Edit college / team':'Add college / team',`<form id="team-form"><div class="modal-body"><div class="form-row">${input('Short code','code',t.code,'text','required maxlength="12" placeholder="e.g. CCS"')}${input('Team color','color',t.color,'color')}</div>${input('College / team name','name',t.name,'text','required maxlength="150" placeholder="Full name of the college or team"')}<p class="help">Team names and colors update everywhere, including existing brackets.</p><div id="form-error" class="form-error" role="alert"></div></div><div class="modal-footer">${id?button('delete-team','Delete team','trash','text-btn danger',`type="button" data-id="${esc(id)}"`):''}<span class="spacer"></span>${button('close-modal','Cancel','','btn','type="button"')}<button type="submit" class="btn btn-primary">${icon('check')}Save team</button></div></form>`);$('#team-form').onsubmit=async ev=>{ev.preventDefault();let f=new FormData(ev.target),code=f.get('code').trim(),name=f.get('name').trim();if(!code||!name)return formError('Enter a team code and name.');if(state.teams.some(x=>x.id!==id&&x.code.toLowerCase()===code.toLowerCase()))return formError('That team code already exists.');let data={id:id||uid(),code,name,color:f.get('color')};if(id)Object.assign(t,data);else state.teams.push(data);log(`${id?'Updated':'Added'} team ${code}`);if(!await save())return;closeModal();render();toast('Team saved');};}
function formError(text){$('#form-error').textContent=text;$('#form-error').scrollIntoView({block:'nearest'});}
function eventModal(id){const existing=state.events.find(e=>e.id===id),e=existing?{grandFinalReset:true,volleyballRankingPoints:true,volleyballPoints:{clearWin:3,closeWin:2,closeLoss:1,clearLoss:0},...existing}:{id:uid(),name:'',category:'Men',format:'single-elimination',teamIds:state.teams.map(t=>t.id),pools:Object.fromEntries(state.teams.map((t,i)=>[t.id,i%2?'B':'A'])),poolCount:2,qualifiers:2,bronze:true,bestOf:1,finalBestOf:1,swissRounds:5,allowDraw:false,winPoints:2,drawPoints:1,lossPoints:0,tiebreaks:['wins','headToHead','differential','pointsFor'],tieMode:'standard',venue:'',notes:'',sourceNote:'Custom tournament. Rules set by the organizer.'};
 openModal(existing?'Tournament settings':'Create a tournament',`<form id="event-form"><div class="modal-body"><div class="form-section"><h3>01 <span>The event</span></h3><div class="form-row">${input('Sport / event name','name',e.name,'text','required maxlength="100" list="sport-names" placeholder="e.g. Basketball"')}${input('Division / category','category',e.category,'text','required maxlength="100" placeholder="e.g. Men · Standard"')}</div><datalist id="sport-names">${[...new Set(state.events.map(e=>e.name))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist><div class="form-row">${select('Tournament format','format',FORMATS,e.format)}${input('Default venue','venue',e.venue,'text','maxlength="100" placeholder="e.g. Institute Gymnasium"')}</div><p class="help">Changing the format, participation, seed order, pool draw, or series lengths resets fixtures. Names, notes, and scoring rules can be updated while retaining matches.</p></div>
 <div class="form-section"><h3>02 <span>Teams & pool draw</span></h3><p class="help">Select participating colleges. Pool assignments are used only for pool play; set seed numbers to arrange teams or apply an officially agreed draw order.</p><div class="participant-editor">${state.teams.map((t,i)=>`<div class="participant-edit"><label><input type="checkbox" name="teamIds" value="${esc(t.id)}" ${e.teamIds.includes(t.id)?'checked':''}>${teamBadge(t.id,true)}<strong>${esc(t.code)}</strong></label><label class="seed-input">Seed<input type="number" name="seed-${esc(t.id)}" aria-label="Seed for ${esc(t.code)}" min="1" max="200" value="${e.teamIds.includes(t.id)?e.teamIds.indexOf(t.id)+1:i+1}" required></label><select name="pool-${esc(t.id)}" aria-label="Pool for ${esc(t.code)}">${['A','B','C','D'].map(p=>`<option ${(e.pools?.[t.id]||'A')===p?'selected':''} value="${p}">Pool ${p}</option>`).join('')}</select></div>`).join('')}</div><div class="form-row thirds">${input('Qualifiers per pool','qualifiers',e.qualifiers,'number','min="1" max="16" required')}${input('Swiss rounds','swissRounds',e.swissRounds,'number','min="1" max="30" required')}<label class="check-field"><input type="checkbox" name="bronze" ${e.bronze?'checked':''}> Bronze match</label></div></div>
 <div class="form-section"><h3>03 <span>Scoring & series</span></h3>${select('Score entry mode','scoreMode',{points:'Points / goals',series:'Sets / games / team rubbers',chess:'Three-board chess points',volleyball:'Volleyball sets + rally points'},scoreMode(e))}<div class="form-row thirds">${input('Points for a win','winPoints',e.winPoints,'number','min="0" max="100" step="0.5" required')}${input('Points for a draw','drawPoints',e.drawPoints,'number','min="0" max="100" step="0.5" required')}${input('Points for a loss','lossPoints',e.lossPoints,'number','min="0" max="100" step="0.5" required')}</div><div class="form-row thirds">${select('Regular best-of','bestOf',{1:'Best of 1',3:'Best of 3',5:'Best of 5',7:'Best of 7'},e.bestOf)}${select('Final best-of','finalBestOf',{1:'Best of 1',3:'Best of 3',5:'Best of 5',7:'Best of 7'},e.finalBestOf)}<label class="check-field"><input type="checkbox" name="allowDraw" ${e.allowDraw?'checked':''}> Allow league draws</label></div><label class="check-field"><input type="checkbox" name="grandFinalReset" ${e.grandFinalReset!==false?'checked':''}> Double elimination: grand-final reset if undefeated finalist loses</label><label class="check-field"><input type="checkbox" name="volleyballRankingPoints" ${e.volleyballRankingPoints!==false?'checked':''}> Volleyball: use set-based ranking-point allocation below</label><div class="form-row quarters">${input('Clear win points','vClearWin',e.volleyballPoints?.clearWin??3,'number','min="0" max="100" required')}${input('Close win points','vCloseWin',e.volleyballPoints?.closeWin??2,'number','min="0" max="100" required')}${input('Close loss points','vCloseLoss',e.volleyballPoints?.closeLoss??1,'number','min="0" max="100" required')}${input('Clear loss points','vClearLoss',e.volleyballPoints?.clearLoss??0,'number','min="0" max="100" required')}</div>${select('Tie evaluation mode','tieMode',{standard:'Standard ordered criteria',basketball:'Basketball · skip H2H for three-way ties',volleyball:'Volleyball · tied-team mini-table'},e.tieMode)}<p class="help">For volleyball, scores are sets won; enter rally points separately. For chess, scores are board points (0–3). Racket-sport scores are team-tie rubbers, not individual game points.</p></div>
 <div class="form-section"><h3>04 <span>Tiebreak priority</span></h3><p class="help">Applied from top to bottom. Move or remove criteria to match your tournament rules. Unresolved ties stay tied.</p><div id="tie-editor">${(e.tiebreaks||[]).map(tieEditorRow).join('')}</div><div class="tie-add"><select id="tie-add-select" aria-label="Criterion to add">${Object.entries(TIEBREAKS).map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('')}</select>${button('add-tie','Add criterion','plus','btn btn-small','type="button"')}</div></div>
 <div class="form-section"><h3>05 <span>The playbook</span></h3><label class="field"><span>Competition rules / organizer notes</span><textarea name="notes" rows="6" maxlength="12000">${esc(e.notes)}</textarea></label><label class="field"><span>Source & implementation notes</span><textarea name="sourceNote" rows="3" maxlength="6000">${esc(e.sourceNote)}</textarea></label></div><div id="form-error" class="form-error" role="alert"></div></div><div class="modal-footer">${existing?button('delete-event','Delete tournament','trash','text-btn danger',`type="button" data-id="${esc(id)}"`):''}<span class="spacer"></span>${button('close-modal','Cancel','','btn','type="button"')}<button class="btn btn-primary" type="submit">${icon('check')}Save tournament</button></div></form>`, '',true);
 $('#event-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target),ids=f.getAll('teamIds').sort((a,b)=>Number(f.get('seed-'+a))-Number(f.get('seed-'+b)));if(new Set(ids.map(id=>+f.get('seed-'+id))).size!==ids.length)return formError('Give each selected team a unique seed number.');if(ids.length<2)return formError('Select at least two participating teams.');if(!f.get('name').trim()||!f.get('category').trim())return formError('Enter a sport name and category.');let data={...e,name:f.get('name').trim(),category:f.get('category').trim(),format:f.get('format'),scoreMode:f.get('scoreMode'),teamIds:ids,pools:Object.fromEntries(ids.map(id=>[id,f.get(`pool-${id}`)])),qualifiers:+f.get('qualifiers'),poolCount:new Set(ids.map(id=>f.get(`pool-${id}`))).size,swissRounds:+f.get('swissRounds'),bronze:f.has('bronze'),grandFinalReset:f.has('grandFinalReset'),volleyballRankingPoints:f.has('volleyballRankingPoints'),volleyballPoints:{clearWin:+f.get('vClearWin'),closeWin:+f.get('vCloseWin'),closeLoss:+f.get('vCloseLoss'),clearLoss:+f.get('vClearLoss')},bestOf:+f.get('bestOf'),finalBestOf:+f.get('finalBestOf'),winPoints:+f.get('winPoints'),drawPoints:+f.get('drawPoints'),lossPoints:+f.get('lossPoints'),allowDraw:f.has('allowDraw'),tieMode:f.get('tieMode'),tiebreaks:[...document.querySelectorAll('.tie-editor-row')].map(r=>r.dataset.key),venue:f.get('venue').trim(),notes:f.get('notes'),sourceNote:f.get('sourceNote')};
 if(data.format==='pools'&&Object.values(data.pools).some(p=>!p))return formError('Assign a pool to each team.');
 if(!data.tiebreaks.length)return formError('Keep at least one tiebreak criterion.');
 const structural=existing&&['scoreMode','grandFinalReset','format','teamIds','pools','bestOf','finalBestOf','bronze','qualifiers'].some(k=>JSON.stringify(k==='scoreMode'?scoreMode(e):e[k])!==JSON.stringify(data[k]));
 const rankingChanged=existing&&['winPoints','drawPoints','lossPoints','tiebreaks','tieMode','volleyballRankingPoints','volleyballPoints'].some(k=>JSON.stringify(k==='scoreMode'?scoreMode(e):e[k])!==JSON.stringify(data[k]));
 const hasPlayoffs=existing&&eventMatches(e.id).some(m=>['Playoffs','Bronze'].includes(m.stage)||m.stage.startsWith('Esports '));
 const apply=async ()=>{if(existing)Object.assign(existing,data);else state.events.push(data);if(rankingChanged&&hasPlayoffs&&!structural)state.matches=state.matches.filter(m=>m.eventId!==e.id||m.stage.startsWith('Pool ')||m.stage==='Round robin');if(structural){state.matches=state.matches.filter(m=>m.eventId!==e.id);existing.results=[];}log(`${existing?'Updated':'Created'} ${data.name} · ${data.category}`);if(!await save())return;closeModal();page='event';eventId=e.id;if(!existing)tab='bracket';render();toast('Tournament saved');};
 if(structural&&(eventMatches(e.id).length||(e.results||[]).length))confirmDialog('Reset this tournament’s fixtures?','The new structure will remove this tournament’s current fixtures and results. Export a backup first if you need them.',apply,'Save & reset');else if(rankingChanged&&hasPlayoffs)confirmDialog('Reseed playoffs after changing ranking rules?','Group-stage results will be kept. Existing playoffs will be removed so you can seed them with the updated ranking rules.',apply,'Save & remove playoffs');else apply();};
}
function tieEditorRow(key){return `<div class="tie-editor-row" data-key="${esc(key)}"><span class="tie-grip">⋮⋮</span><strong>${esc(TIEBREAKS[key]||key)}</strong>${button('tie-up','↑','','icon-btn','type="button" aria-label="Move criterion up"')}${button('tie-down','↓','','icon-btn','type="button" aria-label="Move criterion down"')}${button('tie-remove','','x','icon-btn','type="button" aria-label="Remove criterion"')}</div>`;}
function scoreModal(id){let m=state.matches.find(m=>m.id===id),e=state.events.find(e=>e.id===m?.eventId);if(!m||!e||m.autoBye)return;
 const laterSwiss=eventMatches(e.id).filter(x=>x.stage==='Swiss'&&x.round>m.round);
 if(m.stage==='Swiss'&&laterSwiss.length){confirmDialog('Reopen this Swiss round?','Later Swiss pairings depend on earlier standings. All later Swiss rounds will be removed before editing this match.',async ()=>{state.matches=state.matches.filter(x=>x.eventId!==e.id||x.stage!=='Swiss'||x.round<=m.round);if(!await save())return;scoreModal(id);render();},'Remove later rounds & edit');return;}
 const hasPlayoffs=eventMatches(e.id).some(x=>['Playoffs','Bronze'].includes(x.stage)||x.stage.startsWith('Esports '));
 const groupMatch=m.stage.startsWith('Pool ')||m.stage==='Round robin';
 if(hasPlayoffs&&groupMatch){confirmDialog('Reopen the group stage?','Editing a group-stage match can change playoff qualification. All playoffs for this tournament will be removed so they can be reseeded from the updated standings.',async ()=>{state.matches=state.matches.filter(x=>x.eventId!==e.id||x.stage.startsWith('Pool ')||x.stage==='Round robin');if(!await save())return;scoreModal(id);render();},'Remove playoffs & edit');return;}
 const ready=m.a&&m.b,volley=scoreMode(e)==='volleyball',chess=scoreMode(e)==='chess',series=['series','volleyball'].includes(scoreMode(e));
 const date=m.date?new Date(new Date(m.date).getTime()+8*3600000).toISOString().slice(0,16):'';
 openModal('Match desk',`<form id="score-form"><div class="modal-body"><div class="match-modal-event">${esc(e.name)} · ${esc(e.category)}<span>${esc(m.stage)} · ${esc(m.label)}</span></div><div class="score-entry"><div>${m.a?teamBadge(m.a):''}<strong>${m.a?esc(teamName(m.a)):'TBD'}</strong><input aria-label="Score for ${esc(teamName(m.a))}" name="scoreA" type="number" min="0" max="10000" step="${chess?'0.5':'1'}" value="${m.scoreA??''}" ${!ready?'disabled':''}></div><span>VS</span><div>${m.b?teamBadge(m.b):''}<strong>${m.b?esc(teamName(m.b)):'TBD'}</strong><input aria-label="Score for ${esc(teamName(m.b))}" name="scoreB" type="number" min="0" max="10000" step="${chess?'0.5':'1'}" value="${m.scoreB??''}" ${!ready?'disabled':''}></div></div><p class="help centered">${!ready?'Participants will appear after earlier matches are completed. You can schedule this match now.':chess?'Enter total board points for the three-board team match.':series?`Enter ${volley?'sets':'team-tie rubbers or games'} won · best of ${m.bestOf||e.bestOf}.`:'Enter the final score. Knockout ties require a decided winner.'}</p>${volley?`<div class="form-row">${input(`${esc(teamName(m.a))} rally points`,'pointsA',m.pointsA??'','number','min="0" max="10000"')}${input(`${esc(teamName(m.b))} rally points`,'pointsB',m.pointsB??'','number','min="0" max="10000"')}</div>`:''}${select('This match’s series length','bestOf',{1:'Best of 1',3:'Best of 3',5:'Best of 5',7:'Best of 7'},m.bestOf||e.bestOf)}${input('Official result / decision notes','notes',m.notes||'','text','maxlength="1000" placeholder="e.g. First-point advantage confirmed by referee"')}${ready?select('Official tie decision (optional)','winnerId',{'':'Automatic from score',[m.a]:teamName(m.a)+' · official winner',[m.b]:teamName(m.b)+' · official winner'},m.winnerId||''):''}<p class="help">For an equal-score match decided by advantage point or an official ruling, select the winner. This preserves the actual numeric score.</p><div class="form-row">${input('Date & time (Philippine time)','date',date,'datetime-local')}${input('Venue','venue',m.venue||e.venue,'text','maxlength="100"')}</div><div id="form-error" class="form-error" role="alert"></div></div><div class="modal-footer">${e.format==='custom'?button('delete-match','Delete fixture','trash','text-btn danger',`type="button" data-id="${esc(id)}"`):''}${complete(m)?button('clear-score','Clear result','trash','text-btn danger',`type="button" data-id="${esc(id)}"`):''}<span class="spacer"></span>${button('close-modal','Cancel','','btn','type="button"')}<button class="btn btn-primary" type="submit">${icon('check')}Save match</button></div></form>`);
 $('#score-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target),sa=f.get('scoreA'),sb=f.get('scoreB'),hasScore=ready&&(sa!==''||sb!==''),matchBestOf=+f.get('bestOf');if(hasScore&&(sa===''||sb===''))return formError('Enter both scores, or leave both empty to save only the schedule.');if(hasScore){const a=+sa,b=+sb,knockout=!!(m.sourceA||m.sourceB)||['single-elimination','double-elimination'].includes(e.format)||['Playoffs','Bronze'].includes(m.stage)||m.stage.startsWith('Esports ');if(a===b&&(!e.allowDraw||knockout)&&!f.get('winnerId'))return formError('This match needs a winner. Resolve the tie before recording the final score.');if(series&&(Math.max(a,b)!==Math.ceil(matchBestOf/2)||a===b))return formError(`A best-of-${matchBestOf} series needs ${Math.ceil(matchBestOf/2)} wins and a lower losing score.`);if(chess&&(a+b!==3||a>3||b>3))return formError('A three-board chess match must total 3 board points.');if(volley&&(f.get('pointsA')===''||f.get('pointsB')===''))return formError('Enter both rally-point totals so point-ratio tiebreaks can be calculated.');m.scoreA=a;m.scoreB=b;m.winnerId=a===b&&f.get('winnerId')?f.get('winnerId'):null;m.status='complete';m.pointsA=volley?+f.get('pointsA'):null;m.pointsB=volley?+f.get('pointsB'):null;}else{m.scoreA=null;m.scoreB=null;m.winnerId=null;m.status='scheduled';}m.bestOf=matchBestOf;m.notes=f.get('notes').trim();m.date=f.get('date')?new Date(f.get('date')+':00+08:00').toISOString():'';m.venue=f.get('venue').trim();const resolved=resolveMatches(e,eventMatches(e.id));state.matches=state.matches.filter(x=>x.eventId!==e.id).concat(resolved);log(`${hasScore?'Recorded result':'Scheduled match'}: ${teamName(m.a)} vs ${teamName(m.b)}`);if(!await save())return;closeModal();render();toast('Match saved');};
}
function addMatchModal(){const e=state.events.find(e=>e.id===eventId);openModal('Create a custom fixture',`<form id="custom-form"><div class="modal-body"><div class="form-row">${select('First team','a',Object.fromEntries(e.teamIds.map(id=>[id,teamName(id)])),e.teamIds[0])}${select('Second team','b',Object.fromEntries(e.teamIds.map(id=>[id,teamName(id)])),e.teamIds[1])}</div><div class="form-row">${input('Stage','stage','Custom fixtures','text','required maxlength="80"')}${input('Round','round',1,'number','required min="1" max="100"')}</div>${input('Match label','label',`Match ${eventMatches(e.id).length+1}`,'text','required maxlength="80"')}<div id="form-error" class="form-error" role="alert"></div></div><div class="modal-footer">${button('close-modal','Cancel','','btn','type="button"')}<button class="btn btn-primary" type="submit">Add match</button></div></form>`);$('#custom-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);if(f.get('a')===f.get('b'))return formError('Choose two different teams.');state.matches.push({id:uid(),eventId:e.id,a:f.get('a'),b:f.get('b'),round:+f.get('round'),stage:f.get('stage'),label:f.get('label'),scoreA:null,scoreB:null,pointsA:null,pointsB:null,status:'scheduled',date:'',venue:e.venue,bestOf:e.bestOf});log('Added custom fixture');if(!await save())return;closeModal();render();};}
function judgeModal(teamId){const e=state.events.find(e=>e.id===eventId),r=(e.results||[]).find(r=>r.teamId===teamId),skating=e.format==='skating';openModal(skating?'Record official placement':'Record judges’ scores',`<form id="judge-form"><div class="modal-body">${select('College / team','teamId',Object.fromEntries(e.teamIds.map(id=>[id,teamName(id)])),teamId||e.teamIds[0])}${skating?input('Official final place','place',r?.place||1,'number',`required min="1" max="${e.teamIds.length}"`):`<p class="help">Enter five judges’ scores (5–10, in 0.1 increments). The highest and lowest are discarded.</p><div class="judge-inputs">${Array.from({length:5},(_,i)=>input(`Judge ${i+1}`,`j${i}`,r?.judges?.[i]??'','number','min="5" max="10" step="0.1" required')).join('')}</div>${input('Number of 0.5-point deductions','deductions',r?.deductions||0,'number','min="0" max="50" required')}`}${input('Round / decision notes','notes',r?.notes||'','text','maxlength="1000" placeholder="e.g. Final · official adjudication"')}<p class="help">One current result per college. Save an elimination-round backup before replacing it with final placements.</p><div id="form-error" class="form-error" role="alert"></div></div><div class="modal-footer">${button('close-modal','Cancel','','btn','type="button"')}<button class="btn btn-primary" type="submit">Save result</button></div></form>`);$('#judge-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target),id=f.get('teamId'),entry={teamId:id,notes:f.get('notes')};if(skating){entry.place=+f.get('place');if((e.results||[]).some(r=>r.teamId!==id&&r.place===entry.place))return formError('That place is already assigned. Resolve tied official placements before entry.');}else{entry.judges=Array.from({length:5},(_,i)=>+f.get(`j${i}`));entry.deductions=+f.get('deductions');const sorted=entry.judges.slice().sort((a,b)=>a-b);entry.score=sorted.slice(1,4).reduce((a,b)=>a+b,0)/3-entry.deductions*.5;entry.rawAverage=sorted.reduce((a,b)=>a+b,0)/5;}e.results=(e.results||[]).filter(r=>r.teamId!==id).concat(entry);log(`Recorded ${e.name} result · ${teamName(id)}`);if(!await save())return;closeModal();render();toast('Official result saved');};}
function workspaceModal(){openModal('Workspace details',`<form id="workspace-form"><div class="modal-body">${input('Competition name','title',state.settings.title,'text','required maxlength="100"')}${input('Organizer','organizer',state.settings.organizer,'text','required maxlength="150"')}</div><div class="modal-footer">${button('close-modal','Cancel','','btn','type="button"')}<button class="btn btn-primary" type="submit">Save details</button></div></form>`);$('#workspace-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);state.settings={...state.settings,title:f.get('title').trim(),organizer:f.get('organizer').trim()};if(!await save())return;closeModal();render();toast('Workspace details saved');};}
function generate(e){const apply=async ()=>{try{const ms=generateMatches(e);state.matches=state.matches.filter(m=>m.eventId!==e.id).concat(ms);log(`Generated ${e.name} · ${e.category} fixtures`);if(!await save())return;render();toast(`${ms.length} fixtures generated`);}catch(err){toast(err.message,true);}};if(eventMatches(e.id).length)confirmDialog('Regenerate this bracket?','All fixtures and results for this tournament will be replaced. Other tournaments will remain as they are.',apply,'Regenerate');else apply();}
async function addPlayoffs(e,esports=false){try{let all=eventMatches(e.id);if(all.some(m=>!m.autoBye&&!m.pendingReset&&!complete(m)))throw Error('Complete every group-stage match before creating playoffs.');if(esports){if(all.some(m=>m.stage?.startsWith('Esports ')))throw Error('Playoffs already exist.');const rows=standings(e,all);if(rows.length<4)throw Error('At least four teams are required.');if(rows.slice(0,4).some(r=>r.tied))throw Error('The qualification cutoff is tied. Resolve the official tiebreak before advancing.');let ids=rows.slice(0,4).map(r=>r.teamId);for(let i=ids.length-1;i>0;i--){let j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];}const playoffEvent={...e,format:'double-elimination',teamIds:ids,bestOf:/Mobile/.test(e.name+' '+e.category)?3:1,finalBestOf:5};let ms=generateMatches(playoffEvent);const remap=new Map(ms.map(m=>[m.id,`${e.id}-esports-${m.id}`]));ms.forEach(m=>{m.id=remap.get(m.id);for(const edge of [m.sourceA,m.sourceB])if(edge)edge.matchId=remap.get(edge.matchId);if(m.resetOf)m.resetOf=remap.get(m.resetOf);m.stage='Esports '+m.stage;if(m.round>1&&m.stage.includes('Winners'))m.bestOf=3;});state.matches.push(...ms);}else{if(all.some(m=>m.stage==='Playoffs'))throw Error('Playoffs already exist.');state.matches.push(...createPlayoffs(e,all));}log(`Created ${e.name} playoffs`);if(!await save())return;render();toast('Playoffs created');}catch(err){toast(err.message,true);}}
function download(filename,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportBackup(){download(`palakasan-backup-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2),'application/json');toast('Full workspace backup downloaded');}
function exportCSV(){const e=state.events.find(e=>e.id===eventId),rows=standings(e,eventMatches(e.id).filter(m=>!m.stage?.startsWith('Esports ')&&!['Playoffs','Bronze'].includes(m.stage))),cell=v=>'"'+String(v).replaceAll('"','""')+'"';const lines=[['Rank','Team','Played','Wins','Draws','Losses','For','Against','Difference','Points'],...rows.map((r,i)=>[r.rank||i+1,teamName(r.teamId),r.played,r.wins,r.draws,r.losses,r.for,r.against,r.differential,r.points])];download('palakasan-standings.csv',lines.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id,e=state.events.find(e=>e.id===eventId);
 if(b.tagName==='A')ev.preventDefault();
 if (!allowed(a) || (saving && (editActions.has(a) || adminActions.has(a)))) return;
 if (saving && (a === 'close-modal' || a === 'sign-out')) return;
 try{
 switch(a){
 case 'sign-in':signInModal();break;
 case 'sign-out':await cloud.signOut();location.reload();break;
 case 'publish':
   confirmDialog('Publish the 2026 template?', 'Start with seven colleges and 26 tournaments. You can edit them after publishing.', async () => {
     if (await save({publish:true})) { render(); toast('Tournament published'); }
   }, 'Publish');
   break;
 case 'nav':page=b.dataset.page;filter='All sports';search='';render();window.scrollTo(0,0);break;
 case 'open-event':eventId=id;page='event';tab='bracket';render();window.scrollTo(0,0);break;
 case 'event-tab':tab=b.dataset.tab;render();break;
 case 'filter':filter=b.dataset.value;render();break;
 case 'schedule-filter':scheduleFilter=b.dataset.value;render();break;
 case 'new-team':teamModal();break;
 case 'edit-team':teamModal(id);break;
 case 'new-event':eventModal();break;
 case 'edit-event':eventModal(id||eventId);break;
 case 'close-modal':closeModal();break;
 case 'generate':generate(e);break;
 case 'playoffs':addPlayoffs(e);break;
 case 'esports-playoffs':addPlayoffs(e,true);break;
 case 'swiss':{const added=nextSwissRound(e,eventMatches(e.id));state.matches.push(...added);if(!await save())return;render();toast('Next Swiss round generated');break;}
 case 'score':scoreModal(id);break;
 case 'add-match':addMatchModal();break;
 case 'delete-match':confirmDialog('Delete this fixture?','The custom fixture and its result will be removed.',async ()=>{state.matches=state.matches.filter(m=>m.id!==id);if(!await save())return;render();toast('Fixture deleted');},'Delete fixture');break;
 case 'judge-result':judgeModal(b.dataset.team);break;
 case 'clear-score':{const m=state.matches.find(m=>m.id===id);confirmDialog('Clear this result?','Affected later fixtures will also lose their results. The match date and venue will be kept.',async ()=>{m.scoreA=null;m.scoreB=null;m.pointsA=null;m.pointsB=null;m.winnerId=null;m.status='scheduled';const evnt=state.events.find(e=>e.id===m.eventId);state.matches=state.matches.filter(x=>x.eventId!==m.eventId).concat(resolveMatches(evnt,eventMatches(m.eventId)));log('Cleared match result');if(!await save())return;render();toast('Result cleared');},'Clear result');break;}
 case 'delete-team':{if(state.events.some(e=>e.teamIds.includes(id)))return toast('Remove this team from participating tournaments before deleting it.',true);confirmDialog('Delete this team?','This team will be removed from the workspace.',async ()=>{state.teams=state.teams.filter(t=>t.id!==id);if(!await save())return;render();toast('Team deleted');},'Delete team');break;}
 case 'delete-event':confirmDialog('Delete this tournament?','Its fixtures, results, and event rules will be permanently removed from this workspace. Export a backup first if needed.',async ()=>{state.events=state.events.filter(e=>e.id!==id);state.matches=state.matches.filter(m=>m.eventId!==id);log('Deleted tournament');if(!await save())return;page='events';render();toast('Tournament deleted');},'Delete tournament');break;
 case 'tie-up':{const row=b.closest('.tie-editor-row');if(row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);break;}
 case 'tie-down':{const row=b.closest('.tie-editor-row');if(row.nextElementSibling)row.parentNode.insertBefore(row.nextElementSibling,row);break;}
 case 'tie-remove':b.closest('.tie-editor-row').remove();break;
 case 'add-tie':{const key=$('#tie-add-select').value;if([...document.querySelectorAll('.tie-editor-row')].some(r=>r.dataset.key===key))return toast('This criterion is already in the list.');$('#tie-editor').insertAdjacentHTML('beforeend',tieEditorRow(key));break;}
 case 'export':exportBackup();break;
 case 'import':$('#import-file').click();break;
 case 'csv':exportCSV();break;
 case 'print':window.print();break;
 case 'workspace-settings':workspaceModal();break;
 case 'mobile-menu':$('.sidebar').classList.toggle('mobile-open');break;
 }
 }catch(error){toast(error.message||'Could not complete this action.',true);}
});
document.addEventListener('input',ev=>{if(ev.target.id==='event-search'){search=ev.target.value;const start=ev.target.selectionStart;render();$('#event-search')?.focus();$('#event-search')?.setSelectionRange(start,start);}});
document.addEventListener('keydown',ev=>{if(!$('#modal-root .modal'))return;if(ev.key==='Escape'){if(!saving)closeModal();return;}if(ev.key==='Tab'){const nodes=[...document.querySelectorAll('#modal-root button:not([disabled]),#modal-root input:not([disabled]),#modal-root select,#modal-root textarea')].filter(n=>n.offsetParent!==null);const first=nodes[0],last=nodes.at(-1);if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last?.focus();}else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first?.focus();}}});
$('#import-file').addEventListener('change', async ev => {
 const file = ev.target.files[0];
 ev.target.value = '';
 if (!file || !isAdmin() || saving) return;
 if (file.size > 4_000_000) return toast('Backup is too large (maximum 4 MB).', true);
 const origin = workspace;
 try {
   const incoming = validateState(JSON.parse(await file.text()));
   if (origin !== workspace || !isAdmin() || saving) return;
   const action = workspace.revision === 0 ? 'Publish' : 'Restore';
   const summary = incoming.events.length + ' tournaments, ' + incoming.teams.length + ' teams and ' + incoming.matches.length + ' fixtures';
   const warning = workspace.revision ? ' This replaces the current tournament data.' : '';
   confirmDialog(action + ' this backup?', action + ' ' + summary + ' for everyone to view?' + warning, async () => {
     state = incoming;
     if (!await save({publish: true})) return;
     page = 'overview';
     eventId = null;
     render();
     toast('Backup restored');
   }, action + ' backup');
 } catch {
   toast('Invalid backup. Choose a Palakasan JSON backup.', true);
 }
});

document.addEventListener('visibilitychange', () => {
 if (!document.hidden) requestRefresh();
});

async function start() {
 $('#app').innerHTML = '<main><p role="status">Loading tournament desk…</p></main>';
 try {
   const slug = new URLSearchParams(location.search).get('workspace') || 'palakasan-2026';
   applyCloudState(await cloud.load(slug));
   render();
   setInterval(() => { if (!document.hidden) requestRefresh(); }, 30000);
 } catch (error) {
   $('#app').innerHTML = `<main><h1>Tournament desk unavailable</h1><p role="alert">${esc(error.message)}</p>
    <button class="btn" id="retry-workspace">Try again</button>
    <a class="btn" href="/">Open 2026 desk</a></main>`;
   $('#retry-workspace').onclick = () => location.reload();
 }
}

void start();
