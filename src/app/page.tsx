import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { BrandLogo } from '@/components/ComerciosClient';
import { CarnetHeroWallet } from '@/components/CarnetHeroWallet';
import { DirectorioClub } from '@/components/DirectorioClub';
import type { ComercioDirectorio } from '@/lib/directorio-comercios';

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
      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6 pb-16">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <Link href="/" className="flex items-center gap-3">
            <BrandLogo />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                Club Catacaos
              </h1>
              <p className="text-xs text-slate-400">
                Pasaporte digital · Artesanías, picanterías, hospedajes y más
              </p>
            </div>
          </Link>

          <nav aria-label="Acciones principales" className="flex items-center gap-2">
            <Link
              href="/perfil"
              className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-teal-400/60 hover:text-white"
            >
              Familiar / Perfil
            </Link>
            <Link
              href="/afiliar"
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
            >
              Afiliar Negocio
            </Link>
          </nav>
        </header>

        {/* Wallet / Pase Digital Hero: Identidad real arriba del QR, beneficios debajo */}
        <CarnetHeroWallet />

        {/* Beneficios y directorio renderizados después del QR */}
        <section aria-label="Beneficios y negocios aliados" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-300">
                Beneficios activos
              </p>
              <h2 className="text-lg font-bold text-white">
                Comercios y promos disponibles con tu QR
              </h2>
            </div>
            <Link
              href="/beneficios"
              className="text-xs font-semibold text-teal-300 hover:underline"
            >
              Explorar catálogo completo →
            </Link>
          </div>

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
        </section>

        {/* Footer limpio con enlaces secundarios */}
        <footer className="mt-12 border-t border-slate-800/80 pt-6 text-xs text-slate-400">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-slate-500">
              Club Catacaos · Identidad y beneficios locales
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/perfil" className="hover:text-teal-300">
                Perfil familiar
              </Link>
              <Link href="/agenda" className="hover:text-teal-300">
                Agenda
              </Link>
              <Link href="/experiencias" className="hover:text-teal-300">
                Pasaporte y sellos
              </Link>
              <Link href="/comunidad" className="hover:text-teal-300">
                Comunidad
              </Link>
              <Link href="/reglamento" className="hover:text-teal-300">
                Reglamento
              </Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}