-- =============================================================================
-- El jugador elimina su propia cuenta (lo exige la App Store y corresponde por privacidad).
--
-- Borra el usuario de Supabase Auth; por las claves foráneas `on delete cascade` se van su
-- perfil, sus rondas, hoyos y golpes marcados, y sus membresías de clubes. Las canchas que
-- haya creado quedan (clubs.created_by pasa a null).
--
-- Los superadmin no pueden borrarse desde la app: se podría perder el único acceso total.
-- =============================================================================

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Necesitás ingresar' using errcode = '42501';
  end if;
  if exists (select 1 from public.platform_admins where user_id = v_uid) then
    raise exception 'Una cuenta de superadmin no se puede eliminar desde la app' using errcode = '42501';
  end if;
  delete from auth.users where id = v_uid;
end $$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
