'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type CategoriaMiembro = 'fundador' | 'activo' | 'premium';
type PlanVigencia = '15d' | '365d';

type PasePerfilApi = {
  codigo?: string;
  estado?: string;
  vigente?: boolean;
  vencido?: boolean;
  titular?: string | null;
  dni?: string | null;
  whatsapp?: string | null;
  plan_vigencia?: PlanVigencia | string | null;
  categoria_miembro?: CategoriaMiembro | string | null;
  numero_fundador?: number | null;
  vence_en?: string | null;
  dias_restantes?: number | null;
  reglamento_aceptado_en?: string | null;
  reglamento_version?: string | null;
};

type UltimoPagoPerfil = {
  id: string;
  estado: string;
  referencia_id?: string | null;
  monto?: number | null;
  plan_vigencia?: string | null;
  created_at?: string | null;
};

const STORAGE_MI_CARNET_KEY = 'clubcatacaos_mi_carnet_codigo';

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarCategoria(raw: unknown): CategoriaMiembro {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'fundador') return 'fundador';
  if (val === 'premium') return 'premium';
  return 'activo';
}

const CATEGORIA_META: Record<
  CategoriaMiembro,
  { titulo: string; badge: string; descripcion: string }
> = {
  fundador: {
    titulo: 'Miembro Fundador',
    badge: 'Reconocimiento permanente · Primeros 100',
    descripcion:
      'Integrante fundador de Club Catacaos con distinción permanente en la comunidad.',
  },
  activo: {
    titulo: 'Miembro Activo',
    badge: 'Membresía vigente',
    descripcion:
      'Afiliado con carnet digital QR, beneficios en Negocios Aliados y acceso a la agenda del club.',
  },
  premium: {
    titulo: 'Miembro Premium',
    badge: 'Experiencias y ventajas adicionales',
    descripcion:
      'Acceso prioritario a rutas, encuentros especiales y beneficios ampliados del club.',
  },
};

export default function PerfilPage() {
  const [autenticado, setAutenticado] = useState(false);
  const [usuarioEmail, setUsuarioEmail] = useState<string | null>(null);
  const [codigoInput, setCodigoInput] = useState('');
  const [codigoGuardado, setCodigoGuardado] = useState('');
  const [pase, setPase] = useState<PasePerfilApi | null>(null);
  const [ultimoPago, setUltimoPago] = useState<UltimoPagoPerfil | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarPerfil = useCallback(async (codigoManual?: string) => {
    setCargando(true);
    setError(null);
    try {
      let codigoLocal = normalizarCodigo(codigoManual || '');
      if (!codigoLocal) {
        try {
          codigoLocal = normalizarCodigo(
            window.localStorage.getItem(STORAGE_MI_CARNET_KEY) || ''
          );
        } catch {}
      }

      const url = codigoLocal
        ? `/api/pasaporte/mi-carnet?codigo=${encodeURIComponent(codigoLocal)}`
        : '/api/pasaporte/mi-carnet';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data) {
        setError(data?.error || 'No se pudo cargar tu perfil de membresía.');
        return;
      }

      setAutenticado(Boolean(data.autenticado));
      setUsuarioEmail(data.usuario?.email ?? null);
      setUltimoPago(data.ultimo_pago ?? null);

      if (data.pase?.codigo) {
        const limpio = normalizarCodigo(String(data.pase.codigo));
        setCodigoGuardado(limpio);
        setCodigoInput(limpio);
        setPase(data.pase as PasePerfilApi);
        try {
          window.localStorage.setItem(STORAGE_MI_CARNET_KEY, limpio);
        } catch {}
      } else {
        setPase(null);
        if (codigoLocal) {
          setCodigoGuardado(codigoLocal);
          setCodigoInput(codigoLocal);
        }
      }
    } catch {
      setError('Error de red al consultar tu membresía.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarPerfil();
  }, [cargarPerfil]);

  const handleBuscarCodigo = (e: React.FormEvent) => {
    e.preventDefault();
    const limpio = normalizarCodigo(codigoInput);
    void cargarPerfil(limpio || undefined);
  };

  const categoria = normalizarCategoria(pase?.categoria_miembro);
  const catMeta = CATEGORIA_META[categoria];
  const vigente = Boolean(pase?.vigente && pase?.codigo);
  const planTexto =
    String(pase?.plan_vigencia ?? '').toLowerCase() === '365d'
      ? 'Anual (365 días)'
      : 'Pase (15 días)';
  const reglamentoAceptado = Boolean(pase?.reglamento_aceptado_en);

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Miembros del Club · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Mi Perfil y Membresía
            </h1>
            {usuarioEmail && (
              <p className="mt-0.5 text-xs text-slate-400">
                Cuenta: {usuarioEmail}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {!autenticado && (
              <Link
                href="/login?next=/perfil"
                className="rounded-xl border border-teal-400/50 bg-teal-500/10 px-3 py-2 font-semibold text-teal-200"
              >
                Entrar
              </Link>
            )}
            <Link
              href="/pasaporte"
              className="rounded-xl bg-teal-400 px-3 py-2 font-bold text-slate-950 hover:bg-teal-300"
            >
              Mi Carnet QR
            </Link>
            <Link
              href="/experiencias"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Sellos
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Inicio
            </Link>
          </div>
        </header>

        <form
          onSubmit={handleBuscarCodigo}
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-[#111c23] p-3"
        >
          <input
            value={codigoInput}
            onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
            placeholder="Consultar carnet (ej. CC-2026-8841)"
            className="min-w-[180px] flex-1 rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 font-mono text-xs uppercase text-white outline-none focus:border-teal-400"
          />
          <button
            type="submit"
            className="rounded-xl border border-teal-400/40 bg-teal-500/15 px-4 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
          >
            Consultar
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        {cargando ? (
          <section className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            Cargando datos de tu membresía...
          </section>
        ) : (
          <>
            {/* Categoría de miembro */}
            <section className="space-y-3 rounded-2xl border border-teal-500/30 bg-[#111c23] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex rounded-full border border-teal-400/35 bg-teal-500/10 px-3 py-0.5 text-[11px] font-semibold text-teal-200">
                    {catMeta.badge}
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-white">
                    {catMeta.titulo}
                    {categoria === 'fundador' && pase?.numero_fundador
                      ? ` #${pase.numero_fundador}`
                      : ''}
                  </h2>
                </div>
                <span className="font-mono text-sm font-bold text-teal-300">
                  {pase?.codigo || codigoGuardado || 'SIN CARNET'}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">
                {catMeta.descripcion}
              </p>

              {(pase?.titular || pase?.dni || pase?.whatsapp) && (
                <div className="grid gap-2 border-t border-slate-800 pt-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-slate-400">Titular: </span>
                    <strong className="text-white">
                      {pase?.titular || 'No registrado'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">DNI: </span>
                    <strong className="text-white">
                      {pase?.dni || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">WhatsApp: </span>
                    <strong className="text-white">
                      {pase?.whatsapp || '—'}
                    </strong>
                  </div>
                </div>
              )}
            </section>

            {/* Vigencia y último pago */}
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#111c23] p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Vigencia
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      vigente
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {vigente
                      ? 'Vigente'
                      : pase?.vencido
                      ? 'Vencida'
                      : 'Sin activar'}
                  </span>
                </div>

                <p className="text-base font-bold text-white">{planTexto}</p>

                {typeof pase?.dias_restantes === 'number' && (
                  <p className="text-xs text-teal-300">
                    {pase.dias_restantes} día(s) restantes
                  </p>
                )}

                {pase?.vence_en && (
                  <p className="text-xs text-slate-400">
                    Vence el{' '}
                    <strong className="text-slate-200">
                      {new Date(pase.vence_en).toLocaleDateString('es-PE', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </strong>
                  </p>
                )}

                <div className="pt-2">
                  <Link
                    href="/pasaporte"
                    className="inline-flex rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
                  >
                    {vigente ? 'Ver QR de acceso' : 'Activar o renovar'}
                  </Link>
                </div>
              </div>

              {/* Aceptación del reglamento */}
              <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#111c23] p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Reglamento
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      reglamentoAceptado
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {reglamentoAceptado ? 'Aceptado' : 'Pendiente'}
                  </span>
                </div>

                <p className="text-base font-bold text-white">
                  Versión {pase?.reglamento_version || '1.0'}
                </p>

                <p className="text-xs text-slate-400">
                  {pase?.reglamento_aceptado_en
                    ? `Registrado el ${new Date(
                        pase.reglamento_aceptado_en
                      ).toLocaleDateString('es-PE', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}`
                    : 'Se registra al aceptar el reglamento al activar o renovar tu carnet.'}
                </p>

                <div className="pt-2">
                  <Link
                    href="/reglamento"
                    className="inline-flex rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-teal-400"
                  >
                    Leer reglamento completo
                  </Link>
                </div>
              </div>
            </section>

            {/* Último pago */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4 text-xs">
              <div>
                <p className="font-semibold text-white">
                  Último movimiento de membresía
                </p>
                {ultimoPago ? (
                  <p className="mt-0.5 text-slate-400">
                    Estado: <strong className="text-teal-200">{ultimoPago.estado}</strong>
                    {typeof ultimoPago.monto === 'number'
                      ? ` · S/. ${Number(ultimoPago.monto).toFixed(2)}`
                      : ''}
                    {ultimoPago.referencia_id
                      ? ` · Ref: ${ultimoPago.referencia_id}`
                      : ''}
                  </p>
                ) : (
                  <p className="mt-0.5 text-slate-400">
                    Sin pagos registrados en esta sesión.
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void cargarPerfil(codigoGuardado)}
                  className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
                >
                  Actualizar
                </button>
                <Link
                  href="/agenda"
                  className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-2 font-semibold text-teal-200 hover:bg-teal-500/20"
                >
                  Ver agenda
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}