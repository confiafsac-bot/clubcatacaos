'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HeaderInicio } from '@/components/HeaderInicio';

type PlanVigencia = '15d' | '365d';

type EstadoPasaporteApi = {
  activo?: boolean;
  vigente?: boolean;
  vencido?: boolean;
  codigo?: string;
  titular?: string | null;
  nombre?: string | null;
  nombre_completo?: string | null;
  categoria_miembro?: string | null;
  numero_fundador?: number | null;
  plan_vigencia?: PlanVigencia | string | null;
  vence_en?: string | null;
  dias_restantes?: number | null;
  motivo?: string | null;
};

type UltimoPago = {
  id: string;
  estado: string;
  referencia_id?: string | null;
  monto?: number | null;
  plan_vigencia?: string | null;
};

const STORAGE_MI_CARNET_KEY = 'clubcatacaos_mi_carnet_codigo';
const CELULAR_COBRO = '955537731';
const TITULAR_COBRO = 'E. Nogrovejo';
const METODO_COBRO = 'Plin / Yape a Otros Bancos - Banco Dale';
const REGLAMENTO_VERSION = '1.0';

// Solo acciones operativas y sociales de uso frecuente en la oficina del miembro.
// Reglamento y cuenta viven en /perfil y en el pie discreto.
const MODULOS_MIEMBRO = [
  { href: '/beneficios', titulo: 'Beneficios', detalle: 'Descuentos en caja', icono: '🏷️' },
  { href: '/experiencias', titulo: 'Experiencias', detalle: 'Rutas y sellos', icono: '🧭' },
  { href: '/agenda', titulo: 'Agenda', detalle: 'Eventos y áreas', icono: '📅' },
  { href: '/comunidad', titulo: 'Comunidad', detalle: 'Fundadores 1–100', icono: '🏛️' },
  { href: '/perfil?tab=familiar', titulo: 'Familiar', detalle: 'Núcleo y titular', icono: '👨‍👩‍👧' },
  { href: '/', titulo: 'Directorio', detalle: 'Negocios aliados', icono: '⚡' },
] as const;

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarPlan(raw: unknown): PlanVigencia {
  const val = String(raw ?? '').toLowerCase();
  return val === '365d' || val === 'anual' || val === '365' ? '365d' : '15d';
}

export default function PasaportePage() {
  const [autenticado, setAutenticado] = useState(false);
  const [usuarioEmail, setUsuarioEmail] = useState<string | null>(null);
  const [usuarioNombre, setUsuarioNombre] = useState<string | null>(null);
  const [miCodigo, setMiCodigo] = useState('');
  const [miCarnet, setMiCarnet] = useState<EstadoPasaporteApi | null>(null);
  const [ultimoPago, setUltimoPago] = useState<UltimoPago | null>(null);
  const [cargandoMio, setCargandoMio] = useState(true);

  const [codigoConsulta, setCodigoConsulta] = useState('');
  const [resultadoConsulta, setResultadoConsulta] = useState<EstadoPasaporteApi | null>(null);
  const [consultando, setConsultando] = useState(false);

  const [planSeleccionado, setPlanSeleccionado] = useState<PlanVigencia>('15d');
  const [titular, setTitular] = useState('');
  const [dni, setDni] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [aceptoReglamento, setAceptoReglamento] = useState(false);
  const [voucherUrl, setVoucherUrl] = useState('');
  const [subiendoVoucher, setSubiendoVoucher] = useState(false);
  const [enviandoPago, setEnviandoPago] = useState(false);
  const [copiadoNumero, setCopiadoNumero] = useState(false);
  const [copiadoCodigo, setCopiadoCodigo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoPago, setAvisoPago] = useState<string | null>(null);

  const cargarMiCarnet = useCallback(async (codigoManual?: string) => {
    setCargandoMio(true);
    setError(null);
    try {
      let codigoLocal = normalizarCodigo(codigoManual || '');
      if (!codigoLocal) {
        try {
          codigoLocal = normalizarCodigo(window.localStorage.getItem(STORAGE_MI_CARNET_KEY) || '');
        } catch {}
      }

      const url = codigoLocal
        ? `/api/pasaporte/mi-carnet?codigo=${encodeURIComponent(codigoLocal)}`
        : '/api/pasaporte/mi-carnet';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json().catch(() => null);

      if (res.ok && data) {
        setAutenticado(Boolean(data.autenticado));
        setUsuarioEmail(data.usuario?.email ?? null);
        setUsuarioNombre(data.usuario?.nombre ?? data.usuario?.full_name ?? null);
        setUltimoPago(data.ultimo_pago ?? null);

        if (data.pase?.codigo) {
          const cod = normalizarCodigo(String(data.pase.codigo));
          setMiCodigo(cod);
          setMiCarnet(data.pase);
          setPlanSeleccionado(normalizarPlan(data.pase.plan_vigencia));
          try {
            window.localStorage.setItem(STORAGE_MI_CARNET_KEY, cod);
          } catch {}
        } else {
          setMiCarnet(null);
          if (codigoLocal) setMiCodigo(codigoLocal);
        }
      }
    } catch {
      setError('No se pudo verificar el estado de tu carnet.');
    } finally {
      setCargandoMio(false);
    }
  }, []);

  useEffect(() => {
    void cargarMiCarnet();
  }, [cargarMiCarnet]);

  const copiarNumeroCobro = async () => {
    try {
      await navigator.clipboard.writeText(CELULAR_COBRO);
      setCopiadoNumero(true);
      setTimeout(() => setCopiadoNumero(false), 2000);
    } catch {
      setError('No se pudo copiar el número automáticamente.');
    }
  };

  const copiarCodigoCarnet = async () => {
    if (!miCarnet?.codigo) return;
    try {
      await navigator.clipboard.writeText(miCarnet.codigo);
      setCopiadoCodigo(true);
      setTimeout(() => setCopiadoCodigo(false), 2000);
    } catch {
      setError('No se pudo copiar el código.');
    }
  };

  const consultarOtroCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpio = normalizarCodigo(codigoConsulta);
    if (!limpio) return;
    setConsultando(true);
    setError(null);
    try {
      const res = await fetch(`/api/canjes?codigo=${encodeURIComponent(limpio)}`, {
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      const pase = (data?.pase ?? data) as EstadoPasaporteApi | null;
      setResultadoConsulta({
        ...(pase || {}),
        codigo: normalizarCodigo(String(pase?.codigo || limpio)),
      });
    } catch {
      setError('Error al consultar el código.');
    } finally {
      setConsultando(false);
    }
  };

  const vigente = Boolean(miCarnet?.vigente && miCarnet?.codigo);
  const montoPlan = planSeleccionado === '365d' ? 50 : 5;
  const diasPlan = planSeleccionado === '365d' ? 365 : 15;

  const nombreMiembro = useMemo(() => {
    const candidato =
      miCarnet?.titular ||
      miCarnet?.nombre ||
      miCarnet?.nombre_completo ||
      usuarioNombre ||
      titular ||
      (usuarioEmail ? usuarioEmail.split('@')[0] : '') ||
      '';
    const limpio = candidato.trim();
    return limpio || 'Miembro del Club';
  }, [
    miCarnet?.titular,
    miCarnet?.nombre,
    miCarnet?.nombre_completo,
    usuarioNombre,
    titular,
    usuarioEmail,
  ]);

  const handleVoucherChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setAvisoPago(null);
    setSubiendoVoucher(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('tipo', 'voucher_pase');

      const res = await fetch('/api/comercios/upload', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'No se pudo subir el voucher.');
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

    if (!aceptoReglamento) {
      setError('Debes leer y aceptar el Reglamento de Membresía para continuar.');
      return;
    }

    if (!voucherUrl) {
      setError(`Adjunta tu voucher de S/. ${montoPlan.toFixed(2)} para activar tu carnet.`);
      return;
    }

    const codigoBase = normalizarCodigo(miCodigo || `CC-${Date.now().toString().slice(-5)}`);
    setEnviandoPago(true);
    try {
      const res = await fetch('/api/pagos/conciliar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'socio_pase',
          referencia_id: codigoBase,
          codigo_ref: codigoBase,
          monto: Number(montoPlan),
          plan: planSeleccionado,
          plan_vigencia: planSeleccionado,
          vigencia_dias: diasPlan,
          voucher_url: voucherUrl,
          reglamento_aceptado: true,
          reglamento_version: REGLAMENTO_VERSION,
          observaciones: {
            nombre: titular.trim() || usuarioEmail || null,
            dni: dni.trim() || null,
            whatsapp: whatsapp.trim() || null,
            plan: planSeleccionado,
            plan_vigencia: planSeleccionado,
            vigencia_dias: diasPlan,
            reglamento_aceptado: true,
            reglamento_version: REGLAMENTO_VERSION,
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
      setVoucherUrl('');
      await cargarMiCarnet(codigoBase);
      setAvisoPago(
        data?.telegram?.enviado
          ? `Voucher enviado para ${codigoBase}. Ya fue notificado a Telegram para aprobación.`
          : `Voucher registrado para ${codigoBase} (pendiente de aprobación).`
      );
    } catch {
      setError('Error de red al enviar el comprobante.');
    } finally {
      setEnviandoPago(false);
    }
  };

  const miQrUrl =
    vigente && miCarnet?.codigo
      ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
          miCarnet.codigo
        )}`
      : null;

  const planLabel = useMemo(
    () =>
      normalizarPlan(miCarnet?.plan_vigencia) === '365d'
        ? 'Membresía Anual · 365 días'
        : 'Pase de Acceso · 15 días',
    [miCarnet?.plan_vigencia]
  );

  const categoriaLabel = useMemo(() => {
    const cat = String(miCarnet?.categoria_miembro ?? '').toLowerCase();
    if (cat === 'fundador') {
      return miCarnet?.numero_fundador
        ? `Fundador #${miCarnet.numero_fundador}`
        : 'Miembro Fundador';
    }
    if (cat === 'premium') return 'Miembro Premium';
    return 'Miembro Activo';
  }, [miCarnet?.categoria_miembro, miCarnet?.numero_fundador]);

  const progresoVigencia = useMemo(() => {
    if (typeof miCarnet?.dias_restantes !== 'number') return null;
    const total = normalizarPlan(miCarnet?.plan_vigencia) === '365d' ? 365 : 15;
    return Math.max(4, Math.min(100, Math.round((miCarnet.dias_restantes / total) * 100)));
  }, [miCarnet?.dias_restantes, miCarnet?.plan_vigencia]);

  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
        <HeaderInicio />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/35 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {vigente ? 'Oficina del Miembro · Club Catacaos' : 'Carnet Digital · Club Catacaos'}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              {vigente ? 'Mi Pase y Oficina' : 'Activa tu Carnet QR'}
            </h1>
            {usuarioEmail && (
              <p className="mt-0.5 text-xs text-slate-400">Sesión: {usuarioEmail}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!autenticado && (
              <Link
                href="/login?next=/pasaporte"
                className="rounded-xl border border-teal-400/50 bg-teal-500/10 px-3.5 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
              >
                Entrar
              </Link>
            )}
            <Link
              href="/perfil"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400/60"
            >
              Mi Perfil
            </Link>
          </div>
        </div>

        {cargandoMio ? (
          <section className="rounded-3xl border border-slate-800 bg-[#111c23] p-8 text-xs text-slate-400">
            Verificando tu estado de vigencia y credencial...
          </section>
        ) : vigente && miCarnet?.codigo && miQrUrl ? (
          <>
            {/* Wallet Card: Identidad arriba, QR centrado, vigencia abajo */}
            <section className="relative overflow-hidden rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-[#0c3b2e] via-[#0f2430] to-[#0b1318] p-6 shadow-2xl shadow-black/45 sm:p-8">
              <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                        {categoriaLabel}
                      </span>
                      <span className="rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                        {planLabel}
                      </span>
                    </div>
                    <h2 className="pt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                      {nombreMiembro}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-bold text-emerald-200">
                      Vigente
                    </span>
                    <button
                      type="button"
                      onClick={() => void copiarCodigoCarnet()}
                      className="rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 font-mono text-xs font-bold text-white transition hover:border-emerald-300/60"
                    >
                      {copiadoCodigo ? 'Copiado' : miCarnet.codigo}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center gap-4 py-1 text-center">
                  <div className="rounded-3xl bg-white p-4 shadow-xl shadow-black/30">
                    <img
                      src={miQrUrl}
                      alt={`QR de ${nombreMiembro} (${miCarnet.codigo})`}
                      className="h-52 w-52 sm:h-56 sm:w-56"
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="font-mono text-lg font-extrabold tracking-[0.2em] text-white">
                      {miCarnet.codigo}
                    </p>
                    <p className="text-xs text-emerald-100/80">
                      Presenta este código en caja para validar tu beneficio o sello.
                    </p>
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                    <span>
                      {typeof miCarnet.dias_restantes === 'number'
                        ? `${miCarnet.dias_restantes} día(s) restantes`
                        : 'Membresía activa'}
                    </span>
                    {miCarnet.vence_en && (
                      <span>
                        Vence el{' '}
                        <strong className="text-white">
                          {new Date(miCarnet.vence_en).toLocaleDateString('es-PE', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong>
                      </span>
                    )}
                  </div>
                  {progresoVigencia !== null && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all"
                        style={{ width: `${progresoVigencia}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Oficina del Miembro: 6 funciones esenciales sin ruido normativo */}
            <section className="space-y-4 rounded-3xl border border-slate-800 bg-[#111c23] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-400/15 text-base font-extrabold text-emerald-300">
                    {nombreMiembro.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-300">
                      Oficina del Miembro
                    </p>
                    <h3 className="text-base font-bold text-white">
                      Funciones de tu membresía
                    </h3>
                  </div>
                </div>

                <Link
                  href="/perfil"
                  className="rounded-xl border border-slate-700 bg-[#0b1318] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400/60"
                >
                  Configurar perfil
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {MODULOS_MIEMBRO.map((mod) => (
                  <Link
                    key={`${mod.href}-${mod.titulo}`}
                    href={mod.href}
                    className="group flex flex-col items-start gap-2 rounded-2xl border border-slate-800 bg-[#0b1318] p-4 transition hover:-translate-y-0.5 hover:border-teal-400/60"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-[#111c23] text-xl transition group-hover:scale-105">
                      {mod.icono}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white group-hover:text-teal-300">
                        {mod.titulo}
                      </p>
                      <p className="text-[11px] text-slate-400">{mod.detalle}</p>
                    </div>
                  </Link>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
                <span>
                  Normas y términos disponibles en{' '}
                  <Link href="/perfil" className="text-teal-300 hover:underline">
                    Mi Perfil
                  </Link>
                  .
                </span>
                <Link
                  href="/reglamento"
                  className="font-medium text-slate-300 underline-offset-2 hover:text-teal-300 hover:underline"
                >
                  Reglamento v{REGLAMENTO_VERSION}
                </Link>
              </div>
            </section>
          </>
        ) : (
          <section className="mx-auto max-w-xl space-y-4 rounded-3xl border border-amber-500/35 bg-[#111c23] p-6">
            <div className="space-y-1">
              <span className="inline-flex rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-300">
                {ultimoPago?.estado === 'pendiente'
                  ? `Pago en revisión (${ultimoPago.referencia_id || miCodigo || 'pendiente'})`
                  : miCarnet?.vencido
                    ? 'Tu carnet está vencido'
                    : 'Aún no tienes carnet activo'}
              </span>
              <h2 className="pt-1 text-lg font-bold text-white">Activa o renueva tu carnet</h2>
              <p className="text-xs text-slate-300">
                {ultimoPago?.estado === 'pendiente'
                  ? 'Ya recibimos tu voucher. Apenas se apruebe, se habilitarán tu QR y tu oficina de miembro.'
                  : 'Sin pago aprobado en servidor no se muestra ningún QR vigente ni los módulos de miembro.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPlanSeleccionado('15d')}
                className={`rounded-2xl border p-3.5 text-left transition ${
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
                className={`rounded-2xl border p-3.5 text-left transition ${
                  planSeleccionado === '365d'
                    ? 'border-teal-400 bg-teal-500/15 text-white'
                    : 'border-slate-700 bg-[#0b1318] text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">Anual (365 días)</p>
                <p className="mt-0.5 text-[11px] text-teal-300">S/. 50.00</p>
              </button>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-teal-500/30 bg-teal-950/25 p-4 text-xs">
              <p className="font-bold text-teal-200">{METODO_COBRO}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-white">{CELULAR_COBRO}</span>
                <button
                  type="button"
                  onClick={() => void copiarNumeroCobro()}
                  className="rounded-lg border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/25"
                >
                  {copiadoNumero ? 'Copiado' : 'Copiar número'}
                </button>
              </div>
              <p className="text-slate-300">
                Titular: <strong className="text-white">{TITULAR_COBRO}</strong> · Monto:{' '}
                <strong className="text-teal-300">S/. {montoPlan.toFixed(2)}</strong>
              </p>
            </div>

            <form onSubmit={handleSolicitarPago} className="space-y-3">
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
                  <p className="mt-1 text-[11px] text-slate-400">Subiendo voucher...</p>
                )}
                {voucherUrl && (
                  <p className="mt-1 truncate text-[11px] text-teal-300">Voucher adjunto listo</p>
                )}
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-[#0b1318] p-3 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={aceptoReglamento}
                  onChange={(e) => setAceptoReglamento(e.target.checked)}
                  required
                  className="mt-0.5 h-4 w-4 rounded border-slate-600 accent-teal-400"
                />
                <span>
                  He leído y acepto el{' '}
                  <Link
                    href="/reglamento"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-teal-300 underline hover:text-teal-200"
                  >
                    Reglamento de Membresía de Club Catacaos
                  </Link>{' '}
                  (v{REGLAMENTO_VERSION}). *
                </span>
              </label>

              <button
                type="submit"
                disabled={enviandoPago || subiendoVoucher || !aceptoReglamento}
                className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
              >
                {enviandoPago
                  ? 'ENVIANDO VOUCHER...'
                  : planSeleccionado === '365d'
                    ? 'PAGAR PLAN ANUAL 365 DÍAS (S/. 50)'
                    : 'PAGAR PLAN 15 DÍAS (S/. 5)'}
              </button>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200"
                >
                  {error}
                </div>
              )}

              {avisoPago && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-500/40 bg-emerald-950/70 px-4 py-3 text-xs text-emerald-200"
                >
                  {avisoPago}
                </div>
              )}
            </form>
          </section>
        )}

        <section className="mx-auto max-w-xl space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">
              Verificar otro código (solo consulta)
            </h3>
            <button
              type="button"
              onClick={() => void cargarMiCarnet(miCodigo)}
              className="text-[11px] text-teal-300 hover:underline"
            >
              Refrescar estado
            </button>
          </div>

          <form onSubmit={consultarOtroCodigo} className="flex gap-2">
            <input
              value={codigoConsulta}
              onChange={(e) => setCodigoConsulta(e.target.value.toUpperCase())}
              placeholder="Ej. CC-37901"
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
            <div className="space-y-1 rounded-xl border border-slate-800 bg-[#0b1318] p-3 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-white">{resultadoConsulta.codigo}</strong>
                <span
                  className={
                    resultadoConsulta.vigente
                      ? 'font-semibold text-emerald-300'
                      : 'font-semibold text-amber-300'
                  }
                >
                  {resultadoConsulta.vigente ? 'Vigente' : 'No vigente'}
                </span>
              </div>
              {typeof resultadoConsulta.dias_restantes === 'number' && (
                <p className="text-slate-400">
                  {resultadoConsulta.dias_restantes} día(s) restantes
                </p>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}