-- ==========================================
-- ClubCatacaos.com · Esquema base Supabase
-- Aislado de Confiaf (sin tablas clínicas)
-- ==========================================

create extension if not exists "pgcrypto";

-- 1. Comercios afiliados
create table if not exists public.comercios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  rubro text not null check (rubro in ('picanteria', 'artesania', 'hospedaje', 'tour', 'otro')),
  whatsapp text,
  precio_referencia text,
  verificado boolean not null default false,
  estado_pago text not null default 'pendiente_conciliacion'
    check (estado_pago in ('activo', 'pendiente_conciliacion', 'suspendido')),
  referido_por uuid references public.comercios(id) on delete set null,
  creado_en timestamptz not null default now()
);

create index if not exists idx_comercios_verificado_estado
  on public.comercios (verificado, estado_pago);

create index if not exists idx_comercios_rubro
  on public.comercios (rubro);

-- 2. Afiliaciones mensuales / conciliación S/ 30 (S/ 10 referente, S/ 20 depósito)
create table if not exists public.afiliaciones_mensuales (
  id uuid primary key default gen_random_uuid(),
  comercio_id uuid not null references public.comercios(id) on delete cascade,
  periodo text not null, -- ej: '2027-01'
  monto_bruto numeric(10,2) not null default 30.00,
  referente_retiene numeric(10,2) not null default 10.00,
  deposito_esperado numeric(10,2) not null default 20.00,
  comprobante_url text,
  conciliado boolean not null default false,
  fecha_conciliacion timestamptz,
  creado_en timestamptz not null default now(),
  unique (comercio_id, periodo)
);

-- 3. Pases QR (Identicard / Pasaporte ClubCatacaos)
create table if not exists public.pases_qr (
  id uuid primary key default gen_random_uuid(),
  codigo text unique not null,
  tipo_pase text not null default 'visitante_ruta',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create index if not exists idx_pases_qr_codigo
  on public.pases_qr (codigo);

-- 4. Registro de canjes en caja (/validar y /api/canjes)
create table if not exists public.canjes (
  id uuid primary key default gen_random_uuid(),
  pase_id uuid not null references public.pases_qr(id) on delete restrict,
  comercio_id uuid not null references public.comercios(id) on delete restrict,
  monto_consumo numeric(10,2),
  beneficio_aplicado text not null default 'Beneficio ClubCatacaos',
  creado_en timestamptz not null default now()
);

create index if not exists idx_canjes_comercio_fecha
  on public.canjes (comercio_id, creado_en desc);

-- ==========================================
-- Row Level Security (RLS)
-- ==========================================
alter table public.comercios enable row level security;
alter table public.afiliaciones_mensuales enable row level security;
alter table public.pases_qr enable row level security;
alter table public.canjes enable row level security;

drop policy if exists "comercios_verificados_lectura" on public.comercios;
create policy "comercios_verificados_lectura"
  on public.comercios for select
  using (verificado = true and estado_pago <> 'suspendido');

drop policy if exists "pases_qr_lectura_por_codigo" on public.pases_qr;
create policy "pases_qr_lectura_por_codigo"
  on public.pases_qr for select
  using (true);

drop policy if exists "canjes_insercion_mvp" on public.canjes;
create policy "canjes_insercion_mvp"
  on public.canjes for insert
  with check (true);

drop policy if exists "afiliaciones_solo_autenticados" on public.afiliaciones_mensuales;
create policy "afiliaciones_solo_autenticados"
  on public.afiliaciones_mensuales for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ==========================================
-- Datos iniciales de prueba (opcional)
-- ==========================================
insert into public.pases_qr (codigo, tipo_pase, activo)
values ('CC-2026-8841', 'visitante_ruta', true)
on conflict (codigo) do nothing;

insert into public.comercios (nombre, rubro, whatsapp, precio_referencia, verificado, estado_pago)
select 'Picantería La Chayo', 'picanteria', '51900000000', 'S/ 25 - S/ 55', true, 'activo'
where not exists (select 1 from public.comercios where nombre = 'Picantería La Chayo');

insert into public.comercios (nombre, rubro, whatsapp, precio_referencia, verificado, estado_pago)
select 'Taller Filigrana Catacaos', 'artesania', '51900000000', 'S/ 30 - S/ 180', true, 'activo'
where not exists (select 1 from public.comercios where nombre = 'Taller Filigrana Catacaos');