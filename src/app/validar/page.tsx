'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type ComercioOption = {
  id: string;
  nombre: string;
  rubro: string;
  estado_pago: string;
};

type PaseValidado = {
  id: string;
  codigo: string;
  tipo_pase: string;
  activo: boolean;
};

export default function ValidarPage() {
  const [comercios, setComercios] = useState<ComercioOption[]>([]);
  const [comercioId, setComercioId] = useState<string>('');
  const [codigoQr, setCodigoQr] = useState<string>('');
  const [pase, setPase] = useState<PaseValidado | null>(null);
  const [montoConsumo, setMontoConsumo] = useState<string>('');
  const [beneficio, setBeneficio] = useState<string>('10% descuento en carta');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    async function cargarComercios() {
      const { data, error: err } = await supabase
        .from('comercios')
        .select('id, nombre, rubro, estado_pago')
        .order('nombre', { ascending: true });

      if (!err && data) {
        setComercios(data);
        if (data.length > 0) setComercioId(data[0].id);
      }
    }
    cargarComercios();
  }, []);

  async function buscarPase(e: React.FormEvent) {
    e.preventDefault();
    setMensaje(null);
    setError(null);
    setPase(null);

    const limpio = codigoQr.trim().toUpperCase();
    if (!limpio) {
      setError('Ingresa o escanea un código QR.');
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
      setError('Error al consultar el pase en Supabase.');
      return;
    }
    if (!data) {
      setError('No existe un pase con ese código.');
      return;
    }
    if (!data.activo) {
      setError('Este pase está inactivo o vencido.');
      return;
    }

    setPase(data);
  }

  async function registrarCanje(e: React.FormEvent) {
    e.preventDefault();
    if (!pase || !comercioId) return;

    setMensaje(null);
    setError(null);
    setCargando(true);

    const montoNum = montoConsumo ? Number(montoConsumo) : null;

    const { error: err } = await supabase.from('canjes').insert({
      pase_id: pase.id,
      comercio_id: comercioId,
      monto_consumo: Number.isFinite(montoNum) ? montoNum : null,
      beneficio_aplicado: beneficio.trim() || 'Beneficio ClubCatacaos',
    });

    setCargando(false);

    if (err) {
      setError('No se pudo registrar el canje. Revisa permisos RLS en Supabase.');
      return;
    }

    setMensaje(`Canje registrado para ${pase.codigo}.`);
    setCodigoQr('');
    setMontoConsumo('');
    setPase(null);
  }

  const comercioSeleccionado = comercios.find((c) => c.id === comercioId);

  return (
    <main className="mx-auto max-w-md space-y-6 p-4 text-slate-100">
      <header className="space-y-1">
        <p className="text-xs uppercase tracking-wider text-amber-400">
          ClubCatacaos · Caja
        </p>
        <h1 className="text-2xl font-bold">Validar Pase QR</h1>
        <p className="text-sm text-slate-400">
          Verifica el código del visitante y guarda el consumo en un toque.
        </p>
      </header>

      <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-4">
        <label className="block text-xs text-slate-400" htmlFor="comercio">
          Comercio que valida
        </label>
        <select
          id="comercio"
          value={comercioId}
          onChange={(e) => setComercioId(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        >
          {comercios.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre} ({c.rubro})
            </option>
          ))}
        </select>
        {comercioSeleccionado && comercioSeleccionado.estado_pago !== 'activo' && (
          <p className="text-xs text-amber-400">
            Estado actual: {comercioSeleccionado.estado_pago}. Verifica conciliación de S/ 20.
          </p>
        )}
      </section>

      <form
        onSubmit={buscarPase}
        className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4"
      >
        <label className="block text-xs text-slate-400" htmlFor="codigo">
          Código QR del visitante
        </label>
        <input
          id="codigo"
          value={codigoQr}
          onChange={(e) => setCodigoQr(e.target.value)}
          placeholder="Ej. CC-2026-8841"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-base uppercase"
        />
        <button
          type="submit"
          disabled={cargando}
          className="w-full rounded-lg bg-emerald-500 py-2.5 font-semibold text-slate-950 disabled:opacity-50"
        >
          {cargando ? 'Consultando...' : 'Verificar pase'}
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/50 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {mensaje && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-3 text-sm text-emerald-200">
          {mensaje}
        </div>
      )}

      {pase && (
        <form
          onSubmit={registrarCanje}
          className="space-y-3 rounded-xl border border-emerald-500/40 bg-slate-900 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-sm text-emerald-300">{pase.codigo}</span>
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
              {pase.tipo_pase}
            </span>
          </div>

          <div>
            <label className="block text-xs text-slate-400" htmlFor="monto">
              Monto de consumo (S/.)
            </label>
            <input
              id="monto"
              type="number"
              step="0.01"
              value={montoConsumo}
              onChange={(e) => setMontoConsumo(e.target.value)}
              placeholder="45.00"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400" htmlFor="beneficio">
              Beneficio aplicado
            </label>
            <input
              id="beneficio"
              value={beneficio}
              onChange={(e) => setBeneficio(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-lg bg-amber-400 py-2.5 font-semibold text-slate-950 disabled:opacity-50"
          >
            {cargando ? 'Guardando...' : 'Registrar canje'}
          </button>
        </form>
      )}
    </main>
  );
}