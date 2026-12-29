-- =====================================================================
--  Morceaux à deux — schéma Supabase (base + temps réel + règles serveur)
--  À exécuter en entier dans : Supabase › SQL Editor › New query.
--  Puis exécuter supabase/storage.sql (bucket privé des photos).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table if not exists public.rooms (
  id text primary key,
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_players (
  room_id text not null references public.rooms(id) on delete cascade,
  role text not null check (role in ('william', 'nolwenn')),
  secret text not null unique,
  last_seen timestamptz not null default now(),
  primary key (room_id, role)
);

create table if not exists public.room_photos (
  room_id text not null references public.rooms(id) on delete cascade,
  role text not null check (role in ('william', 'nolwenn')),
  rev bigint not null,
  path text not null,
  updated_at timestamptz not null default now(),
  primary key (room_id, role)
);

create index if not exists room_players_room_idx on public.room_players (room_id);

-- ---------------------------------------------------------------------
-- 2. Sécurité : RLS sans politique = aucun accès direct avec la clé anon.
--    Tout passe par les fonctions « security definer » ci-dessous, qui
--    exigent le secret du rôle (billet d'accès remis une seule fois).
-- ---------------------------------------------------------------------
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.room_photos enable row level security;

revoke all on table public.rooms, public.room_players, public.room_photos from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on table public.rooms, public.room_players, public.room_photos from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on table public.rooms, public.room_players, public.room_photos from authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3. Horloge serveur (ms) : c'est elle qui départage les ex æquo.
-- ---------------------------------------------------------------------
create or replace function public.mat2_now_ms()
returns bigint
language sql
stable
set search_path = public
as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create or replace function public.mat2_role(p_code text, p_secret text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.room_players where room_id = p_code and secret = p_secret;
$$;

revoke all on function public.mat2_now_ms() from public;
revoke all on function public.mat2_role(text, text) from public;

-- ---------------------------------------------------------------------
-- 4. room_create : ouvrir un salon et s'y installer comme William ou Nolwenn.
-- ---------------------------------------------------------------------
create or replace function public.room_create(
  p_code text,
  p_role text,
  p_secret text,
  p_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_skeleton jsonb;
begin
  if p_role is null or p_role not in ('william', 'nolwenn') then
    raise exception 'bad_role';
  end if;
  if p_code is null or length(p_code) < 4 or length(p_code) > 12 then
    raise exception 'bad_code';
  end if;
  if p_secret is null or length(p_secret) < 8 then
    raise exception 'bad_secret';
  end if;
  if exists (select 1 from public.rooms where id = p_code) then
    raise exception 'room_exists';
  end if;

  v_skeleton := jsonb_build_object(
    'version', 1, 'code', p_code, 'createdAt', public.mat2_now_ms(), 'round', 1,
    'phase', 'lobby', 'mode', null, 'difficulty', 6,
    'votes', '{}'::jsonb, 'photos', '{}'::jsonb,
    'sharedOwnerVote', '{}'::jsonb, 'sharedPhotoOwner', null, 'startAt', null,
    'players', jsonb_build_object(
      'william', jsonb_build_object('joined', false, 'progress', 0, 'order', null, 'moves', 0, 'finishedAt', null, 'photoRev', null),
      'nolwenn', jsonb_build_object('joined', false, 'progress', 0, 'order', null, 'moves', 0, 'finishedAt', null, 'photoRev', null)
    ),
    'ensemble', jsonb_build_object('order', null, 'selected', null, 'moves', 0, 'progress', 0, 'done', false, 'doneAt', null),
    'winner', null, 'finishedAt', null, 'message', null, 'rematch', '{}'::jsonb
  );

  v_state := v_skeleton || coalesce(p_state, '{}'::jsonb);
  -- Le serveur impose les valeurs d'un salon neuf.
  v_state := jsonb_set(v_state, '{code}', to_jsonb(p_code), true);
  v_state := jsonb_set(v_state, '{version}', '1'::jsonb, true);
  v_state := jsonb_set(v_state, '{createdAt}', to_jsonb(public.mat2_now_ms()), true);
  v_state := jsonb_set(v_state, '{round}', to_jsonb(1), true);
  v_state := jsonb_set(v_state, '{phase}', '"lobby"'::jsonb, true);
  v_state := jsonb_set(v_state, '{mode}', 'null'::jsonb, true);
  v_state := jsonb_set(v_state, '{winner}', 'null'::jsonb, true);
  v_state := jsonb_set(v_state, '{finishedAt}', 'null'::jsonb, true);
  v_state := jsonb_set(v_state, '{message}', 'null'::jsonb, true);
  v_state := jsonb_set(v_state, '{startAt}', 'null'::jsonb, true);
  v_state := jsonb_set(v_state, '{sharedPhotoOwner}', 'null'::jsonb, true);
  v_state := jsonb_set(v_state, '{votes}', '{}'::jsonb, true);
  v_state := jsonb_set(v_state, '{sharedOwnerVote}', '{}'::jsonb, true);
  v_state := jsonb_set(v_state, '{rematch}', '{}'::jsonb, true);
  v_state := jsonb_set(v_state, '{photos}', '{}'::jsonb, true);
  v_state := jsonb_set(
    v_state,
    '{players}',
    jsonb_build_object('william', '{}'::jsonb, 'nolwenn', '{}'::jsonb)
      || (v_skeleton->'players')
      || coalesce(v_state->'players', '{}'::jsonb),
    true
  );
  v_state := jsonb_set(v_state, array['players', p_role, 'joined'], 'true'::jsonb, true);
  v_state := jsonb_set(
    v_state,
    '{ensemble}',
    (v_skeleton->'ensemble') || coalesce(v_state->'ensemble', '{}'::jsonb),
    true
  );

  insert into public.rooms (id, state) values (p_code, v_state);
  insert into public.room_players (room_id, role, secret) values (p_code, p_role, p_secret);

  return v_state;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. room_join : rejoindre un salon (ou reprendre sa place avec son secret).
--    Un rôle déjà pris par un autre secret est refusé.
-- ---------------------------------------------------------------------
create or replace function public.room_join(p_code text, p_role text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_owner text;
begin
  if p_role is null or p_role not in ('william', 'nolwenn') then
    raise exception 'bad_role';
  end if;
  if p_secret is null or length(p_secret) < 8 then
    raise exception 'bad_secret';
  end if;

  select state into v_state from public.rooms where id = p_code for update;
  if not found then
    raise exception 'room_not_found';
  end if;

  select secret into v_owner from public.room_players where room_id = p_code and role = p_role;
  if found then
    if v_owner <> p_secret then
      raise exception 'role_taken';
    end if;
    update public.room_players set last_seen = now() where room_id = p_code and role = p_role;
  else
    insert into public.room_players (room_id, role, secret) values (p_code, p_role, p_secret);
  end if;

  if v_state->'players'->p_role is null then
    raise exception 'bad_state';
  end if;

  if coalesce((v_state->'players'->p_role->>'joined')::boolean, false) is not true then
    v_state := jsonb_set(v_state, array['players', p_role, 'joined'], 'true'::jsonb, true);
    v_state := jsonb_set(v_state, '{version}', to_jsonb(coalesce((v_state->>'version')::int, 0) + 1), true);
    update public.rooms set state = v_state, updated_at = now() where id = p_code;
  end if;

  return v_state;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. room_fetch : état du salon + présence (battement de cœur) + heure serveur.
-- ---------------------------------------------------------------------
create or replace function public.room_fetch(p_code text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_state jsonb;
  v_online jsonb;
  v_joined jsonb;
begin
  select role into v_role from public.room_players where room_id = p_code and secret = p_secret;
  if v_role is null then
    raise exception 'forbidden';
  end if;

  select state into v_state from public.rooms where id = p_code;
  if v_state is null then
    raise exception 'room_not_found';
  end if;

  update public.room_players set last_seen = now() where room_id = p_code and role = v_role;

  select jsonb_object_agg(role, last_seen > (now() - interval '15 seconds'))
    into v_online
    from public.room_players where room_id = p_code;
  select jsonb_object_agg(role, true)
    into v_joined
    from public.room_players where room_id = p_code;

  return jsonb_build_object(
    'state', v_state,
    'serverNow', public.mat2_now_ms(),
    'online', coalesce(v_online, '{}'::jsonb),
    'joined', coalesce(v_joined, '{}'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 7. room_patch : écriture atomique avec contrôle de version.
--    - la version ne peut pas être forgée par le client ;
--    - le vainqueur et l'heure de fin sont posés par le serveur, pour le
--      premier commit de fin (l'heure du serveur départage les ex æquo) ;
--    - le départ du compte à rebours est fixé par le serveur.
-- ---------------------------------------------------------------------
create or replace function public.room_patch(
  p_code text,
  p_secret text,
  p_state jsonb,
  p_version int,
  p_start_in_ms int default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_prev jsonb;
  v_new jsonb;
  v_now bigint;
  v_applied boolean := false;
  v_old_mode text;
  v_new_mode text;
  v_old_winner text;
  v_new_winner text;
  v_old_done boolean;
  v_new_done boolean;
  v_old_phase text;
  v_new_phase text;
  v_snap jsonb;
begin
  v_now := public.mat2_now_ms();

  select role into v_role from public.room_players
    where room_id = p_code and secret = p_secret;
  if v_role is null then
    raise exception 'forbidden';
  end if;

  select state into v_prev from public.rooms where id = p_code for update;
  if v_prev is null then
    raise exception 'room_not_found';
  end if;

  if coalesce((v_prev->>'version')::int, 0) <> p_version then
    -- Version obsolète : on n'écrit rien, on renvoie simplement l'état courant.
    v_new := v_prev;
  else
    v_old_winner := v_prev->>'winner';
    v_old_done := coalesce((v_prev->'ensemble'->>'done')::boolean, false);
    v_old_phase := coalesce(v_prev->>'phase', '');

    v_new := coalesce(p_state, '{}'::jsonb) || jsonb_build_object(
      'version', p_version + 1,
      'code', p_code,
      'createdAt', coalesce(v_prev->'createdAt', to_jsonb(v_now))
    );
    v_new_mode := coalesce(v_new->>'mode', '');
    v_new_winner := v_new->>'winner';
    v_new_done := coalesce((v_new->'ensemble'->>'done')::boolean, false);
    v_new_phase := coalesce(v_new->>'phase', '');

    if v_new_phase not in ('lobby', 'mode', 'upload', 'countdown', 'playing', 'finished') then
      raise exception 'bad_phase';
    end if;
    if v_new_mode not in ('', 'challenge', 'ensemble') then
      raise exception 'bad_mode';
    end if;

    -- ---------- Challenge : premier arrivé, premier servi ----------
    if v_new_mode = 'challenge' then
      if v_old_winner is null and v_new_winner is not null then
        v_new := jsonb_set(v_new, '{winner}', to_jsonb(v_role), true);
        v_new := jsonb_set(v_new, '{phase}', '"finished"'::jsonb, true);
        v_new := jsonb_set(v_new, '{finishedAt}', to_jsonb(v_now), true);
        v_new_phase := 'finished';
      elsif v_old_winner is not null then
        -- Une fois la manche terminée, le vainqueur et l'heure de fin sont figés.
        v_new := jsonb_set(v_new, '{winner}', to_jsonb(v_old_winner), true);
        v_new := jsonb_set(v_new, '{finishedAt}', v_prev->'finishedAt', true);
      else
        v_new := jsonb_set(v_new, '{winner}', 'null'::jsonb, true);
        v_new := jsonb_set(v_new, '{finishedAt}', 'null'::jsonb, true);
      end if;
    else
      -- ---------- Puzzle ensemble : réussite commune, pas de vainqueur ----------
      v_new := jsonb_set(v_new, '{winner}', 'null'::jsonb, true);
      if not v_old_done and v_new_done then
        v_new := jsonb_set(v_new, '{ensemble,doneAt}', to_jsonb(v_now), true);
        v_new := jsonb_set(v_new, '{finishedAt}', to_jsonb(v_now), true);
        v_new := jsonb_set(v_new, '{phase}', '"finished"'::jsonb, true);
        v_new_phase := 'finished';
      elsif v_old_done then
        v_new := jsonb_set(v_new, '{ensemble,doneAt}', v_prev->'ensemble'->'doneAt', true);
        v_new := jsonb_set(v_new, '{finishedAt}', v_prev->'finishedAt', true);
      elsif v_new_done then
        v_new := jsonb_set(v_new, '{ensemble,doneAt}', to_jsonb(v_now), true);
        v_new := jsonb_set(v_new, '{finishedAt}', to_jsonb(v_now), true);
      end if;
    end if;

    -- ---------- Départ simultané : l'horloge du serveur fait foi ----------
    if v_new_phase = 'countdown' then
      if v_old_phase <> 'countdown' or (v_new->'startAt') is distinct from (v_prev->'startAt') then
        if p_start_in_ms is not null and p_start_in_ms > 0 then
          v_new := jsonb_set(v_new, '{startAt}', to_jsonb(v_now + p_start_in_ms), true);
        elsif v_new->'startAt' is null then
          v_new := jsonb_set(v_new, '{startAt}', to_jsonb(v_now + 8000), true);
        end if;
      end if;
    else
      v_new := jsonb_set(v_new, '{startAt}', 'null'::jsonb, true);
    end if;

    -- ---------- Garde-fous de forme ----------
    if v_new->'players' is null or v_new->'ensemble' is null or v_new->'votes' is null then
      raise exception 'bad_state';
    end if;

    v_applied := true;
    update public.rooms set state = v_new, updated_at = now() where id = p_code;
  end if;

  v_snap := public.room_fetch(p_code, p_secret);
  return coalesce(v_snap, '{}'::jsonb) || jsonb_build_object('applied', v_applied);
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Photos : seul le chemin est stocké ici ; le fichier vit dans Storage.
-- ---------------------------------------------------------------------
create or replace function public.room_photo_save(
  p_code text,
  p_secret text,
  p_rev bigint,
  p_path text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role into v_role from public.room_players where room_id = p_code and secret = p_secret;
  if v_role is null then
    raise exception 'forbidden';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_secret then
    raise exception 'bad_path';
  end if;

  insert into public.room_photos (room_id, role, rev, path)
  values (p_code, v_role, p_rev, p_path)
  on conflict (room_id, role)
  do update set rev = excluded.rev, path = excluded.path, updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

-- Règle de visibilité, identique à canSeePhoto() côté application :
--   - sa propre photo : toujours ;
--   - Puzzle ensemble : les deux photos sont visibles (il faut choisir) ;
--   - Challenge : la photo de l'autre n'apparaît qu'au départ (countdown/playing/finished).
create or replace function public.room_photo_get(
  p_code text,
  p_secret text,
  p_owner text,
  p_rev bigint
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_state jsonb;
  v_path text;
begin
  select role into v_role from public.room_players where room_id = p_code and secret = p_secret;
  if v_role is null then
    raise exception 'forbidden';
  end if;

  select state into v_state from public.rooms where id = p_code;
  if v_state is null then
    raise exception 'room_not_found';
  end if;

  if v_role <> p_owner then
    if not (
      coalesce(v_state->>'mode', '') = 'ensemble'
      or (
        coalesce(v_state->>'mode', '') = 'challenge'
        and coalesce(v_state->>'phase', '') in ('countdown', 'playing', 'finished')
      )
    ) then
      return null;
    end if;
  end if;

  select path into v_path from public.room_photos
    where room_id = p_code and role = p_owner and rev = p_rev;

  return v_path;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. Droits d'exécution pour la clé anon (l'application n'utilise pas de compte)
-- ---------------------------------------------------------------------
do $$
declare
  v_fn text;
  v_role text;
begin
  foreach v_role in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      foreach v_fn in array array[
        'public.room_create(text, text, text, jsonb)',
        'public.room_join(text, text, text)',
        'public.room_fetch(text, text)',
        'public.room_patch(text, text, jsonb, integer, integer)',
        'public.room_photo_save(text, text, bigint, text)',
        'public.room_photo_get(text, text, text, bigint)'
      ] loop
        execute format('grant execute on function %s to %I', v_fn, v_role);
      end loop;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 10. (Optionnel) Purge des vieux salons — à planifier dans pg_cron ou à la main
-- ---------------------------------------------------------------------
-- delete from public.rooms where updated_at < now() - interval '7 days';
--   (les lignes room_players / room_photos suivent par cascade ; penser aux
--    objets orphelins du bucket « photos »).
