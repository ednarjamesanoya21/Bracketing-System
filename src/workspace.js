import {FORMATS,TIEBREAKS} from './engine.js';

export function validateState(s){
 const fail=()=>{throw Error('Invalid backup. Choose a full Palakasan Tournament Desk JSON backup.');};
 if(!s||s.version!==1||!Array.isArray(s.teams)||!Array.isArray(s.events)||!Array.isArray(s.matches)||!s.settings||typeof s.settings.title!=='string'||typeof s.settings.organizer!=='string')fail();
 if(s.teams.length>200||s.events.length>500||s.matches.length>50000)fail();
 const str=(v,n=12000)=>typeof v==='string'&&v.length<=n;
 const safeId=v=>str(v,150)&&/^[\w-]+$/.test(v);
 const num=v=>typeof v==='number'&&Number.isFinite(v);
 if(s.teams.some(t=>!t||!safeId(t.id)||!str(t.code,12)||!t.code.trim()||!str(t.name,150)||!/^#[\da-f]{6}$/i.test(t.color)))fail();
 const ids=new Set(s.teams.map(t=>t.id));if(ids.size!==s.teams.length)fail();
 const eventsById=new Map();
 for(const e of s.events){if(!e||!safeId(e.id)||eventsById.has(e.id)||!str(e.name,100)||!str(e.category,100)||!Object.hasOwn(FORMATS,e.format)||!Array.isArray(e.teamIds)||e.teamIds.some(id=>!ids.has(id))||new Set(e.teamIds).size!==e.teamIds.length||!Array.isArray(e.tiebreaks)||e.tiebreaks.some(k=>!Object.hasOwn(TIEBREAKS,k))||!str(e.notes||'')||!str(e.sourceNote||''))fail();for(const k of ['winPoints','drawPoints','lossPoints','bestOf','finalBestOf','qualifiers','swissRounds'])if(!num(e[k])||e[k]<0||e[k]>100)fail();if(![1,3,5,7].includes(e.bestOf)||![1,3,5,7].includes(e.finalBestOf))fail();if(e.scoreMode&&!['points','series','chess','volleyball'].includes(e.scoreMode))fail();if(e.pools&&Object.values(e.pools).some(p=>!['A','B','C','D'].includes(p)))fail();if(e.results&&(!Array.isArray(e.results)||e.results.some(r=>!ids.has(r.teamId)||(e.format==='skating'?(!num(r.place)||r.place<1||r.place>e.teamIds.length):!num(r.score))||(r.rawAverage!=null&&!num(r.rawAverage))||(r.judges&&(!Array.isArray(r.judges)||r.judges.length!==5||r.judges.some(j=>!num(j)||j<5||j>10)))||(r.deductions!=null&&(!num(r.deductions)||r.deductions<0))||!str(r.notes||''))))fail();if(e.results&&(new Set(e.results.map(r=>r.teamId)).size!==e.results.length||e.results.some(r=>!e.teamIds.includes(r.teamId))))fail();eventsById.set(e.id,e);}
 const byId=new Map();
 for(const m of s.matches){if(!m||!safeId(m.id)||byId.has(m.id)||!eventsById.has(m.eventId)||!num(m.round)||!str(m.stage,100)||!str(m.label,150)||!['complete','scheduled'].includes(m.status)||![m.a,m.b].every(id=>id===null||ids.has(id))||!['scoreA','scoreB','pointsA','pointsB'].every(k=>m[k]==null||num(m[k])&&m[k]>=0)||!str(m.date||'',50)||!str(m.venue||'',100)||!str(m.notes||'',1000)||![1,3,5,7].includes(m.bestOf))fail();const e=eventsById.get(m.eventId);if([m.a,m.b].some(id=>id&&!e.teamIds.includes(id)))fail();byId.set(m.id,m);}
 for(const m of s.matches){for(const edge of [m.sourceA,m.sourceB])if(edge&&(!byId.has(edge.matchId)||!['winner','loser'].includes(edge.outcome)||byId.get(edge.matchId)?.eventId!==m.eventId))fail();if(m.resetOf&&!byId.has(m.resetOf))fail();if(m.winnerId&&![m.a,m.b].includes(m.winnerId))fail();}
 // Refuse dependency cycles in imported bracket graphs.
 const visiting=new Set(),visited=new Set();
 function visit(id,depth=0){if(depth>1000||visiting.has(id))fail();if(visited.has(id))return;visiting.add(id);const m=byId.get(id);for(const edge of [m?.sourceA,m?.sourceB])if(edge)visit(edge.matchId,depth+1);visiting.delete(id);visited.add(id);}
 s.matches.forEach(m=>visit(m.id));
 for(const e of s.events){if(e.volleyballPoints&&Object.values(e.volleyballPoints).some(v=>!num(v)||v<0||v>100))fail();}
 s.activity=Array.isArray(s.activity)?s.activity.filter(a=>a&&str(a.text,500)&&str(a.time,50)&&!isNaN(+new Date(a.time))).slice(0,40):[];
 return s;
}

export const scoreMode = e => e.scoreMode || (/Volleyball/i.test(e.name)?'volleyball':/Chess/i.test(e.name)?'chess':/Badminton|Table Tennis|Mobile Legends|DOTA|Valorant/.test(e.name+' '+e.category)?'series':'points');
