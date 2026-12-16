-- =============================================================================
-- Fuera de límite (OB): líneas por hoyo que marca el club y ve el jugador (punteadas).
--
-- Un hoyo puede tener varias líneas (p. ej. a la izquierda y detrás del green). Se guardan
-- en `hole_lines` (preparada para otros tipos de línea más adelante).
-- =============================================================================

create table public.hole_lines (
  id         uuid primary key default gen_random_uuid(),
  hole_id    uuid not null references public.holes(id) on delete cascade,
  kind       text not null check (kind in ('ob')),
  position   smallint not null default 0,
  geom       extensions.geography(LineString, 4326) not null,
  updated_at timestamptz not null default now()
);
create index hole_lines_hole_idx on public.hole_lines (hole_id, kind, position);

alter table public.hole_lines enable row level security;
create policy hole_lines_select on public.hole_lines for select to anon, authenticated
  using (exists (select 1 from public.holes h where h.id = hole_id and public.can_view_course(h.course_id)));
create policy hole_lines_write on public.hole_lines for all to authenticated
  using (exists (select 1 from public.holes h where h.id = hole_id and public.can_edit_course(h.course_id)))
  with check (exists (select 1 from public.holes h where h.id = hole_id and public.can_edit_course(h.course_id)));
grant select on public.hole_lines to anon;
grant select, insert, update, delete on public.hole_lines to authenticated;

-- Línea → [{"lat","lng"}, ...]
create or replace function public.line_json(g extensions.geography)
returns jsonb language sql immutable set search_path = '' as $$
  select case when g is null then null else (
    select jsonb_agg(jsonb_build_object('lat', extensions.st_y(d.geom), 'lng', extensions.st_x(d.geom)) order by d.path[1])
    from extensions.st_dumppoints(g::extensions.geometry) d
  ) end
$$;
grant execute on function public.line_json(extensions.geography) to anon, authenticated;

-- [{"lat","lng"}, ...] → línea (mínimo 2 puntos)
create or replace function public.json_line(j jsonb)
returns extensions.geography language plpgsql immutable set search_path = '' as $$
declare
  pts extensions.geometry[] := '{}';
  e jsonb;
begin
  if jsonb_typeof(j) <> 'array' or jsonb_array_length(j) < 2 then
    raise exception 'Cada línea de fuera de límite necesita al menos 2 puntos' using errcode = '22023';
  end if;
  for e in select value from jsonb_array_elements(j) loop
    pts := pts || public.json_point(e)::extensions.geometry;
  end loop;
  return extensions.st_setsrid(extensions.st_makeline(pts), 4326)::extensions.geography;
end $$;
grant execute on function public.json_line(jsonb) to authenticated;

-- Líneas OB de un hoyo como [[{"lat","lng"}, ...], ...]
create or replace function public.hole_ob_json(p_hole_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.line_json(l.geom) order by l.position), '[]'::jsonb)
  from public.hole_lines l where l.hole_id = p_hole_id and l.kind = 'ob'
$$;
grant execute on function public.hole_ob_json(uuid) to anon, authenticated;

-- Vista de lectura: suma `ob` (las demás columnas no cambian).
drop view public.holes_v;
create view public.holes_v with (security_invoker = true) as
select h.id, h.course_id, h.number, h.par, h.handicap,
       public.point_json(h.tee) as tee,
       public.ring_json(g.geom) as green,
       h.points_meta -> 'tee' as tee_meta,
       g.meta as green_meta,
       (h.tee is not null and g.geom is not null) as is_complete,
       greatest(h.updated_at, g.updated_at) as updated_at,
       public.hole_tees_json(h.id) as tees,
       public.hole_ob_json(h.id) as ob
from public.holes h
left join public.hole_features g on g.hole_id = h.id and g.kind = 'green';
grant select on public.holes_v to anon, authenticated;

-- save_hole: con "ob": [[{"lat","lng"}, ...], ...] (o null) se reemplazan todas las líneas OB
-- del hoyo. Se envuelve la función anterior para no repetir su lógica.
alter function public.save_hole(uuid, smallint, smallint, jsonb) rename to save_hole_base;

create or replace function public.save_hole(
  p_hole_id uuid, p_par smallint, p_handicap smallint, p_changes jsonb default '{}'::jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_changes jsonb := coalesce(p_changes, '{}'::jsonb);
begin
  perform public.save_hole_base(p_hole_id, p_par, p_handicap, v_changes - 'ob');
  if v_changes ? 'ob' then
    delete from public.hole_lines where hole_id = p_hole_id and kind = 'ob';
    if jsonb_typeof(v_changes->'ob') = 'array' then
      insert into public.hole_lines (hole_id, kind, position, geom)
      select p_hole_id, 'ob', (x.ord - 1)::smallint, public.json_line(x.line)
      from jsonb_array_elements(v_changes->'ob') with ordinality as x(line, ord);
    end if;
  end if;
end $$;

revoke execute on function public.save_hole_base(uuid, smallint, smallint, jsonb) from public, anon;
grant execute on function public.save_hole_base(uuid, smallint, smallint, jsonb) to authenticated;
grant execute on function public.save_hole(uuid, smallint, smallint, jsonb) to authenticated;
