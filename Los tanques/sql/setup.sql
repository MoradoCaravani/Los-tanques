-- =========================================================
-- LOS TANQUES GRILL'S — Base de datos del menú digital
-- ---------------------------------------------------------
-- Cómo usarlo:
--   Supabase → SQL Editor → New query → pega TODO este archivo → Run.
--   Se puede correr más de una vez sin dañar nada (no duplica datos).
--
-- Crea:
--   1. Tablas: categorias, productos, ajustes
--   2. Seguridad (RLS): el público solo LEE lo activo;
--      solo el administrador (usuario con sesión) puede modificar.
--   3. Bucket público "productos" para las fotos y sus políticas.
--   4. Datos iniciales: el menú actual de Los Tanques.
-- =========================================================


-- ---------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------

-- Categorías del menú (Hamburguesas, Bebidas, etc.)
create table if not exists public.categorias (
  id          bigint generated always as identity primary key,
  nombre      text        not null check (char_length(nombre) between 1 and 60),
  orden       integer     not null default 0,
  activo      boolean     not null default true,   -- false = no se muestra en el menú
  created_at  timestamptz not null default now()
);

-- Productos del menú
create table if not exists public.productos (
  id            bigint generated always as identity primary key,
  categoria_id  bigint      not null references public.categorias (id) on delete restrict,
  nombre        text        not null check (char_length(nombre) between 1 and 80),
  descripcion   text        not null default '' check (char_length(descripcion) <= 600),
  precio        numeric(12,0) not null check (precio >= 0),           -- en pesos (COP)
  precio_doble  numeric(12,0) check (precio_doble is null or precio_doble >= 0), -- opcional: versión "doble"
  imagen_url    text,                                                 -- URL pública de la foto en Storage
  disponible    boolean     not null default true,   -- false = sale con la etiqueta "Agotado"
  destacado     boolean     not null default false,  -- true  = aparece en "Destacados de la casa"
  activo        boolean     not null default true,   -- false = oculto del menú público
  orden         integer     not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists productos_categoria_idx on public.productos (categoria_id);
create index if not exists productos_orden_idx     on public.productos (orden);
create index if not exists categorias_orden_idx    on public.categorias (orden);

-- Ajustes del restaurante (una sola fila, id = 1)
create table if not exists public.ajustes (
  id                  smallint primary key default 1 check (id = 1),
  nombre_restaurante  text not null default 'Los Tanques Grill''s',
  eslogan             text default '',
  telefono            text default '',
  whatsapp            text default '',   -- número de domicilios (al que llegan los pedidos)
  direccion           text default '',
  horario             text default '',
  instagram           text default '',
  facebook            text default '',
  tiktok              text default '',   -- usuario de TikTok (sin @)
  logo_url            text default '',
  historia            text default '',   -- texto de la sección "Nuestra historia"
  foto_historia       text default ''    -- foto de la sección "Nuestra historia" (vacío = foto del local)
);

-- Por si la tabla ya existía de una versión anterior, agrega las columnas nuevas
alter table public.productos add column if not exists precio_doble numeric(12,0);
alter table public.productos add column if not exists activo boolean not null default true;
alter table public.ajustes   add column if not exists facebook text default '';
alter table public.ajustes   add column if not exists tiktok text default '';
alter table public.ajustes   add column if not exists historia text default '';
alter table public.ajustes   add column if not exists foto_historia text default '';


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
-- 2. SEGURIDAD (Row Level Security)
-- ---------------------------------------------------------
alter table public.categorias enable row level security;
alter table public.productos  enable row level security;
alter table public.ajustes    enable row level security;

-- Permisos base de la API (RLS decide luego qué filas se ven)
grant usage on schema public to anon, authenticated;
grant select on public.categorias, public.productos, public.ajustes to anon;
grant select, insert, update, delete on public.categorias, public.productos, public.ajustes to authenticated;

-- Se borran antes de crearlas para poder correr el archivo varias veces
drop policy if exists "Publico ve categorias activas"   on public.categorias;
drop policy if exists "Admin gestiona categorias"        on public.categorias;
drop policy if exists "Publico ve productos activos"     on public.productos;
drop policy if exists "Admin gestiona productos"         on public.productos;
drop policy if exists "Publico ve ajustes"               on public.ajustes;
drop policy if exists "Admin gestiona ajustes"           on public.ajustes;

-- CATEGORÍAS
create policy "Publico ve categorias activas" on public.categorias
  for select to anon
  using (activo = true);

create policy "Admin gestiona categorias" on public.categorias
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- PRODUCTOS: el público ve los productos activos de categorías activas.
-- (Un producto activo pero NO disponible se muestra como "Agotado".)
create policy "Publico ve productos activos" on public.productos
  for select to anon
  using (
    activo = true
    and exists (
      select 1 from public.categorias c
      where c.id = productos.categoria_id and c.activo = true
    )
  );

create policy "Admin gestiona productos" on public.productos
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- AJUSTES
create policy "Publico ve ajustes" on public.ajustes
  for select to anon
  using (true);

create policy "Admin gestiona ajustes" on public.ajustes
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));


-- ---------------------------------------------------------
-- 3. STORAGE: bucket público "productos" para las fotos
-- ---------------------------------------------------------
-- Público: cualquiera puede VER las fotos por su URL.
-- Límite: 2 MB por archivo y solo imágenes (el panel ya las comprime a ~200 KB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Fotos: admin puede ver la lista"   on storage.objects;
drop policy if exists "Fotos: admin puede subir"          on storage.objects;
drop policy if exists "Fotos: admin puede reemplazar"     on storage.objects;
drop policy if exists "Fotos: admin puede borrar"         on storage.objects;

-- La lectura pública de las fotos la da el bucket "public".
-- Listar archivos, subir, reemplazar y borrar: solo el administrador.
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



-- ---------------------------------------------------------
-- 4. DATOS INICIALES (solo si las tablas están vacías)
-- ---------------------------------------------------------

-- Ajustes del restaurante
insert into public.ajustes (id, nombre_restaurante, eslogan, whatsapp, direccion, horario, instagram, facebook, historia)
values (
  1,
  'Los Tanques Grill''s',
  'Hamburguesas con carácter',
  '3123810565',
  'Cl. 32, Girardot, Cundinamarca',
  '',
  'lostanques.co',
  '',
  'Los Tanques nació de una idea sencilla: hacer hamburguesas de verdad, a la parrilla, con ingredientes generosos y sin complicaciones.' || E'\n\n' ||
  'Lo que empezó como un antojo entre amigos hoy es un punto de encuentro del barrio: luces encendidas, banderines amarillos, buena música y el olor a parrilla que se siente desde la calle.' || E'\n\n' ||
  'Cada hamburguesa se arma al momento, desde la Big Baby hasta la Big Mama, y en nuestro menú deluxe trabajamos con carne Angus y pan brioche. Ven con tu parche o pide a domicilio: aquí siempre hay una mesa para ti.'
)
on conflict (id) do nothing;

-- Categorías y productos del menú físico
do $$
declare
  c_deluxe bigint; c_hamb bigint; c_esp bigint; c_beb bigint; c_adi bigint;
begin
  if exists (select 1 from public.categorias) then
    raise notice 'Ya hay categorías: no se cargan los datos iniciales.';
    return;
  end if;

  insert into public.categorias (nombre, orden) values ('Menú Deluxe', 1)  returning id into c_deluxe;
  insert into public.categorias (nombre, orden) values ('Hamburguesas', 2) returning id into c_hamb;
  insert into public.categorias (nombre, orden) values ('Especiales', 3)   returning id into c_esp;
  insert into public.categorias (nombre, orden) values ('Bebidas', 4)      returning id into c_beb;
  insert into public.categorias (nombre, orden) values ('Adicionales', 5)  returning id into c_adi;

  insert into public.productos (categoria_id, nombre, descripcion, precio, precio_doble, destacado, orden) values
    (c_deluxe, 'Clásica Deluxe', 'Los sabores tradicionales de una buena hamburguesa: pan brioche, carne Angus, queso cheddar, tocineta y vegetales frescos.', 26000, 36000, true, 1),
    (c_deluxe, 'Onion Deluxe', 'Un sabor único: cebolla crujiente, salsa BBQ, tocineta ahumada, queso cheddar y nuestro aderezo de la casa, en pan brioche con carne Angus.', 26000, 36000, true, 2),
    (c_deluxe, 'Sweet Deluxe', 'Inspirada en los sabores dulces: mermelada de panela y miel con cebolla y tocineta, carne Angus, queso cheddar, pan brioche y un ingrediente secreto.', 26000, 36000, false, 3),
    (c_deluxe, 'Cheese Burger', 'Para los que aman lo dulce, salado y ahumado: pan brioche, carne Angus, cebolla caramelizada, tocineta ahumada y aderezo.', 26000, 36000, false, 4),
    (c_deluxe, 'Spicy Honey', 'Dulce y picante a la vez, con queso asado, tocineta y aderezo, en nuestro pan brioche casero.', 26000, 36000, true, 5);

  insert into public.productos (categoria_id, nombre, descripcion, precio, destacado, orden) values
    (c_hamb, 'Big Baby', 'Pan, carne, queso y vegetales.', 12000, false, 1),
    (c_hamb, 'Clásica', 'Pan, carne, queso, tocineta y vegetales.', 14000, false, 2),
    (c_hamb, 'Chicken', 'Pan, pollo casero o apanado, queso, tocineta y vegetales.', 16000, false, 3),
    (c_hamb, 'Bacon', 'Pan, carne, queso, triple tocineta y vegetales.', 18000, false, 4),
    (c_hamb, 'Bacon Cheese', 'Pan, carne, queso, tocineta y vegetales, gratinada con chips de tocineta.', 18000, false, 5),
    (c_hamb, 'Horny', 'Pan, carne, queso, tocineta, aros de cebolla, pepinillos y vegetales.', 18000, false, 6),
    (c_hamb, 'Campestre', 'Pan, carne, queso, tocineta, cebolla campesina y huevo frito.', 18000, false, 7),
    (c_hamb, 'Shelby', 'Pan, doble carne, doble queso, doble tocineta y vegetales.', 24000, false, 8),
    (c_hamb, 'Tanque', 'La de la casa: pan, doble carne, doble queso, doble tocineta, chorizo y vegetales.', 28000, true, 9),
    (c_hamb, 'Big Mama', 'Pan, triple carne, triple queso, triple tocineta, aderezo piña-ajo y vegetales.', 32000, true, 10),

    (c_esp, 'Perro Americano', 'Pan, salchicha, queso y cebolla.', 12000, false, 1),
    (c_esp, 'Papas Cargadas', 'Papas, carne, chorizo o salchicha, plátano, queso, chips de tocineta y maíz.', 32000, false, 2),
    (c_esp, 'Manny Fries', 'Papas, chorizo o salchicha, piña, queso campesino y chips de tocineta.', 22000, false, 3),
    (c_esp, 'Manny Snacks', '1 libra aprox. de pechuga de pollo apanado, acompañada de papa.', 28000, false, 4),
    (c_esp, 'Papas Cheese Bacon', 'Papa francesa, queso cheddar y chips de tocineta.', 14000, false, 5),
    (c_esp, 'Papotas', 'Papas, carne, chorizo, salchicha, maduro, queso campesino, queso doble crema, maíz y chips de tocineta. ¡Para compartir!', 48000, true, 6),
    (c_esp, 'Alitas', '10 piezas: 5 muslos y 5 alitas, acompañadas de papa.', 26000, false, 7),
    (c_esp, 'Costillas', '1 libra aprox. de costilla, acompañada de papa.', 28000, false, 8),
    (c_esp, 'Mazorcada', 'Carne, chorizo y maíz tierno con papitas gratinadas.', 22000, false, 9),

    (c_beb, 'Agua', '', 4000, false, 1),
    (c_beb, 'Gaseosa personal', '', 4000, false, 2),
    (c_beb, 'Limonada', 'Natural.', 6000, false, 3),
    (c_beb, 'Cerezada', 'Limonada de cereza.', 8000, false, 4),
    (c_beb, 'Yerbabuena', 'Limonada de yerbabuena.', 8000, false, 5),
    (c_beb, 'Maracuyá', 'Jugo de maracuyá.', 8000, false, 6),
    (c_beb, 'Malteada', 'Cremosa y bien fría.', 14000, false, 7),

    (c_adi, 'Papa francesa', '', 6000, false, 1),
    (c_adi, 'Aros de cebolla', '', 10000, false, 2),
    (c_adi, 'Papa criolla', '', 6000, false, 3),
    (c_adi, 'Yucas', '', 8000, false, 4),
    (c_adi, 'Queso mozzarella', '', 4000, false, 5),
    (c_adi, 'Queso cheddar', '', 6000, false, 6),
    (c_adi, 'Chorizo', '', 6000, false, 7),
    (c_adi, 'Salchicha', '', 6000, false, 8),
    (c_adi, 'Tocineta', '', 4000, false, 9),
    (c_adi, 'Carne res', '', 8000, false, 10),
    (c_adi, 'Carne Angus', '', 12000, false, 11),
    (c_adi, 'Pepinillos', '', 2000, false, 12),
    (c_adi, 'Jalapeños', '', 2000, false, 13);
end $$;

-- ✅ Listo. Siguiente paso: crear el usuario administrador en
--    Authentication → Users → Add user (ver README.md).
