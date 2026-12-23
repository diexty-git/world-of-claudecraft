create schema if not exists woc;
revoke all on schema woc from public, anon, authenticated;
create table woc.characters(
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(name) between 2 and 16 and name !~ '[[:cntrl:]<>]'),
 class text not null check(class in ('warrior','paladin','hunter','rogue','priest','shaman','mage','warlock','druid')),
 gm boolean not null default false, state jsonb, version int not null default 0,
 seen timestamptz, created_at timestamptz default now());
alter table woc.characters enable row level security;
create unique index char_name on woc.characters(lower(name));
create index char_owner on woc.characters(owner);
create index char_seen on woc.characters(seen);
create function public.woc_stats() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('accounts',(select count(*) from auth.users where raw_app_meta_data->>'woc'='true'),
 'characters',count(*),'online',count(distinct owner) filter(where seen>now()-interval '90 seconds')) from woc.characters;
$$;
create function public.woc_game(op text, nick text default '', kind text default '', cid uuid default null, rev int default null, payload jsonb default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c woc.characters; begin
 if uid is null or not exists(select from auth.users u join auth.sessions s on s.user_id=u.id where u.id=uid and u.raw_app_meta_data->>'woc'='true' and s.id::text=auth.jwt()->>'session_id') then raise exception 'login_required'; end if;
 if op='list' then return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'class',class,'gm',gm,'version',version) order by created_at),'[]') from woc.characters where owner=uid); end if;
 if op='open' then
 perform pg_advisory_xact_lock(hashtext(uid::text));
 select * into c from woc.characters where lower(name)=lower(trim(nick)) and owner=uid for update;
 if not found then
 if (select count(*) from woc.characters where owner=uid)>=9 then raise exception 'limit_reached';end if;
 insert into woc.characters(owner,name,class) values(uid,trim(nick),kind) returning * into c;
 end if;
 if c.class<>kind then raise exception 'wrong_class'; end if;
 return to_jsonb(c)-'owner';
 elsif op='save' then
 if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>524288 then raise exception 'invalid_save';end if;
 update woc.characters set state=payload,version=version+1,seen=now() where id=cid and owner=uid and version=rev returning * into c;
 if not found then raise exception 'save_conflict';end if;
 return to_jsonb(c.version);
 elsif op='pulse' then
 update woc.characters set seen=now() where id=cid and owner=uid and version=rev returning * into c;
 if not found then raise exception 'save_conflict';end if;
 return to_jsonb(c.gm);
 end if;
 raise exception 'unknown_action';
end $$;
revoke all on function public.woc_game(text,text,text,uuid,int,jsonb),public.woc_stats() from public,anon,authenticated;
grant execute on function public.woc_game(text,text,text,uuid,int,jsonb) to authenticated;
grant execute on function public.woc_stats() to anon,authenticated;
create table woc.signup_window(singleton boolean primary key default true,started timestamptz not null,n int not null);
alter table woc.signup_window enable row level security;
create function public.woc_signup_slot() returns boolean language plpgsql security definer set search_path='' as $$
declare used int;begin
 insert into woc.signup_window as w(started,n) values(now(),1) on conflict(singleton) do update set
 n=case when w.started<now()-interval '1 minute' then 1 else w.n+1 end,
 started=case when w.started<now()-interval '1 minute' then now() else w.started end returning n into used;
 return used<=12;end $$;
revoke all on function public.woc_signup_slot() from public,anon,authenticated;
grant execute on function public.woc_signup_slot() to service_role;