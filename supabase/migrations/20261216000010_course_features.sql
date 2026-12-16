-- =============================================================================
-- Elementos de la cancha: una capa común (fuera de límite, bunkers, agua, puntos…) que se
-- carga una vez para toda la cancha y se ve en todos los hoyos.
--
-- Reemplaza las líneas OB por hoyo (`hole_lines`): las que ya estaban cargadas pasan a la
-- capa de la cancha. Las salidas y el green siguen siendo de cada hoyo.
-- =============================================================================

-- Forma de cada tipo: línea, polígono o punto.
create or replace function public.feature_shape(p_kind text)
returns text language sql immutable set search_path = '' as $$
  select case p_kind
    when 'ob' then 'line'
    when 'bunker' then 'polygon'
    when 'water' then 'polygon'
    when 'tree' then 'point'
    when 'marker' then 'point'
  end
$$;

create table public.course_features (
  id         uuid primary key default gen_random_uuid(),
  course_id  uuid not null references public.courses(id) on delete cascade,
  kind       text not null check (public.feature_shape(kind) is not null),
  name       text check (char_length(name) <= 80),
  geom       extensions.geography not null,
  position   int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_features_shape check (
    extensions.geometrytype(geom::extensions.geometry) = case public.feature_shape(kind)
      when 'line' then 'LINESTRING' when 'polygon' then 'POLYGON' else 'POINT' end
  )
);
create index course_features_course_idx on public.course_features (course_id, position);
create index course_features_geom_gix on public.course_features using gist (geom);
create trigger course_features_updated_at before update on public.course_features
  for each row execute function public.set_updated_at();

alter table public.course_features enable row level security;
create policy course_features_select on public.course_features for select to anon, authenticated
  using (public.can_view_course(course_id));
create policy course_features_write on public.course_features for all to authenticated
  using (public.can_edit_course(course_id)) with check (public.can_edit_course(course_id));
grant select on public.course_features to anon;
grant select, insert, update, delete on public.course_features to authenticated;

-- Pasar las líneas OB que ya estaban cargadas por hoyo a la capa de la cancha.
insert into public.course_features (course_id, kind, geom, position, created_at, updated_at)
select h.course_id, 'ob', l.geom, row_number() over (partition by h.course_id order by h.number, l.position)::int,
       l.updated_at, l.updated_at
from public.hole_lines l join public.holes h on h.id = l.hole_id
where l.kind = 'ob';

-- Vista de lectura: coordenadas como [{"lat","lng"}, ...] (un punto = un elemento).
create view public.course_features_v with (security_invoker = true) as
select f.id, f.course_id, f.kind, f.name, f.position,
       case public.feature_shape(f.kind)
         when 'line' then public.line_json(f.geom)
         when 'polygon' then public.ring_json(f.geom)
         else jsonb_build_array(public.point_json(f.geom))
       end as coords
from public.course_features f;
grant select on public.course_features_v to anon, authenticated;

-- Guarda la capa completa de una cancha (reemplaza todos sus elementos).
-- p_features: [{"kind": "ob", "name": null, "coords": [{"lat","lng"}, ...]}, ...]
create or replace function public.save_course_features(p_course_id uuid, p_features jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_shape text;
  f record;
begin
  if not public.can_edit_course(p_course_id) then
    raise exception 'Sin permiso para editar esta cancha' using errcode = '42501';
  end if;
  if jsonb_typeof(p_features) <> 'array' or jsonb_array_length(p_features) > 500 then
    raise exception 'Lista de elementos inválida' using errcode = '22023';
  end if;
  delete from public.course_features where course_id = p_course_id;
  for f in select value as v, ordinality as ord from jsonb_array_elements(p_features) with ordinality loop
    v_shape := public.feature_shape(f.v->>'kind');
    if v_shape is null then
      raise exception 'Tipo de elemento inválido: %', f.v->>'kind' using errcode = '22023';
    end if;
    insert into public.course_features (course_id, kind, name, geom, position)
    values (
      p_course_id, f.v->>'kind', nullif(trim(f.v->>'name'), ''),
      case v_shape
        when 'line' then public.json_line(f.v->'coords')
        when 'polygon' then public.json_ring(f.v->'coords')
        else public.json_point(f.v->'coords'->0)
      end,
      f.ord::int
    );
  end loop;
end $$;
grant execute on function public.save_course_features(uuid, jsonb) to authenticated;
grant execute on function public.feature_shape(text) to anon, authenticated;

-- ── Quitar las líneas por hoyo ──
drop view public.holes_v;
create view public.holes_v with (security_invoker = true) as
select h.id, h.course_id, h.number, h.par, h.handicap,
       public.point_json(h.tee) as tee,
       public.ring_json(g.geom) as green,
       h.points_meta -> 'tee' as tee_meta,
       g.meta as green_meta,
       (h.tee is not null and g.geom is not null) as is_complete,
       greatest(h.updated_at, g.updated_at) as updated_at,
       public.hole_tees_json(h.id) as tees
from public.holes h
left join public.hole_features g on g.hole_id = h.id and g.kind = 'green';
grant select on public.holes_v to anon, authenticated;

drop function public.save_hole(uuid, smallint, smallint, jsonb);
alter function public.save_hole_base(uuid, smallint, smallint, jsonb) rename to save_hole;
grant execute on function public.save_hole(uuid, smallint, smallint, jsonb) to authenticated;

drop function public.hole_ob_json(uuid);
drop table public.hole_lines;
