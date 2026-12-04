begin;
create or replace function public.tombola_roll(p_game uuid,p_action text) returns void language plpgsql security invoker set search_path=public as $$
declare g public.tombola_games%rowtype; pool integer[]; seq integer[]:=array[]::integer[]; n integer; prev integer:=0; i integer; pos integer;
begin
if not public.tombola_is_operator() then raise exception 'Non autorizzato'; end if;
select * into g from public.tombola_games where id=p_game and status='active' for update;
if not found then return; end if;
if p_action='prepare' then
 if g.screen<>'board' then return; end if;
 select array_agg(v) into pool from generate_series(1,90) v where not exists(select 1 from public.tombola_draws d where d.game_id=p_game and d.number=v);
 if coalesce(cardinality(pool),0)=0 then return; end if;
 for i in 1..36 loop
 select v into n from unnest(pool) v where cardinality(pool)=1 or v<>prev order by random() limit 1;
 seq:=array_append(seq,n); prev:=n;
 end loop;
 select count(*)+1 into pos from public.tombola_draws where game_id=p_game;
 update public.tombola_games set screen='number',screen_until=null,prizes=prizes||jsonb_build_object('roll_sequence',to_jsonb(seq),'draw_pending',pos,'roll_start',null),revision=revision+1 where id=p_game;
elsif p_action='start' then
 if g.screen='number' and g.screen_until is null and g.prizes ? 'roll_sequence' then
 update public.tombola_games set screen_until=clock_timestamp()+interval '8 seconds',prizes=prizes||jsonb_build_object('roll_start',clock_timestamp()+interval '1.2 seconds'),revision=revision+1 where id=p_game;
 end if;
elsif p_action='settle' then
 if g.screen<>'number' or g.screen_until is null or clock_timestamp()<g.screen_until-interval '2 seconds' then return; end if;
 pos:=(g.prizes->>'draw_pending')::integer;
 n:=(g.prizes->'roll_sequence'->>-1)::integer;
 insert into public.tombola_draws(game_id,number,position) values(p_game,n,pos) on conflict do nothing;
end if;
end $$;
revoke all on function public.tombola_roll(uuid,text) from public;
grant execute on function public.tombola_roll(uuid,text) to authenticated;
commit;