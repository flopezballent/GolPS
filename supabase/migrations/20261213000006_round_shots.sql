-- =============================================================================
-- Golpes marcados con GPS ("Marcar golpe").
--
-- Cada marca es la posición DESDE la que el jugador pegó el golpe `seq` de un hoyo (marca
-- antes de pegar). Dónde terminó un golpe = la marca siguiente del mismo hoyo; el último
-- golpe marcado termina donde empiezan los putts (sin ubicación).
--
-- Dos usos:
--   1. El jugador recupera sus golpes en cualquier dispositivo (RLS: solo los suyos).
--   2. Los administradores de la cancha sacan estadísticas por hoyo y mapas de calor con
--      course_shots(): datos ANÓNIMOS (sin usuario), solo de sus canchas.
-- =============================================================================

create table public.round_shots (
  round_id    uuid not null references public.rounds(id) on delete cascade,
  hole_number smallint not null check (hole_number between 1 and 18),
  seq         smallint not null check (seq between 1 and 30),
  -- Copia de rounds.course_id: las consultas por cancha/hoyo no necesitan joins.
  course_id   uuid not null references public.courses(id) on delete cascade,
  location    extensions.geography(Point, 4326) not null,
  accuracy_m  real check (accuracy_m >= 0),
  taken_at    timestamptz not null,
  primary key (round_id, hole_number, seq)
);
create index round_shots_course_hole_idx on public.round_shots (course_id, hole_number);
create index round_shots_location_gix on public.round_shots using gist (location);

alter table public.round_shots enable row level security;
create policy round_shots_owner on public.round_shots for all to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.rounds r where r.id = round_id and r.user_id = (select auth.uid())));
grant select, insert, delete on public.round_shots to authenticated;

-- Golpes de mis rondas con lat/lng (security_invoker: respeta RLS).
create view public.my_round_shots_v with (security_invoker = true) as
select s.round_id, s.hole_number, s.seq,
       extensions.st_y(s.location::extensions.geometry) as lat,
       extensions.st_x(s.location::extensions.geometry) as lng,
       s.accuracy_m, s.taken_at
from public.round_shots s;
grant select on public.my_round_shots_v to authenticated;

-- ── upsert_round: además de los hoyos, reemplaza los golpes marcados ──
-- p.holes[].shots: [{"lat","lng","accuracy_m","taken_at"}] en orden de juego (opcional).
create or replace function public.upsert_round(p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_id uuid := (p->>'id')::uuid;
  v_updated timestamptz := (p->>'updated_at')::timestamptz;
  v_existing timestamptz;
  v_course uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Necesitás ingresar para guardar rondas' using errcode = '42501';
  end if;

  select client_updated_at into v_existing from public.rounds where id = v_id;
  if found and v_existing is not null and v_existing >= v_updated then
    return jsonb_build_object('id', v_id, 'applied', false);
  end if;

  insert into public.rounds (id, user_id, course_id, course_name, tee, start_hole, current_hole, status,
                             started_at, finished_at, client_updated_at)
  values (v_id, (select auth.uid()), (p->>'course_id')::uuid, p->>'course_name', p->>'tee', (p->>'start_hole')::smallint,
          (p->>'current_hole')::smallint, p->>'status', (p->>'started_at')::timestamptz,
          (p->>'finished_at')::timestamptz, v_updated)
  on conflict (id) do update set
    course_name = excluded.course_name,
    tee = excluded.tee,
    current_hole = excluded.current_hole,
    status = excluded.status,
    finished_at = excluded.finished_at,
    client_updated_at = excluded.client_updated_at
  returning course_id into v_course;

  delete from public.round_holes where round_id = v_id;
  insert into public.round_holes (round_id, hole_number, par_snapshot, strokes, putts, updated_at)
  select v_id, (x->>'hole_number')::smallint, (x->>'par')::smallint, (x->>'strokes')::smallint,
         coalesce((x->>'putts')::smallint, 0), now()
  from jsonb_array_elements(coalesce(p->'holes', '[]'::jsonb)) x
  where coalesce((x->>'strokes')::int, 0) > 0;

  delete from public.round_shots where round_id = v_id;
  insert into public.round_shots (round_id, hole_number, seq, course_id, location, accuracy_m, taken_at)
  select v_id, (x->>'hole_number')::smallint, s.ord::smallint, v_course,
         extensions.st_setsrid(extensions.st_makepoint((s.v->>'lng')::float8, (s.v->>'lat')::float8), 4326)::extensions.geography,
         (s.v->>'accuracy_m')::real, (s.v->>'taken_at')::timestamptz
  from jsonb_array_elements(coalesce(p->'holes', '[]'::jsonb)) x
  cross join lateral jsonb_array_elements(coalesce(x->'shots', '[]'::jsonb)) with ordinality as s(v, ord)
  where coalesce((x->>'strokes')::int, 0) > 0 and s.ord <= 30;

  return jsonb_build_object('id', v_id, 'applied', true);
end $$;

-- ── Estadísticas para el club: golpes anónimos de una cancha ──
-- Una fila por golpe marcado: desde dónde se pegó, dónde terminó (la marca siguiente; null
-- si después vinieron los putts) y la distancia. Sin datos del jugador: `round_ref` solo
-- agrupa los golpes de una misma ronda (para dibujar recorridos), no identifica a nadie.
-- Solo para administradores de la cancha (o superadmin).
create or replace function public.course_shots(p_course_id uuid, p_hole smallint default null)
returns table (
  round_ref uuid,
  played_on date,
  tee text,
  hole_number smallint,
  par smallint,
  hole_strokes smallint,
  hole_putts smallint,
  seq smallint,
  from_lat float8,
  from_lng float8,
  to_lat float8,
  to_lng float8,
  distance_m float8,
  from_green_center_m float8,
  accuracy_m real
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_edit_course(p_course_id) then
    raise exception 'Solo los administradores de la cancha ven sus estadísticas' using errcode = '42501';
  end if;
  return query
  with s as (
    select rs.*, lead(rs.location) over (partition by rs.round_id, rs.hole_number order by rs.seq) as next_location
    from public.round_shots rs
    where rs.course_id = p_course_id and (p_hole is null or rs.hole_number = p_hole)
  )
  select s.round_id, (s.taken_at at time zone 'America/Argentina/Buenos_Aires')::date, r.tee, s.hole_number,
         h.par_snapshot, h.strokes, h.putts, s.seq,
         extensions.st_y(s.location::extensions.geometry), extensions.st_x(s.location::extensions.geometry),
         extensions.st_y(s.next_location::extensions.geometry), extensions.st_x(s.next_location::extensions.geometry),
         extensions.st_distance(s.location, s.next_location),
         extensions.st_distance(s.location, extensions.st_centroid(g.geom::extensions.geometry)::extensions.geography),
         s.accuracy_m
  from s
  join public.rounds r on r.id = s.round_id
  join public.round_holes h on h.round_id = s.round_id and h.hole_number = s.hole_number
  left join public.holes ho on ho.course_id = s.course_id and ho.number = s.hole_number
  left join public.hole_features g on g.hole_id = ho.id and g.kind = 'green'
  order by s.hole_number, s.round_id, s.seq;
end $$;

revoke execute on function public.course_shots(uuid, smallint) from public, anon;
grant execute on function public.course_shots(uuid, smallint) to authenticated;
