import { Suspense } from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import PasaporteFormulario from './PasaporteFormulario';


type PaseRecord = {
  id: string;
  codigo: string;
  tipo_pase: string;
  activo: boolean | null;
  creado_en: string | null;
};

type PaseConTitular = {
  pase: PaseRecord;
  nombreTitular: string | null;
};

function extraerNombreDesdeObservaciones(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'object') {
    const obj = raw as { nombre?: unknown };
    return typeof obj.nombre === 'string' && obj.nombre.trim()
      ? obj.nombre.trim()
      : null;
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as { nombre?: unknown };
      return typeof parsed?.nombre === 'string' && parsed.nombre.trim()
        ? parsed.nombre.trim()
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

async function obtenerPase(codigo: string): Promise<PaseConTitular | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: pase } = await supabase
      .from('pases_qr')
      .select('id, codigo, tipo_pase, activo, creado_en')
      .eq('codigo', codigo)
      .maybeSingle();

    if (!pase) return null;

    let nombreTitular: string | null = null;
    const { data: pago } = await supabase
      .from('pagos_conciliacion')
      .select('observaciones')
      .eq('codigo_ref', codigo)
      .eq('estado', 'aprobado')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pago?.observaciones) {
      nombreTitular = extraerNombreDesdeObservaciones(pago.observaciones);
    }

    return {
      pase: pase as PaseRecord,
      nombreTitular,
    };
  } catch {
    return null;
  }
}

async function PasaporteContenido({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string }>;
}) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const codigoCookie = cookieStore.get('cc_codigo_qr')?.value || '';

  const codigoParam = (params.codigo || codigoCookie || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-');

  const resultado = codigoParam ? await obtenerPase(codigoParam) : null;
  const pase = resultado?.pase ?? null;
  const nombreTitular = resultado?.nombreTitular || 'Miembro Club Catacaos';
  const estaActivo = Boolean(pase?.activo);

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-10 space-y-4">
      <header className="flex items-center justify-between rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-[#0c3b2e] via-[#115e47] to-[#0f2942] px-4 py-3 text-white shadow-lg">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-200/90">
            Catacaos · Piura
          </p>
          <p className="text-base font-extrabold tracking-tight leading-tight">
            CLUB CATACAOS
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
            estaActivo
              ? 'border border-emerald-300/40 bg-emerald-400/15 text-emerald-100'
              : 'border border-amber-400/40 bg-amber-950/70 text-amber-200'
          }`}
        >
          {estaActivo ? 'Carnet Activo' : 'Sin Carnet Activo'}
        </span>
      </header>

      {!codigoParam || !estaActivo ? (
        <div className="space-y-4">
          {codigoParam && !estaActivo && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-100">
              El carnet <strong className="font-mono">{codigoParam}</strong> aún no
              está activo o está pendiente de aprobación. Si ya pagaste, espera la
              confirmación y recarga esta página.
            </div>
          )}
          <PasaporteFormulario codigoInicial={codigoParam} />
        </div>
      ) : (
        <section className="rounded-3xl border border-slate-800 bg-[#0d1520] p-5 text-white shadow-2xl space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 pb-4">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Titular
              </p>
              <h1 className="truncate text-lg font-bold text-white">
                {nombreTitular}
              </h1>
              <p className="mt-0.5 font-mono text-xs text-emerald-400">
                ID · {pase?.codigo}
              </p>
            </div>
            <Link
              href={`/validar?codigo=${encodeURIComponent(pase?.codigo || '')}`}
              className="shrink-0 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
            >
              Validar en caja
            </Link>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-slate-800 bg-[#121d2b] p-5 text-center">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Carnet Club Catacaos
            </p>
            <div className="rounded-2xl bg-white p-3 shadow-inner">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(
                  `https://clubcatacaos.com/validar?codigo=${pase?.codigo}`
                )}`}
                alt={`Código QR de ${nombreTitular}`}
                className="h-48 w-48 object-contain"
              />
            </div>
            <p className="mt-3 text-[11px] font-medium tracking-wide text-slate-400">
              Presentar en caja
            </p>
          </div>
        </section>
      )}
    </main>
  );
}

function PasaporteFallback() {
  return (
    <main className="mx-auto max-w-md px-4 pt-5 space-y-4">
      <div className="h-14 w-full rounded-2xl bg-slate-900 animate-pulse" />
      <div className="h-96 w-full rounded-3xl bg-slate-900 animate-pulse" />
    </main>
  );
}

export default function PasaportePage({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string }>;
}) {
  return (
    <Suspense fallback={<PasaporteFallback />}>
      <PasaporteContenido searchParams={searchParams} />
    </Suspense>
  );
}
