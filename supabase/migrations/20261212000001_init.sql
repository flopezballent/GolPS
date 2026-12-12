-- =============================================================================
-- GolPS · esquema inicial
-- Coordenadas: geography(Point, 4326) = WGS84 lat/lng, independiente del proveedor de mapas.
-- Hacia la app nunca sale WKB: las vistas *_v y las funciones devuelven {lat, lng}.
-- =============================================================================

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Utilidades
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- geography → {"lat":..,"lng":..} (o null)
create or replace function public.point_json(p extensions.geography)
returns jsonb language sql immutable set search_path = '' as $$
  select case when p is null then null else jsonb_build_object(
    'lat', extensions.st_y(p::extensions.geometry),
    'lng', extensions.st_x(p::extensions.geometry)) end
$$;

-- {"lat":..,"lng":..} → geography (valida rangos)
create or replace function public.json_point(j jsonb)
returns extensions.geography language plpgsql immutable set search_path = '' as $$
declare lat double precision; lng double precision;
begin
  if j is null or j = 'null'::jsonb then return null; end if;
  lat := (j->>'lat')::double precision;
  lng := (j->>'lng')::double precision;
  if lat is null or lng is null or abs(lat) > 90 or abs(lng) > 180 then
    raise exception 'Coordenada inválida: %', j using errcode = '22023';
  end if;
  return extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography;
end $$;

-- -----------------------------------------------------------------------------
-- Usuarios
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  units        text not null default 'yd' check (units in ('yd', 'm')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Superadmins de la plataforma (se cargan a mano, ver README).
create table public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Clubes y canchas
-- -----------------------------------------------------------------------------
create table public.clubs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) between 2 and 120),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  contact_email text,
  phone         text,
  city          text,
  province      text,
  country       text not null default 'AR',
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger clubs_updated_at before update on public.clubs
  for each row execute function public.set_updated_at();

create type public.club_role as enum ('owner', 'admin');

create table public.club_members (
  club_id    uuid not null references public.clubs(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       public.club_role not null default 'admin',
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index club_members_user_idx on public.club_members (user_id);

create table public.courses (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs(id) on delete cascade,
  name        text not null check (length(trim(name)) between 2 and 120),
  holes_count smallint not null check (holes_count in (9, 18)),
  -- Punto de referencia para "canchas cercanas". Se recalcula solo como centroide
  -- de los puntos de los hoyos; mientras no haya puntos, lo fija el admin.
  location    extensions.geography(Point, 4326),
  city        text,
  address     text,
  -- Visible para jugadores. Lo controla solo el superadmin (fase 4: suscripción por cancha).
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index courses_club_idx on public.courses (club_id);
create index courses_location_gix on public.courses using gist (location);
create index courses_name_trgm on public.courses using gin (name extensions.gin_trgm_ops);
create trigger courses_updated_at before update on public.courses
  for each row execute function public.set_updated_at();

create table public.holes (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses(id) on delete cascade,
  number       smallint not null check (number between 1 and 18),
  par          smallint not null default 4 check (par between 3 and 6),
  handicap     smallint check (handicap between 1 and 18),
  tee          extensions.geography(Point, 4326),
  green_front  extensions.geography(Point, 4326),
  green_center extensions.geography(Point, 4326),
  green_back   extensions.geography(Point, 4326),
  -- {"tee": {"source": "map"|"gps", "accuracy_m": 3.2, "updated_at": "..."}, ...}
  points_meta  jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now(),
  unique (course_id, number)
);
create trigger holes_updated_at before update on public.holes
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Rondas (solo usuarios logueados; los anónimos quedan en el dispositivo)
-- -----------------------------------------------------------------------------
create table public.rounds (
  id          uuid primary key,             -- generado en el cliente → sync idempotente
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id   uuid not null references public.courses(id) on delete restrict,
  start_hole  smallint not null default 1 check (start_hole between 1 and 18),
  status      text not null default 'in_progress' check (status in ('in_progress', 'finished', 'abandoned')),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index rounds_user_idx on public.rounds (user_id, started_at desc);
create index rounds_course_idx on public.rounds (course_id);
create trigger rounds_updated_at before update on public.rounds
  for each row execute function public.set_updated_at();

create table public.round_holes (
  round_id     uuid not null references public.rounds(id) on delete cascade,
  hole_number  smallint not null check (hole_number between 1 and 18),
  par_snapshot smallint not null check (par_snapshot between 3 and 6),
  strokes      smallint check (strokes between 1 and 30),
  putts        smallint check (putts between 0 and 20),
  updated_at   timestamptz not null default now(),
  primary key (round_id, hole_number)
);

-- -----------------------------------------------------------------------------
-- Helpers de autorización (security definer: evitan recursión de RLS)
-- -----------------------------------------------------------------------------
create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;

create or replace function public.is_club_admin(p_club_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_superadmin() or exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id = (select auth.uid()))
$$;

create or replace function public.can_edit_course(p_course_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id and public.is_club_admin(c.club_id))
$$;

create or replace function public.can_view_course(p_course_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id and (c.is_active or public.is_club_admin(c.club_id)))
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.platform_admins enable row level security;
alter table public.clubs           enable row level security;
alter table public.club_members    enable row level security;
alter table public.courses         enable row level security;
alter table public.holes           enable row level security;
alter table public.rounds          enable row level security;
alter table public.round_holes     enable row level security;

-- profiles: cada uno el suyo
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_superadmin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- platform_admins: solo lectura de la propia fila (altas a mano con service role)
create policy platform_admins_select on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- clubs
create policy clubs_select on public.clubs for select to authenticated
  using (public.is_club_admin(id));
-- Datos públicos del club si tiene al menos una cancha activa (nombre en el listado del jugador).
create policy clubs_select_public on public.clubs for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.club_id = clubs.id and c.is_active));
create policy clubs_insert on public.clubs for insert to authenticated
  with check (public.is_superadmin());
create policy clubs_update on public.clubs for update to authenticated
  using (public.is_club_admin(id)) with check (public.is_club_admin(id));
create policy clubs_delete on public.clubs for delete to authenticated
  using (public.is_superadmin());

-- club_members: los admins del club ven el equipo; el alta/baja la hace el superadmin (fase 4: owner)
create policy club_members_select on public.club_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_club_admin(club_id));
create policy club_members_write on public.club_members for all to authenticated
  using (public.is_superadmin()) with check (public.is_superadmin());

-- courses: públicas si están activas; los admins del club ven y editan las suyas
create policy courses_select on public.courses for select to anon, authenticated
  using (is_active or public.is_club_admin(club_id));
create policy courses_insert on public.courses for insert to authenticated
  with check (public.is_club_admin(club_id) and (not is_active or public.is_superadmin()));
create policy courses_update on public.courses for update to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));
create policy courses_delete on public.courses for delete to authenticated
  using (public.is_club_admin(club_id));
-- is_active y club_id no se editan desde la API: solo vía set_course_active() (superadmin).
revoke update on public.courses from anon, authenticated;
grant update (name, holes_count, location, city, address) on public.courses to authenticated;

-- holes
create policy holes_select on public.holes for select to anon, authenticated
  using (public.can_view_course(course_id));
create policy holes_write on public.holes for all to authenticated
  using (public.can_edit_course(course_id)) with check (public.can_edit_course(course_id));

-- rounds: solo el dueño
create policy rounds_owner on public.rounds for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy round_holes_owner on public.round_holes for all to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.rounds r where r.id = round_id and r.user_id = (select auth.uid())));

-- -----------------------------------------------------------------------------
-- Vistas de lectura con lat/lng (security_invoker: respetan RLS)
-- -----------------------------------------------------------------------------
create view public.courses_v with (security_invoker = true) as
select c.id, c.club_id, cl.name as club_name, c.name, c.holes_count, c.city, c.address, c.is_active,
       public.point_json(c.location) as location,
       c.created_at, c.updated_at
from public.courses c
left join public.clubs cl on cl.id = c.club_id;

create view public.holes_v with (security_invoker = true) as
select h.id, h.course_id, h.number, h.par, h.handicap,
       jsonb_build_object(
         'tee',          public.point_json(h.tee),
         'green_front',  public.point_json(h.green_front),
         'green_center', public.point_json(h.green_center),
         'green_back',   public.point_json(h.green_back)) as points,
       h.points_meta,
       (h.tee is not null and h.green_front is not null
        and h.green_center is not null and h.green_back is not null) as is_complete,
       h.updated_at
from public.holes h;

grant select on public.courses_v, public.holes_v to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Centroide automático de la cancha a partir de los puntos de sus hoyos
-- -----------------------------------------------------------------------------
create or replace function public.refresh_course_location(p_course_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.courses c
  set location = sub.centroid
  from (
    select extensions.st_centroid(extensions.st_collect(g::extensions.geometry))::extensions.geography as centroid
    from public.holes h,
         lateral (values (h.tee), (h.green_front), (h.green_center), (h.green_back)) v(g)
    where h.course_id = p_course_id and g is not null
  ) sub
  where c.id = p_course_id and sub.centroid is not null
$$;
revoke execute on function public.refresh_course_location(uuid) from public, anon, authenticated;

create or replace function public.holes_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_course_location(coalesce(new.course_id, old.course_id));
  return null;
end $$;
create trigger holes_refresh_location
  after insert or update of tee, green_front, green_center, green_back or delete on public.holes
  for each row execute function public.holes_after_change();

-- -----------------------------------------------------------------------------
-- RPC de escritura (security invoker: aplican las políticas RLS del que llama)
-- -----------------------------------------------------------------------------

-- Crea la cancha y sus hoyos vacíos (par 4 por defecto).
create or replace function public.create_course(
  p_club_id uuid, p_name text, p_holes_count smallint,
  p_location jsonb default null, p_city text default null, p_address text default null)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.courses (club_id, name, holes_count, location, city, address)
  values (p_club_id, trim(p_name), p_holes_count, public.json_point(p_location), p_city, p_address)
  returning id into v_id;

  insert into public.holes (course_id, number)
  select v_id, n from generate_series(1, p_holes_count) n;
  return v_id;
end $$;

-- Actualiza datos de la cancha. Si cambia la cantidad de hoyos, agrega o borra los sobrantes.
create or replace function public.update_course(
  p_course_id uuid, p_name text, p_holes_count smallint,
  p_location jsonb default null, p_city text default null, p_address text default null)
returns void language plpgsql set search_path = '' as $$
begin
  update public.courses
  set name = trim(p_name), holes_count = p_holes_count, city = p_city, address = p_address,
      location = coalesce(public.json_point(p_location), location)
  where id = p_course_id;
  if not found then
    raise exception 'Cancha no encontrada o sin permiso' using errcode = '42501';
  end if;

  delete from public.holes where course_id = p_course_id and number > p_holes_count;
  insert into public.holes (course_id, number)
  select p_course_id, n from generate_series(1, p_holes_count) n
  on conflict (course_id, number) do nothing;
end $$;

-- Guarda un hoyo. p_points: solo se tocan las claves presentes; null borra el punto.
--   {"tee": {"lat": -37.3, "lng": -59.1, "source": "map"}, "green_back": null}
create or replace function public.save_hole(
  p_hole_id uuid, p_par smallint, p_handicap smallint, p_points jsonb default '{}'::jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  k text;
  v_meta jsonb;
begin
  select points_meta into v_meta from public.holes where id = p_hole_id;
  if not found then
    raise exception 'Hoyo no encontrado o sin permiso' using errcode = '42501';
  end if;

  for k in select jsonb_object_keys(coalesce(p_points, '{}'::jsonb)) loop
    if k not in ('tee', 'green_front', 'green_center', 'green_back') then
      raise exception 'Punto desconocido: %', k using errcode = '22023';
    end if;
    if p_points->k is null or p_points->k = 'null'::jsonb then
      v_meta := v_meta - k;
    else
      v_meta := v_meta || jsonb_build_object(k, jsonb_strip_nulls(jsonb_build_object(
        'source', coalesce(p_points->k->>'source', 'map'),
        'accuracy_m', (p_points->k->>'accuracy_m')::numeric,
        'updated_at', now())));
    end if;
  end loop;

  update public.holes set
    par          = p_par,
    handicap     = p_handicap,
    tee          = case when p_points ? 'tee'          then public.json_point(p_points->'tee')          else tee end,
    green_front  = case when p_points ? 'green_front'  then public.json_point(p_points->'green_front')  else green_front end,
    green_center = case when p_points ? 'green_center' then public.json_point(p_points->'green_center') else green_center end,
    green_back   = case when p_points ? 'green_back'   then public.json_point(p_points->'green_back')   else green_back end,
    points_meta  = v_meta
  where id = p_hole_id;
  if not found then
    raise exception 'Hoyo no encontrado o sin permiso' using errcode = '42501';
  end if;
end $$;

-- Activa/desactiva una cancha para los jugadores. Solo superadmin.
create or replace function public.set_course_active(p_course_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_superadmin() then
    raise exception 'Solo el superadmin puede activar canchas' using errcode = '42501';
  end if;
  update public.courses set is_active = p_active where id = p_course_id;
end $$;

-- Canchas activas cercanas y/o por nombre (flujo del jugador, fase 2).
create or replace function public.nearby_courses(
  p_lat double precision default null, p_lng double precision default null,
  p_query text default null, p_limit int default 20)
returns table (id uuid, name text, club_name text, city text, holes_count smallint,
               location jsonb, distance_m double precision)
language sql stable set search_path = '' as $$
  with origin as (
    select case when p_lat is null or p_lng is null then null
           else extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography end as g
  )
  select c.id, c.name, cl.name, c.city, c.holes_count, public.point_json(c.location),
         case when o.g is null or c.location is null then null
              else extensions.st_distance(c.location, o.g) end as distance_m
  from public.courses c
  join public.clubs cl on cl.id = c.club_id
  cross join origin o
  where c.is_active
    and (p_query is null or trim(p_query) = ''
         or c.name operator(extensions.%) p_query
         or c.name ilike '%' || p_query || '%'
         or cl.name ilike '%' || p_query || '%'
         or c.city ilike '%' || p_query || '%')
  order by distance_m asc nulls last, c.name
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

grant execute on function public.nearby_courses(double precision, double precision, text, int) to anon, authenticated;
