'use client';

import { useEffect, useState } from 'react';
import { QrScannerBox } from '@/components/QrScannerBox';

type CanjeItem = {
  id: string;
  detalle: string;
  validado_por?: string | null;
  creado_en: string;
};

type PasePreview = {
  encontrado: boolean;
  pase?: {
    id: string;
    codigo: string;
    tipo_pase: string;
    activo: boolean;
    creado_en: string | null;
  };
  canjes?: CanjeItem[];
};

type CanjeResponse = {
  ok?: boolean;
  error?: string;
  mensaje?: string;
  canje?: {
    id: string;
    creado_en: string;
    detalle: string;
  };
};

export default function ValidarPage() {
  const [codigoPasaporte, setCodigoPasaporte] = useState('CC-2026-8841');
  const [comercioId, setComercioId] = useState('');
  const [monto, setMonto] = useState<number>(45);
  const [aplicarDescuento, setAplicarDescuento] = useState(true);
  const [validadoPor, setValidadoPor] = useState('caja_comercio');
  const [loading, setLoading] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [preview, setPreview] = useState<PasePreview | null>(null);
  const [resultado, setResultado] = useState<CanjeResponse | null>(null);
  const [redencionesMes, setRedencionesMes] = useState(142);

  async function consultarPase(codigoObjetivo: string) {
    const limpio = codigoObjetivo.trim().toUpperCase();
    if (!limpio) return;
    setConsultando(true);
    try {
      const res = await fetch(`/api/canjes?codigo=${encodeURIComponent(limpio)}`);
      const data = (await res.json()) as PasePreview;
      setPreview(data);
    } catch {
      setPreview({ encontrado: false });
    } finally {
      setConsultando(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cod = (params.get('codigo') || 'CC-2026-8841').toUpperCase();
    const com = params.get('comercio');
    setCodigoPasaporte(cod);
    if (com) setComercioId(com);
    void consultarPase(cod);
  }, []);

  const montoFinal = aplicarDescuento ? +(monto * 0.9).toFixed(2) : monto;
  const paseInactivo = Boolean(preview?.encontrado && preview.pase && !preview.pase.activo);

  async function registrarRedencion(e: React.FormEvent) {
    e.preventDefault();
    if (paseInactivo) {
      setResultado({ error: 'Este pasaporte está inactivo y no puede redimirse.' });
      return;
    }

    setLoading(true);
    setResultado(null);

    try {
      const res = await fetch('/api/canjes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo_pasaporte: codigoPasaporte,
          comercio_id: comercioId,
          detalle: `Consumo S/ ${monto.toFixed(2)} · Final S/ ${montoFinal.toFixed(2)}${
            aplicarDescuento ? ' (10% Club)' : ''
          }`,
          validado_por: validadoPor,
        }),
      });

      const data = (await res.json()) as CanjeResponse;
      setResultado(data);
      if (res.ok && data.ok) {
        setRedencionesMes((prev) => prev + 1);
        void consultarPase(codigoPasaporte);
      }
    } catch {
      setResultado({ error: 'Error de red al contactar /api/canjes.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-5 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-white">Validar Visitante</h1>
          <p className="text-xs text-slate-400">Escanea el pase Identicard y registra la visita</p>
        </div>
        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
          Modo Comercio · Verificado
        </span>
      </header>

      <QrScannerBox
        onDetected={(cod) => {
          setCodigoPasaporte(cod);
          void consultarPase(cod);
        }}
      />

      {preview && (
        <section
          className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
            preview.encontrado && preview.pase?.activo
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-100'
              : 'border-amber-500/40 bg-amber-950/30 text-amber-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold">
              {consultando
                ? 'Consultando pase...'
                : preview.encontrado
                ? preview.pase?.activo
                  ? `PASE ACTIVO · ${preview.pase.tipo_pase}`
                  : `PASE INACTIVO · ${preview.pase?.tipo_pase}`
                : 'Pase no encontrado en Supabase'}
            </span>
            <span className="font-mono text-[11px]">{codigoPasaporte}</span>
          </div>

          {preview.canjes && preview.canjes.length > 0 && (
            <ul className="space-y-1 border-t border-white/10 pt-2 text-[11px] text-slate-300">
              {preview.canjes.map((c) => (
                <li key={c.id} className="flex justify-between gap-2">
                  <span className="truncate">{c.detalle}</span>
                  <span className="shrink-0 text-slate-400">
                    {new Date(c.creado_en).toLocaleDateString('es-PE')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <form
        onSubmit={registrarRedencion}
        className="rounded-3xl border border-slate-800 bg-[#101926] p-4 space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Código Pasaporte
            </label>
            <div className="flex gap-1.5">
              <input
                value={codigoPasaporte}
                onChange={(e) => setCodigoPasaporte(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
                required
              />
              <button
                type="button"
                onClick={() => void consultarPase(codigoPasaporte)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 hover:border-emerald-400"
              >
                Ver
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Comercio ID (UUID)
            </label>
            <input
              value={comercioId}
              onChange={(e) => setComercioId(e.target.value)}
              placeholder="UUID en Supabase"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/40 bg-slate-950/80 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monto del consumo (S/)</span>
            <span className="text-emerald-400 font-semibold">Final: S/ {montoFinal.toFixed(2)}</span>
          </div>
          <input
            type="number"
            min={1}
            step="0.5"
            value={monto}
            onChange={(e) => setMonto(Number(e.target.value) || 0)}
            className="w-full rounded-xl border border-slate-800 bg-[#101926] px-3 py-2.5 text-2xl font-bold text-white"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {[10, 20, 50].map((add) => (
              <button
                key={add}
                type="button"
                onClick={() => setMonto((m) => m + add)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:border-emerald-400"
              >
                +S/. {add}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMonto(15)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:border-emerald-400"
            >
              Menú S/. 15
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-200 cursor-pointer">
          <span>Aplicar Beneficio Club (10% Desc.)</span>
          <input
            type="checkbox"
            checked={aplicarDescuento}
            onChange={(e) => setAplicarDescuento(e.target.checked)}
            className="h-4 w-4 accent-emerald-400"
          />
        </label>

        <div>
          <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
            Operador / Caja
          </label>
          <input
            value={validadoPor}
            onChange={(e) => setValidadoPor(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
        </div>

        <button
          type="submit"
          disabled={loading || paseInactivo}
          className="w-full rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-300 disabled:opacity-60 transition"
        >
          {loading ? 'Validando...' : 'REGISTRAR REDENCIÓN'}
        </button>

        {resultado?.ok && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-200">
            {resultado.mensaje ?? 'Canje registrado correctamente.'}
          </div>
        )}
        {resultado?.error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
            {resultado.error}
          </div>
        )}
      </form>

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-[#101926] p-4">
          <p className="text-xs text-slate-400">Redenciones del Mes</p>
          <p className="mt-1 text-2xl font-bold text-white">{redencionesMes}</p>
          <p className="text-[11px] text-emerald-400">+18% vs mes anterior</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#101926] p-4">
          <p className="text-xs text-slate-400">Referidos (1 Nivel)</p>
          <p className="mt-1 text-2xl font-bold text-white">S/. 180.00</p>
          <p className="text-[11px] text-slate-400">6 locales afiliados</p>
        </div>
      </section>
    </main>
  );
}