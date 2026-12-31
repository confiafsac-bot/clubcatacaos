'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { HeaderInicio } from '@/components/HeaderInicio';
import { QrScannerBox } from '@/components/QrScannerBox';
import { MiCuentaComercio } from '@/components/MiCuentaComercio';
import { GestorBeneficios } from '@/components/GestorBeneficios';

type Tab = 'beneficios' | 'planes' | 'historial' | 'cuenta' | 'referidos';
type NivelComercial = 'basico' | 'destacado' | 'patrocinador';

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

type EstadoComercio = {
  id: string;
  nombre: string;
  rubro?: string | null;
  verificado?: boolean | null;
  estado_pago?: string | null;
  nivel_comercial?: NivelComercial | null;
  plan_vigencia?: '15d' | '365d' | null;
  vence_en?: string | null;
};

type ComercioReciente = {
  id: string;
  nombre: string;
};

const STORAGE_KEY = 'clubcatacaos_comercio_activo_id';
const RECENT_KEY = 'clubcatacaos_comercios_recientes';
const CELULAR_COBRO = '955537731';
const TITULAR_COBRO = 'E. Nogrovejo';
const METODO_COBRO = 'Plin / Yape a Otros Bancos - Banco Dale';

const PLANES_COMERCIALES: Record<
  NivelComercial,
  {
    nombre: string;
    precioLabel: string;
    monto: number;
    badge: string;
    beneficios: string[];
  }
> = {
  basico: {
    nombre: 'Negocio Aliado Básico',
    precioLabel: 'Gratis',
    monto: 0,
    badge: 'Ingreso gratuito',
    beneficios: [
      'Presencia en el directorio del club',
      'Ficha comercial propia',
      'Posibilidad de ofrecer beneficios QR',
      'Estadísticas básicas de utilización',
    ],
  },
  destacado: {
    nombre: 'Negocio Destacado',
    precioLabel: 'S/ 49 / mes',
    monto: 49,
    badge: 'Más visibilidad',
    beneficios: [
      'Todo lo del plan Básico',
      'Publicidad destacada en el directorio',
      'Campañas promocionales mensuales',
      'Herramientas comerciales avanzadas',
    ],
  },
  patrocinador: {
    nombre: 'Negocio Patrocinador',
    precioLabel: 'Desde S/ 200 / campaña',
    monto: 200,
    badge: 'Máximo alcance',
    beneficios: [
      'Todo lo del plan Destacado',
      'Promociones patrocinadas en eventos',
      'Producción de contenido dedicado',
      'Presencia en la agenda del club',
    ],
  },
};

function leerRecientes(): ComercioReciente[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => x?.id) : [];
  } catch {
    return [];
  }
}

function guardarReciente(item: ComercioReciente) {
  try {
    const actual = leerRecientes().filter((x) => x.id !== item.id);
    const siguiente = [item, ...actual].slice(0, 8);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(siguiente));
  } catch {}
}

function calcularVigencia(comercio: EstadoComercio | null) {
  if (!comercio) {
    return { activo: false, diasRestantes: null as number | null, vencido: false };
  }
  const nivel = (comercio.nivel_comercial || 'basico') as NivelComercial;
  const aprobado =
    nivel === 'basico' ||
    Boolean(comercio.verificado) ||
    comercio.estado_pago === 'activo';
  if (!aprobado) {
    return { activo: false, diasRestantes: null as number | null, vencido: false };
  }

  if (!comercio.vence_en) {
    return { activo: true, diasRestantes: null as number | null, vencido: false };
  }

  const venceMs = new Date(comercio.vence_en).getTime();
  if (!Number.isFinite(venceMs)) {
    return { activo: true, diasRestantes: null as number | null, vencido: false };
  }

  const diffMs = venceMs - Date.now();
  const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    activo: diffMs > 0 || nivel === 'basico',
    diasRestantes: Math.max(0, diasRestantes),
    vencido: diffMs <= 0 && nivel !== 'basico',
  };
}

function DatosPagoComercio({
  monto,
  copiado,
  onCopiar,
}: {
  monto?: number;
  copiado: boolean;
  onCopiar: () => void;
}) {
  return (
    <div className="space-y-1.5 rounded-2xl border border-teal-500/30 bg-teal-950/25 p-4 text-xs">
      <p className="font-bold text-teal-200">{METODO_COBRO}</p>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-bold text-white">
          {CELULAR_COBRO}
        </span>
        <button
          type="button"
          onClick={onCopiar}
          className="rounded-lg border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/25"
        >
          {copiado ? 'Copiado' : 'Copiar número'}
        </button>
      </div>
      <p className="text-slate-300">
        Titular: <strong className="text-white">{TITULAR_COBRO}</strong>
        {typeof monto === 'number' && monto > 0 && (
          <>
            {' '}
            · Monto:{' '}
            <strong className="text-teal-300">S/. {monto.toFixed(2)}</strong>
          </>
        )}
      </p>
    </div>
  );
}

function ValidarContenido() {
  const searchParams = useSearchParams();
  const queryComercioId = searchParams.get('comercio_id')?.trim() || '';
  const queryRef = searchParams.get('ref')?.trim() || '';

  const [verificandoEstado, setVerificandoEstado] = useState(true);
  const [comercioEstado, setComercioEstado] = useState<EstadoComercio | null>(null);
  const [recientes, setRecientes] = useState<ComercioReciente[]>([]);
  const [modoAfiliarNuevo, setModoAfiliarNuevo] = useState(false);
  const [idRapido, setIdRapido] = useState('');
  const [referidoPor, setReferidoPor] = useState('');

  // Formulario de afiliación (Básico gratis por defecto, sin Área del Club)
  const [afilNombre, setAfilNombre] = useState('');
  const [afilRubro, setAfilRubro] = useState('picanteria');
  const [afilPlan, setAfilPlan] = useState<NivelComercial>('basico');
  const [afilWhatsapp, setAfilWhatsapp] = useState('');
  const [afilVoucherUrl, setAfilVoucherUrl] = useState('');
  const [subiendoVoucher, setSubiendoVoucher] = useState(false);
  const [enviandoAfiliacion, setEnviandoAfiliacion] = useState(false);
  const [afilError, setAfilError] = useState<string | null>(null);

  // Upgrade de plan dentro del panel
  const [upgradePlan, setUpgradePlan] = useState<'destacado' | 'patrocinador'>('destacado');
  const [upgradeVoucherUrl, setUpgradeVoucherUrl] = useState('');
  const [upgradeMonto, setUpgradeMonto] = useState('49');
  const [enviandoUpgrade, setEnviandoUpgrade] = useState(false);

  // Panel intranet
  const [tab, setTab] = useState<Tab>('beneficios');
  const [comercioId, setComercioId] = useState('');
  const [paseInfo, setPaseInfo] = useState<PaseInfo | null>(null);
  const [canjes, setCanjes] = useState<CanjeItem[]>([]);
  const [activarCamaraSignal, setActivarCamaraSignal] = useState(0);
  const [copiado, setCopiado] = useState(false);
  const [copiadoPago, setCopiadoPago] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(
    null
  );

  const consultarComercio = useCallback(async (idManual?: string) => {
    setVerificandoEstado(true);
    try {
      const url = idManual
        ? `/api/comercios/mi-cuenta?id=${encodeURIComponent(idManual)}`
        : '/api/comercios/mi-cuenta';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.comercio?.id) {
        const com = data.comercio as EstadoComercio;
        setComercioEstado(com);
        setComercioId(com.id);
        setIdRapido(com.id);
        setModoAfiliarNuevo(false);
        try {
          window.localStorage.setItem(STORAGE_KEY, com.id);
        } catch {}
        guardarReciente({ id: com.id, nombre: com.nombre || com.id });
        setRecientes(leerRecientes());
        return;
      }

      const fallbackId = (idManual || '').trim();
      if (fallbackId) {
        const resCom = await fetch(
          `/api/comercios?id=${encodeURIComponent(fallbackId)}`,
          { cache: 'no-store' }
        );
        const dataCom = await resCom.json().catch(() => null);
        const found =
          dataCom?.comercio ||
          (Array.isArray(dataCom?.comercios) ? dataCom.comercios[0] : null);
        if (found?.id) {
          const com = found as EstadoComercio;
          setComercioEstado(com);
          setComercioId(com.id);
          setIdRapido(com.id);
          setModoAfiliarNuevo(false);
          guardarReciente({ id: com.id, nombre: com.nombre || com.id });
          setRecientes(leerRecientes());
          return;
        }
      }

      setComercioEstado(null);
    } catch {
      setComercioEstado(null);
    } finally {
      setVerificandoEstado(false);
    }
  }, []);

  useEffect(() => {
    if (queryRef) {
      setReferidoPor(queryRef);
      setModoAfiliarNuevo(true);
    }

    const listaRecientes = leerRecientes();
    setRecientes(listaRecientes);

    if (queryComercioId) {
      setComercioId(queryComercioId);
      setIdRapido(queryComercioId);
      try {
        window.localStorage.setItem(STORAGE_KEY, queryComercioId);
      } catch {}
      void consultarComercio(queryComercioId);
      return;
    }

    let guardado = '';
    try {
      guardado = window.localStorage.getItem(STORAGE_KEY)?.trim() || '';
    } catch {}

    const candidato = guardado || listaRecientes[0]?.id || '';
    if (candidato) {
      setComercioId(candidato);
      setIdRapido(candidato);
      void consultarComercio(candidato);
    } else {
      void consultarComercio();
    }
  }, [queryComercioId, queryRef, consultarComercio]);

  const cargarHistorial = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await fetch(
        `/api/canjes?comercio_id=${encodeURIComponent(id)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.canjes)) {
        setCanjes(data.canjes);
      }
    } catch {}
  }, []);

  const vigencia = calcularVigencia(comercioEstado);
  const estaActivo = vigencia.activo;

  useEffect(() => {
    if (comercioId && estaActivo) {
      void cargarHistorial(comercioId);
    }
  }, [comercioId, estaActivo, cargarHistorial]);

  const copiarNumeroCobro = async () => {
    try {
      await navigator.clipboard.writeText(CELULAR_COBRO);
      setCopiadoPago(true);
      setTimeout(() => setCopiadoPago(false), 2000);
    } catch {
      setAviso({
        tipo: 'err',
        texto: 'No se pudo copiar el número automáticamente.',
      });
    }
  };

  const subirArchivoVoucher = async (
    file: File,
    onDone: (url: string) => void,
    onErr: (msg: string) => void
  ) => {
    setSubiendoVoucher(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('tipo', 'voucher');

      const res = await fetch('/api/comercios/upload', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'No se pudo subir el voucher.');
      }
      onDone(String(data.url));
    } catch (err) {
      onErr(err instanceof Error ? err.message : 'Error al subir voucher.');
    } finally {
      setSubiendoVoucher(false);
    }
  };

  const handleVoucherChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAfilError(null);
    await subirArchivoVoucher(file, setAfilVoucherUrl, setAfilError);
  };

  const handleUpgradeVoucherChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAviso(null);
    await subirArchivoVoucher(file, setUpgradeVoucherUrl, (msg) =>
      setAviso({ tipo: 'err', texto: msg })
    );
  };

  const handleAfiliarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAfilError(null);

    if (!afilNombre.trim()) {
      setAfilError('Ingresa el nombre del comercio.');
      return;
    }

    const esGratuito = afilPlan === 'basico';
    if (!esGratuito && !afilVoucherUrl) {
      setAfilError(
        `Adjunta el voucher para solicitar el plan ${PLANES_COMERCIALES[afilPlan].nombre}.`
      );
      return;
    }

    setEnviandoAfiliacion(true);
    try {
      const res = await fetch('/api/comercios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: afilNombre.trim(),
          rubro: afilRubro,
          area_principal: 'beneficios',
          nivel_comercial: afilPlan,
          es_destacado: false,
          whatsapp: afilWhatsapp.trim() || null,
          voucher_url: esGratuito ? null : afilVoucherUrl,
          referido_por: referidoPor.trim() || null,
          estado_pago: esGratuito ? 'activo' : 'pendiente_validacion',
          verificado: esGratuito,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.comercio?.id) {
        setAfilError(data.error || 'No se pudo registrar el comercio.');
        return;
      }

      const nuevo = data.comercio as EstadoComercio;
      setComercioEstado(nuevo);
      setComercioId(nuevo.id);
      setIdRapido(nuevo.id);
      setModoAfiliarNuevo(false);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(nuevo.id));
      } catch {}
      guardarReciente({ id: nuevo.id, nombre: nuevo.nombre || nuevo.id });
      setRecientes(leerRecientes());
    } catch {
      setAfilError('Error de red al registrar el comercio.');
    } finally {
      setEnviandoAfiliacion(false);
    }
  };

  const handleSolicitarUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);
    if (!comercioId) return;
    if (!upgradeVoucherUrl) {
      setAviso({
        tipo: 'err',
        texto: 'Adjunta la foto del voucher para solicitar el upgrade.',
      });
      return;
    }

    const minimo = upgradePlan === 'patrocinador' ? 200 : 49;
    const montoFinal = Math.max(minimo, Number(upgradeMonto) || minimo);

    setEnviandoUpgrade(true);
    try {
      const res = await fetch('/api/pagos/conciliar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'comercio_upgrade',
          referencia_id: comercioId,
          monto: montoFinal,
          plan_vigencia: '15d',
          voucher_url: upgradeVoucherUrl,
          observaciones: {
            nombre: comercioEstado?.nombre || comercioId,
            nivel_solicitado: upgradePlan,
            monto_solicitado: montoFinal,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAviso({
          tipo: 'err',
          texto: data?.error || 'No se pudo enviar la solicitud de upgrade.',
        });
        return;
      }
      setUpgradeVoucherUrl('');
      setAviso({
        tipo: 'ok',
        texto: `Solicitud de upgrade a ${PLANES_COMERCIALES[upgradePlan].nombre} enviada para validación.`,
      });
    } catch {
      setAviso({
        tipo: 'err',
        texto: 'Error de red al enviar la solicitud de upgrade.',
      });
    } finally {
      setEnviandoUpgrade(false);
    }
  };

  const abrirFormularioOtroNegocio = () => {
    setAfilNombre('');
    setAfilWhatsapp('');
    setAfilVoucherUrl('');
    setAfilPlan('basico');
    setAfilError(null);
    setModoAfiliarNuevo(true);
  };

  const seleccionarNegocioReciente = (id: string) => {
    setModoAfiliarNuevo(false);
    void consultarComercio(id);
  };

  const consultarPase = async (codigoManual: string) => {
    const objetivo = codigoManual.trim().toUpperCase();
    if (!objetivo) return;
    setAviso(null);
    setPaseInfo(null);

    try {
      const res = await fetch(
        `/api/canjes?codigo=${encodeURIComponent(objetivo)}`,
        { cache: 'no-store' }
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

  const activarCamaraQr = () => {
    setActivarCamaraSignal((prev) => prev + 1);
    const el = document.getElementById('scanner-qr-box');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const btn = el?.querySelector('button');
    if (btn instanceof HTMLButtonElement) {
      btn.focus();
    }
  };

  const enlaceReferido =
    typeof window !== 'undefined'
      ? `${window.location.origin}/validar?ref=${encodeURIComponent(
          comercioId || 'COMERCIO'
        )}`
      : `/validar?ref=${comercioId || 'COMERCIO'}`;

  const copiarEnlaceReferido = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(enlaceReferido);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setAviso({
        tipo: 'err',
        texto: 'No se pudo copiar automáticamente; cópialo desde el recuadro.',
      });
    }
  };

  const nivelActual = (comercioEstado?.nivel_comercial || 'basico') as NivelComercial;

  const canjesDelMes = canjes.filter((c) => {
    if (!c.created_at) return true;
    const fecha = new Date(c.created_at);
    const ahora = new Date();
    return (
      fecha.getMonth() === ahora.getMonth() &&
      fecha.getFullYear() === ahora.getFullYear()
    );
  }).length;

  if (verificandoEstado) {
    return (
      <div className="min-h-screen bg-[#0b1318] text-white">
        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
          <HeaderInicio />
          <div className="mx-auto max-w-xl text-sm text-slate-400">
            Verificando estado del negocio...
          </div>
        </main>
      </div>
    );
  }

  // PASO 1: Afiliación gratuita (Negocio Aliado Básico) o acceso a negocio existente
  if (!comercioEstado || modoAfiliarNuevo) {
    return (
      <div className="min-h-screen bg-[#0b1318] text-white">
        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
          <HeaderInicio />

          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
                  Negocio Aliado Club Catacaos
                </span>
                <h2 className="mt-2 text-2xl font-bold">
                  {recientes.length > 0
                    ? 'Abre tu panel o afilia otro negocio'
                    : 'Únete gratis como Negocio Aliado'}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  El ingreso básico es gratuito. Revisa lo que incluye cada plan y registra tu comercio.
                </p>
              </div>
              {comercioEstado && (
                <button
                  type="button"
                  onClick={() => setModoAfiliarNuevo(false)}
                  className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs text-slate-200 hover:border-teal-400"
                >
                  Volver a mi panel
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {(['basico', 'destacado', 'patrocinador'] as const).map((plan) => {
                const info = PLANES_COMERCIALES[plan];
                const seleccionado = afilPlan === plan;
                return (
                  <button
                    key={plan}
                    type="button"
                    onClick={() => setAfilPlan(plan)}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left text-xs transition ${
                      seleccionado
                        ? 'border-emerald-400/70 bg-emerald-950/25'
                        : 'border-slate-800 bg-[#111c23] hover:border-slate-600'
                    }`}
                  >
                    <div className="space-y-2">
                      <span className="inline-flex rounded-full border border-teal-400/30 bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-teal-200">
                        {seleccionado ? 'Seleccionado' : info.badge}
                      </span>
                      <h3 className="text-sm font-bold text-white">{info.nombre}</h3>
                      <p className="text-base font-extrabold text-teal-300">
                        {info.precioLabel}
                      </p>
                      <ul className="space-y-1 pt-1 text-slate-300">
                        {info.beneficios.map((b) => (
                          <li key={b}>• {b}</li>
                        ))}
                      </ul>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 rounded-2xl border border-teal-500/25 bg-[#111c23] p-4">
              <p className="text-xs font-semibold text-teal-200">
                Entrar a un negocio existente
              </p>
              {recientes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {recientes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => seleccionarNegocioReciente(item.id)}
                      className="rounded-xl border border-teal-400/35 bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-teal-200 hover:bg-teal-500/20"
                    >
                      {item.nombre}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (idRapido.trim()) {
                    seleccionarNegocioReciente(idRapido.trim());
                  }
                }}
                className="flex gap-2"
              >
                <input
                  value={idRapido}
                  onChange={(e) => setIdRapido(e.target.value)}
                  placeholder="Pega el UUID de tu comercio..."
                  className="flex-1 rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-300"
                >
                  Abrir panel
                </button>
              </form>
            </div>

            {afilError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200">
                {afilError}
              </div>
            )}

            <form
              onSubmit={handleAfiliarSubmit}
              className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Registrar un negocio nuevo
                </h3>
                <span className="rounded-lg border border-teal-400/30 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-200">
                  {PLANES_COMERCIALES[afilPlan].nombre} ·{' '}
                  {PLANES_COMERCIALES[afilPlan].precioLabel}
                </span>
              </div>

              {referidoPor && (
                <p className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-[11px] text-teal-200">
                  Referido por: <strong>{referidoPor}</strong>
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Nombre del negocio *
                  </label>
                  <input
                    value={afilNombre}
                    onChange={(e) => setAfilNombre(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">Rubro</label>
                  <select
                    value={afilRubro}
                    onChange={(e) => setAfilRubro(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                  >
                    <option value="picanteria">Picantería / Gastronomía</option>
                    <option value="artesania">Artesanía</option>
                    <option value="hospedaje">Hoteles / Hospedaje</option>
                    <option value="tour">Tours y Experiencias</option>
                    <option value="salud">Salud / Bienestar</option>
                    <option value="educacion">Educación</option>
                    <option value="otro">Otros servicios</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">WhatsApp</label>
                <input
                  value={afilWhatsapp}
                  onChange={(e) => setAfilWhatsapp(e.target.value)}
                  placeholder="969..."
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                />
              </div>

              {afilPlan !== 'basico' && (
                <>
                  <DatosPagoComercio
                    monto={PLANES_COMERCIALES[afilPlan].monto}
                    copiado={copiadoPago}
                    onCopiar={() => void copiarNumeroCobro()}
                  />
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Foto del voucher de pago *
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
                    {afilVoucherUrl && (
                      <p className="mt-1 truncate text-[11px] text-teal-300">
                        Voucher listo para enviar a Telegram
                      </p>
                    )}
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={enviandoAfiliacion || subiendoVoucher}
                className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
              >
                {enviandoAfiliacion
                  ? 'REGISTRANDO...'
                  : afilPlan === 'basico'
                    ? 'REGISTRAR NEGOCIO GRATIS'
                    : 'ENVIAR VOUCHER Y SOLICITAR PLAN'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // PASO 2: Solicitud de plan pagado pendiente o vigencia vencida
  if (!estaActivo) {
    return (
      <div className="min-h-screen bg-[#0b1318] text-white">
        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
          <HeaderInicio />

          <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-teal-500/30 bg-[#111c23] p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
              {vigencia.vencido ? 'Plan comercial vencido' : 'Solicitud en revisión'}
            </p>
            <h2 className="text-xl font-bold">{comercioEstado.nombre}</h2>
            <p className="text-xs text-slate-300">
              {vigencia.vencido
                ? 'Tu plan destacado o patrocinador ha vencido. Renueva para mantener la publicidad destacada.'
                : 'Tu voucher ya fue enviado para validación. Apenas se apruebe en Telegram, entrarás directo a tu panel.'}
            </p>
            <DatosPagoComercio
              copiado={copiadoPago}
              onCopiar={() => void copiarNumeroCobro()}
            />
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => void consultarComercio(comercioEstado.id)}
                className="rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-teal-300"
              >
                Actualizar estado
              </button>
              <button
                type="button"
                onClick={abrirFormularioOtroNegocio}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-300"
              >
                Cambiar o registrar otro negocio
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // PASO 3: Panel Intranet del Negocio Aliado
  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
        <HeaderInicio />

        <div className="mx-auto max-w-2xl space-y-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
                {comercioEstado.nombre} · {PLANES_COMERCIALES[nivelActual].nombre}
                {vigencia.diasRestantes !== null &&
                  nivelActual !== 'basico' &&
                  ` (${vigencia.diasRestantes}d)`}
              </span>
              <h2 className="mt-2 text-2xl font-bold">Panel del Negocio Aliado</h2>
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

          <nav className="grid grid-cols-5 gap-1.5 rounded-2xl border border-slate-800 bg-[#111c23] p-1.5 text-[11px] font-semibold sm:text-xs">
            {(
              [
                ['beneficios', 'Beneficios'],
                ['planes', 'Planes'],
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

          {tab === 'beneficios' && (
            <section className="space-y-4">
              <div className="space-y-3 rounded-2xl border border-teal-500/30 bg-[#111c23] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Beneficios para Miembros del Club
                    </h3>
                    <p className="text-xs text-slate-400">
                      Lo que tu negocio ofrece a quienes presentan su Carnet QR vigente.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('planes')}
                    className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
                  >
                    Mejorar plan
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={activarCamaraQr}
                    className="flex flex-col items-start justify-between rounded-xl border border-teal-400/50 bg-teal-500/15 p-4 text-left transition hover:bg-teal-500/25"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
                      Caja y validación
                    </span>
                    <span className="mt-1 text-base font-extrabold text-white">
                      📷 Activar cámara QR
                    </span>
                    <span className="mt-0.5 text-[11px] text-teal-100/80">
                      Escanea el carnet del socio para verificar o canjear.
                    </span>
                  </button>

                  <div className="rounded-xl border border-slate-800 bg-[#0b1318] p-4 text-xs">
                    <p className="text-slate-400">Canjes registrados este mes</p>
                    <p className="mt-1 text-lg font-bold text-white">
                      {canjesDelMes}
                    </p>
                    <p className="mt-0.5 text-slate-400">
                      Clientes atendidos con beneficio.
                    </p>
                  </div>
                </div>
              </div>

              {comercioId && <GestorBeneficios comercioId={comercioId} />}

              <div id="scanner-qr-box" data-camera-signal={activarCamaraSignal}>
                <QrScannerBox
                  onDetected={(code: string) => {
                    void consultarPase(code);
                  }}
                />
              </div>

              {paseInfo && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-xs text-emerald-200">
                  Pase: <strong>{paseInfo.codigo}</strong> · Estado:{' '}
                  {paseInfo.estado || 'activo'}
                </div>
              )}
            </section>
          )}

          {tab === 'planes' && (
            <section className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {(['basico', 'destacado', 'patrocinador'] as const).map((plan) => {
                  const info = PLANES_COMERCIALES[plan];
                  const esActual = nivelActual === plan;
                  return (
                    <div
                      key={plan}
                      className={`flex flex-col justify-between rounded-2xl border p-4 text-xs ${
                        esActual
                          ? 'border-emerald-500/50 bg-emerald-950/20'
                          : 'border-slate-800 bg-[#111c23]'
                      }`}
                    >
                      <div className="space-y-2">
                        <span className="inline-flex rounded-full border border-teal-400/30 bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-teal-200">
                          {esActual ? 'Tu plan actual' : info.badge}
                        </span>
                        <h3 className="text-sm font-bold text-white">{info.nombre}</h3>
                        <p className="text-base font-extrabold text-teal-300">
                          {info.precioLabel}
                        </p>
                        <ul className="space-y-1 pt-1 text-slate-300">
                          {info.beneficios.map((b) => (
                            <li key={b}>• {b}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSolicitarUpgrade}
                className="space-y-4 rounded-2xl border border-teal-500/30 bg-[#111c23] p-5"
              >
                <div>
                  <h3 className="text-base font-bold text-white">
                    Solicitar upgrade opcional
                  </h3>
                  <p className="text-xs text-slate-400">
                    Destaca tu negocio en Club Catacaos o patrocina una campaña promocional.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Plan a activar
                    </label>
                    <select
                      value={upgradePlan}
                      onChange={(e) => {
                        const next = e.target.value as 'destacado' | 'patrocinador';
                        setUpgradePlan(next);
                        setUpgradeMonto(next === 'patrocinador' ? '200' : '49');
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                    >
                      <option value="destacado">Negocio Destacado (S/ 49 / mes)</option>
                      <option value="patrocinador">
                        Negocio Patrocinador (desde S/ 200 / campaña)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Monto depositado (S/.)
                    </label>
                    <input
                      type="number"
                      min={upgradePlan === 'patrocinador' ? 200 : 49}
                      step="1"
                      value={upgradeMonto}
                      onChange={(e) => setUpgradeMonto(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                    />
                  </div>
                </div>

                <DatosPagoComercio
                  monto={Number(upgradeMonto) || (upgradePlan === 'patrocinador' ? 200 : 49)}
                  copiado={copiadoPago}
                  onCopiar={() => void copiarNumeroCobro()}
                />

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Foto del voucher *
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleUpgradeVoucherChange}
                    className="w-full text-xs text-slate-300"
                  />
                  {subiendoVoucher && (
                    <p className="mt-1 text-[11px] text-slate-400">Subiendo voucher...</p>
                  )}
                  {upgradeVoucherUrl && (
                    <p className="mt-1 truncate text-[11px] text-teal-300">
                      Voucher listo para enviar
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={enviandoUpgrade || subiendoVoucher}
                  className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
                >
                  {enviandoUpgrade
                    ? 'ENVIANDO SOLICITUD...'
                    : 'ENVIAR VOUCHER DE UPGRADE'}
                </button>
              </form>
            </section>
          )}

          {tab === 'historial' && (
            <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">Historial de canjes</h3>
                <button
                  type="button"
                  onClick={() => comercioId && void cargarHistorial(comercioId)}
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
            <div className="space-y-3">
              <MiCuentaComercio comercioId={comercioId} />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={abrirFormularioOtroNegocio}
                  className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-400 hover:text-white"
                >
                  Cambiar o registrar otro negocio
                </button>
              </div>
            </div>
          )}

          {tab === 'referidos' && (
            <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5">
              <h3 className="text-base font-bold">Mis Referidos</h3>
              <p className="text-sm text-slate-400">
                Comparte el enlace de afiliación con tu código de comercio para
                registrar nuevos locales en Club Catacaos.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex-1 rounded-xl border border-slate-700 bg-[#0b1318] p-3 text-xs text-teal-200 break-all">
                  {enlaceReferido}
                </div>
                <button
                  type="button"
                  onClick={() => void copiarEnlaceReferido()}
                  className="rounded-xl bg-teal-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-teal-300"
                >
                  {copiado ? 'Copiado' : 'Copiar enlace'}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ValidarPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b1318] text-white">
          <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
            <HeaderInicio />
            <p className="text-sm text-slate-400">Cargando panel del comercio...</p>
          </main>
        </div>
      }
    >
      <ValidarContenido />
    </Suspense>
  );
}