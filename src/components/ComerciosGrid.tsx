import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';

type Comercio = {
  id: string;
  nombre: string;
  rubro: string;
  whatsapp?: string | null;
  precio_referencia?: string | null;
  direccion?: string | null;
  descripcion?: string | null;
  logo_url?: string | null;
  fotos_urls?: string[] | null;
  verificado?: boolean;
  estado_pago?: string;
};

async function getComercios(): Promise<Comercio[]> {
  await connection();

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

  try {
    const res = await fetch(`${baseUrl}/api/comercios`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { comercios?: Comercio[] };
    return (data.comercios ?? []).filter((c) => c.verificado !== false);
  } catch {
    return [];
  }
}

async function ComerciosGrid() {
  const comercios = await getComercios();

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {comercios.map((c) => {
        const foto = c.fotos_urls?.[0] || c.logo_url || '/club-catacaos.png';
        return (
          <article
            key={c.id}
            className="overflow-hidden rounded-2xl border border-slate-800 bg-[#101926] flex flex-col"
          >
            <img
              src={foto}
              alt={c.nombre}
              className="h-40 w-full object-cover bg-slate-900"
            />
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  {c.rubro}
                </span>
                <h2 className="text-base font-bold text-white mt-0.5">{c.nombre}</h2>
                {c.descripcion && (
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2">{c.descripcion}</p>
                )}
                {c.direccion && (
                  <p className="text-[11px] text-slate-400 mt-1">{c.direccion}</p>
                )}
              </div>

              <div className="flex items-center justify-between text-xs border-t border-slate-800 pt-2.5">
                <span className="text-slate-300 font-medium">
                  {c.precio_referencia || 'Consultar'}
                </span>
                {c.whatsapp && (
                  <a
                    href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:underline font-semibold"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function ComerciosSkeleton() {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((n) => (
        <div
          key={n}
          className="h-64 rounded-2xl border border-slate-800 bg-[#101926] animate-pulse"
        />
      ))}
    </section>
  );
}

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

      <Suspense fallback={<ComerciosSkeleton />}>
        <ComerciosGrid />
      </Suspense>
    </main>
  );
}