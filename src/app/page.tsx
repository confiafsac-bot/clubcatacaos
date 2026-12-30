import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import ClubNav from '@/components/ClubNav';
import { BrandLogo } from '@/components/ComerciosClient';
import { DirectorioClub } from '@/components/DirectorioClub';
import type { ComercioDirectorio } from '@/lib/directorio-comercios';

const SECCIONES_CLUB = [
  { href: '/agenda', label: 'Agenda', desc: 'Cronograma y 6 áreas' },
  { href: '/comunidad', label: 'Fundadores', desc: 'Cuadro 1–100 y muro' },
  { href: '/experiencias', label: 'Sellos', desc: 'Pasaporte de visitas' },
  { href: '/pasaporte', label: 'Carnet QR', desc: 'Activar o ver pase' },
  { href: '/perfil', label: 'Mi Perfil', desc: 'Vigencia y cuenta' },
  { href: '/validar', label: 'Validar QR', desc: 'Panel de aliados' },
  { href: '/oficina', label: 'Oficina', desc: 'Operación del club' },
  { href: '/admin/pagos', label: 'Admin Pagos', desc: 'Conciliar vouchers' },
];

async function cargarComerciosPortada(): Promise<ComercioDirectorio[]> {
  await connection();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) return [];

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const consultaCompleta = await supabase
    .from('comercios')
    .select(
      'id, nombre, rubro, area_principal, nivel_comercial, es_destacado, verificado, descuento_pct, direccion, logo_url, banner_url'
    )
    .limit(200);

  if (!consultaCompleta.error && Array.isArray(consultaCompleta.data)) {
    return consultaCompleta.data as ComercioDirectorio[];
  }

  // Respaldo si area_principal, nivel_comercial o descuento_pct aún no existen en comercios
  const respaldo = await supabase
    .from('comercios')
    .select('id, nombre, rubro, es_destacado, verificado, direccion, logo_url, banner_url')
    .limit(200);

  if (respaldo.error || !Array.isArray(respaldo.data)) {
    return [];
  }

  return respaldo.data.map((row) => ({
    ...row,
    area_principal: 'beneficios',
    nivel_comercial: row.es_destacado ? 'destacado' : 'basico',
    descuento_pct: 10,
  })) as ComercioDirectorio[];
}

async function DirectorioPortadaContenido() {
  const comercios = await cargarComerciosPortada();
  return <DirectorioClub comercios={comercios} />;
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <ClubNav />

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-[#111c23]">
              <BrandLogo />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Club Catacaos</h1>
              <p className="text-xs text-slate-400">
                Directorio verificado · Picanterías, artesanía y rutas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/pasaporte?codigo=CC-2026-8841"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              Carnet QR
            </Link>
            <Link
              href="/afiliar"
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              Afiliar negocio
            </Link>
          </div>
        </header>

        <section className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#0c3b2e] via-[#115e47] to-[#0f2942] p-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200">
              Identificación Digital · Club Catacaos
            </p>
            <h2 className="text-base font-extrabold">
              Activa tu Carnet QR para acceder a descuentos en caja
            </h2>
            <p className="text-xs text-emerald-100/90">
              Preséntalo en picanterías, talleres artesanales, tiendas y servicios afiliados.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/pasaporte"
              className="rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300"
            >
              Obtener / Ver Carnet QR
            </Link>
          </div>
        </section>

        {/* Accesos directos a todas las secciones del club */}
        <section aria-label="Secciones del club" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {SECCIONES_CLUB.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-xl border border-slate-800 bg-[#111c23] px-3.5 py-3 transition hover:border-teal-400/60 hover:bg-[#15232c]"
            >
              <p className="text-xs font-bold text-white group-hover:text-teal-300">
                {item.label}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">{item.desc}</p>
            </Link>
          ))}
        </section>

        <Suspense
          fallback={
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-[#101926]"
                />
              ))}
            </section>
          }
        >
          <DirectorioPortadaContenido />
        </Suspense>
      </main>
    </div>
  );
}