-- =============================================================================
-- Privilegios explícitos para los roles de la API (anon / authenticated).
--
-- Los proyectos nuevos de Supabase no otorgan privilegios automáticamente sobre las
-- tablas que crea una migración: sin estos GRANT, PostgREST responde 42501
-- ("permission denied") antes de llegar a evaluar RLS. RLS sigue decidiendo QUÉ filas;
-- estos GRANT deciden QUÉ operaciones existen. Cada tabla nueva necesita los suyos.
-- =============================================================================

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Jugadores sin cuenta: solo lectura de canchas activas (filtradas por RLS).
grant select on public.clubs, public.courses, public.holes to anon;
grant select on public.courses_v, public.holes_v to anon, authenticated;

-- Usuarios logueados.
grant select on public.profiles to authenticated;
grant update (display_name, units) on public.profiles to authenticated;
grant select on public.platform_admins to authenticated;

grant select, insert, update, delete on public.clubs to authenticated;
grant select, insert, update, delete on public.club_members to authenticated;

grant select, insert, delete on public.courses to authenticated;
-- is_active y club_id quedan fuera: solo set_course_active() (superadmin) cambia la visibilidad.
grant update (name, holes_count, location, city, address) on public.courses to authenticated;

grant select, insert, update, delete on public.holes to authenticated;
grant select, insert, update, delete on public.rounds, public.round_holes to authenticated;

-- Funciones RPC: permisos explícitos en lugar de depender del default de PUBLIC.
grant execute on function public.is_superadmin() to anon, authenticated;
grant execute on function public.is_club_admin(uuid) to anon, authenticated;
grant execute on function public.can_edit_course(uuid) to anon, authenticated;
grant execute on function public.can_view_course(uuid) to anon, authenticated;
grant execute on function public.point_json(extensions.geography) to anon, authenticated;
grant execute on function public.json_point(jsonb) to authenticated;
grant execute on function public.create_course(uuid, text, smallint, jsonb, text, text) to authenticated;
grant execute on function public.update_course(uuid, text, smallint, jsonb, text, text) to authenticated;
grant execute on function public.save_hole(uuid, smallint, smallint, jsonb) to authenticated;
grant execute on function public.set_course_active(uuid, boolean) to authenticated;
