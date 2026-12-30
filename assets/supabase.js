import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
export const db = createClient('https://vleaualbeixirkimdhqk.supabase.co','sb_publishable_P6BoD39uJAgyT7mCL93SuA_AXkZ2JDX');
export async function requireOperator(){
 const {data:{session},error}=await db.auth.getSession();
 if(error) throw error;
 if(!session) return null;
 const {data,error:err}=await db.rpc('tombola_is_operator');
 if(err) throw err;
 return data ? session.user : null;
}
export async function login(email,password){
 const {error}=await db.auth.signInWithPassword({email,password});
 if(error) throw error;
 const user=await requireOperator();
 if(!user){await db.auth.signOut();throw new Error('Account non autorizzato');}
 return user;
}
export async function loadGame(){
 const {data:game,error}=await db.from('tombola_games').select('*').eq('status','active').maybeSingle();
 if(error) throw error;
 if(!game) return {game:null,draws:[],claims:[]};
 const [d,c]=await Promise.all([db.from('tombola_draws').select('*').eq('game_id',game.id).order('position'),db.from('tombola_claims').select('*').eq('game_id',game.id)]);
 if(d.error) throw d.error;if(c.error) throw c.error;
 // Recover the awarded order from the win register even after a screen or device reload.
 const tombolaSlots=c.data.filter(claim=>claim.status==='accepted'&&claim.prize_type==='tombola'&&claim.prize_index<game.prize_index).map(claim=>claim.prize_index);
 if(tombolaSlots.length){
   game.prizes={...game.prizes,early_tombola_slots:[...new Set([...(game.prizes.early_tombola_slots||[]),...tombolaSlots])].sort((a,b)=>a-b)};
 }
 return {game,draws:d.data,claims:c.data};
}
export function watchGame(callback){
 const channel=db.channel('tombola-live');
 for(const table of ['tombola_games','tombola_draws','tombola_claims']) channel.on('postgres_changes',{event:'*',schema:'public',table},callback);
 channel.subscribe(status=>{if(status==='SUBSCRIBED')callback();});
 const resume=()=>{if(!document.hidden)callback();};
 document.addEventListener('visibilitychange',resume);
 window.addEventListener('online',callback);
 return ()=>{db.removeChannel(channel);document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',callback);};
}
