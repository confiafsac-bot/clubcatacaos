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

type EstadoComercio = {
  id: string;
  nombre: string;
  rubro?: string | null;
  verificado?: boolean | null;
  estado_pago?: string | null;
  plan_vigencia?: '15d' | '365d' | null;
  vence_en?: string | null;
};

type ComercioReciente = {
  id: string;
  nombre: string;
};

const STORAGE_KEY = 'clubcatacaos_comercio_activo_id';
const RECENT_KEY = 'clubcatacaos_comercios_recientes';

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
  const aprobado =
    Boolean(comercio.verificado) || comercio.estado_pago === 'activo';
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
    activo: diffMs > 0,
    diasRestantes: Math.max(0, diasRestantes),
    vencido: diffMs <= 0,
  };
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

  // Formulario corto de afiliación
  const [afilNombre, setAfilNombre] = useState('');
  const [afilRubro, setAfilRubro] = useState('picanteria');
  const [afilWhatsapp, setAfilWhatsapp] = useState('');
  const [afilVoucherUrl, setAfilVoucherUrl] = useState('');
  const [subiendoVoucher, setSubiendoVoucher] = useState(false);
  const [enviandoAfiliacion, setEnviandoAfiliacion] = useState(false);
  const [afilError, setAfilError] = useState<string | null>(null);

  // Panel intranet
  const [tab, setTab] = useState<Tab>('validar');
  const [comercioId, setComercioId] = useState('');
  const [codigoPase, setCodigoPase] = useState('');
  const [paseInfo, setPaseInfo] = useState<PaseInfo | null>(null);
  const [montoOriginal, setMontoOriginal] = useState('100');
  const [descuentoPct, setDescuentoPct] = useState('10');
  const [canjes, setCanjes] = useState<CanjeItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [copiado, setCopiado] = useState(false);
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

      // Fallback: si había un ID guardado, intentar leerlo desde /api/comercios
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

  const handleVoucherChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAfilError(null);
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
      setAfilVoucherUrl(String(data.url));
    } catch (err) {
      setAfilError(err instanceof Error ? err.message : 'Error al subir voucher.');
    } finally {
      setSubiendoVoucher(false);
    }
  };

  const handleAfiliarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAfilError(null);

    if (!afilNombre.trim()) {
      setAfilError('Ingresa el nombre del comercio.');
      return;
    }
    if (!afilVoucherUrl) {
      setAfilError('Adjunta la foto del voucher de pago para enviar a Telegram.');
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
          whatsapp: afilWhatsapp.trim() || null,
          voucher_url: afilVoucherUrl,
          referido_por: referidoPor.trim() || null,
          estado_pago: 'pendiente_validacion',
          verificado: false,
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

  const abrirFormularioOtroNegocio = () => {
    setAfilNombre('');
    setAfilWhatsapp('');
    setAfilVoucherUrl('');
    setAfilError(null);
    setModoAfiliarNuevo(true);
  };

  const seleccionarNegocioReciente = (id: string) => {
    setModoAfiliarNuevo(false);
    void consultarComercio(id);
  };

  const consultarPase = async (codigoManual?: string) => {
    const objetivo = (codigoManual ?? codigoPase).trim().toUpperCase();
    if (!objetivo) return;
    setCodigoPase(objetivo);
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

  const registrarRedencion = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);

    if (!comercioId.trim()) {
      setAviso({ tipo: 'err', texto: 'Falta el ID del comercio.' });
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

  if (verificandoEstado) {
    return (
      <main className="min-h-screen bg-[#0b1318] px-4 py-10 text-sm text-slate-400">
        <div className="mx-auto max-w-xl">Verificando estado del negocio...</div>
      </main>
    );
  }

  // PASO 1: Afiliación o recuperación rápida de negocio
  if (!comercioEstado || modoAfiliarNuevo) {
    return (
      <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
        <div className="mx-auto max-w-xl space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
                Negocio · Acceso y Afiliación
              </span>
              <h1 className="mt-2 text-2xl font-bold">
                {recientes.length > 0
                  ? 'Abre tu panel o afilia otro negocio'
                  : 'Suma tu negocio al directorio'}
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Si ya tienes un negocio registrado, selecciónalo arriba o pega su ID para volver directo al panel.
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
            <h2 className="text-sm font-bold text-white">
              Registrar un negocio nuevo
            </h2>
            {referidoPor && (
              <p className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-[11px] text-teal-200">
                Referido por: <strong>{referidoPor}</strong>
              </p>
            )}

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

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Rubro</label>
                <select
                  value={afilRubro}
                  onChange={(e) => setAfilRubro(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                >
                  <option value="picanteria">Picantería</option>
                  <option value="artesania">Artesanía</option>
                  <option value="hospedaje">Hoteles / Hospedaje</option>
                  <option value="tour">Tours</option>
                  <option value="otro">Otros</option>
                </select>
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
            </div>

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

            <button
              type="submit"
              disabled={enviandoAfiliacion || subiendoVoucher}
              className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
            >
              {enviandoAfiliacion
                ? 'ENVIANDO...'
                : 'ENVIAR VOUCHER Y SOLICITAR ALTA'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  // PASO 2: Solicitud pendiente o vigencia vencida
  if (!estaActivo) {
    return (
      <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
        <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-teal-500/30 bg-[#111c23] p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
            {vigencia.vencido ? 'Vigencia vencida' : 'Solicitud en revisión'}
          </p>
          <h1 className="text-xl font-bold">{comercioEstado.nombre}</h1>
          <p className="text-xs text-slate-300">
            {vigencia.vencido
              ? 'El plan de este negocio ha vencido. Renueva su vigencia (15 días o 365 días) para reactivar el panel.'
              : 'Tu voucher ya fue enviado para validación. Apenas se apruebe en Telegram, al presionar Negocio entrarás directo a tu panel.'}
          </p>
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
    );
  }

  // PASO 3: Panel Intranet directo
  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-7 pb-24 text-white">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              {comercioEstado.nombre} · Activo
              {vigencia.diasRestantes !== null && ` (${vigencia.diasRestantes}d)`}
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
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#111c23] px-4 py-2.5 text-xs">
              <span className="text-slate-400">Canjes del mes</span>
              <strong className="text-teal-300">{canjesDelMes}</strong>
            </div>

            <QrScannerBox
              onDetected={(code: string) => {
                void consultarPase(code);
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
                  onClick={() => void consultarPase()}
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
            <h2 className="text-base font-bold">Mis Referidos</h2>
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