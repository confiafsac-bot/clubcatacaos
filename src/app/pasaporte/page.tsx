import { Suspense } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

type PaseRecord = {
  id: string;
  codigo: string;
  tipo_pase: string;
  activo: boolean | null;
  creado_en: string | null;
};

async function obtenerPase(codigo: string): Promise<PaseRecord | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return null;

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data } = await supabase
      .from('pases_qr')
      .select('id, codigo, tipo_pase, activo, creado_en')
      .eq('codigo', codigo)
      .maybeSingle();

    return (data as PaseRecord | null) ?? null;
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
  const codigo = (params.codigo || 'CC-2026-8841').trim().toUpperCase();
  const pase = await obtenerPase(codigo);

  const estaActivo = pase ? Boolean(pase.activo) : true;
  const tipoPase = pase?.tipo_pase || 'visitante';
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    `https://clubcatacaos.com/validar?codigo=${codigo}`
  )}`;

  return (
    <main className="mx-auto max-w-md px-4 pt-5 space-y-4">
      <header className="flex items-center justify-between rounded-2xl bg-[#0b8064] px-4 py-3 text-white">
        <div>
          <p className="text-sm font-bold leading-tight">ClubCatacaos.com</p>
          <p className="text-[11px] text-emerald-100">Catacaos, Piura</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
            estaActivo
              ? 'bg-white/15 text-white'
              : 'bg-rose-950/70 text-rose-200 border border-rose-400/40'
          }`}
        >
          {estaActivo ? 'Pasaporte Activo' : 'Pasaporte Inactivo'}
        </span>
      </header>

      <section className="rounded-3xl border border-slate-800 bg-[#101926] p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="text-sm font-bold text-white">Hola, Visitante</p>
            <p className="text-xs font-mono text-emerald-400">
              ID: {codigo} · {tipoPase}
            </p>
          </div>
          <Link
            href={`/validar?codigo=${encodeURIComponent(codigo)}`}
            className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Validar en caja
          </Link>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#0b8064] to-[#063f33] p-5 text-center space-y-3 qr-grid-pattern">
          <p className="text-xs font-bold tracking-widest uppercase text-emerald-100">
            Identicard · Pasaporte Catacaos
          </p>
          <div className="mx-auto w-fit rounded-2xl bg-white p-3 shadow-md">
            <img src={qrUrl} alt={`QR ${codigo}`} className="h-44 w-44" />
          </div>
          <p className="text-[11px] uppercase tracking-wider text-emerald-100">
            Escanear en caja / negocio · Válido hoy
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
          Beneficio activo: <strong>-10% en Picanterías y Talleres Artesanales</strong>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-xs text-amber-100">
          <strong>Aporte al turismo: S/ 1.00</strong> · Conservación y Ruta Segura Catacaos
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex justify-between text-xs text-slate-300">
            <span className="font-semibold">Ruta Gastronómica &amp; Artesanal</span>
            <span className="text-emerald-400 font-bold">3 de 5 paradas</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-3/5 rounded-full bg-emerald-400" />
          </div>
          <p className="text-[11px] text-slate-400">
            1. La Chayo · 2. Taller Filigrana · 3. Artesanía Narihualá
          </p>
        </div>
      </section>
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