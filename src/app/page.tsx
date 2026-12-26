import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';

type Comercio = {
  id: string;
  nombre: string;
  rubro: string;
  whatsapp: string | null;
  precio_referencia: string | null;
  estado_pago: string;
};

const RUBROS = [
  { key: 'todos', label: 'Todos' },
  { key: 'picanteria', label: 'Picanterías' },
  { key: 'artesania', label: 'Artesanía' },
  { key: 'hospedaje', label: 'Hospedaje' },
  { key: 'tour', label: 'Rutas y tours' },
];

async function DirectorioContenido({
  searchParams,
}: {
  searchParams: Promise<{ rubro?: string }>;
}) {
  await connection();
  const { rubro = 'todos' } = await searchParams;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let lista: Comercio[] = [];
  let avisoError: string | null = null;

  if (!supabaseUrl || !supabaseKey) {
    avisoError = 'Faltan variables públicas de Supabase en el entorno.';
  } else {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      let query = supabase
        .from('comercios')
        .select('id, nombre, rubro, whatsapp, precio_referencia, estado_pago')
        .eq('verificado', true)
        .neq('estado_pago', 'suspendido')
        .order('nombre', { ascending: true });

      if (rubro !== 'todos') {
        query = query.eq('rubro', rubro);
      }

      const { data, error } = await query;
      if (error) {
        avisoError = 'No se pudo cargar el directorio en este momento.';
      } else {
        lista = data ?? [];
      }
    } catch {
      avisoError = 'Error de conexión al consultar comercios.';
    }
  }

  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Filtrar por rubro">
        {RUBROS.map((r) => {
          const activa = rubro === r.key;
          return (
            <Link
              key={r.key}
              href={r.key === 'todos' ? '/' : `/?rubro=${r.key}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                activa
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {r.label}
            </Link>
          );
        })}
      </nav>

      {avisoError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          {avisoError}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2">
        {lista.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400 sm:col-span-2">
            Aún no hay locales verificados en este filtro.
          </div>
        ) : (
          lista.map((c) => (
            <article
              key={c.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-white">{c.nombre}</h2>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    Verificado
                  </span>
                </div>
                <p className="text-xs uppercase tracking-wide text-amber-400">
                  {c.rubro}
                </p>
                {c.precio_referencia && (
                  <p className="text-sm text-slate-300">
                    Referencia: {c.precio_referencia}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 text-xs">
                <Link
                  href="/pasaporte"
                  className="text-emerald-400 underline underline-offset-4"
                >
                  Usar beneficio QR
                </Link>
                {c.whatsapp && (
                  <a
                    href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md border border-slate-700 px-2.5 py-1 text-slate-200"
                  >
                    WhatsApp oficial
                  </a>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ rubro?: string }>;
}) {
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 text-slate-100">
      <header className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            ClubCatacaos.com · Catacaos, Piura
          </p>
          <h1 className="text-2xl font-bold text-white">
            Directorio Verificado y Rutas
          </h1>
          <p className="text-sm text-slate-400">
            Precios de referencia visibles y locales confirmados sin intermediarios informales.
          </p>
        </div>

        <div className="flex gap-2">
          <Link
            href="/pasaporte"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
          >
            Mi Pasaporte QR
          </Link>
          <Link
            href="/validar"
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200"
          >
            Caja / Validar
          </Link>
        </div>
      </header>

      <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-sm text-amber-100">
        <strong>Aviso al visitante:</strong> Si alguien en la calle te dice que un local cerró,
        cambió de dueño o no atiende, confirma su estado aquí antes de desviar tu ruta.
      </div>

      <Suspense
        fallback={
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
            Cargando directorio...
          </div>
        }
      >
        <DirectorioContenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}