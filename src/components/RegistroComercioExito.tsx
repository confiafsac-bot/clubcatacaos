'use client';

import Link from 'next/link';

export type ComercioRegistrado = {
  id: string;
  nombre: string;
  rubro?: string | null;
  verificado?: boolean | null;
  estado_pago?: string | null;
};

type Props = {
  comercio: ComercioRegistrado;
  onNuevoRegistro: () => void;
};

export function RegistroComercioExito({ comercio, onNuevoRegistro }: Props) {
  const urlValidar = `/validar?comercio_id=${encodeURIComponent(comercio.id)}&nuevo=1`;
  const urlFicha = `/comercios/${encodeURIComponent(comercio.id)}`;

  return (
    <div className="space-y-4 rounded-2xl border border-emerald-500/40 bg-[#111c23] p-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
          Registro recibido
        </span>
        <span className="text-xs text-slate-400">
          Estado: {comercio.estado_pago || 'pendiente_conciliacion'}
        </span>
      </div>

      <div>
        <h2 className="text-xl font-bold">{comercio.nombre}</h2>
        <p className="mt-1 text-xs text-slate-300">
          Tu comercio quedó guardado en este dispositivo. Ya puedes entrar a
          validar QR; la publicación verificada se activa tras conciliación.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0b1318] px-3 py-2 text-xs text-slate-300 break-all">
        ID del comercio: <code className="text-teal-300">{comercio.id}</code>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href={urlValidar}
          className="min-w-[160px] flex-1 rounded-xl bg-teal-400 px-4 py-3 text-center text-sm font-bold text-slate-950 hover:bg-teal-300"
        >
          Validar QR ahora
        </Link>

        <Link
          href={urlFicha}
          className="rounded-xl border border-slate-700 bg-[#0b1318] px-4 py-3 text-center text-sm font-semibold text-slate-200 hover:border-teal-400"
        >
          Ver ficha
        </Link>
      </div>

      <button
        type="button"
        onClick={onNuevoRegistro}
        className="text-xs font-semibold text-slate-400 hover:text-white"
      >
        Registrar otro comercio
      </button>
    </div>
  );
}