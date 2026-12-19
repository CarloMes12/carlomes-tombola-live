import {db,requireOperator,login,loadGame,watchGame} from './supabase.js';
const page=document.body.dataset.page, app=document.querySelector('#app'), status=document.querySelector('#status'), types=['ambo','terno','quaterna','cinquina','tombola'];let connectionOK=navigator.onLine;let state={game:null,draws:[],claims:[]},busy=false,scanner=null,scanCode='',audio=null;
const el=(id)=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), msg=s=>status.textContent=s;
const floats=[];for(let i=0;i<10;i++){let d=document.createElement('div');d.className='float';d.innerHTML='<b>CARLO.MES · TOMBOLA</b><div class="floatgrid">'+Array.from({length:15},(_,j)=>'<span>'+((i*13+j*7)%90+1)+'</span>').join('')+'</div>';d.style.cssText='left:0;top:0;animation:none;will-change:transform';document.querySelector('#ambient').append(d);floats.push({d,x:(i%5+.5)*innerWidth/5,y:(Math.floor(i/5)+.5)*innerHeight/2,vx:(i%2?1:-1)*(22+i*2),vy:(i%3?1:-1)*(17+i),angle:(i-5)*3,spin:(i%2?1:-1)*(2+i*.4)})}let floatTime=performance.now(),floatMeasure95=0;function moveFloats(now){if(page==='ipad'&&now-floatTime<32){requestAnimationFrame(moveFloats);return}let dt=Math.min(.08,(now-floatTime)/1000);floatTime=now;let w=innerWidth,h=innerHeight;if(now-floatMeasure95>1000||!floatMeasure95){floatMeasure95=now;for(const p of floats){p.w=p.d.offsetWidth;p.h=p.d.offsetHeight}}for(let p of floats){p.x+=p.vx*dt;p.y+=p.vy*dt;let rx=p.w/2,ry=p.h/2;if(p.x<rx||p.x>w-rx){p.vx=p.x<rx?Math.abs(p.vx):-Math.abs(p.vx);p.x=Math.max(rx,Math.min(w-rx,p.x))}if(p.y<ry||p.y>h-ry){p.vy=p.y<ry?Math.abs(p.vy):-Math.abs(p.vy);p.y=Math.max(ry,Math.min(h-ry,p.y))}}for(let i=0;i<floats.length;i++)for(let j=i+1;j<floats.length;j++){let p=floats[i],q=floats[j],dx=q.x-p.x,dy=q.y-p.y,ox=(p.w+q.w)/2+8-Math.abs(dx),oy=(p.h+q.h)/2+8-Math.abs(dy);if(ox>0&&oy>0){if(ox<oy){let sign=dx>=0?1:-1;p.x-=sign*ox/2;q.x+=sign*ox/2;p.vx=-sign*Math.abs(p.vx);q.vx=sign*Math.abs(q.vx)}else{let sign=dy>=0?1:-1;p.y-=sign*oy/2;q.y+=sign*oy/2;p.vy=-sign*Math.abs(p.vy);q.vy=sign*Math.abs(q.vy)}}}for(let p of floats){p.angle+=p.spin*dt;p.d.style.transform='translate3d('+(p.x-p.w/2)+'px,'+(p.y-p.h/2)+'px,0) rotate('+p.angle+'deg)'};requestAnimationFrame(moveFloats)}requestAnimationFrame(moveFloats);
function showError94(message){const existing=el('error94');if(existing){existing.querySelector('p').textContent=message;return}const d=document.createElement('dialog');d.id='error94';d.className='finishdialog';d.setAttribute('aria-label','Attenzione');d.innerHTML='<form method="dialog"><h2>Attenzione</h2><p style="overflow-wrap:anywhere"></p><div class="row"><button class="primary">OK</button></div></form>';d.querySelector('p').textContent=message;document.body.append(d);d.addEventListener('close',()=>{d.remove();if(!document.querySelector('dialog[open]')&&!scanner&&['pc','ipad'].includes(page)){render();enhance()}},{once:true});d.showModal()}
const check=r=>{if(r.error)throw r.error;return r.data}, run=async f=>{if(busy)return;if(['pc','ipad'].includes(page)&&state.game&&!connectionOK){msg('Connessione assente: attendi la riconnessione');return}busy=true;try{await f()}catch(e){msg(e.message||String(e));showError94(e.message||String(e))}finally{busy=false}};
const sequence=g=>types.flatMap(t=>Array.from({length:Number(g.prizes[t]||0)},(_,i)=>({type:t,label:(Number(g.prizes[t])>1?(i+1)+'° ':'')+t})));
const current=()=>state.game&&sequence(state.game)[state.game.prize_index];
const screen=()=>{let g=state.game;if(!g)return 'idle';if(g.screen==='number'){const until=displayUntil98(g);return Number(g.prizes.draw_pending)>state.draws.length||!Number.isFinite(until)||Date.now()<until?'number':'board'}return g.screen_until&&Date.parse(g.screen_until)<Date.now()?'board':g.screen==='prizes'&&g.screen_until&&g.prizes.instructions46?'instructions':g.screen};

// V2.98: una timeline comune di 1000 ms per regia, audio e proiettore.
const ROLL_MS98=2000,ROLL_TICKS98=[0,50,100,155,215,280,355,440,535,640,760,880].map(ms=>ms*2),ROLL_HOLD98=2000;
let preview96=null,previewTimer96=0,revealTimer98=0,localDrawChannel98=null;
const seenDraw98=new Set();function rememberDraw98(request){seenDraw98.add(request);if(seenDraw98.size>128)seenDraw98.delete(seenDraw98.values().next().value)}
function fastRoll98(g){const start=Date.parse(g?.prizes?.roll_start);return g?.prizes?.roll_version===98&&Number.isFinite(start)&&g.prizes.roll_sequence?.length===ROLL_TICKS98.length+1&&Date.parse(g.prizes.roll_display_until)===start+ROLL_MS98+ROLL_HOLD98}
function displayUntil98(g){return Date.parse(fastRoll98(g)?g.prizes.roll_display_until:g?.screen_until)}
function previewValid96(p){
 const g=state.game;
 return !!(p&&g&&connectionOK&&g.id===p.game&&g.prizes.batch_id&&screen()==='board'&&current()&&p.position===state.draws.length+1&&p.position<=90);
}
function displayScreen96(){return previewValid96(preview96)?'number':screen()}
function clearPreview96(){clearTimeout(previewTimer96);previewTimer96=0;preview96=null}
function reconcilePreview96(){if(preview96&&!previewValid96(preview96))clearPreview96()}
function showPreview96(p,local=false){
 if(!previewValid96(p)||typeof p.request!=='string'||p.request.length>80||!Number.isInteger(Number(p.revision))||Number(p.revision)<Number(state.game.revision)-1||!Number.isFinite(p.start)||Date.now()-p.start>ROLL_MS98||p.start-Date.now()>2000||!Array.isArray(p.visual)||p.visual.length!==ROLL_TICKS98.length||p.visual.some(n=>!Number.isInteger(n)||n<1||n>90))return false;
 if(preview96||seenDraw98.has(p.request))return false;
 rememberDraw98(p.request);preview96={...p,visual:[...p.visual]};
 previewTimer96=setTimeout(()=>{if(preview96?.request!==p.request)return;clearPreview96();paintState95();suspense()},5000);
 if(local){clearTimeout(touchRelease95);touchHold95=false;touchRender95=false}
 paintState95();suspense();return true;
}
let readyResolve300, stage300, stageTimer300;
function clearStage300(){stage300?.remove();stage300=null;clearTimeout(stageTimer300)}
function stageMessage300(event,p){
 if(!p||p.game!==state.game?.id)return;
 if(event==='orb_ready300'){readyResolve300?.(p);return}
 if(page!=='schermo'||event!=='orb_prepare300'||screen()!=='board'||p.position!==state.draws.length+1)return;
 if(stage300?.dataset.request===p.request)return;
 clearStage300();const stage=document.createElement('div');stage300=stage;stage.dataset.request=p.request;
 stage.className='center drawstage';stage.style.cssText='position:fixed;inset:0;z-index:100;background:#101b28';
 stage.innerHTML='<div class="eyebrow">ESTRAZIONE LIVE</div><div class="draworb"></div><h2></h2>';stage.querySelector('h2').textContent=current()?.label||'';document.body.append(stage);
 stageTimer300=setTimeout(clearStage300,6000);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(stage300===stage&&!document.hidden)sendPreview96('orb_ready300',p)}));
}
async function waitStage300(id,position,request){
 if(!presenceOnline.has('schermo')&&presenceChannel?.state!=='joined')return;
 const connected=presenceOnline.has('schermo'),p={game:id,position,request};
 await new Promise((ok,no)=>{const timeout=setTimeout(()=>{readyResolve300=null;connected?no(Error('Il proiettore non ha confermato il cerchio. Controlla la pagina Schermo live.')):ok()},connected?4500:350);
 readyResolve300=reply=>{if(reply.request!==request)return;clearTimeout(timeout);readyResolve300=null;ok()};sendPreview96('orb_prepare300',p)});
}

function receiveDraw98(event,p){
 if(event==='orb_prepare300'||event==='orb_ready300'){stageMessage300(event,p);return}
 if(event==='draw_preview98')showPreview96(p);
 else if(event==='draw_cancel98'&&p&&typeof p.request==='string')cancelPreview96(p);
}
function sendPreview96(event,p){
 // Stesso PC: tab regia/proiettore comunicano direttamente; l'iPad usa Realtime.
 try{localDrawChannel98?.postMessage({event,payload:p})}catch{}
 if(presenceChannel?.state!=='joined')return;
 try{Promise.resolve(presenceChannel.send({type:'broadcast',event,payload:p})).catch(()=>{})}catch{}
}
function cancelPreview96(p,send=false){
 rememberDraw98(p.request);
 if(send)sendPreview96('draw_cancel98',p);
 if(preview96?.request!==p.request||preview96.game!==p.game)return;
 clearPreview96();paintState95();suspense();
}
function activeRoll98(){
 if(previewValid96(preview96))return {key:preview96.request,start:preview96.start,end:preview96.start+ROLL_MS98,visual:preview96.visual,fast:true};
 const g=state.game;
 if(!g||screen()!=='number'||!g.prizes.roll_sequence)return null;
 const start=Date.parse(g.prizes.roll_start);
 const fast=fastRoll98(g);
 return {key:fast?g.prizes.roll_request:g.id+':'+g.prizes.draw_pending,start,end:fast?start+ROLL_MS98:Date.parse(g.screen_until)-2000,visual:g.prizes.roll_sequence.slice(0,-1),fast};
}
function drawCommitted98(g){
 if(!g||g.screen!=='number')return false;
 const pos=Number(g.prizes.draw_pending),n=g.prizes.roll_sequence?.at(-1);
 return state.draws.some(d=>Number(d.position)===pos&&Number(d.number)===Number(n));
}
function revealReady98(){
 const r=activeRoll98(),g=state.game;return !!(r&&Number.isFinite(r.end)&&Date.now()>=r.end&&!preview96&&g?.screen==='number'&&(fastRoll98(g)||drawCommitted98(g)));
}
function rollIndex98(r,now){
 const duration=r.end-r.start,ms=Math.max(0,now-r.start);
 if(r.fast){let i=0;while(i+1<ROLL_TICKS98.length&&ms>=ROLL_TICKS98[i+1])i++;return i}
 return Math.min(r.visual.length-1,Math.floor(Math.min(1,ms/Math.max(1,duration))*r.visual.length));
}
function scheduleReveal98(){
 clearTimeout(revealTimer98);revealTimer98=0;
 const r=activeRoll98();if(!r)return;
 const now=Date.now(),deadlines=[r.end,!preview96?displayUntil98(state.game):NaN].filter(t=>Number.isFinite(t)&&t>now);
 if(deadlines.length)revealTimer98=setTimeout(()=>{paintState95();suspense()},Math.max(1,Math.min(...deadlines)-now+1));
}
function randomIndex98(length){
 if(!Number.isInteger(length)||length<1)throw Error('Nessun numero disponibile');
 const limit=Math.floor(4294967296/length)*length,word=new Uint32Array(1);
 do{crypto.getRandomValues(word)}while(word[0]>=limit);
 return word[0]%length;
}
function checkedPool98(g,draws){
 const numbers=new Set(),positions=new Set();
 for(const row of draws){const n=Number(row.number),p=Number(row.position);if(!Number.isInteger(n)||n<1||n>90||!Number.isInteger(p)||p<1||p>draws.length||numbers.has(n)||positions.has(p))return null;numbers.add(n);positions.add(p)}
 if(g.prizes.draw_pending!=null&&Number(g.prizes.draw_pending)!==draws.length)return null;
 return Array.from({length:90},(_,i)=>i+1).filter(n=>!numbers.has(n));
}
function chooseRoll98(pool){
 const final=pool[randomIndex98(pool.length)],visual=[];let previous=null;
 for(const _ of ROLL_TICKS98){const available=pool.length>1?pool.filter(n=>n!==previous):pool;const n=available[randomIndex98(available.length)];visual.push(n);previous=n}
 return {visual,final};
}
const qr=(s)=>{let q=window.qrcode(0,'M');q.addData(s);q.make();return q};
const sound=()=>{return;try{audio??=new AudioContext();audio.resume();let o=audio.createOscillator(),v=audio.createGain();o.connect(v);v.connect(audio.destination);o.frequency.setValueAtTime(440,audio.currentTime);o.frequency.exponentialRampToValueAtTime(880,audio.currentTime+.2);v.gain.setValueAtTime(.08,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.4);o.start();o.stop(audio.currentTime+.4)}catch{}};
if(page==='index'){app.innerHTML='<div class="eyebrow">LIVE ENTERTAINMENT SYSTEM</div><h1>La tombola.<br>Un nuovo spettacolo.</h1><p>La tua regia digitale per ogni evento.</p><div class="grid">'+[['pc','01','Regia PC','Estrazioni e premi'],['schermo','02','Schermo live','Tabellone pubblico'],['cartelle','03','Cartelle','Genera e stampa'],['qr','04','Collega iPad','QR di accesso']].map(([p,n,t,d])=>'<a class="tile" target="_blank" rel="noopener" href="'+p+'.html"><span class="eyebrow">'+n+' / LIVE</span><strong>'+t+'</strong><small>'+d+' ↗</small></a>').join('')+'</div>'}
else if(page==='qr'){app.className='center';app.innerHTML='<h1>Collega iPad</h1><div class="panel" style="background:white">'+qr(new URL('ipad.html',location.href).href).createImgTag(8,4)+'</div><p>Inquadra il codice con la fotocamera.</p>'}
else if(page==='cartelle'){cards()}else boot().catch(e=>{app.textContent=e.message;if(page!=='schermo')msg('Errore di collegamento')});
async function boot(){if(!await requireOperator()){app.innerHTML='<div class="panel"><div class="eyebrow">ACCESSO RISERVATO</div><h1>Accedi alla regia</h1><form id="login" class="row"><input type="email" name="email" placeholder="Email" required><input type="password" name="password" placeholder="Password" required><button class="primary">Accedi</button></form></div>';el('login').onsubmit=e=>{e.preventDefault();run(async()=>{let f=new FormData(e.target);await login(f.get('email'),f.get('password'));location.reload()})};return}if(page==='cartelle'){cards();return}await refresh();startPresence();if(page==='pc')newGame();watchGame(onRealtime95);setInterval(()=>{if(state.game&&displayScreen96()!=='number'&&state.game.screen_until&&Date.parse(state.game.screen_until)<Date.now()&&['schermo','pc','ipad'].includes(page)&&!document.querySelector('dialog[open]')&&!['INPUT','SELECT'].includes(document.activeElement?.tagName)&&app.dataset.expired!==state.game.screen_until){app.dataset.expired=state.game.screen_until;if(scanner){let old=scanner;scanner=null;old.stop().catch(()=>{})}render();if(['pc','ipad'].includes(page)&&state.game.screen!=='board')normalizeBoard().catch(()=>{})}},1000);setInterval(()=>{if(!document.hidden)refresh().catch(e=>msg(e.message))},2000)}
// V2.95: realtime del game/draws/claims, senza ricaricare tre tabelle ad ogni evento.
let refreshing95=null, epoch95=0;
function paintState95(){
 reconcilePreview96();scheduleReveal98();
 if(screen()!=='verification'&&scanStarting95)scanGeneration95++;
 if(scanner&&screen()!=='verification'){
  const old=scanner;scanner=null;Promise.resolve().then(()=>old.stop()).then(()=>{try{old.clear()}catch{}}).catch(()=>{});
 }
 if(!scanner&&(!el('result')?.hasChildNodes()||screen()!=='verification')&&!document.querySelector('dialog[open]')){render();if(displayScreen96()==='number')animateOrb()}
}
function mergeRows95(before,after,key){
 const merged=new Map(before.map(x=>[x[key],x]));for(const row of after)merged.set(row[key],row);return [...merged.values()];
}
function applyGame95(game){
 if(!game||game.id!==state.game?.id||Number(game.revision)<Number(state.game.revision))return false;
 if(Number(game.revision)===Number(state.game.revision)&&JSON.stringify(game)===JSON.stringify(state.game))return true;
 state={...state,game};epoch95++;paintState95();return true;
}
function onRealtime95(payload){
 const row=payload?.new,table=payload?.table;
 if(table==='tombola_games'&&row?.id===state.game?.id&&row.status==='active'){
  applyGame95(row);
 }else if(['tombola_draws','tombola_claims'].includes(table)&&row?.game_id===state.game?.id&&payload.eventType!=='DELETE'){
  if(table==='tombola_draws')state={...state,draws:mergeRows95(state.draws,[row],'number').sort((a,b)=>a.position-b.position)};
  else state={...state,claims:mergeRows95(state.claims,[row],'id')};
  epoch95++;paintState95();
 }else{
  refresh(true).then(()=>{settleDraw();suspense()}).catch(e=>msg(e.message));return;
 }
 settleDraw();suspense();
}
function refresh(force=false){
 if(!['pc','ipad','schermo'].includes(page))return Promise.resolve();
 if(refreshing95)return force?refreshing95.catch(()=>{}).then(()=>refresh()):refreshing95;
 const epoch=epoch95;
 refreshing95=(async()=>{
  let incoming;
  try{incoming=await loadGame();setConnection44(true)}catch(e){setConnection44(false);throw e}
  if(incoming.game?.id===state.game?.id&&Number(incoming.game?.revision)<Number(state.game?.revision))return;
  if(epoch!==epoch95){
   if(incoming.game?.id!==state.game?.id)return;
   incoming.draws=mergeRows95(incoming.draws,state.draws,'number').sort((a,b)=>a.position-b.position);
   incoming.claims=mergeRows95(incoming.claims,state.claims,'id');
  }
  state=incoming;paintState95();if(page!=='schermo'&&!busy)msg('Regia collegata');
 })().finally(()=>{refreshing95=null});
 return refreshing95;
}
async function change(p){
 if(!connectionOK)throw Error('Connessione assente');const g=state.game;if(!g)return;
 const rows=check(await db.from('tombola_games').update({...p,revision:Number(g.revision)+1}).eq('id',g.id).eq('revision',g.revision).select());
 if(!rows.length){await refresh(true);throw Error('Stato aggiornato da un altro dispositivo. Riprova.')}
 applyGame95(rows[0]);refresh(true).catch(()=>{});
}
async function normalizeBoard(){let g=state.game;if(g&&g.screen!=='board'&&screen()==='board'){try{await change({screen:'board',screen_until:null,...(g.prizes.instructions46?{prizes:{...g.prizes,instructions46:false}}:{})})}catch(e){await refresh();if(state.game?.screen!=='board')throw e}}}
async function draw(){
 if(!connectionOK||preview96||!state.game?.prizes.batch_id||screen()!=='board'||!current()||state.draws.length>=90)return;
 const id=state.game.id;
 if(page==='pc'){try{audio??=new AudioContext();audio.resume().then(suspense).catch(()=>{})}catch{}}
 let g=state.game,pool=checkedPool98(g,state.draws);
 if(!pool){await refresh(true);g=state.game;if(g?.id!==id||screen()!=='board'||!current())return;pool=checkedPool98(g,state.draws)}
 if(!pool||!pool.length)throw Error('Tabellone non ancora sincronizzato. Riprova.');
 const {visual,final}=chooseRoll98(pool),position=state.draws.length+1;
 const request=crypto.randomUUID?.()||String(Date.now())+'-'+Math.random();await waitStage300(id,position,request);if(state.game?.id!==id||screen()!=='board'||state.draws.length!==position-1)return;
 const p={game:id,position,revision:Number(state.game.revision),request,start:Date.now(),visual};
 if(showPreview96(p,true))sendPreview96('draw_preview98',p);
 // La regia autorizzata sceglie in modo uniforme; una sola revisione può riservare la posizione.
 // Il vecchio RPC di settle registra il risultato non appena è prenotato. La UI lo nasconde per 1 secondo.
 let accepted=false;
 try{
  for(let attempt=0;attempt<2;attempt++){
   g=state.game;
   if(g?.id!==id||screen()!=='board'||state.draws.length!==position-1||!current())break;
   const freshPool=checkedPool98(g,state.draws);
   if(!freshPool||!freshPool.includes(final))break;
   const prizes={...g.prizes,instructions46:false,roll_version:98,roll_request:p.request,roll_start:new Date(p.start).toISOString(),roll_display_until:new Date(p.start+ROLL_MS98+ROLL_HOLD98).toISOString(),roll_sequence:[...visual,final],draw_pending:position};
   const reply=await db.from('tombola_games').update({prizes,screen:'number',screen_until:new Date(p.start+ROLL_MS98).toISOString(),revision:Number(g.revision)+1}).eq('id',id).eq('revision',g.revision).eq('status','active').eq('screen',g.screen).select();
   const rows=check(reply);
   if(rows.length){accepted=true;applyGame95(rows[0]);settleDraw();break}
   await refresh(true);
   // La normalizzazione automatica può aver cambiato solo la revisione: non ripartire il rullo.
   if(state.game?.prizes.roll_request===p.request&&state.game?.id===id){accepted=true;settleDraw();break}
  }
  if(!accepted)throw Error('Partita aggiornata da un altro dispositivo. Riprova.');
 }catch(e){
  await refresh(true).catch(()=>{});
  if(state.game?.id===id&&state.game.prizes.roll_request===p.request){accepted=true;settleDraw();return}
  throw e;
 }finally{if(!accepted)cancelPreview96(p,true)}
}
let settling=false;async function settleDraw(){
 if(!connectionOK||settling||!['pc','ipad'].includes(page))return;
 const g=state.game;if(!g||g.screen!=='number'||!g.prizes.roll_sequence)return;
 if(screen()==='board'&&state.draws.length>=g.prizes.draw_pending){
  if(preview96)return;
  settling=true;try{await normalizeBoard();paintState95()}catch(e){msg(e.message)}finally{settling=false}return;
 }
 const action=!g.screen_until?'start':Date.now()>=Date.parse(g.screen_until)-2000&&state.draws.length<g.prizes.draw_pending?'settle':null;
 if(!action)return;settling=true;
 try{
  check(await db.rpc('tombola_roll',{p_game:g.id,p_action:action}));
  if(state.game?.id===g.id&&(action==='start'?!state.game.screen_until:state.draws.length<g.prizes.draw_pending)){
   if(action==='settle'&&fastRoll98(g)){
    const row=check(await db.from('tombola_draws').select('*').eq('game_id',g.id).eq('position',g.prizes.draw_pending).maybeSingle());
    if(row&&state.game?.id===g.id&&Number(row.number)===Number(g.prizes.roll_sequence.at(-1))){
     state={...state,draws:mergeRows95(state.draws,[row],'number').sort((a,b)=>a.position-b.position)};epoch95++;paintState95();
    }
   }else await refresh(true);
  }
 }
 catch(e){msg(e.message)}finally{settling=false}
}
if(['pc','ipad'].includes(page)){setInterval(settleDraw,100);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true).then(settleDraw).catch(()=>{})});}
async function toggle(s){if(!state.game?.prizes.batch_id)return;let old=screen();if(state.game.screen==='prizes'&&!state.game.screen_until)return;if(old===s){await change(s==='verification'?{prizes:{...state.game.prizes,rejection_reason:'Verifica annullata.',cancelled_count:Number(state.game.prizes.cancelled_count||0)+1},screen:'rejected',screen_until:new Date(Date.now()+4500).toISOString()}:{screen:'board',screen_until:null});return}if(old!=='board'||(s==='verification'&&state.draws.length<2))return;await change({screen:s,screen_until:new Date(Date.now()+120000).toISOString(),...(state.game.prizes.instructions46?{prizes:{...state.game.prizes,instructions46:false}}:{})});sound()}
// Non sostituire i pulsanti DOM mentre il dito è appoggiato: Safari perderebbe il click.
let touchHold95=false,touchRelease95=0,touchRender95=false;
if(page==='ipad'){
 const release=()=>{clearTimeout(touchRelease95);touchRelease95=setTimeout(()=>{touchHold95=false;if(touchRender95){touchRender95=false;paintState95()}},100)};
 document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.target.closest?.('#app button')){clearTimeout(touchRelease95);touchHold95=true;touchRelease95=setTimeout(release,1500)}},{capture:true,passive:true});
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{if(touchHold95)release()},{capture:true,passive:true});
 document.addEventListener('click',()=>{if(touchHold95)release()},{capture:true,passive:true});
}
function control95(id,fn){
 const b=el(id);if(!b)return;
 b.onclick=()=>{if(busy){msg('Comando in corso…');return}b.classList.add('sending95');b.setAttribute('aria-busy','true');msg('Comando in corso…');run(fn).finally(()=>{b.classList.remove('sending95');b.removeAttribute('aria-busy')})};
}
let visualKey='';function render(){if(!['pc','ipad','schermo'].includes(page))return;if(touchHold95){touchRender95=true;return;}let key=JSON.stringify([state.game?.id,displayScreen96(),preview96?.request,revealReady98(),state.game?.prize_index,state.game?.prizes,state.game?.reusable,state.draws.map(d=>d.number),displayScreen96()==='board'?null:state.game?.screen_until]);if(key===visualKey)return;if(page==='schermo'&&screen()!=='instructions'&&app.querySelector('.guide48')&&!app.querySelector('.guide48').classList.contains('leaving48')){app.querySelector('.guide48').classList.add('leaving48');setTimeout(()=>{visualKey='';render();enhance()},360);return}if(page==='schermo'&&app.querySelector('.guide48.leaving48')&&screen()!=='instructions'&&app.querySelector('.guide48.leaving48').getAnimations().some(a=>a.playState==='running'))return;visualKey=key;app.dataset.rendered='yes';let g=state.game,last=state.draws.at(-1)?.number,pr=current(),s=displayScreen96();if(page==='schermo'&&s==='number'&&el('draworb')){animateOrb();return}if(page==='schermo'&&s==='board'&&el('draworb')&&g?.prizes.roll_sequence){el('draworb').textContent=String(g.prizes.roll_sequence.at(-1));}if(s==='number')last=revealReady98()?g.prizes.roll_sequence.at(-1):null;if(page==='schermo'){if(s==='instructions'){app.innerHTML=instructionsMarkup46();return}if(s==='verification'){app.innerHTML='<div class="center eventstage verification"><div class="questions scattered">'+Array.from({length:10},(_,i)=>'<span style="left:'+(5+i%5*19)+'%;top:'+(i<5?8:76)+'%;--qsize:'+(100+i%4*25)+'px;--qx:'+(i%2?70:-70)+'px;--qy:'+(i%3?45:-45)+'px;--qd:'+(3+i*.55)+'s;animation-delay:'+(-i*.37)+'s">?</span>').join('')+'</div><div class="verificationbox"><h1>Verifica vincita</h1><h2>'+esc(pr?.label||'')+'</h2></div></div>';return}if(s==='finished'){app.innerHTML='<div class="center eventstage finished final78"><div class="eyebrow">CARLO.MES · TOMBOLA LIVE</div><h1>Fine partita</h1><h2>'+'Grazie per aver giocato con noi!'+'</h2>'+finalStats(g)+'</div>';return}if(g?.screen==='prizes'&&!g.screen_until){app.innerHTML='<div class="center"><h1>'+esc(g.prizes.welcome_title||'Tombola Live')+'</h1><p>Preparazione della partita</p></div>';return}app.innerHTML=!g?'<div class="center"><h1>Tombola Live</h1><p>In attesa della partita</p></div>':s==='number'?'<div class="center drawstage"><div class="eyebrow">ESTRAZIONE LIVE</div><div class="draworb" id="draworb">'+(last??'—')+'</div><h2>'+esc(pr?.label||'')+'</h2></div>':s==='board'?'<div class="row boardhead"><h2>In gioco: '+esc(pr?.label||'Fine partita')+'</h2><div class="boardidentity '+(g.prizes.welcome_title?.trim()?'has-event':'')+'">'+(g.prizes.welcome_title?.trim()?'<span class="boardevent">'+esc(g.prizes.welcome_title.trim().slice(0,20))+'</span>':'')+'<strong class="boardbrand">Carlo.Mes</strong></div><h2>'+state.draws.length+' / 90</h2></div><div class="board">'+Array.from({length:90},(_,i)=>'<div class="ball '+(state.draws.some(d=>d.number===i+1)?'hit ':'')+(last===i+1?'last':'')+'">'+(i+1)+'</div>').join('')+'</div>': '<div class="center eventstage '+s+'"><div class="eyebrow">TOMBOLA LIVE</div>'+(s==='rejected'?'<div class="resultmark bad">×</div>':s==='confirmed'?'<div class="resultmark good">✓</div>':s==='verification'?'<div class="questions scattered">'+Array.from({length:10},(_,i)=>'<span style="left:'+(i<5?5+i*19:5+(i-5)*19)+'%;top:'+(i<5?8:76)+'%;--qsize:'+(65+i%4*22)+'px;--qx:'+(i%2?45:-45)+'px;--qy:'+(i%3?30:-30)+'px;--qd:'+(3+i*.55)+'s;animation-delay:'+(-i*.37)+'s">?</span>').join('')+'</div>':'')+'<h1>'+({verification:'Verifica vincita',prizes:'I premi della serata',confirmed:'Vincita confermata!',rejected:'Vincita non valida',finished:'Fine partita'}[s]||'Tombola')+'</h1><h2>'+esc(s==='confirmed'?'Vinto il '+(sequence(g)[g.prize_index-1]?.label||'premio'):(pr?.label||''))+'</h2>'+(s==='rejected'&&g.prizes.rejection_reason?'<p style="font-size:clamp(22px,3vw,48px);max-width:85vw;text-align:center;color:#ffd58b;line-height:1.25">'+esc(g.prizes.rejection_reason)+'</p>':'')+(s==='prizes'?prizeShow(g):'')+(s==='confirmed'&&sequence(g)[g.prize_index-1]?.type==='tombola'?confettiMarkup():'')+'</div>';return}
if(s==='finished'){app.innerHTML='<div class="finishTop78"><div class="eyebrow">REGIA / '+page.toUpperCase()+'</div></div><div class="center finishReg78"><div class="eyebrow">TOMBOLA LIVE</div><h1>Partita conclusa</h1><p>La partita è terminata. Tutto pronto per iniziare una nuova partita.</p><button id="new" class="primary">Crea nuova partita</button></div>';el('new').onclick=newGame;return}app.innerHTML='<div class="row"><div><div class="eyebrow">REGIA / '+page.toUpperCase()+'</div><h1>'+(!g?'Nuova partita':esc(s==='confirmed'?'Vinto il '+(sequence(g)[g.prize_index-1]?.label||'premio'):(pr?.label||'Partita conclusa')))+'</h1></div><button id="new" '+(s==='instructions'?'disabled':'')+'>Nuova partita</button></div>'+(g?'<div class="controls"><div class="panel"><div class="eyebrow">'+(s==='number'?'ESTRAZIONE IN CORSO':'ULTIMO NUMERO')+'</div><div class="big">'+(last??'—')+'</div><p>'+(s==='number'&&!preview96&&!revealReady98()&&drawCommitted98(g)?state.draws.length-1:state.draws.length)+' numeri estratti</p></div><div class="panel controls"><button class="primary" id="draw" '+(!g.prizes.batch_id||s!=='board'?'disabled':'')+'>↑ Estrai</button><button id="verify" '+((!g.prizes.batch_id||!['board','verification'].includes(s)||(s==='board'&&state.draws.length<2))?'disabled':'')+'>↓ '+(s==='verification'?'Annulla verifica':'Verifica vincita')+'</button><div class="actions46"><button id="instructions46" '+(!['board','instructions'].includes(s)||!g.prizes.batch_id?'disabled':'')+'>Tab · Istruzioni</button><button id="prizes" '+(!g.prizes.batch_id||!['board','prizes'].includes(s)?'disabled':'')+'>Enter · Premi</button><button id="finish" '+(g.prizes.batch_id&&s==='board'?'':'disabled')+'>Fine partita</button></div></div></div>'+chips(g)+(page==='ipad'&&s==='rejected'&&g.prizes.rejection_reason?'<div class="panel" role="status"><h2>Vincita non valida</h2><p style="font-size:20px;color:#ffd58b">'+esc(g.prizes.rejection_reason)+'</p></div>':'')+(s==='verification'?(page==='pc'?'<div class="panel waiting"><h2>Verifica in corso su iPad</h2><p>Scansiona la cartella dalla regia touch. Il tabellone resta in attesa.</p></div>':'<div class="panel"><button id="cancelScan" class="cancelScan">× Annulla verifica</button><h2>Inquadra la cartella intera</h2><p>Mantienila ferma nella guida per alcuni secondi.</p><div class="row" hidden><input id="code"><button id="lookup">Controlla</button><button id="scan">Fotocamera</button></div><div id="reader"></div><div id="result"></div></div>'):''):'<p>Configura i premi per iniziare.</p>');
el('new').onclick=newGame;if(!g)return;el('finish').onclick=()=>run(async()=>{if(!state.game?.prizes.batch_id||screen()!=='board'||!await confirmFinish())return;await change({prizes:{...state.game.prizes,finished_at:new Date().toISOString()},screen:'finished',screen_until:null})});control95('instructions46',toggleInstructions46);control95('draw',draw);control95('verify',()=>toggle('verification'));control95('prizes',()=>toggle('prizes'));control95('cancelScan',()=>toggle('verification'));if(el('lookup')){el('lookup').onclick=()=>run(()=>lookup(el('code').value.trim()));el('scan').onclick=startScan95}}
function chips(g){return '<div class="prizes">'+sequence(g).map((p,i)=>'<span class="chip '+(i===g.prize_index?'active':'')+'">'+(i<g.prize_index?'✓ ':'')+esc(p.label)+'</span>').join('')+'</div>'}
function newGame(){if(screen()==='instructions')return;let d=document.createElement('dialog');d.innerHTML='<form method="dialog"><h2>Configura partita</h2>'+types.map(t=>'<label>'+t+' <input name="'+t+'" type="number" min="0" max="20" value="3" required></label>').join('')+'<div class="row"><button value="cancel">Annulla</button><button class="primary" value="start">Inizia</button></div></form>';document.body.append(d);d.showModal();d.onclose=()=>{let f=new FormData(d.querySelector('form'));if(d.returnValue==='start')run(async()=>{let prizes=Object.fromEntries(types.map(t=>[t,Number(f.get(t))]));if(!Object.values(prizes).some(Boolean))throw Error('Inserisci almeno un premio');if(state.game){if(state.game.prizes.batch_id)check(await db.from('tombola_cards').update({retired:true}).eq('batch_id',state.game.prizes.batch_id));check(await db.from('tombola_games').update({status:'finished'}).eq('id',state.game.id))}check(await db.from('tombola_games').insert({prizes,trial:false,reusable:false,screen:'prizes',screen_until:null}));await refresh(true);if(page==='pc')msg('In attesa del lotto da iPad');});d.remove()}}
// V2.25: accept only a complete, stable card; QR geometry locates its printed border.
function cardPose(hit,w,h,ctx){let q=qr(hit.data),m=q.getModuleCount(),z=26/(m+8),ox=106+4*z,oy=63+4*z,sz=m*z,L=hit.location,A=L.topLeftCorner,B=L.topRightCorner,C=L.bottomRightCorner,D=L.bottomLeftCorner,dx=B.x-C.x,ex=D.x-C.x,dy=B.y-C.y,ey=D.y-C.y,det=dx*ey-ex*dy;if(Math.abs(det)<.01)return null;let fx=A.x-B.x+C.x-D.x,fy=A.y-B.y+C.y-D.y,G=(fx*ey-ex*fy)/det,H=(dx*fy-fx*dy)/det;function map(x,y){let u=(x-ox)/sz,v=(y-oy)/sz,d=1+G*u+H*v;return [(A.x+(B.x-A.x+G*B.x)*u+(D.x-A.x+H*D.x)*v)/d,(A.y+(B.y-A.y+G*B.y)*u+(D.y-A.y+H*D.y)*v)/d]}let corners=[[0,0],[141.5,0],[141.5,98],[0,98]].map(p=>map(...p));if(corners.some(([x,y])=>!Number.isFinite(x+y)||x<5||y<5||x>w-5||y>h-5))return null;let cx=corners.reduce((s,p)=>s+p[0],0)/4,cy=corners.reduce((s,p)=>s+p[1],0)/4;if(Math.abs(cx-w/2)>w*.19||Math.abs(cy-h/2)>h*.19||Math.hypot(corners[1][0]-corners[0][0],corners[1][1]-corners[0][1])<w*.35)return null;let pixels=ctx.getImageData(0,0,w,h).data;function teal(x,y){let p=map(x,y),ix=Math.round(p[0]),iy=Math.round(p[1]);if(ix<0||iy<0||ix>=w||iy>=h)return false;let i=(iy*w+ix)*4;return pixels[i+1]-pixels[i]>18&&pixels[i+2]-pixels[i]>12&&pixels[i+1]<220}let edges=[t=>[8+t*125,0],t=>[8+t*125,98],t=>[0,8+t*82],t=>[141.5,8+t*82]];for(let e=0;e<4;e++){let hits=0;for(let j=0;j<16;j++){let [x,y]=edges[e](j/15);for(let d=-2;d<=2;d+=.4){if(teal(x+(e>=2?d:0),y+(e<2?d:0))){hits++;break}}}if(hits<9)return null}return corners}
let scanStarting95=false,scanGeneration95=0;
function startScan95(){if(scanner||screen()!=='verification')return;if(scanStarting95){const generation=scanGeneration95;setTimeout(()=>{if(generation===scanGeneration95&&screen()==='verification'&&!document.querySelector('dialog[open]'))startScan95()},100);return}scanStarting95=true;scan().catch(e=>{if(screen()==='verification'){msg(e.message||String(e));showError94(e.message||String(e))}}).finally(()=>{scanStarting95=false})}
async function scan(){const reader95=el('reader'),generation95=scanGeneration95;scanCode='';if(!window.Html5Qrcode)await new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});if(!reader95||reader95!==el('reader')||generation95!==scanGeneration95||screen()!=='verification'||document.querySelector('dialog[open]'))return;let sc=new Html5Qrcode('reader');scanner=sc;let candidate='',first=0,last=0,count=0,accepting=false,note=document.createElement('p');note.textContent='Centra la cartella e mantienila ferma.';el('reader').after(note);try{await sc.start({facingMode:{ideal:'environment'}},{fps:25,videoConstraints:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440}}},async code=>{if(scanner!==sc||screen()!=='verification'||accepting||!note.isConnected)return;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(code))return;let now=performance.now();if(candidate!==code||now-last>550){candidate=code;first=now;count=0}last=now;count++;note.textContent='Mantieni ferma la cartella…';el('reader')?.classList.add('qr-detected');if(now-first<500||count<2)return;accepting=true;el('reader')?.classList.add('qr-acquired');await new Promise(ok=>setTimeout(ok,140));scanCode=code;try{await sc.stop();sc.clear();if(scanner!==sc||screen()!=='verification')return;scanner=null;note.remove();scanCode='';await run(()=>lookup(code))}catch(e){if(scanner===sc)scanner=null;note.remove();msg(e.message)}},()=>{if(!accepting&&performance.now()-last>550){candidate='';count=0;el('reader')?.classList.remove('qr-detected','qr-acquired');note.textContent='Centra la cartella e mantienila ferma.'}});if(scanner!==sc||generation95!==scanGeneration95||screen()!=='verification'){if(scanner===sc)scanner=null;try{await sc.stop();sc.clear()}catch{}note.remove()}}catch(e){if(scanner===sc)scanner=null;note.remove();if(generation95===scanGeneration95&&screen()==='verification')throw e}}
async function lookup(code){let [fresh,cardReply]=await Promise.all([loadGame(),db.from('tombola_cards').select('*').eq('id',code).maybeSingle()]),g=fresh.game;if(!g||g.screen!=='verification'||!g.prizes.batch_id)return;let c=check(cardReply);if(!c||c.retired||c.batch_id!==g.prizes.batch_id){let reason=c&&c.batch_id!==g.prizes.batch_id?'Questa cartella appartiene a un altro lotto e non è utilizzabile per questa partita.':!c?'Cartella non registrata: non utilizzabile per questa partita.':'Cartella non più utilizzabile per questa partita.';let result=el('result');if(!result)return;result.innerHTML='<h2>Verifica non valida</h2><p style="color:#ffd58b;font-weight:600">'+esc(reason)+'</p><button id="evaluate" class="primary">Conferma esito negativo</button>';el('evaluate').onclick=()=>run(async()=>{let f=await loadGame();if(f.game?.id!==g.id||f.game.prize_index!==g.prize_index||f.game.screen!=='verification'||(f.game.screen_until&&Date.parse(f.game.screen_until)<=Date.now()))throw Error('Verifica non più attiva');state=f;await change({prizes:{...f.game.prizes,rejection_reason:reason,rejected_count:Number(f.game.prizes.rejected_count||0)+1},screen:'rejected',screen_until:new Date(Date.now()+4500).toISOString()})});return}let p=sequence(g)[g.prize_index];if(!p)return;let rows=c.rows.map(r=>r.filter(Boolean)),result=el('result');if(!result)return;function assess(f){let drawn=new Set(f.draws.map(d=>d.number)),used=i=>f.claims.some(x=>x.card_id===c.id&&x.row_number===i+1&&x.status==='accepted'),need=types.indexOf(p.type)+2,valid=rows.map((r,i)=>!used(i)&&r.filter(n=>drawn.has(n)).length>=need),row=p.type==='tombola'?null:valid.indexOf(true)+1,ok=p.type==='tombola'?rows.flat().length===15&&rows.flat().every(n=>drawn.has(n))&&!f.claims.some(x=>x.card_id===c.id&&x.prize_type==='tombola'&&x.status==='accepted'):row>0;let counts=rows.map(r=>r.filter(n=>drawn.has(n)).length),reason='';if(!ok){if(p.type==='tombola'){let total=counts.reduce((a,b)=>a+b,0);reason=total===15?'Questa cartella ha già ottenuto la tombola.':'Per la tombola mancano ancora '+(15-total)+' numeri.'}else{let blocked=counts.map((n,i)=>n>=need&&used(i)?i+1:null).filter(Boolean),available=counts.filter((n,i)=>!used(i));if(blocked.length)reason=(blocked.length===1?'La riga '+blocked[0]+' ha già ricevuto un premio.':'Le righe '+blocked.join(', ')+' hanno già ricevuto un premio.');else if(!available.length)reason='Tutte le righe di questa cartella sono già state premiate.';else reason='Servono '+need+' numeri estratti sulla stessa riga libera; il massimo presente è '+Math.max(...available)+'.'}}return {drawn,used,row,ok,reason}}let v=assess(fresh);result.innerHTML='<h2>Cartella identificata</h2><p>Numeri estratti evidenziati automaticamente.</p><div class="verifyticket">'+rows.map((r,i)=>'<div class="ticketrow"><small>RIGA '+(i+1)+(v.used(i)?' · Premi già assegnati':'')+'</small>'+r.map(n=>'<button type="button" aria-disabled="true" class="'+(v.drawn.has(n)?'primary':'')+'">'+n+'</button>').join('')+'</div>').join('')+'</div><p>'+ (v.ok?'Vincita valida'+(v.row?' · Riga '+v.row:''):'Vincita non valida')+'</p>'+(!v.ok?'<p style="color:#ffd58b;font-weight:600">'+esc(v.reason)+'</p>':'')+'<button id="evaluate" class="primary">'+(v.ok?'Conferma vincita':'Conferma esito negativo')+'</button>';el('evaluate').onclick=()=>run(async()=>{let f=await loadGame();if(f.game?.id!==g.id||f.game.prize_index!==g.prize_index||f.game.screen!=='verification'||(f.game.screen_until&&Date.parse(f.game.screen_until)<=Date.now()))throw Error('Verifica non più attiva');let card=check(await db.from('tombola_cards').select('retired,batch_id').eq('id',c.id).single());if(card.retired||card.batch_id!==f.game.prizes.batch_id)throw Error('Cartella non valida');let v=assess(f);state=f;if(v.ok){check(await db.from('tombola_claims').insert({game_id:g.id,card_id:c.id,prize_index:g.prize_index,prize_type:p.type,row_number:v.row,status:'accepted'}));await change({prize_index:g.prize_index+1,screen:'confirmed',screen_until:new Date(Date.now()+4500).toISOString()})}else await change({prizes:{...f.game.prizes,rejection_reason:v.reason,rejected_count:Number(f.game.prizes.rejected_count||0)+1},screen:'rejected',screen_until:new Date(Date.now()+4500).toISOString()})})}
let remoteTab54=null;
function cancelRemoteTab54(){if(remoteTab54){clearTimeout(remoteTab54.timer);remoteTab54=null}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelRemoteTab54()});
window.addEventListener('blur',cancelRemoteTab54);
document.addEventListener('keydown',e=>{if(!['PageUp','PageDown','Tab','Enter'].includes(e.key)||!['pc','ipad'].includes(page)||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||document.querySelector('dialog[open]'))return;e.preventDefault();if(e.repeat)return;if(!state.game?.prizes.batch_id){cancelRemoteTab54();return}let mode=displayScreen96(),id=state.game?.id;if(mode==='number'){cancelRemoteTab54();return}if(e.key==='Enter'){let pending=remoteTab54;if(pending&&mode==='board'&&pending.id===id&&performance.now()-pending.started<=600){cancelRemoteTab54();run(()=>toggle('prizes'))}return}if(e.key!=='Tab'){if(remoteTab54||mode==='instructions'||mode==='prizes')return;run(()=>e.key==='PageUp'?draw():toggle('verification'));return}if(mode==='instructions'||mode==='prizes'){cancelRemoteTab54();run(()=>mode==='instructions'?toggleInstructions46():toggle('prizes'));return}if(mode!=='board'){cancelRemoteTab54();return}if(remoteTab54)return;let pending={id,timer:null,started:performance.now()};remoteTab54=pending;pending.timer=setTimeout(()=>{if(remoteTab54!==pending)return;remoteTab54=null;if(document.hidden||document.querySelector('dialog[open]')||state.game?.id!==id||displayScreen96()!=='board')return;run(toggleInstructions46)},600)});
function prizeShow(g){return '<div class="prizeshow prizes68">'+types.map((t,i)=>{let all=sequence(g),total=Number(g.prizes[t]||0),done=all.slice(0,g.prize_index).filter(p=>p.type===t).length;return '<article class="'+(current()?.type===t?'currentprize':'')+'" style="--accent:'+['#74e8c7','#70caff','#b5a7ff','#ffc879','#ff91b5'][i]+'"><h2>'+t+'</h2><strong>'+(total-done)+'</strong><p class="available68">Disponibili</p><small>'+done+' assegnati</small></article>'}).join('')+'</div>'}
function makeCard(){let nums=Array.from({length:90},(_,i)=>i+1),rows=[];for(let i=0;i<3;i++){let row=[];for(let j=0;j<5;j++)row.push(nums.splice(Math.floor(Math.random()*nums.length),1)[0]);rows.push(row.sort((a,b)=>a-b))}return rows}
function seeded(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}}
// V2.95: il codice numerico distingue senza ambiguità i lotti ordinati dai lotti storici.
const LOT_BASE95=4294967296, LOT_MAX95=2*LOT_BASE95-1;
function lotToken95(seed,n){return (seed>=LOT_BASE95?'CMT2':'CMT1')+':'+seed+':'+n}
function parseLot95(token){
 const m=/^CMT([12]):(\d{1,10}):(\d+)$/.exec(token.trim());
 if(!m)throw Error('Codice lotto non valido');
 const seed=Number(m[2]),n=Number(m[3]);
 if(!Number.isInteger(seed)||seed<0||seed>LOT_MAX95||(seed>=LOT_BASE95)!==(m[1]==='2')||!Number.isInteger(n)||n<100||n>10000)throw Error('Lotto non valido');
 return {seed,n};
}
function batchSeed95(id){const parts=id.split('-');return parseInt(parts[0],16)+(parts[1]==='0001'?LOT_BASE95:0)}
function batchCards(seed,n){
 const sorted=seed>=LOT_BASE95,low=seed>>>0,rand=seeded(sorted?(low^0x9E3779B9):low),out=[],seen=new Set(),hex=low.toString(16).padStart(8,'0'),family=sorted?'0001':'0000';
 while(out.length<n){
  const nums=Array.from({length:90},(_,i)=>i+1),rows=[];
  for(let j=0;j<3;j++){const r=[];for(let k=0;k<5;k++)r.push(nums.splice(Math.floor(rand()*nums.length),1)[0]);rows.push(r.sort((a,b)=>a-b))}
  const ordered=rows.flat().sort((a,b)=>a-b),fingerprint=ordered.join('-');
  if(seen.has(fingerprint))continue;seen.add(fingerprint);
  const idx=(out.length+1).toString(16).padStart(12,'0');
  out.push({id:hex+'-'+family+'-4000-8000-'+idx,batch_id:hex+'-'+family+'-4000-9000-000000000000',rows:sorted?[ordered.slice(0,5),ordered.slice(5,10),ordered.slice(10,15)]:rows,fingerprint});
 }
 return out;
}
function allocatePrintLot(){let key='carlomes.print.lots.v1',used=JSON.parse(localStorage.getItem(key)||'[]'),available=Array.from({length:100},(_,i)=>String(i).padStart(2,'0')).filter(v=>!used.includes(v));if(!available.length)throw Error('Tutti i 100 codici lotto sono già stati utilizzati su questo browser.');let n=crypto.getRandomValues(new Uint32Array(1))[0],code=available[n%available.length];localStorage.setItem(key,JSON.stringify([...used,code]));return code}
function cards(){app.innerHTML='<div class="eyebrow">PRINT STUDIO / OFFLINE</div><h1>Le tue cartelle.</h1><p>Un lotto indipendente, pronto da stampare e importare quando vuoi.</p><div class="studio"><div class="panel"><h2>Configura il PDF</h2><p class="premium-note">A4 orizzontale · 4 cartelle per foglio · formato A6</p><label>Numero cartelle <input id="qty" type="number" min="100" max="10000" value="100"></label><p id="pages"></p><button class="primary" id="generate">Crea PDF offline</button><p id="progress"></p></div><div class="paperpreview printinfo"><div><h2>Pronte per la stampa</h2><p>4 cartelle A6 per foglio A4 orizzontale.</p><p>Copertina con QR del lotto · celle bianche · numeri grandi.</p></div></div></div>';let update=()=>el('pages').textContent=(Math.ceil(Number(el('qty').value)/4)+1)+' pagine incluse copertina';el('qty').oninput=update;update();el('generate').onclick=()=>run(async()=>{let n=Number(el('qty').value);if(!Number.isInteger(n)||n<100||n>10000)throw Error('Quantità da 100 a 10000');let shortLot=allocatePrintLot();let seed=LOT_BASE95+crypto.getRandomValues(new Uint32Array(1))[0],list=batchCards(seed,n),token=lotToken95(seed,n),pdf=new window.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:'a4'});function drawQR(value,x,y,size){let q=qr(value),m=q.getModuleCount(),z=size/(m+8);pdf.setFillColor(0);for(let a=0;a<m;a++)for(let b=0;b<m;b++)if(q.isDark(a,b))pdf.rect(x+(b+4)*z,y+(a+4)*z,z,z,'F')}pdf.setFillColor(232,247,245);pdf.roundedRect(8,8,281,194,8,8,'F');pdf.setFillColor(20,108,115);pdf.roundedRect(12,12,273,31,5,5,'F');pdf.setFont('helvetica','bold');pdf.setTextColor(255);pdf.setFontSize(27);pdf.text('Carlo.Mes Tombola Live',148.5,26,{align:'center'});pdf.setFontSize(12);pdf.text('LOTTO '+shortLot+' · '+n+' CARTELLE — SCANSIONA PRIMA DELLA PARTITA',148.5,38,{align:'center'});pdf.setFillColor(255);pdf.setDrawColor(53,150,145);pdf.roundedRect(85,44,126,126,5,5,'FD');drawQR(token,88,47,120);pdf.setTextColor(20,108,115);pdf.setFontSize(12);pdf.text(token,148.5,180,{align:'center'});pdf.setFontSize(10);pdf.text('Conserva questa copertina per importare il lotto dalla regia iPad.',148.5,191,{align:'center'});for(let i=0;i<n;i++){if(i%4===0)pdf.addPage();let x=(i%2)*148.5+3.5,y=Math.floor(i%4/2)*105+3.5,c=list[i];pdf.setFillColor(232,247,245);pdf.setDrawColor(53,150,145);pdf.setLineWidth(.7);pdf.roundedRect(x,y,141.5,98,5,5,'FD');pdf.setFillColor(20,108,115);pdf.roundedRect(x+2,y+2,137.5,22,4,4,'F');pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(23);pdf.text('TOMBOLA • Carlo.Mes',x+6,y+12);pdf.setFontSize(10);pdf.text('Cartella '+String(i+1).padStart(5,'0'),x+6,y+20);pdf.setTextColor(0);pdf.setDrawColor(180,195,195);c.rows.forEach((r,j)=>r.forEach((v,k)=>{pdf.setFillColor(255,255,255);pdf.roundedRect(x+6+k*19,y+26+j*17,18,16,2,2,'FD');pdf.setFontSize(33);pdf.text(String(v),x+15+k*19,y+37+j*17,{align:'center'})}));pdf.setFillColor(255);pdf.setDrawColor(53,150,145);pdf.roundedRect(x+105,y+62,28,28,2,2,'FD');drawQR(c.id,x+106,y+63,26);pdf.setFontSize(16);pdf.text('LOTTO '+shortLot,x+6,y+88);pdf.setFontSize(7);pdf.text('ID '+seed,x+6,y+94);if(i%50===0){el('progress').textContent='Creazione '+i+' / '+n;await new Promise(r=>setTimeout(r,0))}}pdf.save('Tombola-Lotto-'+shortLot+'-'+seed+'.pdf');el('progress').textContent='PDF pronto. Nessun dato inviato a Supabase.'})}
async function importBatch(token,restore=false){let {seed,n}=parseLot95(token);let fresh=await loadGame();if(!fresh.game||fresh.game.screen!=='prizes'||fresh.game.screen_until||fresh.game.prizes.batch_id)throw Error('La partita non è in attesa di un lotto');state=fresh;let list=batchCards(seed,n);let batch=list[0].batch_id;let existing=check(await db.from('tombola_cards').select('id,retired').eq('batch_id',batch).limit(1));if(restore){let total=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch);check(total);if(total.count!==n)throw Error('Lotto non registrato o incompleto');check(await db.from('tombola_cards').update({retired:false}).eq('batch_id',batch));}if(existing.length){let countResult=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch).eq('retired',false);check(countResult);if(countResult.count!==n)throw Error('Lotto già usato o incompleto: ripristina il lotto prima di importarlo');await change({prizes:{...state.game.prizes,batch_id:batch,batch_count:n,started_at:new Date().toISOString()},screen:'board',screen_until:null});return}for(let i=0;i<n;i+=200){check(await db.from('tombola_cards').upsert(list.slice(i,i+200),{onConflict:'id',ignoreDuplicates:true}));msg('Importazione '+Math.min(i+200,n)+' / '+n)}msg('Lotto importato: '+n+' cartelle');await change({prizes:{...state.game.prizes,batch_id:batch,batch_count:n,started_at:new Date().toISOString()},screen:'board',screen_until:null})}
let orbKey='',orbTimer;
function animateOrb(){
 if(page!=='schermo')return;
 const o=el('draworb'),r=activeRoll98();if(!o||!r||displayScreen96()!=='number')return;
 if(orbKey===r.key&&o.dataset.rollKey===r.key){
  if(revealReady98()){o.textContent=String(state.game.prizes.roll_sequence.at(-1));o.classList.add('revealed');clearTimeout(orbTimer)}
  return;
 }
 orbKey=r.key;o.dataset.rollKey=r.key;clearTimeout(orbTimer);
 function tick(){
  const node=el('draworb'),roll=activeRoll98();if(!node||!roll||roll.key!==orbKey||displayScreen96()!=='number')return;
  const now=Date.now(),ready=revealReady98();
  // Dopo 1s mostra solo il risultato riservato da Supabase. Se manca la conferma, il rullo si ferma comunque.
  const shown=ready?String(state.game.prizes.roll_sequence.at(-1)):Number.isFinite(roll.end)&&now>=roll.end?'…':String(roll.visual[rollIndex98(roll,now)]??'…');
  if(node.textContent!==shown)node.textContent=shown;if(stage300)clearStage300();
  if(ready){node.classList.add('revealed');return}
  if(!Number.isFinite(roll.end)||now<roll.end)orbTimer=setTimeout(tick,10);
 }
 tick();
}
let cameraAction64=false;
async function stopCamera64(){scanGeneration95++;let old=scanner;if(old){scanner=null;try{await old.stop();old.clear()}catch{}}let reader=el('reader');if(reader){let note=reader.nextElementSibling;if(note?.tagName==='P')note.remove();reader.innerHTML='';reader.classList.remove('qr-detected','qr-acquired')}scanCode=''}
function verificationTools64(){if(page!=='ipad'||screen()!=='verification'||!el('reader')||el('verifyTools64'))return;let bar=document.createElement('div');bar.id='verifyTools64';bar.innerHTML='<button type="button" id="manualCard64">Inserisci numero cartella</button><button type="button" id="restartCam64">Riavvia fotocamera</button>';el('reader').before(bar);el('restartCam64').onclick=()=>run(async()=>{if(cameraAction64)return;cameraAction64=true;try{await stopCamera64();if(screen()!=='verification')return;el('result').innerHTML='';startScan95()}finally{cameraAction64=false}});el('manualCard64').onclick=()=>run(async()=>{if(cameraAction64||document.getElementById('manualDialog64'))return;cameraAction64=true;try{await stopCamera64();if(screen()!=='verification')return;let g=state.game;let d=document.createElement('dialog');d.id='manualDialog64';d.innerHTML='<h2>Verifica manuale cartella</h2><p>Inserisci il numero progressivo stampato sulla cartella del lotto attivo. Controlla anche che il lotto stampato corrisponda.</p><div id="manualValue64" role="status" aria-label="Numero cartella">—</div><div id="manualKeys64"></div><p id="manualInfo64"></p><div class="row"><button id="manualBack64">Torna alla fotocamera</button><button id="manualConfirm64" class="primary">Verifica cartella</button></div>';document.body.append(d);let input=d.querySelector('#manualValue64'),info=d.querySelector('#manualInfo64'),digits='';for(let k of ['1','2','3','4','5','6','7','8','9','Cancella','0','⌫']){let b=document.createElement('button');b.type='button';b.textContent=k;b.onclick=()=>{digits=k==='Cancella'?'':k==='⌫'?digits.slice(0,-1):digits.length<3?digits+k:digits;input.textContent=digits||'—'};d.querySelector('#manualKeys64').append(b)}function close(){d.close();d.remove()}async function back(){close();if(screen()==='verification')startScan95()}d.querySelector('#manualBack64').onclick=()=>run(back);d.oncancel=e=>{e.preventDefault();run(back)};d.querySelector('#manualConfirm64').onclick=()=>run(async()=>{let n=Number(digits);if(!Number.isInteger(n)||n<1||n>500||n>Number(g.prizes.batch_count)){info.textContent='Numero cartella non valido per il lotto attivo.';return}let fresh=await loadGame();if(fresh.game?.id!==g.id||fresh.game.screen!=='verification'||fresh.game.prizes.batch_id!==g.prizes.batch_id){close();throw Error('Verifica non più attiva')}let id=g.prizes.batch_id.slice(0,18)+'-8000-'+n.toString(16).padStart(12,'0');close();el('result').innerHTML='';await lookup(id)});d.showModal()}finally{cameraAction64=false}})}
function enhance(){animateOrb();verificationTools64();if(page==='ipad'&&el('scan')&&!el('scan').dataset.auto){el('scan').dataset.auto='1';if(!scanner&&!el('result')?.hasChildNodes()){const target=el('scan');const start=()=>{if(target!==el('scan')||screen()!=='verification'||scanner)return;if(busy){setTimeout(start,40);return}target.click()};setTimeout(start,0)}}if(page==='ipad'&&state.game?.screen==='prizes'&&!state.game.screen_until&&!document.querySelector('.lotdialog')&&el('new')&&!el('importlot')){let b=document.createElement('button');b.id='importlot';b.textContent='＋ Importa lotto cartelle';b.onclick=()=>{let d=document.createElement('dialog');d.className='lotdialog';d.innerHTML='<h2>Importa lotto</h2><p id="lotinfo"></p><div id="lotreader" hidden></div><div id="lotmanual56" hidden><label>ID lungo del lotto<input id="lotseed56" inputmode="numeric" type="text" maxlength="10" placeholder="ID stampato sulla cartella"></label><label id="lotqtylabel56" hidden>Numero originale di cartelle<input id="lotqty56" type="number" min="100" max="10000" inputmode="numeric"></label></div><div class="row"><button id="lotnew" class="primary">Scansiona lotto</button><button id="lotmanualbutton56">Importa lotto manualmente</button></div>';document.body.append(d);document.body.classList.add('lotWaiting60');d.show();let cam=null,reading=false;const button=el('lotnew'),info=el('lotinfo'),manual=el('lotmanualbutton56'),reader=el('lotreader'),fields=el('lotmanual56'),qtylabel=el('lotqtylabel56');async function stop(){if(cam){let c=cam;cam=null;try{await c.stop();c.clear()}catch{}}reader.hidden=true}function home(message){reading=false;reader.hidden=true;fields.hidden=true;qtylabel.hidden=true;manual.hidden=false;manual.disabled=false;manual.textContent='Importa lotto manualmente';manual.onclick=manualStart;info.textContent=message||'Scansiona il QR sulla copertina del lotto. Se hai perso la copertina iniziale, inserisci il codice ID lungo del lotto mostrato sulle cartelle.';button.disabled=false;button.textContent='Scansiona lotto';button.onclick=start}function validateSeed(raw){if(!/^\d{1,10}$/.test(raw))throw Error('Inserisci il codice ID lungo, non il numero del lotto a due cifre.');let seed=Number(raw);if(!Number.isInteger(seed)||seed<0||seed>LOT_MAX95)throw Error('ID lotto non valido');return seed}async function countLot(seed){let batch=batchCards(seed,1)[0].batch_id;let result=await db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch);check(result);if(typeof result.count!=='number')throw Error('Impossibile verificare il lotto');return result.count}function confirmLot(seed,n,used){if(!Number.isInteger(n)||n<100||n>10000)throw Error('Numero di cartelle non valido');fields.hidden=true;manual.hidden=true;info.textContent=used?'Questo lotto è già stato utilizzato ('+n+' cartelle). Ritira tutte le cartelle distribuite in precedenza prima di riutilizzarlo.':'Questo lotto non è mai stato utilizzato ('+n+' cartelle).';button.textContent=used?'Riutilizza lotto':'Usalo per la prima volta';button.disabled=false;button.onclick=async()=>{button.disabled=true;info.textContent='Importazione in corso…';await run(async()=>{await importBatch(lotToken95(seed,n),used);d.close();d.remove();document.body.classList.remove('lotWaiting60');await refresh()});if(d.isConnected)home('Importazione non completata. Riprova.')}}function manualStart(){fields.hidden=false;qtylabel.hidden=true;let value='',seed;const input=el('lotseed56');input.readOnly=true;input.inputMode='none';input.value='';let panel=fields.querySelector('#lotkeys58');if(!panel){panel=document.createElement('div');panel.id='lotkeys58';fields.append(panel)}function edit(){fields.hidden=false;input.parentElement.hidden=false;panel.hidden=false;panel.innerHTML='';input.value=value;info.textContent='Inserisci il codice ID lungo stampato sulla cartella.';for(let key of ['1','2','3','4','5','6','7','8','9','Cancella','0','⌫']){let k=document.createElement('button');k.type='button';k.textContent=key;k.onclick=()=>{value=key==='Cancella'?'':key==='⌫'?value.slice(0,-1):value.length<10?value+key:value;input.value=value};panel.append(k)}manual.textContent='Indietro';manual.onclick=()=>{panel.hidden=true;home()};button.textContent='Continua';button.onclick=()=>{try{seed=validateSeed(value);review()}catch(e){info.textContent=e.message}}}function review(){panel.hidden=true;info.textContent='Ricontrolla il codice ID '+value+'. Dopo la conferma non sarà più modificabile.';manual.textContent='Modifica';manual.onclick=edit;button.textContent='Conferma';button.onclick=quantities}async function quantities(){button.disabled=true;manual.disabled=true;try{let count=await countLot(seed);input.parentElement.hidden=true;panel.hidden=false;panel.innerHTML='';info.textContent='Seleziona il numero originale di cartelle del lotto.';let selected=0;for(let n of [100,200,300,400,500]){let k=document.createElement('button');k.type='button';k.textContent=n+' cartelle';k.disabled=!!count&&count!==n;k.onclick=()=>{selected=n;for(let x of panel.children)x.classList.toggle('primary',x===k);button.disabled=false};panel.append(k)}manual.hidden=true;button.textContent='Continua';button.disabled=true;button.onclick=()=>{if(selected)confirmLot(seed,selected,!!count)};if(count&&![100,200,300,400,500].includes(count)){info.textContent='Questo lotto precedente contiene '+count+' cartelle.';button.textContent='Continua';button.disabled=false;button.onclick=()=>confirmLot(seed,count,true)}}catch(e){info.textContent=e.message;button.disabled=false;manual.disabled=false}}edit()}async function start(){if(reading)return;reading=true;button.disabled=true;manual.hidden=true;info.textContent='Inquadra il QR della copertina del lotto.';reader.hidden=false;try{if(!window.Html5Qrcode)await new Promise((ok,no)=>{let script=document.createElement('script');script.src='https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';script.onload=ok;script.onerror=no;document.head.append(script)});cam=new Html5Qrcode('lotreader');let accepted=false;await cam.start({facingMode:'environment'},{fps:10,qrbox:{width:220,height:220}},async token=>{if(accepted||!cam||!/^CMT[12]:\d+:\d+$/.test(token))return;accepted=true;await stop();info.textContent='Controllo del lotto in corso…';try{let {seed,n}=parseLot95(token),count=await countLot(seed);if(count!==0&&count!==n)throw Error('Lotto registrato solo parzialmente o non corrispondente.');confirmLot(seed,n,count===n)}catch(err){home(err.message||String(err))}})}catch(err){await stop();home(err.message||String(err))}}home();d.oncancel=ev=>ev.preventDefault();let keep=setInterval(()=>{if(d.isConnected&&(state.game?.prizes.batch_id||state.game?.screen!=='prizes')){stop().catch(()=>{});d.close();d.remove();document.body.classList.remove('lotWaiting60');render();enhance()}if(!d.isConnected){clearInterval(keep);document.body.classList.remove('lotWaiting60');return}if(!d.open){try{d.show()}catch{}}},200)};b.click()}}
new MutationObserver(enhance).observe(app,{childList:true,subtree:true});enhance();

let suspenseTimer=null,soundState='',rollSoundKey98='',rollSource98=null,rollBuffer98=null;
function stopRoll98(){if(rollSource98){try{rollSource98.stop()}catch{}rollSource98=null}}
function suspense(){
 if(page!=='pc')return;
 let mode=displayScreen96(),prior=soundState;
 if(!audio||audio.state!=='running'){stopRoll98();rollSoundKey98='';return}
 if(mode==='number'){
  const r=activeRoll98();soundState='number';
  if(r&&Number.isFinite(r.start)&&Number.isFinite(r.end)&&rollSoundKey98!==r.key){stopRoll98();rollSoundKey98=r.key;drumRoll98(r)}
  return;
 }
 if(rollSoundKey98){stopRoll98();rollSoundKey98=''}
 if(mode===soundState)return;soundState=mode;clearInterval(suspenseTimer);
 if(mode==='instructions'){[440,554,659,880].forEach((n,i)=>tone(n,i*.13,.48,'sine'));return}
 if(prior==='instructions'&&mode==='board'){[880,659,554,440].forEach((n,i)=>tone(n,i*.12,.38,'sine'));return}
 if(mode==='prizes'){[392,494,587,784].forEach((n,i)=>tone(n,i*.16,.42));return}
 if(prior==='prizes'&&mode==='board'){[784,659,523,392].forEach((n,i)=>tone(n,i*.17,.48));return}
 if(mode==='finished'){[523,659,784,1047].forEach((n,i)=>tone(n,i*.13,.45,'triangle'));return}
 if(mode==='confirmed'){[523,659,784,1047].forEach((n,i)=>tone(n,i*.11,.35));return}
 if(mode==='rejected'){[330,262,196,147].forEach((n,i)=>tone(n,i*.3,.65,'triangle'));return}
 if(mode==='verification'){verificationCue();return}
}
function verificationCue(){try{let start=audio.currentTime,notes=[[196,0,.8],[233,.38,.8],[294,.78,.85],[370,1.18,.85],[440,1.62,1.3]];for(let [freq,delay,duration] of notes){let o=audio.createOscillator(),v=audio.createGain(),t=start+delay;o.type='triangle';o.frequency.setValueAtTime(freq,t);v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.15,t+.055);v.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration)} }catch{}}
function tone(n,delay,duration,type='sine'){try{let o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+delay;o.type=type;o.frequency.value=n;v.gain.setValueAtTime(.74,t);v.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration)}catch{}}if(page==='pc'){setInterval(suspense,50);document.addEventListener('pointerdown',()=>{audio??=new AudioContext();audio.resume().then(()=>{document.querySelector('.audioenable')?.remove();soundState='';suspense()})},{once:true});let b=document.createElement('button');b.className='audioenable';b.textContent='Attiva audio';b.onclick=()=>{audio??=new AudioContext();audio.resume().then(()=>{b.remove();soundState='';suspense()})};document.body.append(b);new MutationObserver(suspense).observe(app,{childList:true});}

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
  await refresh(true);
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
function drumRoll98(r){
 if(!audio||audio.state!=='running')return;
 try{
  const rate=audio.sampleRate,duration=(r.end-r.start)/1000;if(!(duration>0)||Date.now()>=r.end)return;
  // Stessi istanti del contatore sul proiettore; il buffer termina alla fine del secondo.
  const ticks=r.fast?ROLL_TICKS98:Array.from({length:r.visual.length},(_,i)=>i*duration*1000/r.visual.length);
  let buf=r.fast&&rollBuffer98?.sampleRate===rate?rollBuffer98:null;
  if(!buf){
   const len=Math.max(1,Math.round(rate*duration));buf=audio.createBuffer(1,len,rate);const data=buf.getChannelData(0);
   for(const ms of ticks){const at=Math.round(ms*rate/1000);let low=0;
    for(let k=0;k<rate*.045&&at+k<len;k++){let t=k/rate;low=.65*low+.35*(Math.random()*2-1);data[at+k]+=(low*.8+Math.sin(2*Math.PI*105*t)*.2)*Math.exp(-t*65)*Math.min(1,t/.002)}
   }
   if(r.fast)rollBuffer98=buf;
  }
  const elapsed=(Date.now()-r.start)/1000,offset=Math.max(0,elapsed);if(offset>=duration)return;
  const src=audio.createBufferSource(),gain=audio.createGain();src.buffer=buf;gain.gain.value=1.15;src.connect(gain);gain.connect(audio.destination);rollSource98=src;
  src.onended=()=>{if(rollSource98===src)rollSource98=null};
  src.start(audio.currentTime+Math.max(0,-elapsed),offset);
 }catch{}
}

function confirmFinish(){return new Promise(resolve=>{let d=document.createElement('dialog');d.className='finishdialog';d.innerHTML='<form method="dialog"><h2>Vuoi davvero terminare la partita?</h2><p>Il pubblico vedrà la schermata finale. Non sarà possibile riprendere questa partita.</p><div class="row"><button value="no">Annulla</button><button class="primary" value="yes">Sì, termina</button></div></form>';document.body.append(d);d.addEventListener('close',()=>{let yes=d.returnValue==='yes';d.remove();resolve(yes)},{once:true});d.showModal()})}




function finalStats(g){let wins=state.claims.filter(c=>c.status==='accepted').length, rejected=Number(g.prizes.rejected_count||0),cancelled=Number(g.prizes.cancelled_count||0),ms=Date.parse(g.prizes.finished_at)-Date.parse(g.prizes.started_at||g.created_at),minutes=Math.max(0,Math.floor(ms/60000)),duration=Number.isFinite(minutes)?Math.floor(minutes/60)+' h '+minutes%60+' min':'—';return '<div class="finalstats">'+[['Durata',duration],['Numeri estratti',state.draws.length+' / 90'],['Premi assegnati',wins],['Verifiche effettuate',wins+rejected+cancelled],['Vincite rifiutate',rejected]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'}
function confettiMarkup(){return '<div class="tombola-confetti" aria-hidden="true">'+Array.from({length:90},(_,i)=>'<i style="left:'+(i*37%100)+'%;--delay:'+(i%13*.12)+'s;--drift:'+((i%9-4)*24)+'px;background:'+['#54dcca','#ffd45c','#61aaff','#ff7b83','#ffffff'][i%5]+'"></i>').join('')+'</div>'}
let presenceChannel=null,presenceOnline=new Set();
function paintPresence(){let node=el('devicepresence');if(!node)return;for(let p of ['pc','ipad','schermo']){let dot=node.querySelector('[data-device="'+p+'"]');if(dot){let on=p===page||presenceOnline.has(p);dot.classList.toggle('online',on);dot.title=on?'Collegato':'Non collegato';dot.setAttribute('aria-label',p+': '+dot.title)}}}
function startPresence(){if(presenceChannel||!['pc','ipad','schermo'].includes(page))return;try{if(typeof BroadcastChannel==='function'){localDrawChannel98=new BroadcastChannel('carlomes-tombola-draw98');localDrawChannel98.onmessage=({data})=>receiveDraw98(data?.event,data?.payload)}}catch{}presenceChannel=db.channel('tombola-device-presence',{config:{presence:{key:page}}});let sync=()=>{presenceOnline=new Set(Object.entries(presenceChannel.presenceState()).filter(([k,v])=>v.length).map(([k])=>k));paintPresence()};presenceChannel.on('presence',{event:'sync'},sync).on('broadcast',{event:'orb_prepare300'},({payload})=>receiveDraw98('orb_prepare300',payload)).on('broadcast',{event:'orb_ready300'},({payload})=>receiveDraw98('orb_ready300',payload)).on('broadcast',{event:'draw_preview98'},({payload})=>receiveDraw98('draw_preview98',payload)).on('broadcast',{event:'draw_cancel98'},({payload})=>receiveDraw98('draw_cancel98',payload)).subscribe(async status=>{if(status==='SUBSCRIBED')await presenceChannel.track({device:page});else if(['CLOSED','CHANNEL_ERROR','TIMED_OUT'].includes(status)){presenceOnline.clear();paintPresence()}});window.addEventListener('pagehide',()=>presenceChannel.untrack());window.addEventListener('pageshow',()=>{if(presenceChannel.state==='joined')presenceChannel.track({device:page})})}
function extraControls(){if(!['pc','ipad'].includes(page)||!state.game||!el('new'))return;if(!el('devicepresence')){let p=document.createElement('div');p.id='devicepresence';p.innerHTML=['pc','ipad','schermo'].map((k,i)=>'<span data-device="'+k+'"><i></i>'+['PC','iPad','Proiettore'][i]+'</span>').join('');(app.querySelector('.finishTop78')||el('new').parentElement).after(p);paintPresence()}if(state.game.prizes.batch_id&&!el('lotinfo44')){let p=document.createElement('div');p.id='lotinfo44';let seed=batchSeed95(state.game.prizes.batch_id);p.textContent='Lotto ID '+seed+' · '+(state.game.prizes.batch_count?state.game.prizes.batch_count+' cartelle':'Conteggio in corso…');el('devicepresence').after(p);if(!state.game.prizes.batch_count){let batch=state.game.prizes.batch_id;db.from('tombola_cards').select('id',{count:'exact',head:true}).eq('batch_id',batch).then(r=>{if(!r.error&&p.isConnected)p.textContent='Lotto ID '+seed+' · '+r.count+' cartelle'})}}if(screen()==='finished')return;if(!el('winlog')){let b=document.createElement('button');b.id='winlog';b.textContent='Registro vincite';el('new').after(b);b.onclick=()=>run(async()=>{let f=await loadGame();if(!f.game)return;let d=document.createElement('dialog');d.className='winlogdialog';let claims=f.claims.filter(c=>c.status==='accepted').sort((a,b)=>a.prize_index-b.prize_index),seq=sequence(f.game);d.innerHTML='<div class="loghead"><div><div class="eyebrow">CARLO.MES · REGISTRO PARTITA</div><h2>Registro vincite</h2></div><button class="logclose">Chiudi ×</button></div><div class="logstats"><div><small>Premi assegnati</small><strong>'+claims.length+'</strong></div><div><small>Premi rimanenti</small><strong>'+Math.max(0,seq.length-claims.length)+'</strong></div><div><small>Numeri estratti</small><strong>'+f.draws.length+' / 90</strong></div></div><div class="winloglist">'+types.map(t=>{let group=claims.filter(c=>c.prize_type===t);return '<section><h3>'+esc(t)+' <small>'+group.length+' / '+Number(f.game.prizes[t]||0)+'</small></h3>'+(group.length?group.map(c=>'<div class="logentry"><strong>'+esc(seq[c.prize_index]?.label||c.prize_type)+'</strong><span>Cartella '+esc(String(parseInt(c.card_id.split('-').at(-1),16)).padStart(5,'0'))+'</span><span>'+(c.row_number?'Riga '+c.row_number:'Cartella intera')+'</span><time>'+esc(new Date(c.created_at).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}))+'</time></div>').join(''):'<p>Nessuna vincita assegnata</p>')+'</section>'}).join('')+'</div><p class="logtimer">Chiusura automatica tra <span>60</span> s</p>';document.body.append(d);d.querySelector('.logclose').onclick=()=>d.close();let end=Date.now()+60000,timer=setInterval(()=>{let left=Math.max(0,Math.ceil((end-Date.now())/1000));d.querySelector('.logtimer span').textContent=left;if(!left&&d.open)d.close()},250);d.onclose=()=>{clearInterval(timer);d.remove()};d.showModal()})}if(!el('welcomeedit')&&screen()!=='finished'){let b=document.createElement('button');b.id='welcomeedit';b.textContent='Titolo evento';el('new').after(b);b.onclick=()=>{let opened=state.game,d=document.createElement('dialog');d.innerHTML='<form><h2>Titolo evento</h2><p>Massimo 20 caratteri. Lascia vuoto per mostrare solo Carlo.Mes al centro.</p><input name="title" maxlength="20" placeholder="La grande tombola di Capodanno"><div class="row"><button value="cancel">Annulla</button><button class="primary" value="save">Salva</button></div></form>';d.querySelector('input').value=state.game.prizes.welcome_title||'';if(page==='ipad'){let input=d.querySelector('input');input.readOnly=true;input.inputMode='none';input.tabIndex=-1;d.classList.add('titlekeyboard');let keyboard=document.createElement('div');keyboard.className='virtualkeyboard';let caps=true;function keys(){keyboard.replaceChildren();for(let line of ['1234567890','QWERTYUIOP','ASDFGHJKL','ZXCVBNM','ÀÈÉÌÒÙ.,!?-']){let row=document.createElement('div');for(let char of line){let b=document.createElement('button');b.type='button';b.textContent=caps?char:char.toLowerCase();b.onclick=()=>{if(input.value.length<20)input.value+=b.textContent;count.textContent=input.value.length+' / 20'};row.append(b)}keyboard.append(row)}let row=document.createElement('div');for(let [label,action] of [['Maiusc',()=>{caps=!caps;keys()}],['Spazio',()=>{if(input.value.length<20)input.value+=' '}],['⌫',()=>{input.value=input.value.slice(0,-1)}],['Cancella',()=>{input.value=''}]]){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{action();count.textContent=input.value.length+' / 20'};row.append(b)}keyboard.append(row)}let count=document.createElement('small');count.textContent=input.value.length+' / 20';input.after(count,keyboard);keys()}document.body.append(d);wireSettings94(d,()=>saveGameSettings94(opened,{welcome_title:d.querySelector('input').value.trim().slice(0,20)}))}}}
if(['pc','ipad'].includes(page)){new MutationObserver(extraControls).observe(app,{childList:true,subtree:true});extraControls()}

function setConnection44(ok){connectionOK=ok&&navigator.onLine;if(!['pc','ipad'].includes(page))return;let banner=el('connection44');if(!connectionOK){if(!banner){banner=document.createElement('div');banner.id='connection44';banner.setAttribute('role','alert');banner.textContent='Connessione interrotta · Estrazioni e conferme sospese';document.body.append(banner)}}else banner?.remove()}
if(['pc','ipad'].includes(page)){window.addEventListener('offline',()=>setConnection44(false));window.addEventListener('online',()=>refresh().catch(()=>{}));setConnection44(navigator.onLine)}

async function toggleInstructions46(){let g=state.game;if(!g||!g.prizes.batch_id)return;if(screen()==='instructions'){await change({screen:'board',screen_until:null,prizes:{...g.prizes,instructions46:false}});return}if(screen()!=='board')return;await change({screen:'prizes',screen_until:new Date(Date.now()+600000).toISOString(),prizes:{...g.prizes,instructions46:true}})}
function instructionsMarkup46(){let items=[['Segui il tabellone','I numeri verdi sono già usciti; quello azzurro con il bordo luminoso è l’ultimo estratto. Segna sulla tua cartella soltanto i numeri chiamati.'],['Controlla il premio in gioco','Ambo, terno, quaterna e cinquina richiedono rispettivamente 2, 3, 4 e 5 numeri sulla stessa riga. Per la tombola devono essere usciti tutti i 15 numeri.'],['Una vincita per riga','Una riga già premiata non può ottenere un altro ambo, terno, quaterna o cinquina. Le altre righe restano disponibili; la tombola è indipendente.'],['Richiedi la verifica','Quando ottieni la combinazione del premio in gioco, avvisa la regia e mostra la cartella. Attendi la verifica digitale e la conferma prima di ritirare il premio.'],['Proteggi il codice QR','Non scrivere sul QR, non coprirlo e non danneggiarlo: identifica la tua cartella. Conservala integra fino alla conclusione della partita.'],['Gioca correttamente','Ogni cartella è valida per una sola partita. Per partecipare nuovamente, occorre una nuova cartella. Il sistema verifica automaticamente la validità delle cartelle.']];return '<div class="guide48"><div class="guideTop48"><div class="eyebrow">CARLO.MES / TOMBOLA LIVE</div><h1>Come si gioca<span>.</span></h1><p>Le istruzioni per partecipare alla partita</p></div><div class="guideBody48"><div class="guideText48">'+items.map(([h,p],i)=>'<section><b class="step48">'+(i+1)+'</b><div><h2>'+h+'</h2><p>'+p+'</p></div></section>').join('')+'</div><aside class="guideArt48"><div class="legend46"><div><span class="ball">12</span><small>Non estratto</small></div><div><span class="ball hit">27</span><small>Estratto</small></div><div><span class="ball hit last">38</span><small>Ultimo</small></div></div><div class="guideCombos48">'+[['Ambo',2],['Terno',3],['Quaterna',4],['Cinquina',5],['Tombola',15]].map(([h,n])=>'<div><strong>'+h+'</strong><span>'+Array.from({length:n===15?15:5},(_,i)=>'<i class="'+(i<n?'on':'')+'"></i>').join('')+'</span></div>').join('')+'</div><div class="guideTicket48"><b>CARLO.MES · CARTELLA</b><div class="guideNums48">'+[4,21,36,52,81,8,27,42,63,89,12,38,47,68,90].map((n,i)=>'<span class="'+(i%3===0?'marked':'')+'">'+n+'</span>').join('')+'</div><div class="guideQR48"><svg viewBox="0 0 70 70" aria-hidden="true"><rect width="70" height="70" fill="white"/><g fill="#102535">'+[[5,5],[45,5],[5,45]].map(([x,y])=>'<rect x="'+x+'" y="'+y+'" width="20" height="20"/><rect x="'+(x+4)+'" y="'+(y+4)+'" width="12" height="12" fill="white"/><rect x="'+(x+7)+'" y="'+(y+7)+'" width="6" height="6"/>').join('')+Array.from({length:36},(_,i)=>i%3!==0?'<rect x="'+(30+i%6*5)+'" y="'+(30+Math.floor(i/6)*5)+'" width="4" height="4"/>':'').join('')+'</g></svg><strong>QR integro<br><small>Necessario per la verifica</small></strong></div></div></aside></div><div class="guideFoot48">Vale il premio indicato sul tabellone <span>•</span> Buon divertimento!</div></div>'}
