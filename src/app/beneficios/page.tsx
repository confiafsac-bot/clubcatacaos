import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import ClubNav from '@/components/ClubNav';

type BeneficioRow = {
  id: string;
  comercio_id: string;
  titulo: string;
  descripcion?: string | null;
  descuento_pct?: number | null;
  foto_url?: string | null;
  imagen_url?: string | null;
  activo?: boolean | null;
  comercios?: { nombre?: string | null; rubro?: string | null } | null;
};

const FALLBACK_FOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360"><rect width="600" height="360" fill="#101926"/><text x="300" y="185" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" fill="#34d399">Beneficio Club Catacaos</text></svg>`
  );

async function cargarBeneficios(): Promise<BeneficioRow[]> {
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

  const { data, error } = await supabase
    .from('beneficios')
    .select(
      'id, comercio_id, titulo, descripcion, descuento_pct, foto_url, imagen_url, activo, comercios(nombre, rubro)'
    )
    .eq('activo', true)
    .limit(200);

  if (error || !Array.isArray(data)) return [];
  return data as unknown as BeneficioRow[];
}

async function ListaBeneficios() {
  const beneficios = await cargarBeneficios();

  if (beneficios.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#101926] p-8 text-center text-sm text-slate-400">
        Aún no hay beneficios activos publicados. Los aliados pueden cargarlos desde su intranet.
      </div>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {beneficios.map((b) => {
        const foto = b.foto_url || b.imagen_url || FALLBACK_FOTO;
        return (
          <article
            key={b.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101926]"
          >
            <div className="relative h-44 w-full bg-slate-900">
              <img src={foto} alt={b.titulo} className="h-full w-full object-cover" />
              {typeof b.descuento_pct === 'number' && b.descuento_pct > 0 && (
                <span className="absolute top-3 right-3 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-slate-950">
                  -{b.descuento_pct}%
                </span>
              )}
            </div>
            <div className="flex flex-1 flex-col justify-between gap-3 p-4">
              <div>
                <h2 className="text-base font-bold text-white">{b.titulo}</h2>
                {b.descripcion && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-300">{b.descripcion}</p>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs">
                <span className="truncate text-slate-400">
                  {b.comercios?.nombre || 'Comercio afiliado'}
                </span>
                <Link
                  href={`/comercios/${encodeURIComponent(b.comercio_id)}`}
                  className="shrink-0 font-semibold text-emerald-400 hover:underline"
                >
                  Ver local →
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

export default function BeneficiosPage() {
  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <ClubNav />
      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-20">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-300">
              Catálogo de ofertas
            </p>
            <h1 className="text-2xl font-bold">Beneficios del Club</h1>
            <p className="text-xs text-slate-400">
              Promociones activas de negocios afiliados (canjeables con tu Carnet QR)
            </p>
          </div>
          <Link
            href="/pasaporte"
            className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-300"
          >
            Usar mi Carnet QR
          </Link>
        </header>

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
          <ListaBeneficios />
        </Suspense>
      </main>
    </div>
  );
}