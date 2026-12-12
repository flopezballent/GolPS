-- Tee desde el que juega el jugador en la ronda (Negras / Azules / Blancas / Rojas).
alter table public.rounds
  add column tee text check (tee in ('black', 'blue', 'white', 'red'));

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
    client_updated_at = excluded.client_updated_at;

  delete from public.round_holes where round_id = v_id;
  insert into public.round_holes (round_id, hole_number, par_snapshot, strokes, putts, updated_at)
  select v_id, (x->>'hole_number')::smallint, (x->>'par')::smallint, (x->>'strokes')::smallint,
         coalesce((x->>'putts')::smallint, 0), now()
  from jsonb_array_elements(coalesce(p->'holes', '[]'::jsonb)) x
  where coalesce((x->>'strokes')::int, 0) > 0;

  return jsonb_build_object('id', v_id, 'applied', true);
end $$;

drop view public.my_rounds_v;
create view public.my_rounds_v with (security_invoker = true) as
select r.id, r.course_id, r.course_name, r.tee, r.start_hole, r.current_hole, r.status,
       r.started_at, r.finished_at, r.client_updated_at,
       count(h.hole_number)::int as holes_played,
       coalesce(sum(h.strokes), 0)::int as strokes,
       coalesce(sum(h.putts), 0)::int as putts,
       coalesce(sum(h.par_snapshot), 0)::int as par_played
from public.rounds r
left join public.round_holes h on h.round_id = r.id
group by r.id;
grant select on public.my_rounds_v to authenticated;
