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

const STORAGE_MI_CARNET_KEY = 'clubcatacaos_mi_carnet_codigo';

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarPlan(raw: unknown): PlanVigencia {
  const val = String(raw ?? '').toLowerCase();
  return val === '365d' || val === 'anual' || val === '365' ? '365d' : '15d';
}

function evaluarVigencia(data: EstadoPasaporteApi | null) {
  const plan = normalizarPlan(data?.plan_vigencia ?? data?.plan ?? '15d');
  const planLabel =
    plan === '365d' ? 'Plan Anual (365 días)' : 'Plan Pase (15 días · S/ 5)';

  if (!data?.codigo) {
    return {
      vigente: false,
      vencido: false,
      diasRestantes: null as number | null,
      venceEnLabel: null as string | null,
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
  const expiradoPorFecha = venceMs !== null ? venceMs <= Date.now() : true;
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
  // Estado exclusivo de TU carnet (nunca se sobreescribe al consultar otro código)
  const [miCodigo, setMiCodigo] = useState('');
  const [miCarnet, setMiCarnet] = useState<EstadoPasaporteApi | null>(null);
  const [cargandoMio, setCargandoMio] = useState(true);

  // Buscador de inspección puntual (solo lectura, no altera tu QR)
  const [codigoConsulta, setCodigoConsulta] = useState('');
  const [resultadoConsulta, setResultadoConsulta] =
    useState<EstadoPasaporteApi | null>(null);
  const [consultando, setConsultando] = useState(false);

  // Pago / activación de TU carnet
  const [planSeleccionado, setPlanSeleccionado] = useState<PlanVigencia>('15d');
  const [titular, setTitular] = useState('');
  const [dni, setDni] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [voucherUrl, setVoucherUrl] = useState('');
  const [subiendoVoucher, setSubiendoVoucher] = useState(false);
  const [enviandoPago, setEnviandoPago] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoPago, setAvisoPago] = useState<string | null>(null);

  const fetchEstadoCodigo = useCallback(async (codigoRaw: string) => {
    const limpio = normalizarCodigo(codigoRaw);
    if (!limpio) return null;
    const res = await fetch(`/api/canjes?codigo=${encodeURIComponent(limpio)}`, {
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        codigo: limpio,
        vigente: false,
        activo: false,
        motivo: 'no_encontrado',
      } as EstadoPasaporteApi;
    }
    const pase = (data?.pase ?? data) as EstadoPasaporteApi;
    return {
      ...pase,
      codigo: normalizarCodigo(String(pase?.codigo || limpio)),
    };
  }, []);

  const cargarMiCarnet = useCallback(
    async (codigoManual?: string) => {
      setCargandoMio(true);
      setError(null);
      try {
        let objetivo = normalizarCodigo(codigoManual || '');
        if (!objetivo) {
          try {
            objetivo = normalizarCodigo(
              window.localStorage.getItem(STORAGE_MI_CARNET_KEY) || ''
            );
          } catch {}
        }

        // Intento opcional de sesión propia si existiera endpoint
        if (!objetivo) {
          const sesRes = await fetch('/api/pasaporte/mi-carnet', {
            cache: 'no-store',
          }).catch(() => null);
          if (sesRes && sesRes.ok) {
            const sesData = await sesRes.json().catch(() => null);
            if (sesData?.pase?.codigo) {
              objetivo = normalizarCodigo(String(sesData.pase.codigo));
              setMiCodigo(objetivo);
              setMiCarnet(sesData.pase);
              return;
            }
          }
          setMiCarnet(null);
          return;
        }

        setMiCodigo(objetivo);
        const estado = await fetchEstadoCodigo(objetivo);
        setMiCarnet(estado);
        if (estado?.plan_vigencia || estado?.plan) {
          setPlanSeleccionado(normalizarPlan(estado.plan_vigencia ?? estado.plan));
        }
      } catch {
        setError('No se pudo verificar el estado de tu carnet.');
      } finally {
        setCargandoMio(false);
      }
    },
    [fetchEstadoCodigo]
  );

  useEffect(() => {
    void cargarMiCarnet();
  }, [cargarMiCarnet]);

  const consultarOtroCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpio = normalizarCodigo(codigoConsulta);
    if (!limpio) return;
    setConsultando(true);
    setError(null);
    try {
      const estado = await fetchEstadoCodigo(limpio);
      setResultadoConsulta(estado);
    } catch {
      setError('Error al consultar el código.');
    } finally {
      setConsultando(false);
    }
  };

  const vigenciaMia = useMemo(() => evaluarVigencia(miCarnet), [miCarnet]);
  const vigenciaConsulta = useMemo(
    () => evaluarVigencia(resultadoConsulta),
    [resultadoConsulta]
  );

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

  const handleSolicitarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAvisoPago(null);

    if (!voucherUrl) {
      setError(
        `Adjunta tu voucher de S/. ${montoPlan.toFixed(2)} para activar tu carnet.`
      );
      return;
    }

    const codigoBase = normalizarCodigo(
      miCodigo || `CC-${Date.now().toString().slice(-5)}`
    );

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
        setError(data?.error || 'No se pudo enviar el voucher.');
        return;
      }

      setMiCodigo(codigoBase);
      try {
        window.localStorage.setItem(STORAGE_MI_CARNET_KEY, codigoBase);
      } catch {}

      setMiCarnet({
        codigo: codigoBase,
        titular: titular.trim() || null,
        plan_vigencia: planSeleccionado,
        vigente: false,
        activo: false,
        motivo: 'pendiente_conciliacion',
      });
      setVoucherUrl('');
      setAvisoPago(
        `Voucher enviado para tu carnet ${codigoBase}. Seguirá sin QR activo hasta que se apruebe en Telegram.`
      );
    } catch {
      setError('Error de red al enviar el comprobante.');
    } finally {
      setEnviandoPago(false);
    }
  };

  const miQrUrl =
    vigenciaMia.vigente && miCarnet?.codigo
      ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
          miCarnet.codigo
        )}`
      : null;

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-xl space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Carnet Personal · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold">Mi Carnet QR</h1>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs text-slate-200 hover:border-teal-400"
          >
            Inicio
          </Link>
        </header>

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

        {/* SECCIÓN 1: TU CARNET PROPIO (nunca se reemplaza al consultar otro QR) */}
        {cargandoMio ? (
          <section className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            Verificando tu estado de vigencia...
          </section>
        ) : vigenciaMia.vigente && miCarnet?.codigo && miQrUrl ? (
          <section className="space-y-4 rounded-2xl border border-emerald-500/35 bg-[#111c23] p-6 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
                Tu carnet está vigente
              </span>
              <span className="rounded-full border border-slate-700 bg-[#0b1318] px-3 py-1 text-slate-300">
                {vigenciaMia.planLabel}
              </span>
              {vigenciaMia.diasRestantes !== null && (
                <span className="rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 font-semibold text-teal-200">
                  {vigenciaMia.diasRestantes} día(s) restantes
                </span>
              )}
            </div>

            <div className="mx-auto inline-block rounded-2xl bg-white p-4">
              <img
                src={miQrUrl}
                alt={`Mi QR ${miCarnet.codigo}`}
                className="h-52 w-52"
              />
            </div>

            <div>
              <p className="text-xl font-extrabold tracking-wider text-white">
                {miCarnet.codigo}
              </p>
              {vigenciaMia.venceEnLabel && (
                <p className="mt-1 text-xs text-slate-400">
                  Vence el{' '}
                  <strong className="text-slate-200">
                    {vigenciaMia.venceEnLabel}
                  </strong>
                </p>
              )}
            </div>
          </section>
        ) : (
          <section className="space-y-4 rounded-2xl border border-amber-500/35 bg-[#111c23] p-6">
            <div className="space-y-1">
              <span className="inline-flex rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-300">
                {vigenciaMia.vencido
                  ? 'Tu carnet está vencido'
                  : miCarnet?.codigo
                  ? 'Pendiente de pago / aprobación'
                  : 'Aún no tienes carnet activo'}
              </span>
              <h2 className="pt-1 text-lg font-bold text-white">
                Activa o renueva tu carnet
              </h2>
              <p className="text-xs text-slate-300">
                Sin pago aprobado en servidor no se muestra ningún QR vigente.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPlanSeleccionado('15d')}
                className={`rounded-xl border p-3 text-left transition ${
                  planSeleccionado === '15d'
                    ? 'border-teal-400 bg-teal-500/15 text-white'
                    : 'border-slate-700 bg-[#0b1318] text-slate-300'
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
                    : 'border-slate-700 bg-[#0b1318] text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">Anual (365 días)</p>
                <p className="mt-0.5 text-[11px] text-teal-300">S/. 50.00</p>
              </button>
            </div>

            <form onSubmit={handleSolicitarPago} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Titular
                  </label>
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
                <label className="mb-1 block text-xs text-slate-300">
                  WhatsApp
                </label>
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
                  ? 'PAGAR PLAN ANUAL 365 DÍAS (S/. 50)'
                  : 'PAGAR PLAN 15 DÍAS (S/. 5)'}
              </button>
            </form>
          </section>
        )}

        {/* SECCIÓN 2: BUSCADOR DE VERIFICACIÓN (solo lectura, no altera tu carnet) */}
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-300">
              Verificar otro código (solo consulta)
            </h2>
            {miCodigo && (
              <button
                type="button"
                onClick={() => void cargarMiCarnet(miCodigo)}
                className="text-[11px] text-teal-300 hover:underline"
              >
                Refrescar mi carnet
              </button>
            )}
          </div>

          <form onSubmit={consultarOtroCodigo} className="flex gap-2">
            <input
              value={codigoConsulta}
              onChange={(e) => setCodigoConsulta(e.target.value.toUpperCase())}
              placeholder="Ej. CC-2026-8841"
              className="flex-1 rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs uppercase outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={consultando}
              className="rounded-xl border border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400"
            >
              {consultando ? 'Buscando...' : 'Consultar'}
            </button>
          </form>

          {resultadoConsulta && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1318] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <strong className="text-white">{resultadoConsulta.codigo}</strong>
                <span
                  className={
                    vigenciaConsulta.vigente
                      ? 'text-emerald-300 font-semibold'
                      : 'text-amber-300 font-semibold'
                  }
                >
                  {vigenciaConsulta.vigente ? 'Vigente' : 'No vigente'}
                </span>
              </div>
              <p className="text-slate-400">
                {vigenciaConsulta.planLabel}
                {vigenciaConsulta.diasRestantes !== null
                  ? ` · ${vigenciaConsulta.diasRestantes} día(s) restantes`
                  : ''}
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}