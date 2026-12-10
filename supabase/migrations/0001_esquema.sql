-- MiTaller: esquema inicial (Fase 1)

create type public.rol_usuario as enum ('admin', 'recepcion', 'mecanico', 'cliente');
create type public.estado_orden as enum ('recibido', 'diagnostico', 'esperando_aprobacion', 'en_reparacion', 'listo_entrega', 'entregado', 'cancelado');
create type public.estado_reparacion as enum ('propuesta', 'aprobada', 'rechazada', 'en_proceso', 'terminada');
create type public.prioridad_reparacion as enum ('urgente', 'recomendada', 'opcional');
create type public.tipo_linea as enum ('repuesto', 'mano_obra');
create type public.etapa_evidencia as enum ('ingreso', 'diagnostico', 'trabajo', 'entrega');

-- Clientes y vehículos ------------------------------------------------------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text,
  correo text,
  rtn text,
  direccion text,
  creado_en timestamptz not null default now()
);
create unique index clientes_correo_idx on public.clientes (lower(correo)) where correo is not null;

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text,
  correo text,
  telefono text,
  rol public.rol_usuario not null default 'cliente',
  cliente_id uuid references public.clientes (id) on delete set null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  placa text not null,
  marca text not null,
  modelo text not null,
  anio int,
  vin text,
  color text,
  creado_en timestamptz not null default now()
);
create unique index vehiculos_placa_idx on public.vehiculos (upper(placa));
create index vehiculos_cliente_idx on public.vehiculos (cliente_id);

-- Órdenes ---------------------------------------------------------------------
create table public.ordenes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  vehiculo_id uuid not null references public.vehiculos (id) on delete restrict,
  mecanico_id uuid references public.perfiles (id) on delete set null,
  estado public.estado_orden not null default 'recibido',
  km_ingreso int,
  combustible int check (combustible between 0 and 100),
  motivo text not null,
  observaciones text,
  firma_url text,
  fecha_ingreso timestamptz not null default now(),
  fecha_entrega timestamptz,
  creado_por uuid references public.perfiles (id) on delete set null,
  actualizado_en timestamptz not null default now()
);
create index ordenes_vehiculo_idx on public.ordenes (vehiculo_id);
create index ordenes_estado_idx on public.ordenes (estado);
create index ordenes_mecanico_idx on public.ordenes (mecanico_id);

create table public.inspeccion_ingreso (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  item text not null,
  presente boolean not null default true,
  nota text
);
create index inspeccion_orden_idx on public.inspeccion_ingreso (orden_id);

create table public.diagnosticos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  mecanico_id uuid references public.perfiles (id) on delete set null,
  descripcion text not null,
  creado_en timestamptz not null default now()
);
create index diagnosticos_orden_idx on public.diagnosticos (orden_id);

create table public.reparaciones (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  titulo text not null,
  descripcion text,
  prioridad public.prioridad_reparacion not null default 'recomendada',
  estado public.estado_reparacion not null default 'propuesta',
  subtotal numeric(12,2) not null default 0,
  decidida_por uuid references public.perfiles (id) on delete set null,
  fecha_decision timestamptz,
  comentario_cliente text,
  nota_trabajo text,
  creado_en timestamptz not null default now()
);
create index reparaciones_orden_idx on public.reparaciones (orden_id);

create table public.repuestos (
  id uuid primary key default gen_random_uuid(),
  codigo text unique,
  nombre text not null,
  precio numeric(12,2) not null default 0,
  existencia int not null default 0
);

create table public.reparacion_lineas (
  id uuid primary key default gen_random_uuid(),
  reparacion_id uuid not null references public.reparaciones (id) on delete cascade,
  tipo public.tipo_linea not null,
  descripcion text not null,
  cantidad numeric(10,2) not null default 1 check (cantidad > 0),
  precio_unitario numeric(12,2) not null default 0 check (precio_unitario >= 0),
  total numeric(12,2) generated always as (round(cantidad * precio_unitario, 2)) stored,
  repuesto_id uuid references public.repuestos (id) on delete set null
);
create index lineas_reparacion_idx on public.reparacion_lineas (reparacion_id);

create table public.evidencias (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  reparacion_id uuid references public.reparaciones (id) on delete cascade,
  etapa public.etapa_evidencia not null,
  archivo_path text,
  nota text,
  autor_id uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  check (archivo_path is not null or nota is not null)
);
create index evidencias_orden_idx on public.evidencias (orden_id);
create index evidencias_reparacion_idx on public.evidencias (reparacion_id);

create table public.historial_estados (
  id bigint generated always as identity primary key,
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  estado_anterior public.estado_orden,
  estado_nuevo public.estado_orden not null,
  usuario_id uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
create index historial_orden_idx on public.historial_estados (orden_id);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  metodo text not null default 'efectivo',
  registrado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
create index pagos_orden_idx on public.pagos (orden_id);

-- Funciones de apoyo -----------------------------------------------------------
create or replace function public.mi_rol()
returns public.rol_usuario
language sql stable security definer set search_path = ''
as $$ select rol from public.perfiles where id = auth.uid() and activo $$;

create or replace function public.es_personal()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select rol in ('admin','recepcion','mecanico') from public.perfiles where id = auth.uid() and activo), false) $$;

create or replace function public.es_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select rol = 'admin' from public.perfiles where id = auth.uid() and activo), false) $$;

create or replace function public.mi_cliente_id()
returns uuid
language sql stable security definer set search_path = ''
as $$ select cliente_id from public.perfiles where id = auth.uid() $$;

create or replace function public.orden_es_mia(p_orden uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ordenes o
    join public.vehiculos v on v.id = o.vehiculo_id
    where o.id = p_orden and v.cliente_id = public.mi_cliente_id()
  )
$$;

-- Perfil automático al registrarse --------------------------------------------
create or replace function public.crear_perfil()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_cliente uuid;
  v_rol public.rol_usuario := 'cliente';
begin
  -- El primer usuario del sistema es administrador.
  if not exists (select 1 from public.perfiles) then
    v_rol := 'admin';
  end if;
  select id into v_cliente from public.clientes where lower(correo) = lower(new.email) limit 1;
  insert into public.perfiles (id, nombre, correo, rol, cliente_id)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)), new.email, v_rol, v_cliente);
  return new;
end $$;

create trigger al_crear_usuario
after insert on auth.users
for each row execute function public.crear_perfil();

-- Si se registra un cliente nuevo con correo, se enlaza a un usuario existente.
create or replace function public.enlazar_cliente()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.correo is not null then
    update public.perfiles set cliente_id = new.id
    where lower(correo) = lower(new.correo) and rol = 'cliente' and cliente_id is null;
  end if;
  return new;
end $$;

create trigger al_guardar_cliente
after insert or update of correo on public.clientes
for each row execute function public.enlazar_cliente();

-- Historial de estados ----------------------------------------------------------
create or replace function public.registrar_estado()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.historial_estados (orden_id, estado_anterior, estado_nuevo, usuario_id)
    values (new.id, null, new.estado, auth.uid());
  elsif new.estado is distinct from old.estado then
    insert into public.historial_estados (orden_id, estado_anterior, estado_nuevo, usuario_id)
    values (new.id, old.estado, new.estado, auth.uid());
    new.actualizado_en := now();
    if new.estado = 'entregado' and new.fecha_entrega is null then
      new.fecha_entrega := now();
    end if;
  end if;
  return new;
end $$;

create trigger ordenes_estado_ins
after insert on public.ordenes
for each row execute function public.registrar_estado();

create trigger ordenes_estado_upd
before update of estado on public.ordenes
for each row execute function public.registrar_estado();

-- Subtotal de cada reparación ---------------------------------------------------
create or replace function public.recalcular_subtotal()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_rep uuid := coalesce(new.reparacion_id, old.reparacion_id);
begin
  update public.reparaciones
  set subtotal = coalesce((select sum(total) from public.reparacion_lineas where reparacion_id = v_rep), 0)
  where id = v_rep;
  return null;
end $$;

create trigger lineas_subtotal
after insert or update or delete on public.reparacion_lineas
for each row execute function public.recalcular_subtotal();

-- Reglas de las reparaciones -----------------------------------------------------
create or replace function public.validar_reparacion()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Solo se trabaja lo aprobado.
  if new.estado in ('en_proceso', 'terminada') and old.estado not in ('aprobada', 'en_proceso', 'terminada') then
    raise exception 'Solo se puede trabajar una reparación aprobada por el cliente';
  end if;
  -- Evidencia obligatoria al terminar.
  if new.estado = 'terminada' and old.estado is distinct from 'terminada' then
    if not exists (select 1 from public.evidencias where reparacion_id = new.id and archivo_path is not null) then
      raise exception 'Sube al menos una foto de evidencia antes de terminar la reparación';
    end if;
  end if;
  return new;
end $$;

create trigger reparaciones_validar
before update of estado on public.reparaciones
for each row execute function public.validar_reparacion();

-- Avance automático de la orden según sus reparaciones.
create or replace function public.avanzar_orden()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_orden public.ordenes%rowtype;
  v_pendientes int;
  v_abiertas int;
begin
  select * into v_orden from public.ordenes where id = new.orden_id;
  select count(*) filter (where estado = 'propuesta'),
         count(*) filter (where estado in ('aprobada','en_proceso'))
    into v_pendientes, v_abiertas
  from public.reparaciones where orden_id = new.orden_id;

  if v_orden.estado = 'esperando_aprobacion' and v_pendientes = 0 then
    update public.ordenes
      set estado = case when v_abiertas > 0 then 'en_reparacion'::public.estado_orden else 'listo_entrega'::public.estado_orden end
      where id = new.orden_id;
  elsif v_orden.estado = 'en_reparacion' and v_pendientes = 0 and v_abiertas = 0 then
    update public.ordenes set estado = 'listo_entrega' where id = new.orden_id;
  end if;
  return null;
end $$;

create trigger reparaciones_avanzar
after update of estado on public.reparaciones
for each row execute function public.avanzar_orden();

-- Decisión del cliente (única forma en que un cliente modifica datos) ------------
create or replace function public.decidir_reparacion(p_reparacion uuid, p_aprobar boolean, p_comentario text default null)
returns public.reparaciones
language plpgsql security definer set search_path = ''
as $$
declare v_rep public.reparaciones%rowtype;
begin
  select * into v_rep from public.reparaciones where id = p_reparacion for update;
  if not found then
    raise exception 'Reparación no encontrada';
  end if;
  if not (public.orden_es_mia(v_rep.orden_id) or public.es_personal()) then
    raise exception 'No tienes permiso para decidir esta reparación';
  end if;
  if v_rep.estado <> 'propuesta' then
    raise exception 'Esta reparación ya fue decidida';
  end if;
  if not exists (select 1 from public.ordenes where id = v_rep.orden_id and estado = 'esperando_aprobacion') then
    raise exception 'El presupuesto todavía no está disponible para aprobación';
  end if;
  update public.reparaciones
    set estado = case when p_aprobar then 'aprobada'::public.estado_reparacion else 'rechazada'::public.estado_reparacion end,
        decidida_por = auth.uid(),
        fecha_decision = now(),
        comentario_cliente = nullif(trim(p_comentario), '')
    where id = p_reparacion
    returning * into v_rep;
  return v_rep;
end $$;

revoke all on function public.decidir_reparacion(uuid, boolean, text) from public, anon;
grant execute on function public.decidir_reparacion(uuid, boolean, text) to authenticated;

-- Seguridad por filas ------------------------------------------------------------
alter table public.clientes enable row level security;
alter table public.perfiles enable row level security;
alter table public.vehiculos enable row level security;
alter table public.ordenes enable row level security;
alter table public.inspeccion_ingreso enable row level security;
alter table public.diagnosticos enable row level security;
alter table public.reparaciones enable row level security;
alter table public.repuestos enable row level security;
alter table public.reparacion_lineas enable row level security;
alter table public.evidencias enable row level security;
alter table public.historial_estados enable row level security;
alter table public.pagos enable row level security;

-- Personal del taller: acceso completo a la operación.
create policy personal_todo on public.clientes for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.vehiculos for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.ordenes for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.inspeccion_ingreso for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.diagnosticos for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.reparaciones for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.reparacion_lineas for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_todo on public.evidencias for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_lee on public.historial_estados for select to authenticated using (public.es_personal());
create policy personal_todo on public.pagos for all to authenticated using (public.es_personal()) with check (public.es_personal());
create policy personal_lee on public.repuestos for select to authenticated using (public.es_personal());
create policy admin_edita on public.repuestos for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- Perfiles: cada quien ve el suyo; el personal ve todos; solo el admin cambia roles.
create policy ver_propio on public.perfiles for select to authenticated using (id = auth.uid() or public.es_personal());
create policy admin_edita on public.perfiles for update to authenticated using (public.es_admin()) with check (public.es_admin());

-- Cliente: solo lectura de lo suyo.
create policy cliente_lee on public.clientes for select to authenticated using (id = public.mi_cliente_id());
create policy cliente_lee on public.vehiculos for select to authenticated using (cliente_id = public.mi_cliente_id());
create policy cliente_lee on public.ordenes for select to authenticated using (public.orden_es_mia(id));
create policy cliente_lee on public.inspeccion_ingreso for select to authenticated using (public.orden_es_mia(orden_id));
create policy cliente_lee on public.diagnosticos for select to authenticated using (public.orden_es_mia(orden_id));
create policy cliente_lee on public.reparaciones for select to authenticated using (public.orden_es_mia(orden_id));
create policy cliente_lee on public.reparacion_lineas for select to authenticated using (
  exists (select 1 from public.reparaciones r where r.id = reparacion_id and public.orden_es_mia(r.orden_id))
);
create policy cliente_lee on public.evidencias for select to authenticated using (public.orden_es_mia(orden_id));
create policy cliente_lee on public.historial_estados for select to authenticated using (public.orden_es_mia(orden_id));
create policy cliente_lee on public.pagos for select to authenticated using (public.orden_es_mia(orden_id));

-- Fotos -------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

create policy evid_personal_todo on storage.objects for all to authenticated
  using (bucket_id = 'evidencias' and public.es_personal())
  with check (bucket_id = 'evidencias' and public.es_personal());

create policy evid_cliente_lee on storage.objects for select to authenticated
  using (bucket_id = 'evidencias' and public.orden_es_mia(((storage.foldername(name))[1])::uuid));

-- Tiempo real --------------------------------------------------------------------
alter publication supabase_realtime add table public.ordenes, public.reparaciones, public.historial_estados, public.evidencias;
