-- Alta de club por el propio usuario: cualquier cuenta que todavía no administra un club
-- puede crear el suyo y queda como owner. La cancha que cargue nace oculta (is_active = false)
-- y solo el superadmin la hace visible para los jugadores, así que no hay riesgo de exposición.
-- El superadmin puede crear todos los clubes que quiera.

create or replace function public.create_club(p_name text, p_city text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := (select auth.uid());
  v_name text := trim(coalesce(p_name, ''));
  v_city text := nullif(trim(coalesce(p_city, '')), '');
  v_base text;
  v_slug text;
  v_id   uuid;
begin
  if v_uid is null then
    raise exception 'Tenés que ingresar para crear un club' using errcode = '42501';
  end if;
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'El nombre del club tiene que tener entre 2 y 120 letras' using errcode = '22023';
  end if;
  if length(v_city) > 120 then
    raise exception 'La ciudad es muy larga' using errcode = '22023';
  end if;
  if not public.is_superadmin() and exists (select 1 from public.club_members where user_id = v_uid) then
    raise exception 'Tu cuenta ya administra un club' using errcode = '22023';
  end if;

  -- slug: minúsculas, sin acentos, solo letras/números separados por guiones
  v_base := lower(translate(v_name, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'));
  v_base := trim(both '-' from regexp_replace(v_base, '[^a-z0-9]+', '-', 'g'));
  v_base := left(coalesce(nullif(v_base, ''), 'club'), 60);
  v_base := trim(both '-' from v_base);
  v_slug := v_base;
  while exists (select 1 from public.clubs where slug = v_slug) loop
    v_slug := v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 5);
  end loop;

  insert into public.clubs (name, slug, city, contact_email, created_by)
  values (v_name, v_slug, v_city, (select email from auth.users where id = v_uid), v_uid)
  returning id into v_id;

  insert into public.club_members (club_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end $$;

revoke all on function public.create_club(text, text) from public, anon;
grant execute on function public.create_club(text, text) to authenticated;
