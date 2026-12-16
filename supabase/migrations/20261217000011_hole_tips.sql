-- =============================================================================
-- Tips por hoyo: un texto del club con consejos para jugarlo (el jugador lo ve con "Tips").
-- =============================================================================

alter table public.holes add column tips text check (char_length(tips) <= 2000);

-- Vista de lectura: suma `tips` (las demás columnas no cambian).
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
       h.tips
from public.holes h
left join public.hole_features g on g.hole_id = h.id and g.kind = 'green';
grant select on public.holes_v to anon, authenticated;

-- save_hole: además acepta "tips": "texto" (vacío o null lo borra).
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
    tips = case when v_changes ? 'tips' then nullif(btrim(v_changes->>'tips'), '') else tips end,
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
