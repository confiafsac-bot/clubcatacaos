'use client';

import Link from 'next/link';

type CarnetDigitalProps = {
  codigo: string;
  nombreTitular?: string | null;
  activo?: boolean;
};

export default function CarnetDigital({
  codigo,
  nombreTitular,
  activo = true,
}: CarnetDigitalProps) {
  const titular = nombreTitular?.trim() || 'Miembro Club Catacaos';
  const qrValue = encodeURIComponent(codigo.trim().toUpperCase());
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${qrValue}`;

  return (
    <section className="mx-auto w-full max-w-md space-y-3">
      {/* Cabecera institucional */}
      <div className="flex items-center justify-between rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-[#0c3b2e] via-[#115e47] to-[#0f2942] px-4 py-3 text-white shadow-lg">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-200/90">
            Catacaos · Piura
          </p>
          <p className="text-base font-extrabold tracking-tight">
            CLUB CATACAOS
          </p>
        </div>
        <span className="rounded-full border border-emerald-300/40 bg-emerald-400/15 px-3 py-1 text-[11px] font-bold tracking-wide text-emerald-100">
          {activo ? 'CARNET ACTIVO' : 'INACTIVO'}
        </span>
      </div>

      {/* Cuerpo del carnet */}
      <div className="rounded-3xl border border-slate-800 bg-[#0d1520] p-5 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Titular
            </p>
            <h1 className="truncate text-lg font-bold text-white">
              {titular}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-emerald-400">
              ID · {codigo}
            </p>
          </div>
          <Link
            href={`/validar?codigo=${qrValue}`}
            className="shrink-0 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
          >
            Validar en caja
          </Link>
        </div>

        <div className="mt-5 flex flex-col items-center rounded-2xl border border-slate-800 bg-[#121d2b] p-5">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            Carnet Club Catacaos
          </p>
          <div className="rounded-2xl bg-white p-3 shadow-inner">
            <img
              src={qrSrc}
              alt={`Código QR de ${titular}`}
              className="h-48 w-48 object-contain"
            />
          </div>
          <p className="mt-3 text-[11px] font-medium tracking-wide text-slate-400">
            Presentar en caja
          </p>
        </div>
      </div>
    </section>
  );
}