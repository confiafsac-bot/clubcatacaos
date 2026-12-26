'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { QrScannerBox } from '@/components/QrScannerBox';

type ComercioOption = {
  id: string;
  nombre: string;
  rubro?: string | null;
};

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
    dni?: string | null;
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
};

function ValidarInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab') === 'caja' ? 'caja' : 'scanner';

  const [consultaPase, setConsultaPase] = useState('CC-2026-8841');
  const [codigoCanonico, setCodigoCanonico] = useState('CC-2026-8841');
  const [comercios, setComercios] = useState<ComercioOption[]>([]);
  const [comercioId, setComercioId] = useState('');
  const [monto, setMonto] = useState<number>(45);
  const [aplicarDescuento, setAplicarDescuento] = useState(true);
  const [validadoPor, setValidadoPor] = useState('caja_comercio');
  const [loading, setLoading] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [preview, setPreview] = useState<PasePreview | null>(null);
  const [resultado, setResultado] = useState<CanjeResponse | null>(null);
  const [redencionesMes, setRedencionesMes] = useState(142);

  const consultarPase = useCallback(async (valor: string) => {
    const limpio = valor.trim();
    if (!limpio) return;

    setConsultando(true);
    try {
      const res = await fetch(`/api/canjes?q=${encodeURIComponent(limpio)}`);
      const data = (await res.json()) as PasePreview;
      setPreview(data);

      if (data.encontrado && data.pase?.codigo) {
        setCodigoCanonico(data.pase.codigo);
      } else if (!/^\d{8}$/.test(limpio)) {
        setCodigoCanonico(limpio.toUpperCase());
      }
    } catch {
      setPreview({ encontrado: false });
    } finally {
      setConsultando(false);
    }
  }, []);

  useEffect(() => {
    const cod = (searchParams.get('codigo') || 'CC-2026-8841').trim();
    const com = searchParams.get('comercio');
    setConsultaPase(cod);
    setCodigoCanonico(cod.toUpperCase());
    if (com) setComercioId(com);
    void consultarPase(cod);
  }, [searchParams, consultarPase]);

  useEffect(() => {
    let active = true;
    fetch('/api/comercios')
      .then((r) => r.json())
      .then((d: { comercios?: ComercioOption[] }) => {
        if (!active || !d.comercios?.length) return;
        setComercios(d.comercios);
        setComercioId((prev) => prev || d.comercios![0].id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const montoFinal = aplicarDescuento ? +(monto * 0.9).toFixed(2) : monto;
  const paseInactivo = Boolean(preview?.encontrado && preview.pase && !preview.pase.activo);

  function setTab(nextTab: 'scanner' | 'caja') {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', nextTab);
    router.replace(`/validar?${params.toString()}`);
  }

  async function registrarRedencion(e: React.FormEvent) {
    e.preventDefault();
    if (paseInactivo) {
      setResultado({ error: 'Este pasaporte está inactivo y no puede redimirse.' });
      return;
    }

    const referencia = (preview?.pase?.codigo || codigoCanonico || consultaPase).trim();
    if (!referencia || !comercioId) {
      setResultado({ error: 'Selecciona un comercio y verifica el DNI o código QR.' });
      return;
    }

    setLoading(true);
    setResultado(null);

    try {
      const res = await fetch('/api/canjes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo_pasaporte: referencia,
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
        void consultarPase(referencia);
      }
    } catch {
      setResultado({ error: 'Error de red al contactar /api/canjes.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-24 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-white">
            {tab === 'scanner' ? 'Escáner QR' : 'Caja y Redención'}
          </h1>
          <p className="text-xs text-slate-400">Modo Comercio · Catacaos</p>
        </div>
        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
          Verificado
        </span>
      </header>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-[#101926] p-1">
        <button
          type="button"
          onClick={() => setTab('scanner')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            tab === 'scanner'
              ? 'bg-emerald-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Escáner QR
        </button>
        <button
          type="button"
          onClick={() => setTab('caja')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            tab === 'caja'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Caja / Cobro
        </button>
      </div>

      {tab === 'scanner' ? (
        <section className="space-y-4">
          <QrScannerBox
            onDetected={(cod) => {
              const limpio = cod.trim().toUpperCase();
              setConsultaPase(limpio);
              setCodigoCanonico(limpio);
              void consultarPase(limpio);
              setTab('caja');
            }}
          />

          <div className="rounded-2xl border border-slate-800 bg-[#101926] p-4 space-y-3">
            <label className="block text-[11px] uppercase tracking-wider text-slate-400">
              DNI (8 dígitos) o Código QR
            </label>
            <div className="flex gap-2">
              <input
                value={consultaPase}
                onChange={(e) => setConsultaPase(e.target.value.trim())}
                placeholder="Ej. 40123456 o CC-2026-8841"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
              />
              <button
                type="button"
                onClick={() => void consultarPase(consultaPase)}
                className="rounded-xl bg-slate-800 px-3.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                Buscar
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                void consultarPase(consultaPase);
                setTab('caja');
              }}
              className="w-full rounded-xl bg-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-300"
            >
              Continuar a Caja con {preview?.pase?.codigo || consultaPase || 'pase'}
            </button>
          </div>
        </section>
      ) : (
        <form
          onSubmit={registrarRedencion}
          className="rounded-3xl border border-slate-800 bg-[#101926] p-4 space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                DNI o Código Pase
              </label>
              <div className="flex gap-1.5">
                <input
                  value={consultaPase}
                  onChange={(e) => setConsultaPase(e.target.value.trim())}
                  placeholder="40123456 o CC-..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => void consultarPase(consultaPase)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 hover:border-emerald-400"
                >
                  Ver
                </button>
                <button
                  type="button"
                  onClick={() => setTab('scanner')}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs text-emerald-300"
                >
                  QR
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Comercio
              </label>
              {comercios.length > 0 ? (
                <select
                  value={comercioId}
                  onChange={(e) => setComercioId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  required
                >
                  {comercios.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={comercioId}
                  onChange={(e) => setComercioId(e.target.value)}
                  placeholder="UUID en Supabase"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  required
                />
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/40 bg-slate-950/80 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Monto del consumo (S/)</span>
              <span className="text-emerald-400 font-semibold">
                Final: S/ {montoFinal.toFixed(2)}
              </span>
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
      )}

      {preview && (
        <section
          className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
            preview.encontrado && preview.pase?.activo
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-100'
              : 'border-amber-500/40 bg-amber-950/30 text-amber-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">
              {consultando
                ? 'Consultando pase...'
                : preview.encontrado
                ? preview.pase?.activo
                  ? `PASE ACTIVO · ${preview.pase.tipo_pase}`
                  : `PASE INACTIVO · ${preview.pase?.tipo_pase}`
                : 'Pase no encontrado en Supabase'}
            </span>
            <span className="font-mono text-[11px]">
              {preview.pase?.codigo || consultaPase}
              {preview.pase?.dni ? ` · DNI ${preview.pase.dni}` : ''}
            </span>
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

export default function ValidarPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 pt-5 h-64 rounded-3xl bg-slate-900 animate-pulse" />
      }
    >
      <ValidarInner />
    </Suspense>
  );
}