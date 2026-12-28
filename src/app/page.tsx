import Link from 'next/link';
import { Suspense } from 'react';
import { BrandLogo, ComerciosClient } from '@/components/ComerciosClient';
export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pt-6 pb-24 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <BrandLogo />
          <div>
            <h1 className="text-xl font-bold text-white">Club Catacaos</h1>
            <p className="text-xs text-slate-400">
              Directorio verificado · Picanterías, artesanía y rutas
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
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
      <Suspense
        fallback={
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl border border-slate-800 bg-[#101926] animate-pulse"
              />
            ))}
          </section>
        }
      >
        <ComerciosClient />
      </Suspense>
    </main>
  );
}
