-- =============================================================================
-- Salidas por color: cada hoyo puede tener un tee Negro, Azul, Blanco y Rojo.
--
-- El jugador elige su salida al empezar la ronda y las distancias se miden desde ese tee.
-- `holes.tee` queda como "salida principal" (la primera cargada en el orden Blancas, Azules,
-- Negras, Rojas): la usan la completitud del hoyo, el encuadre y la ubicación de la cancha, y
-- es la salida de respaldo si el hoyo no tiene la del color elegido.
-- =============================================================================

create table public.hole_tees (
  hole_id    uuid not null references public.holes(id) on delete cascade,
  color      text not null check (color in ('black', 'blue', 'white', 'red')),
  location   extensions.geography(Point, 4326) not null,
  -- {"source": "map" | "gps" | "seed", "accuracy_m": .., "updated_at": ".."}
  meta       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (hole_id, color)
);
create trigger hole_tees_updated_at before update on public.hole_tees
  for each row execute function public.set_updated_at();

alter table public.hole_tees enable row level security;
create policy hole_tees_select on public.hole_tees for select to anon, authenticated
  using (exists (select 1 from public.holes h where h.id = hole_id and public.can_view_course(h.course_id)));
create policy hole_tees_write on public.hole_tees for all to authenticated
  using (exists (select 1 from public.holes h where h.id = hole_id and public.can_edit_course(h.course_id)))
  with check (exists (select 1 from public.holes h where h.id = hole_id and public.can_edit_course(h.course_id)));
grant select on public.hole_tees to anon;
grant select, insert, update, delete on public.hole_tees to authenticated;

-- El tee que ya tenía cada hoyo pasa a ser la salida Blanca (la que la app elige por defecto).
insert into public.hole_tees (hole_id, color, location, meta)
select h.id, 'white', h.tee, coalesce(h.points_meta -> 'tee', '{}'::jsonb)
from public.holes h
where h.tee is not null
on conflict do nothing;

-- Salidas de un hoyo como {"white": {"lat","lng"}, "blue": {...}}.
create or replace function public.hole_tees_json(p_hole_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(t.color, public.point_json(t.location)), '{}'::jsonb)
  from public.hole_tees t where t.hole_id = p_hole_id
$$;
grant execute on function public.hole_tees_json(uuid) to anon, authenticated;

-- Vista de lectura: suma `tees` (las demás columnas no cambian).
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

-- ── save_hole: además acepta "tees": {"blue": {"lat","lng","source"} | null, ...} ──
-- Con "tees", la salida principal (holes.tee) se recalcula: Blancas, Azules, Negras, Rojas.
create or replace function public.save_hole(
  p_hole_id uuid, p_par smallint, p_handicap smallint, p_changes jsonb default '{}'::jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_meta jsonb;
  v_changes jsonb := coalesce(p_changes, '{}'::jsonb);
  v_color text;
  v_value jsonb;
  v_primary record;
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

  if v_changes ? 'tees' then
    for v_color, v_value in select key, value from jsonb_each(v_changes->'tees') loop
      if v_color not in ('black', 'blue', 'white', 'red') then
        raise exception 'Color de salida inválido: %', v_color using errcode = '22023';
      end if;
      if v_value is null or v_value = 'null'::jsonb then
        delete from public.hole_tees where hole_id = p_hole_id and color = v_color;
      else
        insert into public.hole_tees (hole_id, color, location, meta)
        values (p_hole_id, v_color, public.json_point(v_value), jsonb_strip_nulls(jsonb_build_object(
          'source', coalesce(v_value->>'source', 'map'),
          'accuracy_m', (v_value->>'accuracy_m')::numeric,
          'updated_at', now())))
        on conflict (hole_id, color) do update set location = excluded.location, meta = excluded.meta;
      end if;
    end loop;

    select t.location, t.meta into v_primary
    from public.hole_tees t
    where t.hole_id = p_hole_id
    order by array_position(array['white', 'blue', 'black', 'red'], t.color)
    limit 1;

    update public.holes set
      tee = v_primary.location,
      points_meta = case when v_primary.location is null then points_meta - 'tee'
                         else points_meta || jsonb_build_object('tee', v_primary.meta) end
    where id = p_hole_id;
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
