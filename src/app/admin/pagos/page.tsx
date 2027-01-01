'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type PagoRow = {
  id: string;
  tipo: string;
  estado: string;
  referencia_id?: string | null;
  codigo_ref?: string | null;
  monto?: number | null;
  plan_vigencia?: string | null;
  vigencia_dias?: number | null;
  voucher_url?: string | null;
  observaciones?: Record<string, unknown> | string | null;
  creado_en?: string | null;
};

function parseObs(raw: PagoRow['observaciones']): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default function AdminPagosPage() {
  const [pagos, setPagos] = useState<PagoRow[]>([]);
  const [cargando, setCargando] = useState(true);
  const [sinAcceso, setSinAcceso] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setSinAcceso(null);
    setMensaje(null);
    try {
      const res = await fetch('/api/pagos/pendientes', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        setSinAcceso(data?.error || 'Requiere sesión de administrador.');
        setPagos([]);
        return;
      }
      if (!res.ok) {
        setMensaje(data?.error || 'No se pudieron cargar los pagos pendientes.');
        setPagos([]);
        return;
      }
      if (Array.isArray(data?.pagos)) {
        setPagos(data.pagos);
      }
    } catch {
      setMensaje('Error de red al consultar pagos pendientes.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const resolver = async (pagoId: string, accion: 'aprobar' | 'rechazar') => {
    setProcesandoId(pagoId);
    setMensaje(null);
    try {
      const res = await fetch('/api/pagos/aprobar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pago_id: pagoId, accion }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMensaje(data?.error || 'Error al procesar el pago.');
        return;
      }
      setMensaje(
        `Pago ${pagoId.slice(0, 8)} marcado como ${
          accion === 'aprobar' ? 'aprobado' : 'rechazado'
        }.`
      );
      await cargar();
    } catch {
      setMensaje('Error de red al procesar el pago.');
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Admin · Conciliación de Pagos</h1>
            <p className="text-xs text-slate-400">
              Aprobación de vouchers de socios y planes de comercios.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/pasaporte"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs text-slate-200 hover:border-teal-400"
            >
              Pasaporte
            </Link>
            <button
              type="button"
              onClick={() => void cargar()}
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs hover:border-teal-400"
            >
              Actualizar
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-4 py-3 text-xs text-teal-200">
            {mensaje}
          </div>
        )}

        {sinAcceso ? (
          <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-[#111c23] p-6 text-xs">
            <p className="text-amber-200">{sinAcceso}</p>
            <Link
              href="/login?next=/admin/pagos"
              className="inline-block rounded-xl bg-teal-400 px-4 py-2 font-bold text-slate-950"
            >
              Ir a iniciar sesión
            </Link>
          </div>
        ) : cargando ? (
          <p className="text-xs text-slate-400">Cargando pendientes...</p>
        ) : pagos.length === 0 ? (
          <p className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            No hay pagos pendientes.
          </p>
        ) : (
          <div className="space-y-3">
            {pagos.map((p) => {
              const obs = parseObs(p.observaciones);
              return (
                <article
                  key={p.id}
                  className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-white">
                        {p.referencia_id || p.codigo_ref || p.id}
                      </strong>
                      <span className="ml-2 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] text-amber-300">
                        {p.tipo} · S/ {Number(p.monto ?? 0).toFixed(2)}
                      </span>
                    </div>
                    <span className="text-slate-400">
                      Plan: {String(p.plan_vigencia || obs.plan_vigencia || '15d')}
                    </span>
                  </div>

                  <p className="text-slate-300">
                    Titular: {String(obs.nombre || '—')} · WhatsApp:{' '}
                    {String(obs.whatsapp || '—')}
                  </p>

                  {p.voucher_url && (
                    <a
                      href={p.voucher_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-teal-300 underline"
                    >
                      Ver voucher
                    </a>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={procesandoId === p.id}
                      onClick={() => void resolver(p.id, 'aprobar')}
                      className="rounded-xl bg-emerald-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50"
                    >
                      Aprobar y activar
                    </button>
                    <button
                      type="button"
                      disabled={procesandoId === p.id}
                      onClick={() => void resolver(p.id, 'rechazar')}
                      className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-2 font-semibold text-rose-200 disabled:opacity-50"
                    >
                      Rechazar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}