'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type PaseData = {
  id: string;
  codigo: string;
  tipo_pase: string;
  activo: boolean;
};

type ComercioVerificado = {
  id: string;
  nombre: string;
  rubro: string;
  precio_referencia: string | null;
  estado_pago: string;
};

function PasaporteContenido() {
  const searchParams = useSearchParams();
  const codigoInicial = (searchParams.get('codigo') || '').trim().toUpperCase();

  const [codigo, setCodigo] = useState(codigoInicial);
  const [pase, setPase] = useState<PaseData | null>(null);
  const [comercios, setComercios] = useState<ComercioVerificado[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function consultarPase(valor: string) {
    const limpio = valor.trim().toUpperCase();
    setError(null);
    setPase(null);

    if (!limpio) {
      setError('Ingresa el código de tu pase QR.');
      return;
    }

    setCargando(true);
    const { data, error: err } = await supabase
      .from('pases_qr')
      .select('id, codigo, tipo_pase, activo')
      .eq('codigo', limpio)
      .maybeSingle();
    setCargando(false);

    if (err) {
      setError('No se pudo consultar el pase.');
      return;
    }
    if (!data) {
      setError('Código no encontrado.');
      return;
    }
    setPase(data);
  }

  useEffect(() => {
    async function cargarComercios() {
      const { data } = await supabase
        .from('comercios')
        .select('id, nombre, rubro, precio_referencia, estado_pago')
        .eq('verificado', true)
        .neq('estado_pago', 'suspendido')
        .order('nombre', { ascending: true });

      if (data) setComercios(data);
    }

    cargarComercios();
    if (codigoInicial) {
      consultarPase(codigoInicial);
    }
  }, [codigoInicial]);

  const qrUrl = pase
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
        pase.codigo
      )}`
    : null;

  return (
    <main className="mx-auto max-w-md space-y-6 p-4 text-slate-100">
      <header className="space-y-1">
        <p className="text-xs uppercase tracking-wider text-amber-400">
          ClubCatacaos.com · Identicard
        </p>
        <h1 className="text-2xl font-bold">Mi Pasaporte QR</h1>
        <p className="text-sm text-slate-400">
          Muestra este código en caja para validar beneficios en locales verificados.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          consultarPase(codigo);
        }}
        className="flex gap-2"
      >
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="CC-2026-8841"
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm uppercase"
        />
        <button
          type="submit"
          disabled={cargando}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
        >
          {cargando ? '...' : 'Ver'}
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/50 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {pase && (
        <section className="space-y-4 rounded-2xl border border-emerald-500/40 bg-slate-900 p-5 text-center">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-emerald-300">{pase.codigo}</span>
            <span
              className={`rounded px-2 py-0.5 font-medium ${
                pase.activo
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-red-500/20 text-red-300'
              }`}
            >
              {pase.activo ? 'ACTIVO' : 'INACTIVO'}
            </span>
          </div>

          {qrUrl && (
            <div className="mx-auto w-fit rounded-xl bg-white p-3">
              <img src={qrUrl} alt={`QR ${pase.codigo}`} className="h-48 w-48" />
            </div>
          )}

          <p className="text-xs text-slate-400">Tipo: {pase.tipo_pase}</p>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Comercios verificados ({comercios.length})
        </h2>
        <div className="space-y-2">
          {comercios.map((c) => (
            <article
              key={c.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white">{c.nombre}</h3>
                <span className="text-xs uppercase text-amber-400">{c.rubro}</span>
              </div>
              {c.precio_referencia && (
                <p className="mt-1 text-xs text-slate-400">
                  Referencia: {c.precio_referencia}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function PasaportePage() {
  return (
    <Suspense fallback={<div className="p-4 text-slate-400">Cargando pasaporte...</div>}>
      <PasaporteContenido />
    </Suspense>
  );
}