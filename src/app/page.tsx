import Link from 'next/link';
import { Suspense } from 'react';
import { ComerciosClient } from '@/components/ComerciosClient';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pt-6 pb-24 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <img
            src="/club-catacaos.png"
            alt="Club Catacaos"
            className="h-11 w-11 rounded-xl object-cover border border-slate-700"
          />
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
            Pasaporte QR
          </Link>
          <Link
            href="/afiliar"
            className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Afiliar negocio
          </Link>
        </div>
      </header>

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