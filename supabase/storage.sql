-- =====================================================================
--  Morceaux à deux — stockage privé des photos
--  À exécuter APRÈS supabase/schema.sql.
-- =====================================================================

-- Bucket privé « photos » : 5 Mo maximum par image.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Le premier segment du chemin est le secret (UUID) d'un joueur du salon.
-- Sans ce secret, impossible de déposer une image ou d'en lire une.
create or replace function public.mat2_storage_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.room_players
    where secret = split_part(p_name, '/', 1)
  );
$$;

grant execute on function public.mat2_storage_allowed(text) to anon, authenticated;

-- Dépôt : uniquement dans le dossier de son propre secret.
drop policy if exists "mat2_photos_insert" on storage.objects;
create policy "mat2_photos_insert"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'photos'
    and public.mat2_storage_allowed(name)
  );

-- Lecture (et création d'URL signées) : même règle.
drop policy if exists "mat2_photos_select" on storage.objects;
create policy "mat2_photos_select"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'photos'
    and public.mat2_storage_allowed(name)
  );

-- Aucune politique d'UPDATE ou de DELETE : les photos ne se réécrivent pas
-- (chaque envoi crée un nouvel objet) et ne peuvent pas être supprimées par un invité.

-- Remarque : le bucket étant privé, les URLs signées (valables 1 h) sont
-- fabriquées côté navigateur avec la clé anon, uniquement après que
-- room_photo_get() a vérifié l'appartenance au salon et la règle de visibilité.
