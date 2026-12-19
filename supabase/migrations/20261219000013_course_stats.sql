-- =============================================================================
-- Estadísticas de la cancha para el club (pantalla «Estadísticas» del panel).
--
-- Solo agregados: ninguna función devuelve quién jugó. Las rondas tienen RLS por dueño,
-- así que estas funciones son security definer y controlan permisos con can_edit_course.
-- Los golpes marcados (mapas de calor) salen de course_shots(), que ya existe.
-- =============================================================================

-- Resumen de la cancha: rondas, hoyos jugados, golpes marcados y última fecha de juego.
create or replace function public.course_stats_summary(p_course_id uuid)
returns table (
  rounds int,
  finished_rounds int,
  holes_played int,
  shots_marked int,
  last_played date
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_edit_course(p_course_id) then
    raise exception 'Solo los administradores de la cancha ven sus estadísticas' using errcode = '42501';
  end if;
  return query
  select
    -- Rondas con al menos un hoyo anotado (las que se abrieron y no se jugaron no cuentan).
    (select count(*)::int from public.rounds r
      where r.course_id = p_course_id and exists (select 1 from public.round_holes h where h.round_id = r.id)),
    (select count(*)::int from public.rounds r
      where r.course_id = p_course_id and r.status = 'finished'
        and exists (select 1 from public.round_holes h where h.round_id = r.id)),
    (select count(*)::int from public.round_holes h join public.rounds r on r.id = h.round_id where r.course_id = p_course_id),
    (select count(*)::int from public.round_shots s where s.course_id = p_course_id),
    (select max((r.started_at at time zone 'America/Argentina/Buenos_Aires')::date) from public.rounds r
      where r.course_id = p_course_id and exists (select 1 from public.round_holes h where h.round_id = r.id));
end $$;

-- Una fila por hoyo de la cancha (aunque nadie lo haya jugado): promedio de golpes y putts,
-- y cuántas veces se hizo cada resultado respecto del par con el que se jugó.
create or replace function public.course_hole_stats(p_course_id uuid)
returns table (
  hole_number smallint,
  par smallint,
  plays int,
  avg_strokes numeric,
  avg_putts numeric,
  eagles int,   -- -2 o mejor
  birdies int,  -- -1
  pars int,     --  0
  bogeys int,   -- +1
  doubles int   -- +2 o peor
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_edit_course(p_course_id) then
    raise exception 'Solo los administradores de la cancha ven sus estadísticas' using errcode = '42501';
  end if;
  return query
  with played as (
    select rh.hole_number, rh.strokes, rh.putts, rh.strokes - rh.par_snapshot as diff
    from public.round_holes rh
    join public.rounds r on r.id = rh.round_id
    where r.course_id = p_course_id and rh.strokes is not null
  )
  select ho.number, ho.par,
         count(p.strokes)::int,
         round(avg(p.strokes), 2),
         -- Los putts sin anotar se guardan como 0: no cuentan para el promedio.
         round(avg(p.putts) filter (where p.putts > 0), 2),
         count(*) filter (where p.diff <= -2)::int,
         count(*) filter (where p.diff = -1)::int,
         count(*) filter (where p.diff = 0)::int,
         count(*) filter (where p.diff = 1)::int,
         count(*) filter (where p.diff >= 2)::int
  from public.holes ho
  left join played p on p.hole_number = ho.number
  where ho.course_id = p_course_id
  group by ho.number, ho.par
  order by ho.number;
end $$;

revoke execute on function public.course_stats_summary(uuid) from public, anon;
revoke execute on function public.course_hole_stats(uuid) from public, anon;
grant execute on function public.course_stats_summary(uuid) to authenticated;
grant execute on function public.course_hole_stats(uuid) to authenticated;
