import {cardQr,parseCardQr,parseLotQr} from './card-qr.js?v=scanner-it2';
import {db,requireOperator,login,loadGame,watchGame} from './supabase.js?v=award-order2';
const page=document.body.dataset.page, app=document.querySelector('#app'), status=document.querySelector('#status'), types=['ambo','terno','quaterna','cinquina','tombola'];let connectionOK=navigator.onLine;let state={game:null,draws:[],claims:[]},busy=false,scanner=null,scanCode='',audio=null;
const el=(id)=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), msg=s=>status.textContent=s;
const floats=[];for(let i=0;i<10;i++){let d=document.createElement('div');d.className='float';d.innerHTML='<b>CARLO.MES · TOMBOLA</b><div class="floatgrid">'+Array.from({length:15},(_,j)=>'<span>'+((i*13+j*7)%90+1)+'</span>').join('')+'</div>';d.style.cssText='left:0;top:0;animation:none;will-change:transform';document.querySelector('#ambient').append(d);floats.push({d,x:(i%5+.5)*innerWidth/5,y:(Math.floor(i/5)+.5)*innerHeight/2,vx:(i%2?1:-1)*(22+i*2),vy:(i%3?1:-1)*(17+i),angle:(i-5)*3,spin:(i%2?1:-1)*(2+i*.4)})}let floatTime=performance.now();function moveFloats(now){let dt=Math.min(.05,(now-floatTime)/1000);floatTime=now;let w=innerWidth,h=innerHeight;for(let p of floats){p.x+=p.vx*dt;p.y+=p.vy*dt;let rx=p.d.offsetWidth/2,ry=p.d.offsetHeight/2;if(p.x<rx||p.x>w-rx){p.vx=p.x<rx?Math.abs(p.vx):-Math.abs(p.vx);p.x=Math.max(rx,Math.min(w-rx,p.x))}if(p.y<ry||p.y>h-ry){p.vy=p.y<ry?Math.abs(p.vy):-Math.abs(p.vy);p.y=Math.max(ry,Math.min(h-ry,p.y))}}for(let i=0;i<floats.length;i++)for(let j=i+1;j<floats.length;j++){let p=floats[i],q=floats[j],dx=q.x-p.x,dy=q.y-p.y,ox=(p.d.offsetWidth+q.d.offsetWidth)/2+8-Math.abs(dx),oy=(p.d.offsetHeight+q.d.offsetHeight)/2+8-Math.abs(dy);if(ox>0&&oy>0){if(ox<oy){let sign=dx>=0?1:-1;p.x-=sign*ox/2;q.x+=sign*ox/2;p.vx=-sign*Math.abs(p.vx);q.vx=sign*Math.abs(q.vx)}else{let sign=dy>=0?1:-1;p.y-=sign*oy/2;q.y+=sign*oy/2;p.vy=-sign*Math.abs(p.vy);q.vy=sign*Math.abs(q.vy)}}}for(let p of floats){p.angle+=p.spin*dt;p.d.style.transform='translate3d('+(p.x-p.d.offsetWidth/2)+'px,'+(p.y-p.d.offsetHeight/2)+'px,0) rotate('+p.angle+'deg)'};requestAnimationFrame(moveFloats)}requestAnimationFrame(moveFloats);
function showError94(message){const existing=el('error94');if(existing){existing.querySelector('p').textContent=message;return}const d=document.createElement('dialog');d.id='error94';d.className='finishdialog';if(fromReader)d.dataset.qrFinish='true';d.setAttribute('aria-label','Attenzione');d.innerHTML='<form method="dialog"><h2>Attenzione</h2><p style="overflow-wrap:anywhere"></p><div class="row"><button class="primary">OK</button></div></form>';d.querySelector('p').textContent=message;document.body.append(d);d.addEventListener('close',()=>{d.remove();if(!document.querySelector('dialog[open]')&&!scanner&&['pc','ipad'].includes(page)){render();enhance()}},{once:true});d.showModal()}
const check=r=>{if(r.error)throw r.error;return r.data}, run=async f=>{if(busy)return;if(['pc','ipad'].includes(page)&&state.game&&!connectionOK){msg('Connessione assente: attendi la riconnessione');return}busy=true;try{await f()}catch(e){msg(e.message||String(e));showError94(e.message||String(e))}finally{busy=false}};
function sequence(g){
 const awards=types.flatMap(t=>Array.from({length:Number(g.prizes[t]||0)},(_,i)=>({type:t,label:(Number(g.prizes[t])>1?(i+1)+'° ':'')+t})));
 for(const index of g.prizes.early_tombola_slots||[]){
   const source=awards.findIndex((award,i)=>i>=index&&award.type==='tombola');
   if(source>index)awards.splice(index,0,awards.splice(source,1)[0]);
 }
 return awards;
}
function scannedAwardGame(g,rows,draws){
 const awards=sequence(g),index=g.prize_index;
 if(draws.length<15||!awards[index]||awards[index].type==='tombola'||!awards.slice(index+1).some(p=>p.type==='tombola'))return g;
 const numbers=rows.flat(),drawn=new Set(draws.map(d=>d.number));
 if(numbers.length!==15||!numbers.every(n=>drawn.has(n)))return g;
 return {...g,prizes:{...g.prizes,early_tombola_slots:[...(g.prizes.early_tombola_slots||[]),index]}};
}
const current=()=>state.game&&sequence(state.game)[state.game.prize_index];
function confirmationTiming(g, reason){
 const final=g.prize_index+1>=sequence(g).length;
 const until=new Date(Date.now()+(final?2000:4500)).toISOString();
 const prizes={...g.prizes,acceptance_reason:reason};
 if(final)prizes.finished_at=until;
 return {screen_until:until,prizes};
}
const controlReleaseMs=page==='pc'?2300:3000;
let displayedDraw='',displayDeadline=0,displayTimer;
function receiveDrawCue(cue){
 if(!['pc','ipad'].includes(page)||!cue||cue.game!==state.game?.id||
    cue.key!==cue.game+'|'+state.game.prizes.draw_pending||
    !['board','number'].includes(state.game.screen))return;
 if(cue.key===displayedDraw && (!cue.done||displayDeadline===0))return;
 clearTimeout(displayTimer);
 displayedDraw=cue.key;
 const now=Date.now();
 const started=page==='pc'&&Number.isFinite(cue.time)?Math.min(now,cue.time):now;
 displayDeadline=cue.done?0:started+controlReleaseMs;
 if(displayDeadline)displayTimer=setTimeout(()=>receiveDrawCue({...cue,done:true}),Math.max(0,displayDeadline-now));
 render();
 if(cue.done&&state.game.screen==='number'&&state.draws.length<state.game.prizes.draw_pending)
   refresh().then(settleDraw).catch(e=>msg(e.message));
}
const screen=()=>{let g=state.game;
 if(g&&['pc','ipad'].includes(page)&&['number','board'].includes(g.screen)&&displayedDraw===g.id+'|'+g.prizes.draw_pending){
   if(displayDeadline>Date.now())return 'number';
   if(state.draws.length>=g.prizes.draw_pending)return 'board';
 }
 if(g?.screen==='number'&&['pc','ipad'].includes(page)&&state.draws.length>=g.prizes.draw_pending&&Date.now()>=Date.parse(g.prizes.roll_start)+controlReleaseMs)return 'board';
 return !g?'idle':g.screen==='number'&&g.prizes.draw_pending>state.draws.length?'number':g.screen_until&&Date.parse(g.screen_until)<Date.now()?(g.screen==='confirmed'&&g.prizes.finished_at===g.screen_until?'finished':'board'):g.screen==='prizes'&&g.screen_until&&g.prizes.instructions46?'instructions':g.screen};
const qr=(s)=>{let q=window.qrcode(0,'M');q.addData(s);q.make();return q};
const sound=()=>{return;try{audio??=new AudioContext();audio.resume();let o=audio.createOscillator(),v=audio.createGain();o.connect(v);v.connect(audio.destination);o.frequency.setValueAtTime(440,audio.currentTime);o.frequency.exponentialRampToValueAtTime(880,audio.currentTime+.2);v.gain.setValueAtTime(.08,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.4);o.start();o.stop(audio.currentTime+.4)}catch{}};
if(page==='index'){app.innerHTML='<div class="eyebrow">LIVE ENTERTAINMENT SYSTEM</div><h1>La tombola.<br>Un nuovo spettacolo.</h1><p>La tua regia digitale per ogni evento.</p><div class="grid">'+[['pc','01','Regia PC','Estrazioni e premi'],['schermo','02','Schermo live','Tabellone pubblico'],['cartelle','03','Cartelle','Genera e stampa'],['qr','04','Collega iPad','QR di accesso']].map(([p,n,t,d])=>'<a class="tile" target="_blank" rel="noopener" href="'+p+'.html"><span class="eyebrow">'+n+' / LIVE</span><strong>'+t+'</strong><small>'+d+' ↗</small></a>').join('')+'</div>'}
else if(page==='qr'){app.className='center';app.innerHTML='<h1>Collega iPad</h1><div class="panel" style="background:white">'+qr(new URL('ipad.html',location.href).href).createImgTag(8,4)+'</div><p>Inquadra il codice con la fotocamera.</p>'}
else if(page==='cartelle'){cards()}else boot().catch(e=>{app.textContent=e.message;if(page!=='schermo')msg('Errore di collegamento')});
async function boot(){if(!await requireOperator()){app.innerHTML='<div class="panel"><div class="eyebrow">ACCESSO RISERVATO</div><h1>Accedi alla regia</h1><form id="login" class="row"><input type="email" name="email" placeholder="Email" required><input type="password" name="password" placeholder="Password" required><button class="primary">Accedi</button></form></div>';el('login').onsubmit=e=>{e.preventDefault();run(async()=>{let f=new FormData(e.target);await login(f.get('email'),f.get('password'));location.reload()})};return}if(page==='cartelle'){cards();return}await refresh();startPresence();if(page==='pc')newGame();watchGame(event=>{
 const game=event?.new;
 if(page==='schermo'&&event?.table==='tombola_games')showProjectorVerdict(game);
 if((page==='pc'||page==='ipad')&&event?.table==='tombola_games'&&game?.screen==='number'&&game.id===state.game?.id&&game.revision>=state.game.revision){
   const number=game.prizes?.roll_sequence?.at(-1);
   const display=app.querySelector('.panel .big');
   if(display&&Number.isInteger(number))display.textContent=String(number);
 }
 return refresh().then(()=>{settleDraw();suspense()}).catch(e=>msg(e.message));
});
 if(page==='schermo'){
   let checking=false;
   setInterval(async()=>{
     if(checking || state.game?.screen!=='verification')return;
     checking=true;
     try{
       const row=check(await db.from('tombola_games').select('*').eq('id',state.game.id).maybeSingle());
       showProjectorVerdict(row);
     }catch(e){msg(e.message)}finally{checking=false}
   },500);
 }
 setInterval(()=>{if(state.game&&screen()!=='number'&&state.game.screen_until&&Date.parse(state.game.screen_until)<Date.now()&&['schermo','pc','ipad'].includes(page)&&!document.querySelector('dialog[open]')&&!['INPUT','SELECT'].includes(document.activeElement?.tagName)&&app.dataset.expired!==state.game.screen_until){app.dataset.expired=state.game.screen_until;if(scanner){let old=scanner;scanner=null;old.stop().catch(()=>{})}render();if(['pc','ipad'].includes(page)&&state.game.screen!=='board')normalizeBoard().catch(()=>{})}},1000);setInterval(()=>{if(!scanner)refresh().catch(e=>msg(e.message))},5000)}
let lastProjectedVerdict='',verdictTimer,watchedVerification=null;
function cardCaption(number){return Number.isSafeInteger(number)&&number>0?' · Cartella '+String(number).padStart(3,'0'):''}
function presentCardVerdict(game){
 if(page!=='schermo'||!game)return;
 if(game.screen==='verification'){
   watchedVerification={id:game.id,revision:Number(game.revision)};
   return;
 }
 const watched=watchedVerification?.id===game.id;
 let verdict=game.prizes?.last_verdict;
 if(watched && ['confirmed','rejected'].includes(game.screen) && Number(verdict?.revision||0)<=watchedVerification.revision){
   const accepted=game.screen==='confirmed';
   const prize=sequence(game)[game.prize_index-(accepted?1:0)];
   verdict={revision:game.revision,mode:game.screen,label:prize?.label||'',until:game.screen_until,
     reason:accepted?(game.prizes.acceptance_reason||'La cartella soddisfa i requisiti del premio.'):(game.prizes.rejection_reason||'Verifica annullata.')};
 }
 const followsVerification=watched&&Number(verdict?.revision)>watchedVerification.revision;
 if(!verdict||!['confirmed','rejected'].includes(verdict.mode))return;
 const key=game.id+'|'+verdict.revision;
 if(key===lastProjectedVerdict)return;
 lastProjectedVerdict=key;
 if(!followsVerification && Date.now()>Date.parse(verdict.until)+5000)return;
 watchedVerification=null;
 const accepted=verdict.mode==='confirmed';
 let panel=document.getElementById('projectedVerdict');
 if(panel)panel.remove();
 panel=document.createElement('section');panel.id='projectedVerdict';document.body.append(panel);
 panel.className='center eventstage '+verdict.mode;
 panel.setAttribute('role','status');
 panel.innerHTML='<div class="resultmark '+(accepted?'good':'bad')+'">'+(accepted?'✓':'×')+'</div><h1>'+(accepted?'Vincita accettata':'Vincita rifiutata')+'</h1><h2>'+esc(verdict.label)+cardCaption(verdict.cardNumber)+'</h2><p>'+esc(verdict.reason||'')+'</p>'+(accepted&&verdict.label.toLowerCase().includes('tombola')?confettiMarkup():'');
 clearTimeout(verdictTimer);
 const duration=accepted&&game.prizes.finished_at===verdict.until?2000:4500;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!panel.animate){
   verdictTimer=setTimeout(()=>panel.remove(),duration);
 }else{
   const edge=500/duration;
   const fade=panel.animate([{opacity:0},{opacity:1,offset:edge},{opacity:1,offset:1-edge},{opacity:0}],{duration,fill:'both'});
   fade.onfinish=()=>panel.remove();
 }
}
function showProjectorVerdict(game){
 if(!game || game.id!==state.game?.id || game.revision<state.game.revision ||
    !['confirmed','rejected'].includes(game.screen)){if(game?.id===state.game?.id && game.revision>=state.game.revision)presentCardVerdict(game);return}
 state={...state,game};
 presentCardVerdict(game);
 render();
}
async function refresh(){if(!['pc','ipad','schermo'].includes(page))return;let previous=JSON.stringify(state);let incoming;try{incoming=await loadGame();setConnection44(true)}catch(e){setConnection44(false);throw e}if(incoming.game?.id===state.game?.id&&Number(incoming.game?.revision)<Number(state.game?.revision))return;state=incoming;presentCardVerdict(incoming.game);if(previous===JSON.stringify(state)&&app.dataset.rendered==='yes'){if(!document.querySelector('dialog[open]')&&!scanner)render();return;}if(scanner&&screen()!=='verification'){let old=scanner;scanner=null;try{await old.stop();old.clear()}catch{}}if(!scanner&&(!el('result')?.hasChildNodes()||screen()!=='verification')&&!document.querySelector('dialog[open]')&&!['INPUT','SELECT'].includes(document.activeElement?.tagName))render();if(page!=='schermo')msg('Regia collegata')}
async function change(p,cardNumber=null){if(!connectionOK)throw Error('Connessione assente');let g=state.game;if(!g)return;
 if(p.screen==='confirmed'||p.screen==='rejected'){
   const prizes={...g.prizes,...p.prizes};
   prizes.last_verdict={cardNumber,revision:g.revision+1,mode:p.screen,label:sequence({...g,prizes})[g.prize_index]?.label||'',reason:p.screen==='confirmed'?prizes.acceptance_reason:prizes.rejection_reason,until:p.screen_until};
   p={...p,prizes};
 }
 let r=check(await db.from('tombola_games').update({...p,revision:g.revision+1}).eq('id',g.id).eq('revision',g.revision).select());if(!r.length)throw Error('Stato aggiornato da un altro dispositivo. Riprova.');await refresh()}
async function normalizeBoard(){let g=state.game;if(g?.screen==='confirmed'&&screen()==='finished'){await change({screen:'finished',screen_until:null});return}if(g&&g.screen!=='board'&&screen()==='board'){try{await change({screen:'board',screen_until:null,...(g.prizes.instructions46?{prizes:{...g.prizes,instructions46:false}}:{})})}catch(e){await refresh();if(state.game?.screen!=='board')throw e}}}
async function draw(){if(!connectionOK)return;if(!state.game?.prizes.batch_id||screen()!=='board'||!current()||state.draws.length>=90)return;if(page==='pc'){try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}}await normalizeBoard();check(await db.rpc('tombola_roll',{p_game:state.game.id,p_action:'prepare'}));await refresh()}
let settling=false;async function settleDraw(){if(!connectionOK)return;if(settling||!['pc','ipad'].includes(page))return;let g=state.game;if(!g||g.screen!=='number'||!g.prizes.roll_sequence)return;if(g.screen_until&&screen()==='board'&&state.draws.length>=g.prizes.draw_pending){settling=true;try{render();await normalizeBoard();render()}catch(e){msg(e.message)}finally{settling=false}return}let action=!g.screen_until?'start':g.screen_until&&Date.now()>=Date.parse(g.prizes.roll_start||g.screen_until)+(g.prizes.roll_start?1500:-2000)&&state.draws.length<g.prizes.draw_pending?'settle':null;if(!action)return;settling=true;try{if(action==='start'){const start=Date.now();check(await db.from('tombola_games').update({screen_until:new Date(start+3500).toISOString(),prizes:{...g.prizes,roll_start:new Date(start).toISOString()},revision:g.revision+1}).eq('id',g.id).eq('revision',g.revision))}else check(await db.rpc('tombola_roll',{p_game:g.id,p_action:action}));await refresh()}catch(e){msg(e.message)}finally{settling=false}}
if(['pc','ipad','schermo'].includes(page)){setInterval(settleDraw,100);document.addEventListener('visibilitychange',()=>{refresh().then(settleDraw).catch(()=>{})});}
async function toggle(s){if(!state.game?.prizes.batch_id)return;let old=screen();if(state.game.screen==='prizes'&&!state.game.screen_until)return;if(old===s){await change(s==='verification'?{prizes:{...state.game.prizes,rejection_reason:'Verifica annullata.',cancelled_count:Number(state.game.prizes.cancelled_count||0)+1},screen:'rejected',screen_until:new Date(Date.now()+4500).toISOString()}:{screen:'board',screen_until:null});return}if(old!=='board'||(s==='verification'&&state.draws.length<2))return;await normalizeBoard();if(s==='verification'&&state.draws.length<2)return;await change({screen:s,screen_until:new Date(Date.now()+120000).toISOString()});sound()}
let lastCue='';
let soundedDraw='';
function ringDraw(key){
 if(page!=='pc'||!audio||audio.state!=='running'||key===soundedDraw)return;
 soundedDraw=key;tone(880,.4,.45,'sine');
}
const cueChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('tombola-visible-number'):null;
function handleVisibleCue(cue){
 if(page!=='pc'||!cue||cue.game!==state.game?.id||cue.key===lastCue||Date.now()-cue.time>3500)return;
 lastCue=cue.key;
 ringDraw(cue.key);

}
function applyLocalCue(cue){receiveDrawCue(cue);if(!cue.done)handleVisibleCue(cue)}
if(cueChannel)cueChannel.onmessage=e=>applyLocalCue(e.data);
else window.addEventListener('storage',e=>{if(e.key==='tombola-visible-number'&&e.newValue)applyLocalCue(JSON.parse(e.newValue))});
if(page==='schermo')document.addEventListener('animationstart',event=>{
 if(event.animationName!=='drawFade'||!event.target.querySelector('#draworb'))return;
 const stage=event.target;
 const key=visibleDrawKey;
 publishDrawVisibility(false);
 setTimeout(()=>{if(stage.isConnected&&key===visibleDrawKey)publishDrawVisibility(true)},3000);
});
function publishDrawVisibility(done){
 const cue={key:visibleDrawKey,game:state.game?.id,time:Date.now(),done};
 if(presenceChannel?.state==='joined')presenceChannel.send({type:'broadcast',event:'draw-visibility',payload:cue}).catch(()=>{});
 if(cueChannel)cueChannel.postMessage(cue);else localStorage.setItem('tombola-visible-number',JSON.stringify(cue));
}
let visibleDrawKey='', fadingDraw=false;
function projectorMode(mode,game){
 if(page!=='schermo'||!game)return mode;
 const key=game.id+'|'+game.prizes.draw_pending;
 if(mode!=='number'&&mode!=='board'){visibleDrawKey=key;fadingDraw=false;return mode}
 if(mode==='board'&&!el('draworb'))fadingDraw=false;
 if(mode==='number'&&key!==visibleDrawKey){visibleDrawKey=key;fadingDraw=true}
 if(key===visibleDrawKey&&(mode==='number'||mode==='board'))return fadingDraw?'number':'board';
 return mode;
}
let exitFade=null;
function fadeOutgoingPanel(next){
 const panel=app.querySelector('.guide48,.eventstage.prizes,.eventstage.verification');
 if(!panel)return false;
 const mode=panel.classList.contains('guide48')?'instructions':panel.classList.contains('prizes')?'prizes':'verification';
 if(mode===next){
   if(exitFade){exitFade.cancel();exitFade=null}
   return false;
 }
 if(exitFade)return true;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!panel.animate)return false;
 const fade=panel.animate([{opacity:getComputedStyle(panel).opacity},{opacity:0}],{duration:500,easing:mode==='verification'?'linear':'ease-in-out',fill:'forwards'});
 exitFade=fade;
 fade.onfinish=()=>{
   if(exitFade!==fade)return;
   exitFade=null;panel.remove();visualKey='';render();enhance();
 };
 return true;
}
function verificationDraws(draws){
 const numbers=draws.slice(-5).map(draw=>draw.number);
 if(!numbers.length)return '';
 return '<section class="verification-draws" aria-label="Ultimi estratti"><strong>Ultimi estratti</strong><div>'+recentNumbers(numbers)+'</div></section>';
}
function recentNumbers(numbers){
 return Array.from(numbers).slice(-5).map(n=>'<b>'+Number(n)+'</b>').join('');
}
let visualKey='';function render(){if(!['pc','ipad','schermo'].includes(page))return;let key=JSON.stringify([state.game?.id,screen(),state.game?.prize_index,state.game?.prizes,state.game?.reusable,state.draws.map(d=>d.number),screen()==='board'?null:state.game?.screen_until]);if(page==='schermo'&&(key!==visualKey||exitFade)&&fadeOutgoingPanel(screen()))return;if(key===visualKey)return;visualKey=key;app.dataset.rendered='yes';let g=state.game,last=state.draws.at(-1)?.number,pr=current(),s=projectorMode(screen(),g);let displayedDraws=state.draws;if(page==='schermo'&&s==='board'&&g?.screen==='number'&&g.prizes.draw_pending===state.draws.length+1){last=g.prizes.roll_sequence?.at(-1);if(Number.isInteger(last))displayedDraws=[...state.draws,{number:last}]}if(page==='schermo'&&s==='number'&&el('draworb')){if(el('draworb').closest('.drawstage').dataset.key===visibleDrawKey)return;el('draworb').removeAttribute('id')}if(s==='number'&&g.prizes.draw_pending>state.draws.length)last=page==='schermo'?null:g.prizes.roll_sequence?.at(-1)??last;if(page==='schermo'){if(s==='instructions'){app.innerHTML=instructionsMarkup46();return}if(s==='verification'){app.innerHTML='<div class="center eventstage verification"><div class="questions scattered">'+Array.from({length:10},(_,i)=>'<span style="left:'+(5+i%5*19)+'%;top:'+(i<5?8:76)+'%;--qsize:'+(100+i%4*25)+'px;--qx:'+(i%2?70:-70)+'px;--qy:'+(i%3?45:-45)+'px;--qd:'+(3+i*.55)+'s;animation-delay:'+(-i*.37)+'s">?</span>').join('')+'</div><div class="verificationbox"><h1>Verifica vincita</h1><h2>'+esc(pr?.label||'')+'</h2>'+verificationDraws(state.draws)+'</div></div>';return}if(s==='finished'){app.innerHTML='<div class="center eventstage finished final78"><div class="eyebrow">CARLO.MES · TOMBOLA LIVE</div><h1>FINE PARTITA</h1><h2>'+'Grazie per aver giocato con noi!'+'</h2>'+finalStats(g)+'</div>';return}if(g?.screen==='prizes'&&!g.screen_until){app.innerHTML='<div class="center"><h1>'+esc(g.prizes.welcome_title||'Tombola Live')+'</h1><p>Preparazione della partita</p></div>';return}const boardMarkup=()=>'<div class="row boardhead"><h2>In gioco: '+esc(pr?.label||'Fine partita')+'</h2><div class="boardidentity '+(g.prizes.welcome_title?.trim()?'has-event':'')+'">'+(g.prizes.welcome_title?.trim()?'<span class="boardevent">'+esc(g.prizes.welcome_title.trim().slice(0,20))+'</span>':'')+'<strong class="boardbrand">Carlo.Mes</strong></div><h2>'+displayedDraws.length+' / 90</h2></div><div class="board">'+Array.from({length:90},(_,i)=>'<div class="ball '+(displayedDraws.some(d=>d.number===i+1)?'hit ':'')+(last===i+1?'last':'')+'">'+(i+1)+'</div>').join('')+'</div><div class="recentDraws"><span>Ultimi 5 estratti</span><div id="recentNumbers">'+recentNumbers(displayedDraws.map(d=>d.number))+'</div></div>';
if(s==='number'){
 if(!app.querySelector('.board'))app.innerHTML=boardMarkup();
 document.body.insertAdjacentHTML('beforeend','<div class="center drawstage"><div class="eyebrow">ESTRAZIONE LIVE</div><div class="draworb" id="draworb">'+(g.prizes.roll_sequence?.at(-1)??last??'—')+'</div><h2>'+esc(pr?.label||'')+'</h2></div>');
 const stage=el('draworb').closest('.drawstage');
 const drawKey=visibleDrawKey;
 stage.dataset.key=drawKey;
 stage.addEventListener('animationend',event=>{
   if(event.target!==stage||event.animationName!=='drawFade')return;
   stage.remove();
   if(drawKey!==visibleDrawKey)return;
   fadingDraw=false;visualKey='';render();
 });
 const drawnNumber=g.prizes.roll_sequence?.at(-1);
 setTimeout(()=>{
   if(!stage.isConnected||drawKey!==visibleDrawKey||!app.querySelector('.board')||!Number.isInteger(drawnNumber))return;
   const hits=new Set(displayedDraws.map(draw=>draw.number));
   hits.add(drawnNumber);
   app.querySelectorAll('.board .ball').forEach((ball,i)=>{
     ball.classList.toggle('hit',hits.has(i+1));
     ball.classList.toggle('last',i+1===drawnNumber);
   });
   app.querySelector('.boardhead h2:last-child').textContent=hits.size+' / 90';
   el('recentNumbers').innerHTML=recentNumbers(hits);
 },750);
 return;
}
app.innerHTML=!g?'<div class="center"><h1>Tombola Live</h1><p>In attesa della partita</p></div>':(s==='board'||(['confirmed','rejected'].includes(s)&&lastProjectedVerdict===g.id+'|'+(g.prizes.last_verdict?.revision??g.revision)))?boardMarkup(): '<div class="center eventstage '+s+'"><div class="eyebrow">TOMBOLA LIVE</div>'+(s==='rejected'?'<div class="resultmark bad">×</div>':s==='confirmed'?'<div class="resultmark good">✓</div>':s==='verification'?'<div class="questions scattered">'+Array.from({length:10},(_,i)=>'<span style="left:'+(i<5?5+i*19:5+(i-5)*19)+'%;top:'+(i<5?8:76)+'%;--qsize:'+(65+i%4*22)+'px;--qx:'+(i%2?45:-45)+'px;--qy:'+(i%3?30:-30)+'px;--qd:'+(3+i*.55)+'s;animation-delay:'+(-i*.37)+'s">?</span>').join('')+'</div>':'')+'<h1>'+({verification:'Verifica vincita',prizes:'I premi della serata',confirmed:'Vincita confermata!',rejected:'Vincita non valida',finished:'Fine partita'}[s]||'Tombola')+'</h1><h2>'+esc(s==='confirmed'?'Vinto il '+(sequence(g)[g.prize_index-1]?.label||'premio'):(pr?.label||''))+((s==='confirmed'||s==='rejected')&&g.prizes.last_verdict?.mode===s&&g.prizes.last_verdict?.until===g.screen_until?cardCaption(g.prizes.last_verdict.cardNumber):'')+'</h2>'+(s==='confirmed'&&g.prizes.acceptance_reason?'<p>'+esc(g.prizes.acceptance_reason)+'</p>':'')+(s==='rejected'&&g.prizes.rejection_reason?'<p style="font-size:clamp(22px,3vw,48px);max-width:85vw;text-align:center;color:#ffd58b;line-height:1.25">'+esc(g.prizes.rejection_reason)+'</p>':'')+(s==='prizes'?prizeShow(g):'')+(s==='confirmed'&&sequence(g)[g.prize_index-1]?.type==='tombola'?confettiMarkup():'')+'</div>';return}
if(s==='finished'){app.innerHTML='<div class="finishTop78"><div class="eyebrow">REGIA / '+page.toUpperCase()+'</div></div><div class="center finishReg78"><div class="eyebrow">TOMBOLA LIVE</div><h1>Partita conclusa</h1><p>La partita è terminata. Tutto pronto per iniziare una nuova partita.</p><button id="new" class="primary">Crea nuova partita</button></div>';el('new').onclick=newGame;return}app.innerHTML='<div class="row"><div><div class="eyebrow">REGIA / '+page.toUpperCase()+'</div><h1>'+(!g?'Nuova partita':esc(s==='confirmed'?'Vinto il '+(sequence(g)[g.prize_index-1]?.label||'premio'):(pr?.label||'Partita conclusa')))+'</h1></div><button id="new" '+(s==='instructions'?'disabled':'')+'>Nuova partita</button></div>'+(g?'<div class="controls"><div class="panel"><div class="eyebrow">ULTIMO NUMERO</div><div class="big">'+(last??'—')+'</div><p>'+state.draws.length+' numeri estratti</p></div><div class="panel controls"><button class="primary" id="draw" '+(!g.prizes.batch_id||s!=='board'?'disabled':'')+'>↑ Estrai</button><button id="verify" '+((!g.prizes.batch_id||!['board','verification'].includes(s)||(s==='board'&&state.draws.length<2))?'disabled':'')+'>Tab + ↓ · '+(s==='verification'?'Annulla verifica':'Verifica vincita')+'</button><div class="actions46"><button id="instructions46" '+(!['board','instructions'].includes(s)||!g.prizes.batch_id?'disabled':'')+'>↓ · Istruzioni</button><button id="prizes" '+(!g.prizes.batch_id||!['board','prizes'].includes(s)?'disabled':'')+'>Tab + ↑ · Premi</button><button id="finish" '+(g.prizes.batch_id&&s==='board'?'':'disabled')+'>Fine partita</button></div></div></div>'+chips(g)+(page==='ipad'&&s==='rejected'&&g.prizes.rejection_reason?'<div class="panel" role="status"><h2>Vincita non valida</h2><p style="font-size:20px;color:#ffd58b">'+esc(g.prizes.rejection_reason)+'</p></div>':'')+(s==='verification'?(page==='pc'?'<div class="panel waiting"><h2>Verifica vincita in corso</h2><p>Scansiona il QR della cartella con il lettore.</p></div>':'<div class="panel"><button id="cancelScan" class="cancelScan">× Annulla verifica</button><h2>Inquadra la cartella intera</h2><p>Mantienila ferma nella guida per alcuni secondi.</p><div class="row" hidden><input id="code"><button id="lookup">Controlla</button><button id="scan">Fotocamera</button></div><div id="reader"></div><div id="result"></div></div>'):''):'<p>Configura i premi per iniziare.</p>');
el('new').onclick=newGame;if(!g)return;el('finish').onclick=()=>run(()=>finishGame(false));el('instructions46').onclick=()=>run(toggleInstructions46);el('draw').onclick=()=>run(draw);el('verify').onclick=()=>run(()=>toggle('verification'));el('prizes').onclick=()=>run(()=>toggle('prizes'));if(el('cancelScan'))el('cancelScan').onclick=()=>run(()=>toggle('verification'));if(el('lookup')){el('lookup').onclick=()=>run(()=>lookup(el('code').value.trim()));el('scan').onclick=()=>run(scan)}}
function chips(g){return '<div class="prizes">'+sequence(g).map((p,i)=>'<span class="chip '+(i===g.prize_index?'active':'')+'">'+(i<g.prize_index?'✓ ':'')+esc(p.label)+'</span>').join('')+'</div>'}
function newGame(){if(screen()==='instructions')return;let d=document.createElement('dialog');d.innerHTML='<form method="dialog"><h2>Configura partita</h2>'+types.map(t=>'<label>'+t+' <input name="'+t+'" type="number" min="0" max="20" value="3" required></label>').join('')+'<div class="row"><button value="cancel">Annulla</button><button class="primary" value="start">Inizia</button></div></form>';document.body.append(d);d.showModal();d.onclose=()=>{let f=new FormData(d.querySelector('form'));if(d.returnValue==='start')run(async()=>{let prizes=Object.fromEntries(types.map(t=>[t,Number(f.get(t))]));if(!Object.values(prizes).some(Boolean))throw Error('Inserisci almeno un premio');if(state.game){if(state.game.prizes.batch_id)check(await db.from('tombola_cards').update({retired:true}).eq('batch_id',state.game.prizes.batch_id));check(await db.from('tombola_games').update({status:'finished'}).eq('id',state.game.id))}check(await db.from('tombola_games').insert({prizes,trial:false,reusable:false,screen:'prizes',screen_until:null}));await refresh();if(page==='pc')msg('In attesa del lotto da iPad');});d.remove()}}
// V2.25: accept only a complete, stable card; QR geometry locates its printed border.
function cardPose(hit,w,h,ctx){let q=qr(hit.data),m=q.getModuleCount(),z=26/(m+8),ox=106+4*z,oy=63+4*z,sz=m*z,L=hit.location,A=L.topLeftCorner,B=L.topRightCorner,C=L.bottomRightCorner,D=L.bottomLeftCorner,dx=B.x-C.x,ex=D.x-C.x,dy=B.y-C.y,ey=D.y-C.y,det=dx*ey-ex*dy;if(Math.abs(det)<.01)return null;let fx=A.x-B.x+C.x-D.x,fy=A.y-B.y+C.y-D.y,G=(fx*ey-ex*fy)/det,H=(dx*fy-fx*dy)/det;function map(x,y){let u=(x-ox)/sz,v=(y-oy)/sz,d=1+G*u+H*v;return [(A.x+(B.x-A.x+G*B.x)*u+(D.x-A.x+H*D.x)*v)/d,(A.y+(B.y-A.y+G*B.y)*u+(D.y-A.y+H*D.y)*v)/d]}let corners=[[0,0],[141.5,0],[141.5,98],[0,98]].map(p=>map(...p));if(corners.some(([x,y])=>!Number.isFinite(x+y)||x<5||y<5||x>w-5||y>h-5))return null;let cx=corners.reduce((s,p)=>s+p[0],0)/4,cy=corners.reduce((s,p)=>s+p[1],0)/4;if(Math.abs(cx-w/2)>w*.19||Math.abs(cy-h/2)>h*.19||Math.hypot(corners[1][0]-corners[0][0],corners[1][1]-corners[0][1])<w*.35)return null;let pixels=ctx.getImageData(0,0,w,h).data;function teal(x,y){let p=map(x,y),ix=Math.round(p[0]),iy=Math.round(p[1]);if(ix<0||iy<0||ix>=w||iy>=h)return false;let i=(iy*w+ix)*4;return pixels[i+1]-pixels[i]>18&&pixels[i+2]-pixels[i]>12&&pixels[i+1]<220}let edges=[t=>[8+t*125,0],t=>[8+t*125,98],t=>[0,8+t*82],t=>[141.5,8+t*82]];for(let e=0;e<4;e++){let hits=0;for(let j=0;j<16;j++){let [x,y]=edges[e](j/15);for(let d=-2;d<=2;d+=.4){if(teal(x+(e>=2?d:0),y+(e<2?d:0))){hits++;break}}}if(hits<9)return null}return corners}
async function scan(){scanCode='';if(!window.Html5Qrcode)await new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});let sc=new Html5Qrcode('reader');scanner=sc;let candidate='',first=0,last=0,count=0,accepting=false,note=document.createElement('p');note.textContent='Centra la cartella e mantienila ferma.';el('reader').after(note);try{await sc.start({facingMode:{ideal:'environment'}},{fps:25,videoConstraints:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440}}},async code=>{if(scanner!==sc||screen()!=='verification'||accepting||!note.isConnected)return;if(!parseCardQr(code))return;let now=performance.now();if(candidate!==code||now-last>550){candidate=code;first=now;count=0}last=now;count++;note.textContent='Mantieni ferma la cartella…';el('reader')?.classList.add('qr-detected');if(now-first<500||count<2)return;accepting=true;el('reader')?.classList.add('qr-acquired');await new Promise(ok=>setTimeout(ok,140));scanCode=code;try{await sc.stop();sc.clear();if(scanner!==sc||screen()!=='verification')return;scanner=null;note.remove();scanCode='';await run(()=>lookup(code))}catch(e){if(scanner===sc)scanner=null;note.remove();msg(e.message)}},()=>{if(!accepting&&performance.now()-last>550){candidate='';count=0;el('reader')?.classList.remove('qr-detected','qr-acquired');note.textContent='Centra la cartella e mantienila ferma.'}})}catch(e){if(scanner===sc)scanner=null;note.remove();throw e}}
function missingNumbers(numbers, drawn){
 const missing=numbers.filter(n=>!drawn.has(n)).sort((a,b)=>a-b);
 if(missing.length===1)return 'manca il '+missing[0];
 return 'mancano '+missing.slice(0,-1).join(', ')+' e '+missing.at(-1);
}
async function lookup(code,automatic=false,session=null){let fresh=await loadGame(),g=fresh.game;const direct=automatic&&session?.direct===true;if(!g||g.screen!==(direct?'board':'verification')||!g.prizes.batch_id||(direct&&(fresh.draws.length<2||g.revision!==session.revision)))return;if(session && (session.id!==g.id || session.until!==g.screen_until))return;const parsed=parseCardQr(code);
 if(!parsed)throw Error('Codice cartella non valido.');
 const cardNumber=parseInt(parsed.id.split('-').at(-1),16);
 const recordVerdict=patch=>change(patch,cardNumber);
 if(parsed.total!==null&&parsed.id.slice(0,8)===g.prizes.batch_id.slice(0,8)&&g.prizes.batch_count&&parsed.total!==Number(g.prizes.batch_count))throw Error('La quantità nel codice non corrisponde al lotto in gioco.');
 let c=check(await db.from('tombola_cards').select('*').eq('id',parsed.id).maybeSingle());if(!c||c.retired||c.batch_id!==g.prizes.batch_id){
 const otherLot=c ? c.batch_id!==g.prizes.batch_id : parsed.id.slice(0,8)!==g.prizes.batch_id.slice(0,8);
 const reason=otherLot?'Questa cartella appartiene a un altro lotto.':!c?'Cartella non registrata.':'Cartella ritirata.';
 if(!automatic)throw Error(reason);
 const latest=await loadGame();
 if(latest.game?.id!==g.id||latest.game.revision!==g.revision||Date.parse(g.screen_until)<=Date.now())return;
 state=latest;
 await recordVerdict({screen:'rejected',screen_until:new Date(Date.now()+4500).toISOString(),prizes:{...g.prizes,rejection_reason:reason,rejected_count:Number(g.prizes.rejected_count||0)+1}});
 return;
}let p=sequence(g)[g.prize_index];if(!p)return;let rows=c.rows.map(r=>r.filter(Boolean)),result=el('result');if(!automatic&&!result)return;function assess(f){const awardGame=scannedAwardGame(f.game,rows,f.draws),p=sequence(awardGame)[f.game.prize_index];let drawn=new Set(f.draws.map(d=>d.number)),used=i=>f.claims.some(x=>x.card_id===c.id&&x.row_number===i+1&&x.status==='accepted'),need=types.indexOf(p.type)+2,valid=rows.map((r,i)=>!used(i)&&r.filter(n=>drawn.has(n)).length>=need),row=p.type==='tombola'?null:valid.indexOf(true)+1,ok=p.type==='tombola'?rows.flat().length===15&&rows.flat().every(n=>drawn.has(n))&&!f.claims.some(x=>x.card_id===c.id&&x.prize_type==='tombola'&&x.status==='accepted'):row>0;let counts=rows.map(r=>r.filter(n=>drawn.has(n)).length),reason='';if(!ok){if(p.type==='tombola'){let total=counts.reduce((a,b)=>a+b,0);reason=total===15?'Questa cartella ha già ottenuto la tombola.':'Per la tombola '+missingNumbers(rows.flat(),drawn)+'.'}else{let blocked=counts.map((n,i)=>n>=need&&used(i)?i+1:null).filter(Boolean),available=counts.filter((n,i)=>!used(i));if(blocked.length)reason=(blocked.length===1?'La riga '+blocked[0]+' ha già ricevuto un premio.':'Le righe '+blocked.join(', ')+' hanno già ricevuto un premio.');else if(!available.length)reason='Tutte le righe di questa cartella sono già state premiate.';else if(p.type==='cinquina'){
 const best=Math.max(...available);
 reason=rows.flatMap((numbers,i)=>!used(i)&&counts[i]===best?['Riga '+(i+1)+': '+missingNumbers(numbers,drawn)+'.']:[]).join(' ');
 }else reason='Servono '+need+' numeri estratti sulla stessa riga libera; il massimo presente è '+Math.max(...available)+'.'}}return {drawn,used,row,ok,reason,awardGame,p}}async function submit(){let f=await loadGame();if(f.game?.id!==g.id||f.game.screen_until!==g.screen_until||f.game.prize_index!==g.prize_index||f.game.screen!==g.screen||f.game.revision!==g.revision||(f.game.screen_until&&Date.parse(f.game.screen_until)<=Date.now()))throw Error('Verifica non più attiva');let card=check(await db.from('tombola_cards').select('retired,batch_id').eq('id',c.id).single());if(card.retired||card.batch_id!==f.game.prizes.batch_id)throw Error('Cartella non valida');let v=assess(f);state=f;if(v.ok){check(await db.from('tombola_claims').insert({game_id:g.id,card_id:c.id,prize_index:g.prize_index,prize_type:v.p.type,row_number:v.row,status:'accepted'}));await recordVerdict({prize_index:g.prize_index+1,screen:'confirmed',...confirmationTiming(v.awardGame,v.row?'Riga '+v.row+': '+rows[v.row-1].filter(n=>v.drawn.has(n)).length+' numeri estratti.':'Tutti i 15 numeri della cartella sono stati estratti.')})}else await recordVerdict({prizes:{...f.game.prizes,rejection_reason:v.reason,rejected_count:Number(f.game.prizes.rejected_count||0)+1},screen:'rejected',screen_until:new Date(Date.now()+4500).toISOString()})}
if(automatic){await submit();return}
let v=assess(fresh);result.innerHTML='<h2>Cartella identificata</h2><p>Numeri estratti evidenziati automaticamente.</p><div class="verifyticket">'+rows.map((r,i)=>'<div class="ticketrow"><small>RIGA '+(i+1)+(v.used(i)?' · Premi già assegnati':'')+'</small>'+r.map(n=>'<button type="button" aria-disabled="true" class="'+(v.drawn.has(n)?'primary':'')+'">'+n+'</button>').join('')+'</div>').join('')+'</div><p>'+ (v.ok?'Vincita valida · '+esc(v.p.label)+(v.row?' · Riga '+v.row:''):'Vincita non valida')+'</p>'+(!v.ok?'<p style="color:#ffd58b;font-weight:600">'+esc(v.reason)+'</p>':'')+'<button id="evaluate" class="primary">'+(v.ok?'Conferma vincita':'Conferma esito negativo')+'</button>';el('evaluate').onclick=()=>run(submit)}
let remoteTab54=null;
function cancelRemoteTab54(){if(remoteTab54){clearTimeout(remoteTab54.timer);remoteTab54=null}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelRemoteTab54()});
window.addEventListener('blur',cancelRemoteTab54);
let readerText='', readerSession='';
let pendingReaderFinish=null;
document.addEventListener('keydown',e=>{
  const waitingLot=waiting72(state.game);
  const mode=screen(),dialog=document.querySelector('dialog[open]');
  const commandMode=page==='pc'&&state.game?.prizes.batch_id&&['board','instructions','prizes'].includes(mode);
  const closeOverlay=commandMode&&(mode==='instructions'||mode==='prizes');
  const direct=page==='pc'&&screen()==='board'&&state.game?.prizes.batch_id&&current()&&state.draws.length>=2;
  if(page!=='pc'||(!waitingLot&&!commandMode&&mode!=='verification')||dialog||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable=true]')){readerText='';return}
  const game=state.game, session=game.id+'|'+game.screen+'|'+game.screen_until;
  if(session!==readerSession) readerText='';
  readerSession=session;
  if(['Shift','CapsLock'].includes(e.key))return;
  if(e.key==='Backspace'){readerText=readerText.slice(0,-1);e.preventDefault();return}
  if(e.key==='Enter'&&readerText){
    const code=readerText; readerText='';
    const command=code.toUpperCase();
    const previousFinish=pendingReaderFinish;
    pendingReaderFinish=null;
    if(closeOverlay){
      e.preventDefault();e.stopImmediatePropagation();
      run(mode==='instructions'?toggleInstructions46:()=>toggle('prizes'));
      return;
    }
    if(['CMESTRAI','CMPREMI','CMISTRUZIONI','CMFINE'].includes(command)){
      e.preventDefault();e.stopImmediatePropagation();
      if(!commandMode||mode!=='board')return;
      if(command==='CMESTRAI')run(draw);
      if(command==='CMPREMI')run(()=>toggle('prizes'));
      if(command==='CMISTRUZIONI')run(toggleInstructions46);
      if(command==='CMFINE'){
        const now=performance.now();
        if(previousFinish?.id===game.id&&now<=previousFinish.until)run(()=>finishGame(true));
        else pendingReaderFinish={id:game.id,until:now+10000};
      }
      return;
    }
    if(commandMode&&(!direct||!parseCardQr(code)))return;
    e.preventDefault(); e.stopImmediatePropagation();
    if(waitingLot){
      const lot=parseLotQr(code);
      if(!lot){
        showError94('Scansiona il QR di una cartella nuova o della vecchia copertina del lotto.');return;
      }
      run(async()=>{
        const {seed,total:quantity}=lot;
        const result=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batchCards(seed,1)[0].batch_id);
        check(result);
        if(result.count!==0&&result.count!==quantity)throw Error('Quantità del lotto registrato diversa dal QR scansionato.');
        await importBatch('CMT1:'+seed+':'+quantity,result.count===quantity,game.id);
        await refresh();
      });
      return;
    }
    if(parseCardQr(code))
      run(async()=>{
        if(direct)await normalizeBoard();
        const active=state.game;
        if(!active||active.id!==game.id||active.prize_index!==game.prize_index)return;
        await lookup(code.toLowerCase(),true,{id:game.id,until:active.screen_until,direct:!!direct,revision:active.revision});
      });
    else showError94('Codice cartella incompleto o non riconosciuto. Ridigita il codice completo, trattini inclusi, e premi Invio.');
    return;
  }
  if(e.key.length===1&&(!commandMode||closeOverlay||pendingReaderFinish||/^[a-z0-9'-]$/i.test(e.key))){readerText=(readerText+e.key).slice(-128);e.preventDefault()}else readerText='';
},true);
document.addEventListener('keydown',e=>{
 if(!['pc','ipad'].includes(page)||e.target.closest?.('input,select,textarea,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
 const up=e.key==='PageUp'||e.key==='ArrowUp',down=e.key==='PageDown'||e.key==='ArrowDown';
 if(!up&&!down&&e.key!=='Tab')return;
 e.preventDefault();
 if(e.repeat)return;
 const game=state.game,mode=screen();
 if(!game?.prizes.batch_id){cancelRemoteTab54();return}
 if(e.key==='Tab'){
   cancelRemoteTab54();
   if(mode==='instructions'||mode==='prizes'){run(()=>mode==='instructions'?toggleInstructions46():toggle('prizes'));return}
   if(mode==='board'||mode==='verification')remoteTab54={id:game.id,until:performance.now()+5000,timer:setTimeout(cancelRemoteTab54,5000)};
   return;
 }
 const modified=remoteTab54?.id===game.id&&performance.now()<remoteTab54.until;
 cancelRemoteTab54();
 if(modified){
   if(up&&mode==='board')run(()=>toggle('prizes'));
   if(down&&(mode==='board'||mode==='verification'))run(()=>toggle('verification'));
   return;
 }
 if(mode==='board')run(()=>up?draw():toggleInstructions46());
 else if(down&&mode==='instructions')run(toggleInstructions46);
});
function prizeShow(g){return '<div class="prizeshow prizes68">'+types.map((t,i)=>{let all=sequence(g),total=Number(g.prizes[t]||0),done=all.slice(0,g.prize_index).filter(p=>p.type===t).length;return '<article class="'+(current()?.type===t?'currentprize':i<types.indexOf(current()?.type)||!current()?'past72':'future72')+'" style="--accent:'+['#74e8c7','#70caff','#b5a7ff','#ffc879','#ff91b5'][i]+'"><h2>'+t+'</h2><strong>'+(total-done)+'</strong><p class="available68">Disponibili</p><small>'+done+' assegnati</small></article>'}).join('')+'</div>'}
function makeCard(){let nums=Array.from({length:90},(_,i)=>i+1),rows=[];for(let i=0;i<3;i++){let row=[];for(let j=0;j<5;j++)row.push(nums.splice(Math.floor(Math.random()*nums.length),1)[0]);rows.push(row.sort((a,b)=>a-b))}return rows}
function seeded(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}}
function batchCards(seed,n){let rand=seeded(seed),out=[],seen=new Set();while(out.length<n){let nums=Array.from({length:90},(_,i)=>i+1),rows=[];for(let j=0;j<3;j++){let r=[];for(let k=0;k<5;k++)r.push(nums.splice(Math.floor(rand()*nums.length),1)[0]);rows.push(r.sort((a,b)=>a-b))}let fingerprint=rows.flat().sort((a,b)=>a-b).join('-');if(seen.has(fingerprint))continue;seen.add(fingerprint);let hex=seed.toString(16).padStart(8,'0'),idx=(out.length+1).toString(16).padStart(12,'0');out.push({id:hex+'-0000-4000-8000-'+idx,batch_id:hex+'-0000-4000-9000-000000000000',rows,fingerprint})}return out}
function allocatePrintLot(){let key='carlomes.print.lots.v1',used=JSON.parse(localStorage.getItem(key)||'[]'),available=Array.from({length:100},(_,i)=>String(i).padStart(2,'0')).filter(v=>!used.includes(v));if(!available.length)throw Error('Tutti i 100 codici lotto sono già stati utilizzati su questo browser.');let n=crypto.getRandomValues(new Uint32Array(1))[0],code=available[n%available.length];localStorage.setItem(key,JSON.stringify([...used,code]));return code}
function cards(){app.innerHTML='<div class="eyebrow">PRINT STUDIO / OFFLINE</div><h1>Le tue cartelle.</h1><p>Un lotto indipendente, pronto da stampare e importare quando vuoi.</p><div class="studio"><div class="panel"><h2>Configura il PDF</h2><p class="premium-note">A4 orizzontale · 4 cartelle per foglio · formato A6</p><label>Numero cartelle <input id="qty" type="number" min="100" max="10000" value="100"></label><p id="pages"></p><button class="primary" id="generate">Crea PDF offline</button><p id="progress"></p></div><div class="paperpreview printinfo"><div><h2>Pronte per la stampa</h2><p>4 cartelle A6 per foglio A4 orizzontale.</p><p>Importa il lotto dal QR di una qualsiasi cartella.</p></div></div></div>';let update=()=>el('pages').textContent=Math.ceil(Number(el('qty').value)/4)+' pagine';el('qty').oninput=update;update();el('generate').onclick=()=>run(async()=>{let n=Number(el('qty').value);if(!Number.isInteger(n)||n<100||n>10000)throw Error('Quantità da 100 a 10000');let shortLot=allocatePrintLot();let seed=crypto.getRandomValues(new Uint32Array(1))[0],list=batchCards(seed,n),pdf=new window.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:'a4'});function drawQR(value,x,y,size){let q=qr(value),m=q.getModuleCount(),z=size/(m+8);pdf.setFillColor(0);for(let a=0;a<m;a++)for(let b=0;b<m;b++)if(q.isDark(a,b))pdf.rect(x+(b+4)*z,y+(a+4)*z,z,z,'F')}for(let i=0;i<n;i++){if(i>0&&i%4===0)pdf.addPage();let x=(i%2)*148.5+3.5,y=Math.floor(i%4/2)*105+3.5,c=list[i];pdf.setFillColor(232,247,245);pdf.setDrawColor(53,150,145);pdf.setLineWidth(.7);pdf.roundedRect(x,y,141.5,98,5,5,'FD');pdf.setFillColor(20,108,115);pdf.roundedRect(x+2,y+2,137.5,22,4,4,'F');pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(23);pdf.text('TOMBOLA • Carlo.Mes',x+6,y+12);pdf.setFontSize(10);pdf.text('Cartella '+String(i+1).padStart(5,'0'),x+6,y+20);pdf.setTextColor(0);pdf.setDrawColor(180,195,195);c.rows.forEach((r,j)=>r.forEach((v,k)=>{pdf.setFillColor(255,255,255);pdf.roundedRect(x+6+k*19,y+26+j*17,18,16,2,2,'FD');pdf.setFontSize(33);pdf.text(String(v),x+15+k*19,y+37+j*17,{align:'center'})}));pdf.setFillColor(255);pdf.setDrawColor(53,150,145);pdf.roundedRect(x+105,y+62,28,28,2,2,'FD');const printedCode=cardQr(seed,n,i+1);drawQR(printedCode,x+106,y+63,26);pdf.setFontSize(16);pdf.text('LOTTO '+shortLot,x+6,y+88);pdf.setFontSize(9);pdf.text('ID '+seed+'   |   Codice: '+printedCode,x+6,y+94);if(i%50===0){el('progress').textContent='Creazione '+i+' / '+n;await new Promise(r=>setTimeout(r,0))}}pdf.save('Tombola-Lotto-'+shortLot+'-'+seed+'.pdf');el('progress').textContent='PDF pronto. Nessun dato inviato a Supabase.'})}
async function importBatch(token,restore=false,expectedGameId=null){let m=/^CMT1:(\d+):(\d+)$/.exec(token.trim());if(!m)throw Error('Codice lotto non valido');let seed=Number(m[1]),n=Number(m[2]);if(seed>4294967295||n<100||n>10000)throw Error('Lotto non valido');let fresh=await loadGame();if(!fresh.game||(expectedGameId!==null&&fresh.game.id!==expectedGameId)||fresh.game.screen!=='prizes'||fresh.game.screen_until||fresh.game.prizes.batch_id)throw Error('La partita non è in attesa di un lotto');state=fresh;let list=batchCards(seed,n);let batch=list[0].batch_id;let existing=check(await db.from('tombola_cards').select('id,retired').eq('batch_id',batch).limit(1));if(restore){let total=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch);check(total);if(total.count!==n)throw Error('Lotto non registrato o incompleto');check(await db.from('tombola_cards').update({retired:false}).eq('batch_id',batch));}if(existing.length){let countResult=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch).eq('retired',false);check(countResult);if(countResult.count!==n)throw Error('Lotto già usato o incompleto: ripristina il lotto prima di importarlo');await change({prizes:{...state.game.prizes,batch_id:batch,batch_count:n,started_at:new Date().toISOString()},screen:'board',screen_until:null});return}for(let i=0;i<n;i+=200){check(await db.from('tombola_cards').upsert(list.slice(i,i+200),{onConflict:'id',ignoreDuplicates:true}));msg('Importazione '+Math.min(i+200,n)+' / '+n)}msg('Lotto importato: '+n+' cartelle');await change({prizes:{...state.game.prizes,batch_id:batch,batch_count:n,started_at:new Date().toISOString()},screen:'board',screen_until:null})}
function animateOrb(){
 const orb=el('draworb'), number=state.game?.prizes.roll_sequence?.at(-1);
 if(orb && orb.closest('.drawstage')?.dataset.key===state.game.id+'|'+state.game.prizes.draw_pending && Number.isInteger(number) && orb.textContent!==String(number)) orb.textContent=String(number);
}
function enhance(){animateOrb();if(page==='ipad'&&el('scan')&&!el('scan').dataset.auto){el('scan').dataset.auto='1';if(!scanner&&!el('result')?.hasChildNodes())setTimeout(()=>el('scan')?.click(),0)}if(page==='ipad'&&state.game?.screen==='prizes'&&!state.game.screen_until&&!document.querySelector('.lotdialog')&&el('new')&&!el('importlot')){let b=document.createElement('button');b.id='importlot';b.textContent='＋ Importa lotto cartelle';b.onclick=()=>{let d=document.createElement('dialog');d.innerHTML='<h2>Importa lotto</h2><p id="lotinfo">Scansiona il QR di una cartella nuova o della vecchia copertina per riconoscere automaticamente il lotto.</p><div id="lotreader"></div><div class="row"><button id="lotnew" class="primary">Scansiona lotto</button></div>';document.body.append(d);d.className='lotdialog';d.showModal();let cam=null,reading=false;const button=el('lotnew'),info=el('lotinfo');async function stop(){if(cam){let c=cam;cam=null;try{await c.stop();c.clear()}catch{}}}function retry(message){reading=false;info.textContent=message;button.disabled=false;button.textContent='Scansiona lotto';button.onclick=start}async function start(){if(reading)return;reading=true;button.disabled=true;info.textContent='Inquadra il QR di una cartella nuova o della vecchia copertina del lotto.';try{if(!window.Html5Qrcode)await new Promise((ok,no)=>{let script=document.createElement('script');script.src='https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';script.onload=ok;script.onerror=no;document.head.append(script)});cam=new Html5Qrcode('lotreader');let accepted=false;await cam.start({facingMode:'environment'},{fps:10,qrbox:{width:220,height:220}},async token=>{const lot=parseLotQr(token);if(accepted||!cam||!lot)return;accepted=true;await stop();info.textContent='Controllo del lotto in corso…';try{let {seed,total:n}=lot;let batch=batchCards(seed,1)[0].batch_id;let result=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch);check(result);if(typeof result.count!=='number')throw Error('Impossibile verificare il lotto');if(result.count!==0&&result.count!==n)throw Error('Lotto registrato solo parzialmente o non corrispondente. Controlla il lotto.');let used=result.count===n;info.textContent=used?'Questo lotto è già stato utilizzato. Ritira tutte le cartelle distribuite in precedenza prima di riutilizzarlo.':'Questo lotto non è mai stato utilizzato.';button.textContent=used?'Riutilizza lotto':'Usalo per la prima volta';button.disabled=false;button.onclick=async()=>{button.disabled=true;info.textContent='Importazione in corso…';await run(async()=>{await importBatch('CMT1:'+seed+':'+n,used);d.close();d.remove();await refresh()});if(d.isConnected)retry('Importazione non completata. Scansiona nuovamente il lotto.')}}catch(err){retry(err.message||String(err))}})}catch(err){await stop();retry(err.message||String(err))}}button.onclick=start;d.oncancel=ev=>ev.preventDefault()};b.click()}}
new MutationObserver(enhance).observe(app,{childList:true,subtree:true});enhance();

let suspenseTimer=null, soundState='';function suspense(){if(page!=='pc')return;let mode=screen();let prior=soundState;if(!audio||audio.state!=='running')return;let phase=mode==='number'?('draw:'+state.game.id+':'+state.game.prizes.draw_pending):mode;if(phase===soundState)return;soundState=phase;clearInterval(suspenseTimer);if(!audio)return;if(phase==='waiting')return;if(mode==='instructions'){[440,554,659,880].forEach((n,i)=>tone(n,i*.13,.48,'sine'));return}if(prior==='instructions'&&mode==='board'){[880,659,554,440].forEach((n,i)=>tone(n,i*.12,.38,'sine'));return}if(mode==='number'){
 const key=state.game.id+'|'+state.game.prizes.draw_pending;
 setTimeout(()=>{if(state.game?.id+'|'+state.game?.prizes.draw_pending===key)ringDraw(key)},350);
 return;
}if(mode==='prizes'){[392,494,587,784].forEach((n,i)=>tone(n,i*.16,.42));return}if(prior==='prizes'&&mode==='board'){[784,659,523,392].forEach((n,i)=>tone(n,i*.17,.48));return}if(mode==='finished'){[523,659,784,1047].forEach((n,i)=>tone(n,i*.13,.45,'triangle'));return}if(mode==='confirmed'){[523,659,784,1047].forEach((n,i)=>tone(n,i*.11,.35));return}if(mode==='rejected'){[330,262,196,147].forEach((n,i)=>tone(n,i*.3,.65,'triangle'));return}if(mode==='verification'){verificationCue();return}return}
function verificationCue(){try{let start=audio.currentTime,notes=[[196,0,.8],[233,.38,.8],[294,.78,.85],[370,1.18,.85],[440,1.62,1.3]];for(let [freq,delay,duration] of notes){let o=audio.createOscillator(),v=audio.createGain(),t=start+delay;o.type='triangle';o.frequency.setValueAtTime(freq,t);v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.15,t+.055);v.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration)} }catch{}}
function tone(n,delay,duration,type='sine'){try{let o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+delay;o.type=type;o.frequency.value=n;v.gain.setValueAtTime(.74,t);v.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration)}catch{}}if(page==='pc'){setInterval(suspense,150);document.addEventListener('pointerdown',()=>{audio??=new AudioContext();audio.resume().then(()=>{document.querySelector('.audioenable')?.remove();soundState='';suspense()})},{once:true});let b=document.createElement('button');b.className='audioenable';b.textContent='Attiva audio';b.onclick=()=>{audio??=new AudioContext();audio.resume().then(()=>{b.remove();soundState='';suspense()})};document.body.append(b);new MutationObserver(suspense).observe(app,{childList:true});}

// V2.94: update only edited settings, using the latest revision and keeping the dialog open until confirmed.
function settingsRules94(g){
 const old=sequence(g),done=old.slice(0,g.prize_index),active=types.indexOf(old[g.prize_index]?.type);
 const waiting=g.screen==='prizes'&&!g.screen_until&&!g.prizes.batch_id;
 return {locked:t=>!waiting&&(active<0||types.indexOf(t)<active),minimum:t=>done.filter(p=>p.type===t).length};
}
function settingsPatch94(opened,g,patch,mode){
 if(!g||g.id!==opened.id||g.status==='finished'||mode==='finished')throw Error('La partita è cambiata o è terminata. Chiudi e riapri le impostazioni.');
 if(!['board','prizes','instructions'].includes(mode))throw Error('Attendi la fine dell’estrazione o della verifica, poi premi di nuovo Salva.');
 const rules=settingsRules94(g),prizes={...g.prizes};
 for(const [key,value] of Object.entries(patch)){
  const isPrize=types.includes(key),read=x=>isPrize?Number(x.prizes[key]||0):String(x.prizes[key]||'');
  if(read(g)===value)continue;
  if(read(g)!==read(opened))throw Error('Questa impostazione è stata modificata da un altro dispositivo. Chiudi e riapri per vedere i nuovi valori.');
  if(isPrize){
   if(g.prize_index!==opened.prize_index)throw Error('Nel frattempo è stato assegnato un premio. Chiudi e riapri le impostazioni.');
   if(rules.locked(key)||!Number.isInteger(value)||value<rules.minimum(key)||value>20)throw Error('Premi già assegnati non modificabili.');
  }
  prizes[key]=value;
 }
 if(!types.some(t=>Number(prizes[t])>0))throw Error('Inserisci almeno un premio.');
 return prizes;
}
async function saveGameSettings94(opened,patch){
 if(!navigator.onLine)throw Error('Connessione assente. Le modifiche sono ancora qui: riprova quando torna la connessione.');
 for(let attempt=0;attempt<3;attempt++){
  await refresh();
  if(!connectionOK)throw Error('Connessione assente. Riprova.');
  const g=state.game,prizes=settingsPatch94(opened,g,patch,screen());
  if(JSON.stringify(prizes)===JSON.stringify(g.prizes))return;
  const rows=check(await db.from('tombola_games').update({prizes,revision:g.revision+1}).eq('id',g.id).eq('revision',g.revision).eq('status','active').select());
  if(!rows.length)continue;
  if(state.game?.id===g.id&&Number(state.game.revision)<=Number(rows[0].revision))state={...state,game:rows[0]};
  await refresh().catch(()=>{});
  return;
 }
 throw Error('La partita si sta aggiornando. Premi di nuovo Salva.');
}
function wireSettings94(d,onSave,dirty=()=>true){
 const form=d.querySelector('form'),save=d.querySelector('[value=save]'),cancel=d.querySelector('[value=cancel]');
 const feedback=document.createElement('p');feedback.hidden=true;feedback.setAttribute('role','status');feedback.style.cssText='color:#ffd58b;margin:0;text-align:center;overflow-wrap:anywhere';save.parentElement===form?save.before(feedback):save.parentElement.before(feedback);
 let saving=false;
 save.type=cancel.type='button';
 const update=()=>{if(!saving){save.disabled=!dirty();feedback.hidden=true}};
 d.addEventListener('input',update);update();
 cancel.onclick=()=>{if(!saving)d.close()};
 d.oncancel=e=>{if(saving)e.preventDefault()};
 d.onclose=()=>{d.remove();if(!document.querySelector('dialog[open]')&&!scanner){render();enhance()}};
 const submit=async()=>{
  if(saving||save.disabled||!dirty())return;
  if(busy){feedback.textContent='Attendi il completamento dell’operazione in corso, poi riprova.';feedback.hidden=false;return}
  saving=true;busy=true;feedback.hidden=true;
  const buttons=[...d.querySelectorAll('button')],disabled=buttons.map(b=>b.disabled),label=save.textContent;
  const fields=[...d.querySelectorAll('input')],fieldDisabled=fields.map(n=>n.disabled);
  buttons.forEach(b=>b.disabled=true);fields.forEach(n=>n.disabled=true);save.textContent='Salvataggio…';
  try{await onSave();d.close();msg('Impostazioni salvate')}
  catch(e){feedback.textContent=e.message||String(e);feedback.hidden=false}
  finally{saving=false;busy=false;buttons.forEach((b,i)=>b.disabled=disabled[i]);fields.forEach((n,i)=>n.disabled=fieldDisabled[i]);save.textContent=label;save.disabled=!dirty()}
 };
 save.onclick=submit;form.onsubmit=e=>{e.preventDefault();submit()};
 d.showModal();
}
function settingsButton(){
 if(!['pc','ipad'].includes(page)||!state.game||screen()==='finished'||!el('new')||el('settingsgame'))return;
 const b=document.createElement('button');b.id='settingsgame';b.textContent='⚙ Impostazioni partita';el('new').after(b);
 b.onclick=()=>{
  const g=state.game,rules=settingsRules94(g),d=document.createElement('dialog');
  d.innerHTML='<form><h2>Impostazioni partita</h2><p>I premi conclusi sono bloccati.</p>'+types.map(t=>'<label>'+t+'<input type="number" name="'+t+'" min="'+rules.minimum(t)+'" max="20" value="'+Number(g.prizes[t]||0)+'" '+(rules.locked(t)?'disabled':'')+' required></label>').join('')+'<button value="cancel">Annulla</button><button class="primary" value="save" disabled>Salva modifiche</button></form>';
  document.body.append(d);
  const inputs=[...d.querySelectorAll('input')],edited=()=>Object.fromEntries(inputs.filter(n=>!rules.locked(n.name)&&Number(n.value)!==Number(g.prizes[n.name]||0)).map(n=>[n.name,Number(n.value)]));
  wireSettings94(d,()=>saveGameSettings94(g,edited()),()=>Object.keys(edited()).length>0);
 };
}

new MutationObserver(settingsButton).observe(app,{childList:true,subtree:true});settingsButton();

function steppers(){document.querySelectorAll('dialog input[type=number]').forEach(n=>{if(n.dataset.stepper)return;n.dataset.stepper='1';n.readOnly=true;n.inputMode='none';let wrap=document.createElement('span');wrap.className='stepper';n.before(wrap);wrap.append(n);for(let delta of [-1,1]){let b=document.createElement('button');b.type='button';b.textContent=delta<0?'−':'+';b.disabled=n.disabled;b.onclick=()=>{n.value=Math.max(Number(n.min),Math.min(Number(n.max),Number(n.value)+delta));n.dispatchEvent(new Event('input',{bubbles:true}))};delta<0?wrap.prepend(b):wrap.append(b)}})}new MutationObserver(steppers).observe(document.body,{childList:true,subtree:true});
function drumRoll(duration=4.8,delay=0){if(!audio)return;let rate=audio.sampleRate,len=Math.round(rate*duration),buf=audio.createBuffer(1,len,rate),data=buf.getChannelData(0),count=state.game?.prizes.roll_sequence?.length||36;for(let j=0;j<count-1;j++){let t=duration*(1-Math.pow(1-j/(count-1),1/1.65)),at=Math.round(t*rate),low=0;for(let k=0;k<rate*.11&&at+k<len;k++){let u=k/rate;low=.65*low+.35*(Math.random()*2-1);data[at+k]+=(low*.8+Math.sin(2*Math.PI*105*u)*.2)*Math.exp(-u*38)*Math.min(1,u/.004)}}let src=audio.createBufferSource(),gain=audio.createGain();src.buffer=buf;gain.gain.value=1.15;src.connect(gain);gain.connect(audio.destination);let offset=Math.max(0,(Date.now()-Date.parse(state.game.prizes.roll_start))/1000);if(offset<duration)src.start(audio.currentTime+delay,offset)}


async function finishGame(fromReader){
 const gameId=state.game?.id;
 if(!state.game?.prizes.batch_id||screen()!=='board'||(!fromReader&&!await confirmFinish()))return;
 if(state.game?.id!==gameId||screen()!=='board')return;
 await change({prizes:{...state.game.prizes,finished_at:new Date().toISOString()},screen:'finished',screen_until:null});
}
function confirmFinish(){return new Promise(resolve=>{let d=document.createElement('dialog');d.className='finishdialog';d.innerHTML='<form method="dialog"><h2>Vuoi davvero terminare la partita?</h2><p>Il pubblico vedrà la schermata finale. Non sarà possibile riprendere questa partita.</p><div class="row"><button value="no">Annulla</button><button class="primary" value="yes">Sì, termina</button></div></form>';document.body.append(d);d.addEventListener('close',()=>{let yes=d.returnValue==='yes';d.remove();resolve(yes)},{once:true});d.showModal()})}




function finalStats(g){let wins=state.claims.filter(c=>c.status==='accepted').length, rejected=Number(g.prizes.rejected_count||0),cancelled=Number(g.prizes.cancelled_count||0),ms=Date.parse(g.prizes.finished_at)-Date.parse(g.prizes.started_at||g.created_at),minutes=Math.max(0,Math.floor(ms/60000)),duration=Number.isFinite(minutes)?Math.floor(minutes/60)+' h '+minutes%60+' min':'—';return '<div class="finalstats">'+[['Durata',duration],['Numeri estratti',state.draws.length+' / 90'],['Premi assegnati',wins],['Verifiche effettuate',wins+rejected+cancelled],['Vincite rifiutate',rejected],['Numeri rimasti',90-state.draws.length]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'}
function confettiMarkup(){return '<div class="tombola-confetti" aria-hidden="true">'+Array.from({length:90},(_,i)=>'<i style="left:'+(i*37%100)+'%;--delay:'+(i%13*.12)+'s;--drift:'+((i%9-4)*24)+'px;background:'+['#54dcca','#ffd45c','#61aaff','#ff7b83','#ffffff'][i%5]+'"></i>').join('')+'</div>'}
let presenceChannel=null,presenceOnline=new Set();
function paintPresence(){let node=el('devicepresence');if(!node)return;for(let p of ['pc','ipad','schermo']){let dot=node.querySelector('[data-device="'+p+'"]');if(dot){let on=p===page||presenceOnline.has(p);dot.classList.toggle('online',on);dot.title=on?'Collegato':'Non collegato';dot.setAttribute('aria-label',p+': '+dot.title)}}}
function startPresence(){if(presenceChannel||!['pc','ipad','schermo'].includes(page))return;presenceChannel=db.channel('tombola-device-presence',{config:{presence:{key:page}}});if(page==='ipad'||page==='pc')presenceChannel.on('broadcast',{event:'draw-visibility'},({payload})=>receiveDrawCue(payload));let sync=()=>{presenceOnline=new Set(Object.entries(presenceChannel.presenceState()).filter(([k,v])=>v.length).map(([k])=>k));paintPresence()};if(page==='schermo')presenceChannel.on('broadcast',{event:'ipad-verdict'},({payload})=>{if(payload?.id===state.game?.id)refresh().catch(e=>msg(e.message))});presenceChannel.on('presence',{event:'sync'},sync).subscribe(async status=>{if(status==='SUBSCRIBED')await presenceChannel.track({device:page});else if(['CLOSED','CHANNEL_ERROR','TIMED_OUT'].includes(status)){presenceOnline.clear();paintPresence()}});window.addEventListener('pagehide',()=>presenceChannel.untrack());window.addEventListener('pageshow',()=>{if(presenceChannel.state==='joined')presenceChannel.track({device:page})})}
function extraControls(){if(!['pc','ipad'].includes(page)||!state.game||!el('new'))return;if(!el('devicepresence')){let p=document.createElement('div');p.id='devicepresence';p.innerHTML=['pc','ipad','schermo'].map((k,i)=>'<span data-device="'+k+'"><i></i>'+['PC','iPad','Proiettore'][i]+'</span>').join('');(app.querySelector('.finishTop78')||el('new').parentElement).after(p);paintPresence()}if(state.game.prizes.batch_id&&!el('lotinfo44')){let p=document.createElement('div');p.id='lotinfo44';let seed=parseInt(state.game.prizes.batch_id.split('-')[0],16);p.textContent='Lotto ID '+seed+' · '+(state.game.prizes.batch_count?state.game.prizes.batch_count+' cartelle':'Conteggio in corso…');el('devicepresence').after(p);if(!state.game.prizes.batch_count){let batch=state.game.prizes.batch_id;db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch).then(r=>{if(!r.error&&p.isConnected)p.textContent='Lotto ID '+seed+' · '+r.count+' cartelle'})}}if(screen()==='finished')return;if(!el('winlog')){let b=document.createElement('button');b.id='winlog';b.textContent='Registro vincite';el('new').after(b);b.onclick=()=>run(async()=>{let f=await loadGame();if(!f.game)return;let d=document.createElement('dialog');d.className='winlogdialog';let claims=f.claims.filter(c=>c.status==='accepted').sort((a,b)=>a.prize_index-b.prize_index),seq=sequence(f.game);d.innerHTML='<div class="loghead"><div><div class="eyebrow">CARLO.MES · REGISTRO PARTITA</div><h2>Registro vincite</h2></div><button class="logclose">Chiudi ×</button></div><div class="logstats"><div><small>Premi assegnati</small><strong>'+claims.length+'</strong></div><div><small>Premi rimanenti</small><strong>'+Math.max(0,seq.length-claims.length)+'</strong></div><div><small>Numeri estratti</small><strong>'+f.draws.length+' / 90</strong></div></div><div class="winloglist">'+types.map(t=>{let group=claims.filter(c=>c.prize_type===t);return '<section><h3>'+esc(t)+' <small>'+group.length+' / '+Number(f.game.prizes[t]||0)+'</small></h3>'+(group.length?group.map(c=>'<div class="logentry"><strong>'+esc(seq[c.prize_index]?.label||c.prize_type)+'</strong><span>Cartella '+esc(String(parseInt(c.card_id.split('-').at(-1),16)).padStart(5,'0'))+'</span><span>'+(c.row_number?'Riga '+c.row_number:'Cartella intera')+'</span><time>'+esc(new Date(c.created_at).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}))+'</time></div>').join(''):'<p>Nessuna vincita assegnata</p>')+'</section>'}).join('')+'</div><p class="logtimer">Chiusura automatica tra <span>60</span> s</p>';document.body.append(d);d.querySelector('.logclose').onclick=()=>d.close();let end=Date.now()+60000,timer=setInterval(()=>{let left=Math.max(0,Math.ceil((end-Date.now())/1000));d.querySelector('.logtimer span').textContent=left;if(!left&&d.open)d.close()},250);d.onclose=()=>{clearInterval(timer);d.remove()};d.showModal()})}if(!el('welcomeedit')&&screen()!=='finished'){let b=document.createElement('button');b.id='welcomeedit';b.textContent='Titolo evento';el('new').after(b);b.onclick=()=>{let opened=state.game,d=document.createElement('dialog');d.innerHTML='<form><h2>Titolo evento</h2><p>Massimo 20 caratteri. Lascia vuoto per mostrare solo Carlo.Mes al centro.</p><input name="title" maxlength="20" placeholder="La grande tombola di Capodanno"><div class="row"><button value="cancel">Annulla</button><button class="primary" value="save">Salva</button></div></form>';d.querySelector('input').value=state.game.prizes.welcome_title||'';if(page==='ipad'){let input=d.querySelector('input');input.readOnly=true;input.inputMode='none';input.tabIndex=-1;d.classList.add('titlekeyboard');let keyboard=document.createElement('div');keyboard.className='virtualkeyboard';let caps=true;function keys(){keyboard.replaceChildren();for(let line of ['1234567890','QWERTYUIOP','ASDFGHJKL','ZXCVBNM','ÀÈÉÌÒÙ.,!?-']){let row=document.createElement('div');for(let char of line){let b=document.createElement('button');b.type='button';b.textContent=caps?char:char.toLowerCase();b.onclick=()=>{if(input.value.length<20)input.value+=b.textContent;count.textContent=input.value.length+' / 20'};row.append(b)}keyboard.append(row)}let row=document.createElement('div');for(let [label,action] of [['Maiusc',()=>{caps=!caps;keys()}],['Spazio',()=>{if(input.value.length<20)input.value+=' '}],['⌫',()=>{input.value=input.value.slice(0,-1)}],['Cancella',()=>{input.value=''}]]){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{action();count.textContent=input.value.length+' / 20'};row.append(b)}keyboard.append(row)}let count=document.createElement('small');count.textContent=input.value.length+' / 20';input.after(count,keyboard);keys()}document.body.append(d);wireSettings94(d,()=>saveGameSettings94(opened,{welcome_title:d.querySelector('input').value.trim().slice(0,20)}))}}}
if(['pc','ipad'].includes(page)){new MutationObserver(extraControls).observe(app,{childList:true,subtree:true});extraControls()}

function setConnection44(ok){connectionOK=ok&&navigator.onLine;if(!['pc','ipad'].includes(page))return;let banner=el('connection44');if(!connectionOK){if(!banner){banner=document.createElement('div');banner.id='connection44';banner.setAttribute('role','alert');banner.textContent='Connessione interrotta · Estrazioni e conferme sospese';document.body.append(banner)}}else banner?.remove()}
if(['pc','ipad'].includes(page)){window.addEventListener('offline',()=>setConnection44(false));window.addEventListener('online',()=>refresh().catch(()=>{}));setInterval(()=>{if(!connectionOK||scanner)refresh().catch(()=>{})},5000);setConnection44(navigator.onLine)}

async function toggleInstructions46(){let f=await loadGame();state=f;let g=f.game;if(!g||!g.prizes.batch_id)return;if(screen()==='instructions'){await change({screen:'board',screen_until:null,prizes:{...g.prizes,instructions46:false}});return}if(screen()!=='board')return;await normalizeBoard();g=state.game;await change({screen:'prizes',screen_until:new Date(Date.now()+600000).toISOString(),prizes:{...g.prizes,instructions46:true}})}
function instructionsMarkup46(){let items=[['Segui il tabellone','I numeri verdi sono già usciti; quello azzurro con il bordo luminoso è l’ultimo estratto. Segna sulla tua cartella soltanto i numeri chiamati.'],['Controlla il premio in gioco','Ambo, terno, quaterna e cinquina richiedono rispettivamente 2, 3, 4 e 5 numeri sulla stessa riga. Per la tombola devono essere usciti tutti i 15 numeri.'],['Una vincita per riga','Una riga già premiata non può ottenere un altro ambo, terno, quaterna o cinquina. Le altre righe restano disponibili; la tombola è indipendente.'],['Richiedi la verifica','Quando ottieni la combinazione del premio in gioco, avvisa la regia e mostra la cartella. Attendi la verifica digitale e la conferma prima di ritirare il premio.'],['Proteggi il codice QR','Non scrivere sul QR, non coprirlo e non danneggiarlo: identifica la tua cartella. Conservala integra fino alla conclusione della partita.'],['Gioca correttamente','Ogni cartella è valida per una sola partita. Per partecipare nuovamente, occorre una nuova cartella. Il sistema verifica automaticamente la validità delle cartelle.']];return '<div class="guide48"><div class="guideTop48"><div class="eyebrow">CARLO.MES / TOMBOLA LIVE</div><h1>Come si gioca<span>.</span></h1><p>Le istruzioni per partecipare alla partita</p></div><div class="guideBody48"><div class="guideText48">'+items.map(([h,p],i)=>'<section><b class="step48">'+(i+1)+'</b><div><h2>'+h+'</h2><p>'+p+'</p></div></section>').join('')+'</div><aside class="guideArt48"><div class="legend46"><div><span class="ball">12</span><small>Non estratto</small></div><div><span class="ball hit">27</span><small>Estratto</small></div><div><span class="ball hit last">38</span><small>Ultimo</small></div></div><div class="guideCombos48">'+[['Ambo',2],['Terno',3],['Quaterna',4],['Cinquina',5],['Tombola',15]].map(([h,n])=>'<div><strong>'+h+'</strong><span>'+Array.from({length:n===15?15:5},(_,i)=>'<i class="'+(i<n?'on':'')+'"></i>').join('')+'</span></div>').join('')+'</div><div class="guideTicket48"><b>CARLO.MES · CARTELLA</b><div class="guideNums48">'+[4,21,36,52,81,8,27,42,63,89,12,38,47,68,90].map((n,i)=>'<span class="'+(i%3===0?'marked':'')+'">'+n+'</span>').join('')+'</div><div class="guideQR48"><svg viewBox="0 0 70 70" aria-hidden="true"><rect width="70" height="70" fill="white"/><g fill="#102535">'+[[5,5],[45,5],[5,45]].map(([x,y])=>'<rect x="'+x+'" y="'+y+'" width="20" height="20"/><rect x="'+(x+4)+'" y="'+(y+4)+'" width="12" height="12" fill="white"/><rect x="'+(x+7)+'" y="'+(y+7)+'" width="6" height="6"/>').join('')+Array.from({length:36},(_,i)=>i%3!==0?'<rect x="'+(30+i%6*5)+'" y="'+(30+Math.floor(i/6)*5)+'" width="4" height="4"/>':'').join('')+'</g></svg><strong>QR integro<br><small>Necessario per la verifica</small></strong></div></div></aside></div><div class="guideFoot48">Vale il premio indicato sul tabellone <span>•</span> Buon divertimento!</div></div>'}

function waiting72(g){return !!g&&g.screen==='prizes'&&!g.screen_until&&!g.prizes.batch_id}
function pcImport72(){
 if(page!=='pc')return;
 let b=el('importPC72'),d=el('dialogPC72');
 if(!waiting72(state.game)){b?.remove();if(d){d.close();d.remove();queueMicrotask(()=>{render();enhance()})}return}
 if(b||!el('settingsgame'))return;
 b=document.createElement('button');b.id='importPC72';b.textContent='Importa lotto manualmente';el('settingsgame').after(b);
 const hint=document.createElement('p');hint.textContent='Scansiona con il lettore il QR di una cartella nuova o della vecchia copertina per importare il lotto.';b.before(hint);
 b.onclick=()=>{
 if(el('dialogPC72'))return;
 let gameId=state.game.id,d=document.createElement('dialog');d.id='dialogPC72';
 d.innerHTML='<h2>Importa lotto manualmente</h2><p id="infoPC72">Inserisci il codice ID lungo stampato sulla cartella.</p><input id="seedPC72" type="text" inputmode="numeric" maxlength="10" autocomplete="off"><div id="qtyPC72" class="row"></div><div class="row"><button id="backPC72">Annulla</button><button id="nextPC72" class="primary">Continua</button></div>';
 document.body.append(d);
 let input=el('seedPC72'),info=el('infoPC72'),qty=el('qtyPC72'),next=el('nextPC72'),back=el('backPC72'),seed,count,selected=0;
 function close(){d.close();d.remove();render();enhance()}
 d.oncancel=e=>{e.preventDefault();close()};
 function edit(){
 input.hidden=false;input.readOnly=false;qty.replaceChildren();info.textContent='Inserisci il codice ID lungo stampato sulla cartella.';back.textContent='Annulla';back.onclick=close;next.textContent='Continua';next.disabled=false;
 next.onclick=()=>{if(!/^\d{1,10}$/.test(input.value)||Number(input.value)>4294967295){info.textContent='ID lotto non valido';return}seed=Number(input.value);input.readOnly=true;info.textContent='Ricontrolla il codice ID '+seed;back.textContent='Modifica';back.onclick=edit;next.textContent='Conferma';next.onclick=quantities};
 }
 async function quantities(){
 next.disabled=true;back.disabled=true;
 try{
 let result=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batchCards(seed,1)[0].batch_id);check(result);count=result.count;
 if(typeof count!=='number')throw Error('Impossibile verificare il lotto');
 if(count&&![100,200,300,400,500].includes(count))throw Error('Quantità del lotto non compatibile');
 input.hidden=true;qty.replaceChildren();selected=0;info.textContent='Seleziona il numero originale di cartelle.';
 for(let n of [100,200,300,400,500]){let k=document.createElement('button');k.textContent=n+' cartelle';k.disabled=!!count&&count!==n;k.onclick=()=>{selected=n;for(let x of qty.children)x.classList.toggle('primary',x===k);next.disabled=false};qty.append(k)}
 back.disabled=false;back.onclick=edit;next.textContent='Continua';next.onclick=confirm;
 }catch(e){info.textContent=e.message;next.disabled=false;back.disabled=false}
 }
 function confirm(){
 if(!selected)return;qty.replaceChildren();info.textContent=count?'Questo lotto è già stato utilizzato. Ritira tutte le cartelle distribuite in precedenza prima di riutilizzarlo.':'Questo lotto non è mai stato utilizzato.';next.textContent=count?'Riutilizza lotto':'Usalo per la prima volta';next.onclick=commit;
 }
 async function commit(){
 next.disabled=true;back.disabled=true;
 try{let fresh=await loadGame();if(fresh.game?.id!==gameId||!waiting72(fresh.game))throw Error('Partita non più in attesa del lotto');await importBatch('CMT1:'+seed+':'+selected,!!count);close();await refresh()}catch(e){if(d.isConnected){info.textContent=e.message;next.disabled=false;back.disabled=false}}
 }
 edit();d.showModal();
 };
}
if(page==='pc'){new MutationObserver(pcImport72).observe(app,{childList:true,subtree:true});setInterval(pcImport72,300);pcImport72()}
