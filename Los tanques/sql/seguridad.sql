-- =========================================================
-- LOS TANQUES GRILL'S — Refuerzo de seguridad
-- ---------------------------------------------------------
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → Run
-- (si ya corriste setup.sql antes). Se puede repetir sin problema.
--
-- 1. Solo el administrador registrado puede modificar datos y fotos.
-- 2. La base de datos rechaza textos muy largos y links no https.
-- =========================================================

-- ---------------------------------------------------------
-- ADMINISTRADORES: solo las cuentas de esta lista pueden
-- modificar el menú y las fotos. Aunque alguien lograra crear
-- otra cuenta en Supabase, no podría cambiar nada.
-- ---------------------------------------------------------
create table if not exists public.administradores (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.administradores enable row level security;
-- Sin políticas: la tabla NO se puede leer ni modificar desde la página.
revoke all on public.administradores from anon, authenticated;

-- ¿El usuario que hace la petición es administrador?
-- security definer: puede leer la tabla aunque el usuario no.
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.administradores a where a.user_id = auth.uid());
$$;
revoke all on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- Registrar al administrador (el usuario creado en Authentication).
-- Para agregar otro: cambia el correo y vuelve a ejecutar esta línea.
insert into public.administradores (user_id)
select id from auth.users where lower(email) = lower('lostanques.co@gmail.com')
on conflict do nothing;


-- ---------------------------------------------------------
-- LÍMITES DE LOS DATOS: la base de datos rechaza textos
-- demasiado largos y links que no sean https, aunque alguien
-- se salte el formulario del panel.
-- ---------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('ajustes',   'ajustes_nombre_len',    'char_length(nombre_restaurante) between 1 and 60'),
      ('ajustes',   'ajustes_eslogan_len',   'char_length(coalesce(eslogan, '''')) <= 80'),
      ('ajustes',   'ajustes_telefono_len',  'char_length(coalesce(telefono, '''')) <= 30'),
      ('ajustes',   'ajustes_whatsapp_len',  'char_length(coalesce(whatsapp, '''')) <= 20'),
      ('ajustes',   'ajustes_direccion_len', 'char_length(coalesce(direccion, '''')) <= 140'),
      ('ajustes',   'ajustes_horario_len',   'char_length(coalesce(horario, '''')) <= 300'),
      ('ajustes',   'ajustes_instagram_len', 'char_length(coalesce(instagram, '''')) <= 60'),
      ('ajustes',   'ajustes_tiktok_len',    'char_length(coalesce(tiktok, '''')) <= 60'),
      ('ajustes',   'ajustes_historia_len',  'char_length(coalesce(historia, '''')) <= 2000'),
      ('ajustes',   'ajustes_facebook_url',  'coalesce(facebook, '''') = '''' or (facebook ~* ''^https?://'' and char_length(facebook) <= 200)'),
      ('ajustes',   'ajustes_logo_url',      'coalesce(logo_url, '''') = '''' or (logo_url ~* ''^https://'' and char_length(logo_url) <= 500)'),
      ('ajustes',   'ajustes_foto_hist_url', 'coalesce(foto_historia, '''') = '''' or (foto_historia ~* ''^https://'' and char_length(foto_historia) <= 500)'),
      ('productos', 'productos_imagen_url',  'coalesce(imagen_url, '''') = '''' or (imagen_url ~* ''^https://'' and char_length(imagen_url) <= 500)'),
      ('productos', 'productos_precio_max',  'precio <= 10000000 and (precio_doble is null or precio_doble <= 10000000)')
    ) as t(tabla, nombre, regla)
  loop
    if not exists (select 1 from pg_constraint where conname = r.nombre) then
      -- "not valid": no revisa filas viejas, solo lo que se guarde de ahora en adelante
      execute format('alter table public.%I add constraint %I check (%s) not valid', r.tabla, r.nombre, r.regla);
    end if;
  end loop;
end $$;


-- Políticas: cambiar "cualquier usuario con sesión" por "solo administradores"
drop policy if exists "Admin gestiona categorias" on public.categorias;
drop policy if exists "Admin gestiona productos"  on public.productos;
drop policy if exists "Admin gestiona ajustes"    on public.ajustes;
drop policy if exists "Fotos: admin puede ver la lista" on storage.objects;
drop policy if exists "Fotos: admin puede subir"        on storage.objects;
drop policy if exists "Fotos: admin puede reemplazar"   on storage.objects;
drop policy if exists "Fotos: admin puede borrar"       on storage.objects;

create policy "Admin gestiona categorias" on public.categorias
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "Admin gestiona productos" on public.productos
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "Admin gestiona ajustes" on public.ajustes
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "Fotos: admin puede ver la lista" on storage.objects
  for select to authenticated
  using (bucket_id = 'productos' and (select public.es_admin()));

create policy "Fotos: admin puede subir" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and (select public.es_admin()));

create policy "Fotos: admin puede reemplazar" on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and (select public.es_admin()))
  with check (bucket_id = 'productos' and (select public.es_admin()));

create policy "Fotos: admin puede borrar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and (select public.es_admin()));

-- Comprobación: debe mostrar el correo del administrador.
-- Si sale vacío, el correo de arriba no coincide con el usuario de Authentication.
select u.email as administrador
from public.administradores a join auth.users u on u.id = a.user_id;
