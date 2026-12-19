-- Cada club tiene una sola cancha (el club paga por su cancha).
-- El índice único es la garantía; create_course avisa antes con un mensaje claro.
drop index if exists public.courses_club_idx;
create unique index courses_one_per_club on public.courses (club_id);

create or replace function public.create_course(
  p_club_id uuid, p_name text, p_holes_count smallint,
  p_location jsonb default null, p_city text default null, p_address text default null)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if exists (select 1 from public.courses where club_id = p_club_id) then
    raise exception 'Este club ya tiene su cancha' using errcode = '22023';
  end if;

  insert into public.courses (club_id, name, holes_count, location, city, address)
  values (p_club_id, trim(p_name), p_holes_count, public.json_point(p_location), p_city, p_address)
  returning id into v_id;

  insert into public.holes (course_id, number)
  select v_id, n from generate_series(1, p_holes_count) n;
  return v_id;
end $$;
