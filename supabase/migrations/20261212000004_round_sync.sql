-- =============================================================================
-- Rondas en la cuenta del jugador: sincronización desde el dispositivo.
--
-- La ronda se juega en el teléfono (IndexedDB) y se sube entera cuando hay sesión y señal.
-- El id lo genera el cliente: subir la misma ronda dos veces es idempotente. Si el servidor
-- ya tiene una versión más nueva (client_updated_at), se ignora la vieja.
-- =============================================================================

alter table public.rounds
  add column current_hole smallint check (current_hole between 1 and 18),
  -- Nombre de la cancha al jugar: el historial se ve aunque la cancha se desactive o renombre.
  add column course_name text,
  add column client_updated_at timestamptz;

-- Sube (o actualiza) una ronda completa con sus hoyos, en una sola transacción.
-- p: {"id","course_id","course_name","start_hole","current_hole","status","started_at",
--     "finished_at","updated_at","holes":[{"hole_number","par","strokes","putts"}]}
create or replace function public.upsert_round(p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_id uuid := (p->>'id')::uuid;
  v_updated timestamptz := (p->>'updated_at')::timestamptz;
  v_existing timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'Necesitás ingresar para guardar rondas' using errcode = '42501';
  end if;

  select client_updated_at into v_existing from public.rounds where id = v_id;
  if found and v_existing is not null and v_existing >= v_updated then
    return jsonb_build_object('id', v_id, 'applied', false);
  end if;

  insert into public.rounds (id, user_id, course_id, course_name, start_hole, current_hole, status,
                             started_at, finished_at, client_updated_at)
  values (v_id, (select auth.uid()), (p->>'course_id')::uuid, p->>'course_name', (p->>'start_hole')::smallint,
          (p->>'current_hole')::smallint, p->>'status', (p->>'started_at')::timestamptz,
          (p->>'finished_at')::timestamptz, v_updated)
  on conflict (id) do update set
    course_name = excluded.course_name,
    current_hole = excluded.current_hole,
    status = excluded.status,
    finished_at = excluded.finished_at,
    client_updated_at = excluded.client_updated_at;

  -- Los hoyos se reemplazan enteros (la ronda del dispositivo es la fuente de verdad).
  delete from public.round_holes where round_id = v_id;
  insert into public.round_holes (round_id, hole_number, par_snapshot, strokes, putts, updated_at)
  select v_id, (x->>'hole_number')::smallint, (x->>'par')::smallint, (x->>'strokes')::smallint,
         coalesce((x->>'putts')::smallint, 0), now()
  from jsonb_array_elements(coalesce(p->'holes', '[]'::jsonb)) x
  where coalesce((x->>'strokes')::int, 0) > 0;

  return jsonb_build_object('id', v_id, 'applied', true);
end $$;

grant execute on function public.upsert_round(jsonb) to authenticated;

-- Resumen de las rondas del usuario (RLS: solo las propias).
create view public.my_rounds_v with (security_invoker = true) as
select r.id, r.course_id, r.course_name, r.start_hole, r.current_hole, r.status,
       r.started_at, r.finished_at, r.client_updated_at,
       count(h.hole_number)::int as holes_played,
       coalesce(sum(h.strokes), 0)::int as strokes,
       coalesce(sum(h.putts), 0)::int as putts,
       coalesce(sum(h.par_snapshot), 0)::int as par_played
from public.rounds r
left join public.round_holes h on h.round_id = r.id
group by r.id;

grant select on public.my_rounds_v to authenticated;
