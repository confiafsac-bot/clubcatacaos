'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const STORAGE_MI_CARNET_KEY = 'clubcatacaos_mi_carnet_codigo';

type EstadoCarnetHero = {
  codigo: string | null;
  titular: string | null;
  vigente: boolean;
  planVigencia: string | null;
  diasRestantes: number | null;
};

function normalizarCodigo(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-');
}

export function CarnetHeroWallet() {
  const [estado, setEstado] = useState<EstadoCarnetHero>({
    codigo: null,
    titular: null,
    vigente: false,
    planVigencia: null,
    diasRestantes: null,
  });

  useEffect(() => {
    let activo = true;

    async function sincronizarCarnet() {
      let codigoGuardado = '';
      try {
        codigoGuardado = normalizarCodigo(
          window.localStorage.getItem(STORAGE_MI_CARNET_KEY)
        );
      } catch {
        codigoGuardado = '';
      }

      const url = codigoGuardado
        ? `/api/pasaporte/mi-carnet?codigo=${encodeURIComponent(codigoGuardado)}`
        : '/api/pasaporte/mi-carnet';

      try {
        const res = await fetch(url, { cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (!activo || !res.ok || !data) return;

        const pase = data.pase as
          | {
              codigo?: string;
              titular?: string | null;
              nombre?: string | null;
              vigente?: boolean;
              plan_vigencia?: string | null;
              dias_restantes?: number | null;
            }
          | null
          | undefined;

        const usuario = data.usuario as { nombre?: string | null } | null | undefined;
        const codigoResuelto = normalizarCodigo(
          pase?.codigo || data.ultimo_pago?.referencia_id || codigoGuardado
        );

        if (codigoResuelto) {
          try {
            window.localStorage.setItem(STORAGE_MI_CARNET_KEY, codigoResuelto);
          } catch {
            // Ignorar si storage está bloqueado
          }
        }

        const titularResuelto =
          String(pase?.titular ?? pase?.nombre ?? usuario?.nombre ?? '').trim() ||
          null;

        setEstado({
          codigo: codigoResuelto || null,
          titular: titularResuelto,
          vigente: Boolean(pase?.vigente),
          planVigencia: pase?.plan_vigencia ?? data.ultimo_pago?.plan_vigencia ?? null,
          diasRestantes:
            typeof pase?.dias_restantes === 'number' ? pase.dias_restantes : null,
        });
      } catch {
        if (!activo) return;
        if (codigoGuardado) {
          setEstado((prev) => ({ ...prev, codigo: codigoGuardado }));
        }
      }
    }

    void sincronizarCarnet();
    return () => {
      activo = false;
    };
  }, []);

  const nombreVisible = estado.titular || 'Miembro Club Catacaos';
  const codigoVisible = estado.codigo || 'SIN CARNET';
  const badgeEstado = estado.codigo
    ? estado.vigente
      ? 'QR VIGENTE'
      : 'PENDIENTE / VENCIDO'
    : 'LISTO PARA ACTIVAR';

  return (
    <section
      aria-label="Carnet Digital QR"
      className="relative overflow-hidden rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-[#0c3b2e] via-[#0f2936] to-[#0b1318] p-6 shadow-2xl shadow-black/40"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-3">
          {/* Identificación real del miembro arriba del QR */}
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-300/25 bg-black/25 px-3.5 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                estado.vigente ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span className="text-white">{nombreVisible}</span>
            <span className="text-emerald-300/60">·</span>
            <span className="font-mono text-emerald-100">{codigoVisible}</span>
            <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
              {badgeEstado}
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Tu pase QR listo para caja y experiencias
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
              {estado.vigente && typeof estado.diasRestantes === 'number'
                ? `Membresía ${
                    estado.planVigencia === '365d' ? 'anual' : 'de pase'
                  } con ${estado.diasRestantes} día(s) restantes. Preséntalo en comercios aliados.`
                : 'Muestra tu código en comercios aliados, acumula sellos en tu pasaporte y revisa tu vigencia sin fricción.'}
            </p>
          </div>
        </div>

        {/* Módulo QR compacto y de alto contraste */}
        <Link
          href="/pasaporte"
          className="group flex shrink-0 items-center gap-4 rounded-2xl border border-emerald-300/30 bg-[#071116]/85 p-4 transition hover:border-emerald-300/70 hover:bg-[#071116]"
        >
          <div className="grid h-16 w-16 place-items-center rounded-xl bg-white p-2 text-slate-950 shadow-inner">
            <div className="grid h-full w-full grid-cols-3 gap-0.5">
              <span className="rounded-xs bg-slate-950" />
              <span className="rounded-xs bg-slate-950/20" />
              <span className="rounded-xs bg-slate-950" />
              <span className="rounded-xs bg-slate-950/20" />
              <span className="rounded-xs bg-emerald-600" />
              <span className="rounded-xs bg-slate-950/20" />
              <span className="rounded-xs bg-slate-950" />
              <span className="rounded-xs bg-slate-950/20" />
              <span className="rounded-xs bg-slate-950" />
            </div>
          </div>
          <div className="space-y-0.5 pr-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300">
              Abrir Carnet QR
            </p>
            <p className="text-sm font-extrabold text-white group-hover:text-emerald-200">
              {estado.codigo ? 'Ver Carnet QR' : 'Activar Pase'}
            </p>
            <p className="text-[11px] font-mono text-slate-400">
              {estado.codigo || 'Acceso rápido en local'}
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}