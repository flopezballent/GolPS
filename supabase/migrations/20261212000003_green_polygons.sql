-- =============================================================================
-- Greens como polígonos (en lugar de 3 puntos entrada/centro/fondo).
--
-- Elementos del hoyo en `hole_features`: hoy solo `green` (uno por hoyo); preparada para
-- `bunker` y `water`. Entrada/centro/fondo se calculan en el cliente desde la posición del
-- jugador (packages/core/geo/polygon.ts).
-- =============================================================================

-- ── 0) Respaldo de los puntos actuales (sin acceso desde la API; se puede borrar luego) ──
create table public.holes_points_backup as
select id as hole_id, green_front, green_center, green_back, points_meta, now() as backed_up_at
from public.holes;
alter table public.holes_points_backup enable row level security;
revoke all on public.holes_points_backup from anon, authenticated;

-- ── 1) Elementos del hoyo ──
create type public.feature_kind as enum ('green', 'bunker', 'water');

create table public.hole_features (
  id         uuid primary key default gen_random_uuid(),
  hole_id    uuid not null references public.holes(id) on delete cascade,
  kind       public.feature_kind not null,
  geom       extensions.geography(Polygon, 4326) not null,
  -- {"source": "map" | "gps" | "approx", "updated_at": "..."}
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index hole_features_hole_idx on public.hole_features (hole_id);
create unique index hole_features_one_green on public.hole_features (hole_id) where kind = 'green';
create trigger hole_features_updated_at before update on public.hole_features
  for each row execute function public.set_updated_at();

alter table public.hole_features enable row level security;
create policy hole_features_select on public.hole_features for select to anon, authenticated
  using (exists (select 1 from public.holes h where h.id = hole_id and public.can_view_course(h.course_id)));
create policy hole_features_write on public.hole_features for all to authenticated
  using (exists (select 1 from public.holes h where h.id = hole_id and public.can_edit_course(h.course_id)))
  with check (exists (select 1 from public.holes h where h.id = hole_id and public.can_edit_course(h.course_id)));
grant select on public.hole_features to anon;
grant select, insert, update, delete on public.hole_features to authenticated;

-- ── 2) Conversión de geometrías ──

-- Green aproximado desde entrada/fondo: "cápsula" del mismo largo, ancho = 70 % del largo
-- (mínimo 16 m). Sin entrada/fondo, círculo de 12 m alrededor del centro.
create or replace function public.approx_green(
  p_front extensions.geography, p_center extensions.geography, p_back extensions.geography)
returns extensions.geography language plpgsql immutable set search_path = '' as $$
declare
  len double precision;
  r double precision;
  line extensions.geometry;
  f double precision;
begin
  if p_front is not null and p_back is not null then
    len := extensions.st_distance(p_front, p_back);
    r := greatest(8, 0.35 * len);
    if len <= 2 * r then
      return extensions.st_buffer(
        extensions.st_lineinterpolatepoint(
          extensions.st_makeline(p_front::extensions.geometry, p_back::extensions.geometry), 0.5)::extensions.geography,
        greatest(r, len / 2), 'quad_segs=3');
    end if;
    line := extensions.st_makeline(p_front::extensions.geometry, p_back::extensions.geometry);
    f := r / len;
    return extensions.st_buffer(extensions.st_linesubstring(line, f, 1 - f)::extensions.geography, r, 'quad_segs=3');
  elsif p_center is not null then
    return extensions.st_buffer(p_center, 12, 'quad_segs=3');
  end if;
  return null;
end $$;

-- Polígono → [{"lat":..,"lng":..}, ...] (anillo exterior, sin repetir el primer vértice)
create or replace function public.ring_json(g extensions.geography)
returns jsonb language sql immutable set search_path = '' as $$
  select case when g is null then null else (
    select jsonb_agg(jsonb_build_object('lat', extensions.st_y(d.geom), 'lng', extensions.st_x(d.geom)) order by d.path[1])
    from extensions.st_dumppoints(extensions.st_exteriorring(g::extensions.geometry)) d
    where d.path[1] < extensions.st_npoints(extensions.st_exteriorring(g::extensions.geometry))
  ) end
$$;

-- [{"lat","lng"}, ...] → polígono válido (cierra el anillo, valida que no se cruce)
create or replace function public.json_ring(j jsonb)
returns extensions.geography language plpgsql immutable set search_path = '' as $$
declare
  pts extensions.geometry[] := '{}';
  e jsonb;
  poly extensions.geometry;
begin
  if j is null or j = 'null'::jsonb then return null; end if;
  if jsonb_typeof(j) <> 'array' or jsonb_array_length(j) < 3 then
    raise exception 'El green necesita al menos 3 puntos' using errcode = '22023';
  end if;
  for e in select value from jsonb_array_elements(j) loop
    pts := pts || public.json_point(e)::extensions.geometry;
  end loop;
  pts := pts || pts[1];
  poly := extensions.st_setsrid(extensions.st_makepolygon(extensions.st_makeline(pts)), 4326);
  if not extensions.st_isvalid(poly) then
    raise exception 'El contorno del green se cruza consigo mismo' using errcode = '22023';
  end if;
  return poly::extensions.geography;
end $$;

-- ── 3) Migrar los greens existentes ──
insert into public.hole_features (hole_id, kind, geom, meta)
select h.id, 'green', public.approx_green(h.green_front, h.green_center, h.green_back),
       jsonb_build_object('source', 'approx', 'updated_at', now())
from public.holes h
where public.approx_green(h.green_front, h.green_center, h.green_back) is not null
on conflict do nothing;

-- ── 4) Quitar los 3 puntos (y lo que depende de ellos) ──
drop trigger if exists holes_refresh_location on public.holes;
drop view if exists public.holes_v;
drop function if exists public.save_hole(uuid, smallint, smallint, jsonb);

update public.holes
set points_meta = points_meta - 'green_front' - 'green_center' - 'green_back';

alter table public.holes
  drop column green_front,
  drop column green_center,
  drop column green_back;

-- ── 5) Vista de lectura ──
create view public.holes_v with (security_invoker = true) as
select h.id, h.course_id, h.number, h.par, h.handicap,
       public.point_json(h.tee) as tee,
       public.ring_json(g.geom) as green,
       h.points_meta -> 'tee' as tee_meta,
       g.meta as green_meta,
       (h.tee is not null and g.geom is not null) as is_complete,
       greatest(h.updated_at, g.updated_at) as updated_at
from public.holes h
left join public.hole_features g on g.hole_id = h.id and g.kind = 'green';

grant select on public.holes_v to anon, authenticated;

-- ── 6) Ubicación de la cancha: centroide de tees + centros de greens ──
create or replace function public.refresh_course_location(p_course_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.courses c
  set location = sub.centroid
  from (
    select extensions.st_centroid(extensions.st_collect(g))::extensions.geography as centroid
    from (
      select h.tee::extensions.geometry as g
      from public.holes h where h.course_id = p_course_id and h.tee is not null
      union all
      select extensions.st_centroid(f.geom::extensions.geometry)
      from public.hole_features f join public.holes h on h.id = f.hole_id
      where h.course_id = p_course_id and f.kind = 'green'
    ) pts
  ) sub
  where c.id = p_course_id and sub.centroid is not null
$$;
revoke execute on function public.refresh_course_location(uuid) from public, anon, authenticated;

create trigger holes_refresh_location
  after insert or update of tee or delete on public.holes
  for each row execute function public.holes_after_change();

create or replace function public.hole_features_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_course uuid;
begin
  select course_id into v_course from public.holes where id = coalesce(new.hole_id, old.hole_id);
  if v_course is not null then perform public.refresh_course_location(v_course); end if;
  return null;
end $$;
create trigger hole_features_refresh_location
  after insert or update of geom or delete on public.hole_features
  for each row execute function public.hole_features_after_change();

select public.refresh_course_location(id) from public.courses;

-- ── 7) Guardar un hoyo ──
-- p_changes: solo se tocan las claves presentes; null borra.
--   {"tee": {"lat":..,"lng":..,"source":"map"}, "green": [{"lat":..,"lng":..}, ...]}
create or replace function public.save_hole(
  p_hole_id uuid, p_par smallint, p_handicap smallint, p_changes jsonb default '{}'::jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_meta jsonb;
  v_changes jsonb := coalesce(p_changes, '{}'::jsonb);
begin
  select points_meta into v_meta from public.holes where id = p_hole_id;
  if not found then
    raise exception 'Hoyo no encontrado o sin permiso' using errcode = '42501';
  end if;

  if v_changes ? 'tee' then
    if v_changes->'tee' is null or v_changes->'tee' = 'null'::jsonb then
      v_meta := v_meta - 'tee';
    else
      v_meta := v_meta || jsonb_build_object('tee', jsonb_strip_nulls(jsonb_build_object(
        'source', coalesce(v_changes->'tee'->>'source', 'map'),
        'accuracy_m', (v_changes->'tee'->>'accuracy_m')::numeric,
        'updated_at', now())));
    end if;
  end if;

  update public.holes set
    par = p_par,
    handicap = p_handicap,
    tee = case when v_changes ? 'tee' then public.json_point(v_changes->'tee') else tee end,
    points_meta = v_meta
  where id = p_hole_id;
  if not found then
    raise exception 'Hoyo no encontrado o sin permiso' using errcode = '42501';
  end if;

  if v_changes ? 'green' then
    if v_changes->'green' is null or v_changes->'green' = 'null'::jsonb then
      delete from public.hole_features where hole_id = p_hole_id and kind = 'green';
    else
      insert into public.hole_features (hole_id, kind, geom, meta)
      values (p_hole_id, 'green', public.json_ring(v_changes->'green'),
              jsonb_build_object('source', coalesce(v_changes->>'green_source', 'map'), 'updated_at', now()))
      on conflict (hole_id) where kind = 'green'
      do update set geom = excluded.geom, meta = excluded.meta;
    end if;
  end if;
end $$;

grant execute on function public.save_hole(uuid, smallint, smallint, jsonb) to authenticated;
grant execute on function public.ring_json(extensions.geography) to anon, authenticated;
grant execute on function public.json_ring(jsonb) to authenticated;
