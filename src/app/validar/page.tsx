'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { QrScannerBox } from '@/components/QrScannerBox';
import { MiCuentaComercio } from '@/components/MiCuentaComercio';

type Tab = 'validar' | 'historial' | 'cuenta' | 'referidos';

type CanjeItem = {
  id: string;
  codigo_pase: string;
  monto_original: number;
  descuento_pct: number;
  monto_descuento: number;
  monto_final: number;
  created_at?: string;
};

type PaseInfo = {
  codigo: string;
  estado?: string;
  titular?: string | null;
};

const STORAGE_KEY = 'clubcatacaos_comercio_activo_id';

function ValidarContenido() {
  const searchParams = useSearchParams();
  const queryComercioId = searchParams.get('comercio_id')?.trim() || '';

  const [tab, setTab] = useState<Tab>('validar');
  const [comercioId, setComercioId] = useState('');
  const [codigoPase, setCodigoPase] = useState('');
  const [paseInfo, setPaseInfo] = useState<PaseInfo | null>(null);
  const [montoOriginal, setMontoOriginal] = useState('100');
  const [descuentoPct, setDescuentoPct] = useState('10');
  const [canjes, setCanjes] = useState<CanjeItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(
    null
  );

  useEffect(() => {
    if (queryComercioId) {
      setComercioId(queryComercioId);
      try {
        window.localStorage.setItem(STORAGE_KEY, queryComercioId);
      } catch {}
      return;
    }
    try {
      const guardado = window.localStorage.getItem(STORAGE_KEY)?.trim();
      if (guardado) setComercioId(guardado);
    } catch {}
  }, [queryComercioId]);

  const guardarComercioId = (valor: string) => {
    const limpio = valor.trim();
    setComercioId(limpio);
    try {
      if (limpio) {
        window.localStorage.setItem(STORAGE_KEY, limpio);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {}
  };

  const cargarHistorial = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await fetch(
        `/api/canjes?comercio_id=${encodeURIComponent(id)}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.canjes)) {
        setCanjes(data.canjes);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (comercioId) {
      cargarHistorial(comercioId);
    }
  }, [comercioId, cargarHistorial]);

  const consultarPase = async (codigoManual?: string) => {
    const objetivo = (codigoManual ?? codigoPase).trim().toUpperCase();
    if (!objetivo) return;
    setCodigoPase(objetivo);
    setAviso(null);
    setPaseInfo(null);

    try {
      const res = await fetch(
        `/api/canjes?codigo=${encodeURIComponent(objetivo)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setAviso({ tipo: 'err', texto: data.error || 'Pase no encontrado.' });
        return;
      }
      setPaseInfo(data.pase);
      setAviso({ tipo: 'ok', texto: `Pase ${objetivo} verificado.` });
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al consultar el pase.' });
    }
  };

  const registrarRedencion = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);

    if (!comercioId.trim()) {
      setAviso({ tipo: 'err', texto: 'Ingresa o fija el ID del comercio.' });
      return;
    }
    if (!codigoPase.trim()) {
      setAviso({ tipo: 'err', texto: 'Escanea o escribe el código QR.' });
      return;
    }

    setCargando(true);
    try {
      const res = await fetch('/api/canjes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo: codigoPase.trim().toUpperCase(),
          comercio_id: comercioId.trim(),
          monto_original: Number(montoOriginal),
          descuento_pct: Number(descuentoPct),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAviso({
          tipo: 'err',
          texto: data.error || 'No se pudo registrar el canje.',
        });
        return;
      }
      setAviso({
        tipo: 'ok',
        texto: `Redención registrada. Total a cobrar: S/. ${Number(
          data.canje?.monto_final ?? 0
        ).toFixed(2)}`,
      });
      setCodigoPase('');
      setPaseInfo(null);
      await cargarHistorial(comercioId.trim());
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al guardar el canje.' });
    } finally {
      setCargando(false);
    }
  };

  const montoNum = Math.max(0, Number(montoOriginal) || 0);
  const pctNum = Math.min(50, Math.max(0, Number(descuentoPct) || 0));
  const ahorroEstimado = (montoNum * pctNum) / 100;
  const totalEstimado = montoNum - ahorroEstimado;

  const canjesDelMes = canjes.filter((c) => {
    if (!c.created_at) return true;
    const fecha = new Date(c.created_at);
    const ahora = new Date();
    return (
      fecha.getMonth() === ahora.getMonth() &&
      fecha.getFullYear() === ahora.getFullYear()
    );
  }).length;

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-7 text-white">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Modo Comercio · Intranet
            </span>
            <h1 className="mt-2 text-2xl font-bold">Panel del Comercio</h1>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-slate-200 hover:border-teal-400"
            >
              Directorio
            </Link>
            {comercioId && (
              <Link
                href={`/comercios/${encodeURIComponent(comercioId)}`}
                className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-2 text-teal-200 hover:bg-teal-500/20"
              >
                Ver ficha
              </Link>
            )}
          </div>
        </header>

        {/* Selector persistente del comercio */}
        <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-300">
              ID del comercio activo (se guarda en este dispositivo)
            </label>
            <span className="text-xs text-teal-300">
              Canjes del mes: <strong>{canjesDelMes}</strong>
            </span>
          </div>
          <input
            value={comercioId}
            onChange={(e) => guardarComercioId(e.target.value)}
            placeholder="Pega el UUID de tu comercio..."
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
        </div>

        {/* Navegación de pestañas */}
        <nav className="grid grid-cols-4 gap-2 rounded-2xl border border-slate-800 bg-[#111c23] p-1.5 text-xs font-semibold">
          {(
            [
              ['validar', 'Validar QR'],
              ['historial', 'Historial'],
              ['cuenta', 'Mi Cuenta'],
              ['referidos', 'Referidos'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl py-2.5 transition ${
                tab === key
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {aviso && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              aviso.tipo === 'ok'
                ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/70 text-rose-200'
            }`}
          >
            {aviso.texto}
          </div>
        )}

        {tab === 'validar' && (
          <section className="space-y-4">
            <QrScannerBox
              onDetected={(code: string) => {
                consultarPase(code);
              }}
            />

            <form
              onSubmit={registrarRedencion}
              className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-4"
            >
              <div className="flex gap-2">
                <input
                  value={codigoPase}
                  onChange={(e) => setCodigoPase(e.target.value.toUpperCase())}
                  placeholder="Código del pase (ej. CC-94821)"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm uppercase outline-none focus:border-teal-400"
                />
                <button
                  type="button"
                  onClick={() => consultarPase()}
                  className="rounded-xl border border-teal-400/50 bg-teal-500/15 px-4 py-2.5 text-xs font-semibold text-teal-200"
                >
                  Verificar
                </button>
              </div>

              {paseInfo && (
                <p className="text-xs text-emerald-300">
                  Pase: <strong>{paseInfo.codigo}</strong> · Estado:{' '}
                  {paseInfo.estado || 'activo'}
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Consumo (S/.)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={montoOriginal}
                    onChange={(e) => setMontoOriginal(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Descuento (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={descuentoPct}
                    onChange={(e) => setDescuentoPct(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0b1318] px-4 py-3 text-xs">
                <span className="text-slate-400">
                  Descuento: S/. {ahorroEstimado.toFixed(2)}
                </span>
                <span className="text-sm font-bold text-teal-300">
                  A cobrar: S/. {totalEstimado.toFixed(2)}
                </span>
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
              >
                {cargando ? 'REGISTRANDO...' : 'REGISTRAR REDENCIÓN'}
              </button>
            </form>
          </section>
        )}

        {tab === 'historial' && (
          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Historial de canjes</h2>
              <button
                type="button"
                onClick={() => comercioId && cargarHistorial(comercioId)}
                className="text-xs font-semibold text-teal-300 hover:underline"
              >
                Actualizar
              </button>
            </div>

            {canjes.length === 0 ? (
              <p className="text-sm text-slate-400">
                Sin canjes registrados para este comercio todavía.
              </p>
            ) : (
              <div className="divide-y divide-slate-800">
                {canjes.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{c.codigo_pase}</p>
                      <p className="text-slate-400">
                        Consumo S/. {Number(c.monto_original).toFixed(2)} (-
                        {c.descuento_pct}%)
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-teal-300">
                        S/. {Number(c.monto_final).toFixed(2)}
                      </p>
                      {c.created_at && (
                        <p className="text-slate-500">
                          {new Date(c.created_at).toLocaleDateString('es-PE')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'cuenta' && (
          <MiCuentaComercio comercioId={comercioId} />
        )}

        {tab === 'referidos' && (
          <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5">
            <h2 className="text-base font-bold">Mis Referidos</h2>
            <p className="text-sm text-slate-400">
              Comparte el enlace de afiliación con tu código de comercio para
              registrar nuevos locales en Club Catacaos.
            </p>
            <div className="rounded-xl border border-slate-700 bg-[#0b1318] p-3 text-xs text-teal-200 break-all">
              {typeof window !== 'undefined'
                ? `${window.location.origin}/afiliar?ref=${encodeURIComponent(
                    comercioId || 'COMERCIO'
                  )}`
                : `/afiliar?ref=${comercioId || 'COMERCIO'}`}
            </div>
            <p className="text-xs text-slate-500">
              Estado de comisiones: en configuración hasta cerrar la regla de
              liquidación en base de datos.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}

export default function ValidarPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-sm text-slate-400">
          Cargando panel del comercio...
        </main>
      }
    >
      <ValidarContenido />
    </Suspense>
  );
}