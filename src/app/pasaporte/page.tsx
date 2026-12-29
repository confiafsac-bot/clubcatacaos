'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

type PlanVigencia = '15d' | '365d';

type EstadoPasaporteApi = {
  activo?: boolean;
  vigente?: boolean;
  codigo?: string;
  titular?: string | null;
  plan?: PlanVigencia | string | null;
  plan_vigencia?: PlanVigencia | string | null;
  vence_en?: string | null;
  dias_restantes?: number | null;
  motivo?: string | null;
};

const STORAGE_CODE_KEY = 'clubcatacaos_pasaporte_codigo';

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarPlan(raw: unknown): PlanVigencia {
  const val = String(raw ?? '').toLowerCase();
  return val === '365d' || val === 'anual' || val === '365' ? '365d' : '15d';
}

function calcularEstadoLocal(data: EstadoPasaporteApi | null): {
  vigente: boolean;
  vencido: boolean;
  diasRestantes: number | null;
  venceEnLabel: string | null;
  plan: PlanVigencia;
  planLabel: string;
} {
  const plan = normalizarPlan(data?.plan_vigencia ?? data?.plan ?? '15d');
  const planLabel =
    plan === '365d' ? 'Plan Anual (365 días)' : 'Plan Pase (15 días · S/ 5)';

  if (!data?.codigo) {
    return {
      vigente: false,
      vencido: false,
      diasRestantes: null,
      venceEnLabel: null,
      plan,
      planLabel,
    };
  }

  let diasRestantes: number | null =
    typeof data.dias_restantes === 'number' && Number.isFinite(data.dias_restantes)
      ? Math.max(0, Math.floor(data.dias_restantes))
      : null;

  let venceMs: number | null = null;
  if (data.vence_en) {
    const parsed = new Date(data.vence_en).getTime();
    if (Number.isFinite(parsed)) {
      venceMs = parsed;
      diasRestantes = Math.max(
        0,
        Math.ceil((parsed - Date.now()) / (1000 * 60 * 60 * 24))
      );
    }
  }

  const marcadoVigente =
    data.vigente !== undefined ? Boolean(data.vigente) : Boolean(data.activo);
  const expiradoPorFecha = venceMs !== null ? venceMs <= Date.now() : false;
  const expiradoPorDias = diasRestantes !== null ? diasRestantes <= 0 : false;

  const vigente = marcadoVigente && !expiradoPorFecha && !expiradoPorDias;
  const vencido =
    !vigente &&
    (expiradoPorFecha || expiradoPorDias || data.motivo === 'vencido');

  return {
    vigente,
    vencido,
    diasRestantes,
    venceEnLabel: venceMs
      ? new Date(venceMs).toLocaleDateString('es-PE', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : null,
    plan,
    planLabel,
  };
}

export default function PasaportePage() {
  const [codigoInput, setCodigoInput] = useState('');
  const [codigoActivo, setCodigoActivo] = useState('');
  const [estadoApi, setEstadoApi] = useState<EstadoPasaporteApi | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selector de plan: 15 días (S/ 5.00) o Anual (365 días)
  const [planSeleccionado, setPlanSeleccionado] = useState<PlanVigencia>('15d');
  const [mostrarRenovacion, setMostrarRenovacion] = useState(false);

  // Datos para solicitar/renovar pase
  const [titular, setTitular] = useState('');
  const [dni, setDni] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [voucherUrl, setVoucherUrl] = useState('');
  const [subiendoVoucher, setSubiendoVoucher] = useState(false);
  const [enviandoPago, setEnviandoPago] = useState(false);
  const [avisoPago, setAvisoPago] = useState<string | null>(null);

  const consultarServidor = useCallback(async (codigoRaw: string) => {
    const limpio = normalizarCodigo(codigoRaw);
    if (!limpio) {
      setEstadoApi(null);
      setCargando(false);
      return;
    }

    setCargando(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/canjes?codigo=${encodeURIComponent(limpio)}`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setEstadoApi({
          codigo: limpio,
          vigente: false,
          activo: false,
          motivo: 'no_encontrado',
        });
        setError(data?.error || 'No se encontró un pase vigente para este código.');
        return;
      }

      const pase = (data?.pase ?? data) as EstadoPasaporteApi;
      const planNormalizado = normalizarPlan(
        pase?.plan_vigencia ?? pase?.plan ?? '15d'
      );

      setCodigoActivo(limpio);
      setCodigoInput(limpio);
      setPlanSeleccionado(planNormalizado);
      try {
        window.localStorage.setItem(STORAGE_CODE_KEY, limpio);
      } catch {}

      setEstadoApi({
        codigo: normalizarCodigo(String(pase?.codigo || limpio)),
        titular: pase?.titular ?? null,
        plan: planNormalizado,
        plan_vigencia: planNormalizado,
        vence_en: pase?.vence_en ?? null,
        dias_restantes: pase?.dias_restantes ?? null,
        activo: pase?.activo,
        vigente: pase?.vigente,
        motivo: pase?.motivo ?? null,
      });
    } catch {
      setError('Error de red al validar la vigencia del carnet.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let guardado = '';
    try {
      guardado = window.localStorage.getItem(STORAGE_CODE_KEY)?.trim() || '';
    } catch {}

    if (guardado) {
      setCodigoInput(guardado);
      void consultarServidor(guardado);
    } else {
      setCargando(false);
    }
  }, [consultarServidor]);

  const vigencia = useMemo(() => calcularEstadoLocal(estadoApi), [estadoApi]);

  const montoPlan = planSeleccionado === '365d' ? 50 : 5;
  const diasPlan = planSeleccionado === '365d' ? 365 : 15;

  const handleVoucherChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSubiendoVoucher(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('tipo', 'voucher_pase');

      const res = await fetch('/api/comercios/upload', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'No se pudo subir el voucher.');
      }
      setVoucherUrl(String(data.url));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir el voucher.');
    } finally {
      setSubiendoVoucher(false);
    }
  };

  const handleSolicitarRenovacion = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAvisoPago(null);

    const codigoBase = normalizarCodigo(
      codigoInput || codigoActivo || `CC-${Date.now().toString().slice(-5)}`
    );
    if (!voucherUrl) {
      setError(
        `Adjunta la foto del voucher de S/. ${montoPlan.toFixed(2)} para enviar a conciliación.`
      );
      return;
    }

    setEnviandoPago(true);
    try {
      const res = await fetch('/api/pagos/conciliar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'socio_pase',
          codigo_ref: codigoBase,
          monto: montoPlan,
          plan: planSeleccionado,
          plan_vigencia: planSeleccionado,
          vigencia_dias: diasPlan,
          voucher_url: voucherUrl,
          observaciones: {
            nombre: titular.trim() || null,
            dni: dni.trim() || null,
            whatsapp: whatsapp.trim() || null,
            plan: planSeleccionado,
            plan_vigencia: planSeleccionado,
            vigencia_dias: diasPlan,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'No se pudo registrar el pago.');
        return;
      }

      setCodigoActivo(codigoBase);
      try {
        window.localStorage.setItem(STORAGE_CODE_KEY, codigoBase);
      } catch {}

      setAvisoPago(
        `Voucher enviado para el pase ${codigoBase} (${
          planSeleccionado === '365d' ? 'Plan Anual 365 días' : 'Plan 15 días · S/ 5'
        }). Al aprobarse en Telegram se activará.`
      );
      setVoucherUrl('');
      setMostrarRenovacion(false);
    } catch {
      setError('Error de red al enviar el comprobante.');
    } finally {
      setEnviandoPago(false);
    }
  };

  const qrUrl =
    vigencia.vigente && estadoApi?.codigo
      ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
          estadoApi.codigo
        )}`
      : null;

  const mostrarFormularioPago = !vigencia.vigente || mostrarRenovacion;

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-xl space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Carnet Digital · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold">Mi Pasaporte QR</h1>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs text-slate-200 hover:border-teal-400"
          >
            Inicio
          </Link>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void consultarServidor(codigoInput);
          }}
          className="flex gap-2 rounded-2xl border border-slate-800 bg-[#111c23] p-3"
        >
          <input
            value={codigoInput}
            onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
            placeholder="Código del pase (ej. CC-2026-8841)"
            className="flex-1 rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm uppercase outline-none focus:border-teal-400"
          />
          <button
            type="submit"
            disabled={cargando}
            className="rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {cargando ? 'Validando...' : 'Consultar'}
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {avisoPago && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/70 px-4 py-3 text-xs text-emerald-200">
            {avisoPago}
          </div>
        )}

        {vigencia.vigente && estadoApi?.codigo && qrUrl && (
          <section className="space-y-4 rounded-2xl border border-emerald-500/35 bg-[#111c23] p-6 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
                Vigente
              </span>
              <span className="rounded-full border border-slate-700 bg-[#0b1318] px-3 py-1 text-slate-300">
                {vigencia.planLabel}
              </span>
              {vigencia.diasRestantes !== null && (
                <span className="rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 font-semibold text-teal-200">
                  {vigencia.diasRestantes} día(s) restantes
                </span>
              )}
            </div>

            <div className="mx-auto inline-block rounded-2xl bg-white p-4">
              <img
                src={qrUrl}
                alt={`Código QR ${estadoApi.codigo}`}
                className="h-52 w-52"
              />
            </div>

            <div>
              <p className="text-xl font-extrabold tracking-wider text-white">
                {estadoApi.codigo}
              </p>
              {estadoApi.titular && (
                <p className="mt-1 text-xs text-slate-400">{estadoApi.titular}</p>
              )}
              {vigencia.venceEnLabel && (
                <p className="mt-1 text-xs text-slate-400">
                  Vence el{' '}
                  <strong className="text-slate-200">{vigencia.venceEnLabel}</strong>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMostrarRenovacion((prev) => !prev)}
              className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-4 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
            >
              {mostrarRenovacion ? 'Ocultar renovación' : 'Cambiar o renovar plan (15d / 365d)'}
            </button>
          </section>
        )}

        {mostrarFormularioPago && (
          <section className="space-y-4 rounded-2xl border border-amber-500/35 bg-[#111c23] p-6">
            <div className="space-y-1">
              <span className="inline-flex rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-300">
                {vigencia.vencido
                  ? 'Pase vencido · Renueva tu plan'
                  : 'Activar o renovar carnet'}
              </span>
              <h2 className="pt-1 text-lg font-bold text-white">
                Elige tu plan de vigencia
              </h2>
              <p className="text-xs text-slate-300">
                {vigencia.vencido
                  ? 'El QR está oculto porque el plazo venció según el servidor. Envía tu voucher para reactivarlo.'
                  : 'Selecciona el plan de 15 días o el plan anual de 365 días y adjunta tu comprobante.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPlanSeleccionado('15d')}
                className={`rounded-xl border p-3 text-left transition ${
                  planSeleccionado === '15d'
                    ? 'border-teal-400 bg-teal-500/15 text-white'
                    : 'border-slate-700 bg-[#0b1318] text-slate-300 hover:border-slate-500'
                }`}
              >
                <p className="text-xs font-bold">15 días</p>
                <p className="mt-0.5 text-[11px] text-teal-300">S/. 5.00</p>
              </button>

              <button
                type="button"
                onClick={() => setPlanSeleccionado('365d')}
                className={`rounded-xl border p-3 text-left transition ${
                  planSeleccionado === '365d'
                    ? 'border-teal-400 bg-teal-500/15 text-white'
                    : 'border-slate-700 bg-[#0b1318] text-slate-300 hover:border-slate-500'
                }`}
              >
                <p className="text-xs font-bold">Anual (365 días)</p>
                <p className="mt-0.5 text-[11px] text-teal-300">S/. 50.00</p>
              </button>
            </div>

            <form onSubmit={handleSolicitarRenovacion} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Titular</label>
                  <input
                    value={titular}
                    onChange={(e) => setTitular(e.target.value)}
                    placeholder="Nombre completo"
                    className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">DNI</label>
                  <input
                    value={dni}
                    onChange={(e) => setDni(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">WhatsApp</label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="969..."
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Voucher de pago (S/. {montoPlan.toFixed(2)}) *
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleVoucherChange}
                  className="w-full text-xs text-slate-300"
                />
                {subiendoVoucher && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Subiendo voucher...
                  </p>
                )}
                {voucherUrl && (
                  <p className="mt-1 truncate text-[11px] text-teal-300">
                    Voucher adjunto listo
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={enviandoPago || subiendoVoucher}
                className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
              >
                {enviandoPago
                  ? 'ENVIANDO VOUCHER...'
                  : planSeleccionado === '365d'
                  ? 'PAGAR / RENOVAR 365 DÍAS (S/. 50)'
                  : 'PAGAR / RENOVAR 15 DÍAS (S/. 5)'}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}